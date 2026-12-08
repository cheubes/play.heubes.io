# Game model: Delta

Contract of `src/games/delta/logic/`. The rules are defined in `functional-specifications.md`; this file sets their representation and their values.

## Entities

### Constants

| Constant | Value |
|---|---|
| Tick duration | 100ms |
| Map | 16 × 10 map units, origin at the top left |
| Unit speed | 0.2 map unit per tick (2 per second) |
| Emission interval | 5 ticks (2 units per second) |

| Basin size | Production interval | Capacity | Radius (map units) |
|---|---|---|---|
| `small` | 20 ticks | 20 | 0.45 |
| `medium` | 14 ticks | 35 | 0.6 |
| `large` | 10 ticks | 50 | 0.75 |

These values can be adjusted during level design; any change is recorded in "Implementation decisions" (`technical-specifications.md`).

### Sides

`Side`: `player`, `rival`. `Owner`: `Side` or `neutral`.

### Basins and channels

- Basin: `id` (kebab-case, unique within the level), `at` (x, y in map units), `size`. Its side, its units and its route are part of the state.
- Channel: two basins (`a`, `b`), a length (distance between their centers), a travel duration of `ceil(length / 0.2)` ticks, and an optional tide: `{ open, closed, phase }` in ticks. At tick t, the channel is open if `(t + phase) mod (open + closed) < open`.

### Level

`id`, `seed`, `rival` (strategy parameters: `reaction`, in ticks; `margin`, in units), `basins` (with initial side and units), `channels`.

## Game state

```ts
interface DeltaState {
  tick: number;
  basins: readonly BasinState[];   // in level order
  transit: readonly Unit[];        // in emission order
  rng: number;                     // state of the pseudo-random generator
  basinsLost: number;              // player basins taken by the rival
  mostHeld: number;                // largest number of basins held by the player
  outcome: 'playing' | 'won' | 'lost';
}

interface BasinState {
  owner: Owner;
  units: number;
  output: number | null;           // index of the route channel
}

interface Unit {
  side: Side;
  channel: number;                 // index of the channel
  towards: 'a' | 'b';
  progress: number;                // ticks traveled
}
```

The state is immutable: each transition returns a new state. The generator is a seeded generator (mulberry32), whose state lives in `rng`: the logic stays pure and replayable.

## Transitions

```ts
createState(level: Level): DeltaState
setRoute(level: Level, state: DeltaState, from: string, to: string): DeltaState   // unchanged (same reference) if from does not belong to the player or to is not a neighbor
hold(level: Level, state: DeltaState, basin: string): DeltaState                 // removes the route; unchanged if the basin does not belong to the player
step(level: Level, state: DeltaState): DeltaState                                  // one tick; unchanged if outcome is not 'playing'
decide(level: Level, state: DeltaState, side: Side, params: StrategyParams): DeltaState  // strategy, used for the rival and for the reference strategy
```

### How a tick runs

In this order:

1. `tick` increases by 1.
2. If `tick` is a multiple of `rival.reaction`, apply `decide` for the rival.
3. Production: each player or rival basin whose production interval divides `tick`, and below its capacity, gains one unit.
4. Emission: if `tick` is a multiple of the emission interval, each basin with a route whose channel is open and with at least one unit loses one, which enters the channel (`progress` at 0).
5. Movement: each unit in transit advances by one tick.
6. Crossings: in each channel and for each side, as long as the most advanced unit of that side toward `b` and the most advanced unit of the other side toward `a` have a sum of traveled fractions (`progress / duration`) that reaches 1, both are removed. A unit thus crosses each opposing unit coming in the opposite direction, even when a unit of its own side is ahead of it.
7. Arrivals: the units whose `progress` reaches the channel's duration arrive, in `transit` order, and apply rule 7. A capture by the rival of a player basin increments `basinsLost`.
8. `mostHeld` is updated, then `outcome` according to rule 11.

### Strategy

`decide(level, state, side, { reaction, margin })` gives new routes to the basins of `side`, in three phases. A basin of another side is an opposing or neutral basin. Ties are broken by the generator: it only draws in case of a tie, and the choice is the candidate at index `floor(value × n)` among the n tied candidates, in the level's channel order.

1. **Threats**: a basin is threatened if at least one opposing unit is in transit toward it and the number of opposing units in transit toward it is at least equal to its units. A threatened basin is put on hold (no route).
2. **Reinforcements**: for each threatened basin, in level order, its neighbor of the same side that is not threatened, not yet chosen as a reinforcement, and has the most units points its route toward it.
3. **Other basins**, in level order, except the reinforcements:
   - **Pursuit**: if its route targets a basin of another side and its units, plus the units of its side in transit toward the target on that channel, exceed the target's garrison, it keeps it;
   - **Attack**: otherwise, among its neighbors of another side whose garrison plus `margin` is less than its units, it targets the one with the smallest garrison;
   - **Relay**: otherwise, if all its neighbors are of its side, it targets the neighbor closest (in number of channels) to a basin of another side, if a reachable one exists;
   - **Hold**: otherwise, no route.

The reference strategy, used by the level validation tests, is this strategy played for the player with `reaction` = 5 and `margin` = 0.

## Content

### File and encoding

The levels are in `src/games/delta/levels/levels.ts`, an ordered array:

```ts
interface LevelSource {
  id: string;                     // kebab-case, stable: save key
  seed: number;
  rival: { reaction: number; margin: number };
  basins: {
    id: string;
    at: [number, number];         // x, y in map units
    size: 'small' | 'medium' | 'large';
    owner: 'player' | 'rival' | 'neutral';
    units: number;
  }[];
  channels: {
    between: [string, string];
    tide?: { open: number; closed: number; phase: number };
  }[];
}
```

Example (introduction level):

```ts
{
  id: 'first-current',
  seed: 1,
  rival: { reaction: 40, margin: 6 },
  basins: [
    { id: 'home', at: [3, 5], size: 'medium', owner: 'player', units: 12 },
    { id: 'ford', at: [8, 5], size: 'small', owner: 'neutral', units: 4 },
    { id: 'den', at: [13, 5], size: 'small', owner: 'rival', units: 6 },
  ],
  channels: [
    { between: ['home', 'ford'] },
    { between: ['ford', 'den'] },
  ],
}
```

The displayed label of a level is its position ("Level 7" / "Niveau 7"), not its `id`. The content does not depend on the language.

## Persisted data

Key `play:delta`, version 1:

```ts
interface DeltaSave {
  levels: Record<string, {
    bestTicks: number;     // duration of the fastest victory, in ticks
    flawless: boolean;     // at least one victory without a basin lost
  }>;
}
```

- A level is won if it has an entry in `levels`. A defeat writes nothing.
- Statuses: `available` for the first level not won that follows a level won (or level 1), `completed` for a level won, `perfect` if `flawless`, `locked` otherwise. They are not stored.
- An entry whose `id` no longer exists in `levels.ts` is ignored.

The shared progression of `src/games/shell/progress.ts` does not apply: it relies on moves and a par. The statuses come from `src/games/shell/unlock.ts`, shared with Leap.

## Validation constraints

Checked by the tests (AC-11) on each level of `levels.ts`:

- `id` unique, in kebab-case; `seed` an integer; `rival.reaction` between 5 and 50, `rival.margin` between 0 and 10;
- 3 to 14 basins, with unique `id`s; centers in the rectangle [1, 15] × [1, 9], at least 2 map units from each other;
- at least one player basin and one rival basin; initial units between 0 and the capacity;
- channels between two distinct existing basins, without duplicates; the network is connected; no two channels cross, and a channel passes at least 0.8 map unit away from any basin it does not link;
- tides: `open` and `closed` of at least 20 ticks, `phase` positive;
- the reference strategy wins in less than 3,000 ticks (5 minutes);
- a player who gives no order does not win in 3,000 ticks.

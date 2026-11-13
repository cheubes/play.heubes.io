# Game model: Slash

Contract of `src/games/slash/logic/`. The rules are defined in `functional-specifications.md`; this file sets their representation and their values.

## Entities

### Units and constants

Positions and speeds are integers, as in Leap: 1 cell = 240 units, 1 tick = 1/60 s of game time. Directions are integer vectors of norm 1,000 (rounded), angles are integers in degrees.

| Constant | Value | Equivalent |
|---|---|---|
| Hero radius | 84 units | 0.35 cell |
| Dash length | 960 units | 4 cells |
| Dash speed | 120 units per tick | 30 cells per second, 8 ticks for a full dash |
| Cooldown after a dash | 15 ticks | 0.25 s |
| Bounce off a shield | 120 units | 0.5 cell |
| Stun | 30 ticks | 0.5 s |
| Invulnerability after a hit | 60 ticks | 1 s |
| Hearts | 3 | |
| Slow-motion gauge | 120 | |
| Slow-motion cost | 5 per game tick | 2 s of slowed aiming, in real time, with a full gauge |
| Gauge recharge | 1 per game tick without aiming | 2 s for a full gauge |
| Slowed speed | 20% | |

| Puppet | Radius | Speed | Reach | Windup | Other |
|---|---|---|---|---|---|
| `puppet` (puppet) | 96 | 6 units per tick | 288 (1.2 cells), 90° sector | 36 ticks | Recovery of 30 ticks after an attack |
| `shield` (shield bearer) | 96 | 5 units per tick | same as `puppet` | 36 ticks | Shield over a 120° arc at the front, rotation of 2° per tick |
| `thrower` (thrower) | 96 | stationary | straight line | 48 ticks | Recovery of 150 ticks after a shot (one shot every 198 ticks, windup included); projectile of radius 36, at 24 units per tick |
| `colossus` (colossus) | 144 | 3 units per tick | 432 (1.8 cells), 120° sector | 60 ticks | Two dashes; staggers for 60 ticks after the first |

These values can be adjusted while designing the levels; any change is recorded in "Implementation decisions" (`technical-specifications.md`).

### Arena and waves

- Arena: 12 strings of 12 characters: `.` floor, `#` pillar, `H` hero start (a floor).
- Wave: list of spawns `{ type, at }` (floor cell).
- Level: `id`, arena, waves (from two to five).

## Game state

```ts
interface SlashState {
  tick: number;
  started: boolean;
  hero: {
    x: number; y: number;
    hearts: number;
    dash: { dir: Vector; travelled: number } | null;
    request: { dir: Vector; remaining: number } | null;   // requested dash, held as long as it cannot start
    cooldown: number;
    stun: number;
    invulnerable: number;
  };
  gauge: number;
  slowed: boolean;                 // slow motion active at this tick, read by the render loop
  enemies: readonly Enemy[];
  projectiles: readonly Projectile[];
  wave: number;                    // index of the current wave
  waveTimer: number;               // ticks before the announced wave arrives
  hitsTaken: number;
  outcome: 'playing' | 'won' | 'lost';
}

interface Enemy {
  id: number;
  type: 'puppet' | 'shield' | 'thrower' | 'colossus';
  x: number; y: number;
  facing: number;                  // degrees
  health: number;                  // 1, or 2 for a colossus
  windup: { remaining: number; facing: number } | null;  // attack being wound up, direction set
  recover: number;                 // recovery, stagger or shot delay
}

interface Projectile { x: number; y: number; dir: Vector }
```

The state is immutable: each transition returns a new state. No randomness: waves and behaviors are deterministic.

## Transitions

```ts
createState(level: Level): SlashState
step(level: Level, state: SlashState, input: { aiming: boolean; dash: Vector | null }): SlashState   // one game tick
previewDash(level: Level, state: SlashState, dir: Vector): DashPreview                                // end point and first shield, for the aiming line and the reference strategy
```

`dash` is the direction of a dash requested since the previous tick. A refused request (dash in progress, cooldown, stun) is held for up to 6 ticks, then forgotten.

### How a tick runs

If `started` is false, an aim or a dash sets it to true and the tick stops there; a dash requested at this tick is held (`request`) and starts at the next tick. Otherwise, in this order:

1. `tick` increases by 1; the counters (`cooldown`, `stun`, `invulnerable`, `recover`, `windup`, `waveTimer`) decrease by 1.
2. Gauge: if `aiming` and `gauge` ≥ 5, `slowed` is true and `gauge` loses 5; otherwise `slowed` is false, and `gauge` gains 1 (at most 120) if the player is not aiming.
3. Dash: a held request starts a dash if none is in progress and `cooldown` and `stun` are at 0. A dash in progress advances by at most 120 units (less to finish its length) by sweeping the hero's circle along the segment:
   - a pillar or an edge stops the dash on contact;
   - a puppet whose body is touched is cut (`health` - 1), unless it is a shield bearer touched from the front: the angle between the dash direction and the opposite of its `facing` is at most 60°. The dash then stops on contact, the hero moves back by 120 units (without crossing a solid), `stun` becomes 30;
   - a projectile that is touched is removed;
   - at the end of the dash, `cooldown` becomes 15.
   Contacts are processed in the order in which the segment meets them.
4. Defeated puppets (`health` at 0) removed; a colossus that drops to 1 staggers (`recover` to 60, `windup` canceled).
5. Puppets, in `id` order:
   - shield bearer: `facing` turns toward the hero by at most 2°; other puppets: `facing` turns toward the hero;
   - without `windup` or `recover`: if the hero is within range (and, for a thrower, in line of sight: the path of a projectile to the hero's center touches neither a pillar nor an edge), it starts a windup, direction set toward the hero; otherwise it moves from cell center to cell center toward a neighboring cell that no other puppet occupies, closer to the hero than its own in the distance field (breadth-first search over the floor cells, from the hero's cell, recomputed when the hero changes cell), or failing that at the same distance, and if there is none, it waits; on a tie, the one closest to the hero as the crow flies, then in the order up, right, down, left. Before turning, it aligns on the center of its cell if it is more than 24 units away from it (the room left between two neighboring pillars to a puppet of radius 96; none for a colossus); if this alignment is blocked, it goes straight toward the center of the next cell. It only gives way to the hero and to puppets closer to the hero than itself (in floor cells, then by `id`): it stops on contact with them and, if it does not move at all, places itself on their contact circle if that point brings it closer to its target without overlapping the hero, a priority puppet or a pillar. It can thus briefly overlap a puppet following it, which gives way to it; in the hero's cell, it moves straight toward them;
   - `windup` that reaches 0: the attack strikes its sector (or leaves as a projectile); `recover` becomes 30 (150 for a thrower).
6. Projectiles: advance by 24; removed on a pillar or an edge.
7. Hits: a strike whose sector contains the hero's center, or a projectile that touches their circle, takes away one heart if no dash is in progress and `invulnerable` is at 0; `invulnerable` becomes 60, `hitsTaken` increases by 1. A projectile that touches the hero is removed.
8. Waves: when all the puppets are defeated, the next wave is announced (`waveTimer` to 120: 60 ticks of waiting, then 60 ticks of marks on the floor); at 0, its puppets appear, facing the hero. The first wave is announced from the start, its marks visible.
9. `outcome`: `lost` if `hearts` is at 0; otherwise `won` if the last wave is defeated.

### Reference strategy

Used by the level validation tests. At each tick where a dash can start, it evaluates 32 regular directions and, for each puppet, the directions toward its back and its sides, with `previewDash` and a simulation of the dash alone:

- score: +10 per puppet cut, -100 if a shield stops the dash, -50 if the end point is in a sector being wound up or on the trajectory of a projectile, -5 per puppet less than 1.5 cells from the end point, +5 per uncut shield bearer that a dash from the end point would cut and that it could still take from behind: less than a dash length plus the two radii away, and the direction toward it deviates from the one that would hit its shield head-on by more than 60° plus 2° per tick that this dash, the recharge and the next dash last;
- it dashes in the direction with the best score if that score is positive, or if a strike or a projectile would reach the hero within the next 20 ticks (it then takes the best direction excluding puppets cut);
- otherwise, if only throwers remain, which do not come to it, it dashes, among the best-scoring directions excluding puppets cut, in the one that then offers a dash cutting a thrower, or failing that in the one that brings it closest to a thrower (in floor cells, then as the crow flies) counting the best second dash among the 32 regular directions, if it gets closer that way;
- otherwise it waits, without aiming.

## Content

### File and encoding

The levels are in `src/games/slash/levels/levels.ts`, an ordered array:

```ts
interface LevelSource {
  id: string;                   // kebab-case, stable: save key
  arena: string[];              // 12 strings of 12 characters
  waves: { type: 'puppet' | 'shield' | 'thrower' | 'colossus'; at: [number, number] }[][];   // [col, row]
}
```

The displayed label of a level is its position ("Level 7" / "Niveau 7"), not its `id`. The content does not depend on the language.

## Persisted data

Key `play:slash`, version 1, same shape as Delta:

```ts
interface SlashSave {
  levels: Record<string, {
    bestTicks: number;     // duration of the fastest victory, in game ticks
    flawless: boolean;     // at least one victory with no hit taken
  }>;
}
```

- A level is won if it has an entry in `levels`. A defeat writes nothing.
- The selector entries come from `getUnlockEntries` (`src/games/shell/unlock.ts`), with `flawless` as the rule for the `perfect` status.
- An entry whose `id` no longer exists in `levels.ts` is ignored.

## Validation constraints

Checked by the tests (AC-12) on each level of `levels.ts`:

- unique `id`, in kebab-case;
- `arena`: 12 strings of 12 characters from the alphabet, exactly one `H`; all the floor cells are connected to each other (through their sides);
- from two to five waves, each of one to eight puppets, on distinct floor cells, at least 3 cells (Manhattan distance) from the hero's start;
- the reference strategy wins in less than 10,800 ticks (3 minutes);
- a hero who makes no dash loses in less than 3,600 ticks (one minute).

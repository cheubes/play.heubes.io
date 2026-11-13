# Game model: Lantern

Contract of `src/games/lantern/logic/`. The rules are defined in `functional-specifications.md`; this file sets their representation and their values.

## Entities

### Constants

1 tick = 1/60 s. Positions are whole cells; movements take several ticks, during which the entity is between two cells (rendering interpolates).

| Constant | Value |
|---|---|
| Duration of an explorer step | 12 ticks (5 cells per second) |
| Duration of a step of a patrolling shadow | 30 ticks |
| Duration of a step of a chasing shadow | 18 ticks |
| Chase distance | 6 cells, as a path through the dark cells |
| Range of a normal source (lantern, brazier) | 2.5 cells (Euclidean distance between centers) |
| Range of a strong source (lantern with long wick) | 3.5 cells |
| Oil | 0 to 100; 1 consumed every 30 ticks, lantern lit (50 s for a full lantern) |
| Oil flask | +40, without exceeding 100 |
| Brazier lit for the first time | lantern refilled to 100 |
| Checkpoint oil | at least 30; an empty lantern is relit there |
| Ghost wall reveal | at most 2.5 cells from the explorer, lantern veiled or empty |

These values can be adjusted while designing the dungeons; any change is recorded in "Implementation decisions" (`technical-specifications.md`).

### Room cells

A room is a 10 × 10 grid: a border ring (walls and doors) around 8 × 8 interior cells. Characters:

| Character | Cell |
|---|---|
| `.` | Floor |
| `#` | Wall |
| `g` | Ghost wall |
| `b` | Brazier |
| `B` | Great brazier |
| `c` | Crate (on a floor) |
| `p` | Plate |
| `o` | Oil flask |
| `k` | Small key |
| `K` | Great key |
| `w` | Long wick |
| `*` | Light shard |
| `D` | Door (on the border only) |
| `s` | Shadow start |
| `S` | Dense shadow start |

Items, crates and shadow starts are placed on a floor.

### Doors

Each door connects two neighboring rooms on the map, through their shared borders, at the same position. Kinds: `open`, `locked` (small key), `great` (great key), `sealed-braziers`, `sealed-plates`. A sealed door is sealed on the side of its room, the first one in `between`; on the other side, it can be passed once open.

### Shadows

`patrol`: list of neighboring interior cells forming a loop, traveled in order. A dense shadow does not move (no patrol); it only leaves its cell to flee a strong source.

### Dungeon

`id`, `rooms` (by position on the map `[col, row]`), `doors`, `start` (room and entrance cell). Only one room contains the great brazier.

## Game state

```ts
interface DungeonState {           // state recorded at the checkpoint
  room: [number, number];
  hero: { x: number; y: number; facing: Direction };
  oil: number;
  lantern: 'lit' | 'veiled' | 'out';
  wick: boolean;
  keys: number;
  greatKey: boolean;
  shards: readonly string[];       // ids of the shards found
  taken: ReadonlySet<string>;      // items picked up (id derived from the room and the cell)
  opened: ReadonlySet<string>;     // doors opened for good
  lit: ReadonlySet<string>;        // braziers lit
  revealed: ReadonlySet<string>;   // ghost walls revealed
  crates: Readonly<Record<string, readonly [number, number][]>>;   // crate positions, by room
  visited: ReadonlySet<string>;    // rooms visited (map)
  runTicks: number;
  caught: number;
}

interface LanternState extends DungeonState {
  tick: number;
  burn: number;                    // ticks with the lantern lit since the last oil consumed
  move: Movement | null;           // step in progress (start, arrival, duration, remaining ticks)
  order: { path: [number, number][] } | { direction: Direction } | null;
  shadows: readonly Shadow[];      // shadows of the current room
  checkpoint: DungeonState;
  outcome: 'playing' | 'complete';
}
```

The state is immutable: each transition returns a new state. No randomness.

## Transitions

```ts
createState(level: Level, resume?: DungeonState): LanternState
step(level: Level, state: LanternState, input: Input): LanternState
litCells(level: Level, state: DungeonState): ReadonlyMap<string, 'normal' | 'strong'>

type Input = {
  goTo?: [number, number];         // target cell (path computed on receipt)
  hold?: Direction | null;         // held direction
  toggleLantern?: boolean;
  backToEntrance?: boolean;
};
```

### How a tick runs

1. `tick` and `runTicks` increase by 1.
2. Orders: `goTo` replaces the order with a shortest path to the cell (through the known passable cells: floors, plates, items, open doors, revealed ghost walls; a crate, a closed door or an unlit brazier at the end of the path is accepted as the last step). `hold` replaces the order with a direction. `toggleLantern` veils a lit lantern or relights a veiled lantern that has oil. `backToEntrance` restores the checkpoint and ends the tick.
3. Explorer: with no step in progress, he starts the next step of his order, if the target cell is passable (otherwise, a path order is abandoned; a direction order waits). Against a crate: pushed according to rule 3, if the next cell is a floor, a plate or a revealed ghost wall, with no crate, shadow or item. Against a door: opened according to rule 10 (small key consumed, great key kept), then passed through, if the entrance cell of the neighboring room has no crate. Against an unlit brazier, lantern lit: brazier lit, oil to 100. A step lasts 12 ticks; the explorer occupies his arrival cell from the start of the step.
4. Arrival on a cell: items picked up (a flask relights an empty lantern); plates updated; on a border door: room change (the explorer arrives on the entrance cell of the neighboring room, the interior cell in front of the opposite door, in a 12-tick step; `visited` updated, new shadows, item on the entrance cell picked up, then checkpoint recorded, with at least 30 oil; the current state, for its part, keeps its oil).
5. Oil: lantern lit, 1 consumed every 30 ticks during which it is lit (`burn`); at 0, `lantern` becomes `out`.
6. Light: `litCells` computes the lit cells (see below).
7. Shadows, in the room's order: a shadow on a lit cell (strongly lit for a dense shadow) flees to the neighboring dark cell (not strongly lit for a dense shadow) farthest from the explorer, in an 18-tick step, if there is one, and dissipates otherwise, until the next entry into the room; otherwise, a (non-dense) shadow at most 6 cells from the explorer through the dark cells advances one cell toward him (an 18-tick step); otherwise it continues its patrol (a 30-tick step), waiting if the next cell is lit; when pushed off its patrol, it rejoins it through the dark cells, toward the cell it was heading for. A shadow never enters a lit cell (strongly lit for a dense shadow), a crate, a wall or another shadow.
8. Catch: if a shadow and the explorer occupy the same cell, or swap their cells during this tick, `caught` increases by 1 and the checkpoint is restored (keeping `caught` and `runTicks`).
9. Ghost walls: lantern veiled or empty, those at most 2.5 cells from the explorer are revealed.
10. Great brazier lit: `outcome` becomes `complete`.

### Light

For each lit source (the explorer's lantern, on his cell; each lit brazier), an interior cell is lit if the distance between centers is at most the source's range, and if the segment between the two centers crosses no opaque cell (wall, unrevealed ghost wall, crate, brazier), the two ends excepted. The segment is traversed with Bresenham's algorithm. A cell is strongly lit if a strong source lights it.

## Content

### File and encoding

The dungeons are in `src/games/lantern/levels/levels.ts`, an ordered array:

```ts
interface LevelSource {
  id: string;                                        // kebab-case, stable: save key
  start: { room: [number, number]; at: [number, number] };
  rooms: {
    at: [number, number];                            // position on the map
    grid: string[];                                  // 10 strings of 10 characters
    patrols?: [number, number][][];                  // one patrol per `s` shadow, in the reading order of their starts; dense shadows have none
  }[];
  doors: { between: [[number, number], [number, number]]; kind: DoorKind }[];   // neighboring rooms; the door position comes from the grids
}
```

The displayed label of a dungeon is its position ("Level 3" / "Niveau 3"). The content does not depend on the language.

### Solver

`logic/solver.ts` runs a breadth-first search over the dungeon states without the moving shadows or the oil: explorer position, items, doors, braziers, revealed ghost walls (the lantern can be veiled at any time), crates. Dense shadows are fixed obstacles there as long as the explorer does not have the long wick, and disappear afterward. The explorer lights each brazier and reveals each ghost wall as soon as he passes next to it, since without shadows or oil this only opens passages. It gives a shortest path to the great brazier and to each shard. The reference playthrough plays this shortest path in real time, moves against braziers included, lantern lit except for the time of one step to reveal a ghost wall, without waiting. The solver is only used by the tests.

## Persisted data

Key `play:lantern`, version 1:

```ts
interface LanternSave {
  levels: Record<string, { allShards: boolean }>;   // dungeon completed at least once; allShards: with its three shards
  inProgress: Record<string, DungeonState>;         // checkpoint of a dungeon started and not completed
}
```

- The checkpoint is written when a dungeon that has none is launched, then each time a room is entered; it is erased when the dungeon is completed or restarted; after a restart, it is only written again on entering another room.
- The selector entries come from `getUnlockEntries` (`src/games/shell/unlock.ts`), with `allShards` as the rule for the `perfect` status, and the "in progress" mark for the dungeons present in `inProgress`.
- An entry whose `id` no longer exists in `levels.ts` is ignored, and an unreadable checkpoint, or one inconsistent with the dungeon, is erased.

## Validation constraints

Checked by the tests (AC-11) on each dungeon of `levels.ts`:

- unique `id`, in kebab-case; 6 to 10 rooms, at distinct positions, all connected;
- grids of 10 × 10 characters from the alphabet; border made of walls and doors; each door has its matching door in the neighboring room, and an entry in `doors`;
- one great brazier; three shards; at most three crates and four shadows per room; patrols forming a loop of neighboring cells, on floors;
- the great brazier and each shard are reachable from the start; from each reachable checkpoint, the great brazier stays reachable (no dead end, in particular through a key used on the wrong door);
- on the shortest path, each stretch between two refills (brazier lit, flask) fits in 200 explorer steps;
- the reference playthrough ends without a catch.

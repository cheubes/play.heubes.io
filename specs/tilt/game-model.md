# Game model: Tilt

Contract of `src/games/tilt/logic/`. The rules are defined in `functional-specifications.md`; this file sets their representation.

## Entities

| Entity | Attributes | Values |
|---|---|---|
| Color | | `amber`, `azure`, `rose`, `mint` |
| Direction | | `up`, `down`, `left`, `right` |
| Position | `row`, `col` | Integers starting at 0, origin at the top left. |
| Cell | `type`, `color` (target only) | `type`: `floor`, `wall`, `target`, `sticky`. |
| Block | `id`, `kind`, `color` (colored block only), `position` | `kind`: `colored`, `neutral`. `id` stable for the whole level (used for rendering and animations). |
| Level | `id`, `rows`, `cols`, `cells`, `blocks` (initial position), `par` | |

## Game state

```ts
interface TiltState {
  blocks: Block[];          // current position
  moves: number;            // moves played
  history: Block[][];       // previous positions, most recent last
}
```

The state is immutable: each transition returns a new state.

## Transitions

```ts
createState(level: Level): TiltState
tilt(level: Level, state: TiltState, direction: Direction): { state: TiltState; motions: Motion[] }
undo(state: TiltState): TiltState
restart(level: Level): TiltState
isSolved(level: Level, state: TiltState): boolean

interface Motion {
  blockId: string;
  from: Position;
  to: Position;
  stoppedBy: 'wall' | 'block' | 'sticky';
}
```

### Resolving a tilt

1. Sort the blocks by distance to the edge being tilted toward, from closest to farthest (for `right`: descending column).
2. For each block, in that order: move forward one cell as long as the next cell is inside the board, is not a wall, is not occupied by an already processed block, and as long as the block has not entered a sticky tile during this move.
3. If no block moved: return the unchanged state (same reference) and an empty `motions` list. Otherwise: push the previous positions onto `history`, increment `moves`, return the `motions` of the blocks that moved.

`stoppedBy` tells the renderer which stop effect to play (see `technical-specifications.md`).

## Content

### File and encoding

The levels are in `src/games/tilt/levels/levels.ts`, an ordered array of level sources:

```ts
interface LevelSource {
  id: string;          // kebab-case, stable: save key, never renamed after publication
  par: number;
  terrain: string[];   // one string per row
  pieces: string[];    // same dimensions as terrain
}
```

`terrain` legend: `#` wall, `.` floor, `+` sticky tile, `a` `b` `c` `d` amber, azure, rose, mint target.

`pieces` legend: `.` no block, `A` `B` `C` `D` amber, azure, rose, mint block, `X` neutral block.

Example (introduction level, par 2):

```ts
{
  id: 'first-slide',
  par: 2,
  terrain: [
    '.....',
    '.#...',
    '.....',
    '...#.',
    '....a',
  ],
  pieces: [
    'A....',
    '.....',
    '.....',
    '.....',
    '.....',
  ],
}
```

`parseLevel(source)` produces a `Level`. Block identifiers are derived from their initial position (`b-<row>-<col>`).

The order of the array is the play order. The displayed label of a level is its position ("Level 7" / "Niveau 7"), not its `id`: reordering the levels does not break saves.

The content does not depend on the language.

### Solver

`logic/solver.ts` computes the minimum number of moves of a level with a breadth-first search over block positions. Two positions that differ only by swapping two blocks of the same color (or two neutral blocks) are considered identical. The search stops beyond 500,000 explored positions: the level is then considered too complex and the test fails. The solver is used only by the tests, never by the published game.

## Persisted data

Key `play:tilt`, version 1:

```ts
interface TiltSave {
  best: Record<string, number>;   // level id -> smallest number of moves
}
```

- A level is completed if it has an entry in `best`.
- The status is derived from `best` and `par` (see "Progression" in `functional-specifications.md`). It is not stored.
- An entry whose `id` no longer exists in `levels.ts` is ignored.

## Validation constraints

Checked by the tests (AC-12) on each level of `levels.ts`:

- unique `id`, in kebab-case;
- `terrain` and `pieces` have the same dimensions, between 5 and 8 in each direction, all rows of the same length;
- only the legend characters are used;
- no block on a wall;
- at least one colored block; for each color, as many targets as blocks;
- the initial position is not solved;
- the solver finds a solution, in exactly `par` moves at minimum.

# Game model: Prism

Contract of `src/games/prism/logic/`. The rules are defined in `functional-specifications.md`; this file sets their representation.

## Entities

### Colors

A color is a set of primaries, represented by a bit mask: red = 1, green = 2, blue = 4.

| Name (`ColorName`) | Mask |
|---|---|
| `red` | 1 |
| `green` | 2 |
| `blue` | 4 |
| `yellow` | 3 |
| `magenta` | 5 |
| `cyan` | 6 |
| `white` | 7 |

Levels use the names; the logic works on the masks.

### Directions and positions

`Direction`: `up`, `down`, `left`, `right`. `Position`: `row`, `col`, integers starting at 0, origin at the top left.

### Elements

Each element has an `id` (derived from its position: `e-<row>-<col>`) and a position.

| Type | Attributes |
|---|---|
| `wall` | |
| `source` | `color`, `direction` |
| `target` | `color` |
| `mirror` | `orientation` (`slash` or `backslash`, initial state), `fixed` (default `false`) |
| `prism` | `spin` (`left` or `right`: side toward which red is deflected, relative to the beam's direction; initial state), `fixed` (default `false`) |
| `filter` | `color` |

### Level

`id`, `rows`, `cols`, `elements`, `par`. A level has at least one source, at least one target, and at most 14 turnable elements.

## Game state

```ts
interface PrismState {
  toggled: ReadonlySet<string>;   // ids of the turnable elements in the state opposite to their initial state
  moves: number;
  history: ReadonlySet<string>[]; // previous values of toggled, most recent last
}
```

The state is immutable: each transition returns a new state. Representing the state by the set of toggled elements simplifies the solver: par is the minimum size of such a set that solves the level.

## Transitions

```ts
createState(level: Level): PrismState
toggle(level: Level, state: PrismState, position: Position): PrismState   // unchanged (same reference) if nothing is turnable
undo(state: PrismState): PrismState
restart(level: Level): PrismState
computeBeams(level: Level, state: PrismState): BeamResult
isSolved(level: Level, state: PrismState): boolean

interface BeamResult {
  steps: BeamStep[];                       // for rendering
  received: Record<string, number>;        // target id -> received mask
  lit: Record<string, boolean>;            // target id -> lit
}

interface BeamStep {
  from: Position;          // starting cell of the segment
  direction: Direction;
  color: number;           // mask
  end: 'cell' | 'blocked'; // 'cell': up to the center of the next cell; 'blocked': up to the edge of the cell (wall, source, edge of the board)
}
```

### Beam computation

Work queue of triples (position, direction, color), initialized with each source (its position, its direction, its color). For each triple:

1. If it has already been processed, ignore it (rule 9).
2. Compute the next cell in the direction.
3. Outside the board, wall or source: record a `blocked` segment and stop.
4. Otherwise, record a `cell` segment, then depending on the content of the next cell:
   - empty: add (next cell, same direction, same color);
   - target: add the color to the color received by the target, stop;
   - mirror: add (next cell, reflected direction, same color);
   - prism: for each primary of the color, add (next cell, direction of that primary, primary alone);
   - filter: if the intersection with the filter's color is not empty, add (next cell, same direction, intersection).

Reflection table:

| Incoming direction | `/` mirror | `\` mirror |
|---|---|---|
| `right` | `up` | `down` |
| `left` | `down` | `up` |
| `up` | `right` | `left` |
| `down` | `left` | `right` |

Prism: green keeps the direction. With `spin: 'left'`, red turns a quarter turn to the left of the direction (for `right`: `up`) and blue to the right (for `right`: `down`). With `spin: 'right'`, it is the opposite.

## Content

### File and encoding

The levels are in `src/games/prism/levels/levels.ts`, an ordered array:

```ts
interface LevelSource {
  id: string;                 // kebab-case, stable: save key
  par: number;
  rows: number;
  cols: number;
  elements: ElementSource[];  // { type, at: [row, col], ...attributes of the type }
}
```

Example (introduction level, par 1):

```ts
{
  id: 'first-light',
  par: 1,
  rows: 5,
  cols: 5,
  elements: [
    { type: 'source', at: [0, 0], color: 'red', direction: 'right' },
    { type: 'mirror', at: [0, 3], orientation: 'slash' },
    { type: 'target', at: [4, 3], color: 'red' },
  ],
}
```

The displayed label of a level is its position ("Level 7" / "Niveau 7"), not its `id`. The content does not depend on the language.

### Solver

`logic/solver.ts` enumerates all the subsets of turnable elements to toggle (at most 2^14) and keeps the size of the smallest subset that solves the level: that is the par. It is used only by the tests.

## Persisted data

Key `play:prism`, version 1, same shape as Tilt:

```ts
interface PrismSave {
  best: Record<string, number>;   // level id -> smallest number of moves
}
```

The status of the levels is derived from `best` and `par`, with the same rules as Tilt. The progression logic is shared by both games and lives in `src/games/shell/progress.ts` (see "Code organization" in `technical-specifications.md`).

## Validation constraints

Checked by the tests (AC-12) on each level of `levels.ts`:

- unique `id`, in kebab-case;
- `rows` and `cols` between 5 and 8; each element inside the board, at most one element per cell;
- at least one source and one target; at most 14 turnable elements;
- valid colors and directions;
- the initial state is not solved;
- the solver finds a solution, and `par` equals the minimum number of toggles.

# Game model: Fold

Contract of `src/games/fold/logic/`. The rules are defined in `functional-specifications.md`; this file sets their representation.

## Entities

### Square content

`Ink`: `vermilion`, `indigo`, `ochre`, `green`. A square of the starting sheet is plain paper, an ink or a cut-out. A position of the visible face is plain paper, an ink or empty.

Encoding characters, shared by the sheet and the goal:

| Character | Starting sheet | Goal |
|---|---|---|
| `.` | Plain paper | Visible plain paper |
| `v`, `i`, `o`, `g` | Vermilion, indigo, ochre, green ink | Visible ink |
| `_` | Cut-out | Empty position |

### Layers

Each paper square of the starting sheet is a layer, identified by its index in the starting sheet (`row * cols + col`). A layer keeps its content (plain paper or ink) and its possible pin throughout the level. Cut-outs are not layers.

### Folds

```ts
interface Fold {
  axis: 'vertical' | 'horizontal';
  line: number;                // inner line: 1 to cols - 1 (vertical) or 1 to rows - 1 (horizontal); line k separates columns (or rows) k - 1 and k
  moving: 'before' | 'after';  // moving part: before the line (left or top) or after (right or bottom)
}
```

### Level

`id`, `sheet` (starting sheet), `pins` (pinned layers), `goal` (goal pattern), `par`.

## Game state

```ts
interface Sheet {
  rows: number;
  cols: number;
  stacks: readonly (readonly number[])[];  // index row * cols + col -> layers, from bottom to top
}

interface FoldState {
  sheet: Sheet;
  moves: number;
  history: Sheet[];   // previous values of sheet, most recent last
}
```

The state is immutable: each transition returns a new state.

## Transitions

```ts
createState(level: Level): FoldState
canFold(level: Level, sheet: Sheet, fold: Fold): 'ok' | 'pinned' | 'invalid'
fold(level: Level, state: FoldState, fold: Fold): FoldState   // unchanged (same reference) if canFold is not 'ok'
undo(state: FoldState): FoldState
restart(level: Level): FoldState
visibleFace(level: Level, sheet: Sheet): Cell[][]             // Cell: 'paper' | Ink | 'empty'
isSolved(level: Level, state: FoldState): boolean
```

### Applying a fold

For a vertical fold on line k (the horizontal case is the same on rows):

1. `invalid` if k is not between 1 and `cols - 1`; `pinned` if a stack of the moving part contains a pinned layer.
2. Each position (r, c) of the moving part has the mirror position (r, 2k - 1 - c). Its stack, reversed, is added on top of the stack at that position, which can lie outside the current rectangle (overflow). Two moving positions never have the same mirror position.
3. The stacks of the fixed part stay in place.
4. Normalization: the sheet is reduced to the smallest rectangle that contains the non-empty stacks, origin at the top left.

A dimension of the sheet can only decrease: after a fold on line k, the width is at most max(k, `cols` - k).

The visible face of a position is the content of the last layer of its stack, or `empty` if the stack is empty.

## Content

### File and encoding

The levels are in `src/games/fold/levels/levels.ts`, an ordered array:

```ts
interface LevelSource {
  id: string;                 // kebab-case, stable: save key
  par: number;
  sheet: string[];            // one string per row of the starting sheet
  goal: string[];             // one string per row of the goal
  pins?: [number, number][];  // [row, col] in the starting sheet
}
```

Example (introduction level, par 1):

```ts
{
  id: 'first-crease',
  par: 1,
  sheet: [
    '..vv',
    '..vv',
    '....',
  ],
  goal: [
    'vv',
    'vv',
    '..',
  ],
}
```

The displayed label of a level is its position ("Level 7" / "Niveau 7"), not its `id`. The content does not depend on the language.

### Solver

`logic/solver.ts` runs a breadth-first search from the initial state, over all possible folds (at most 20 per state for a 6 × 6 sheet), discarding sheets already seen (serialization of the stacks). A sheet narrower or shorter than the goal is discarded, since its dimensions can only decrease. The par is the depth of the first sheet whose visible face is the goal. The search stops at 6 folds, the maximum par (see "Implementation decisions" in `technical-specifications.md`). The solver is used only by the tests.

## Persisted data

Key `play:fold`, version 1, same shape as the other games with moves and par:

```ts
interface FoldSave {
  best: Record<string, number>;   // level id -> smallest number of moves
}
```

The status of the levels is derived from `best` and the `par`, with the shared progression of `src/games/shell/progress.ts` (see "Code organization" in `technical-specifications.md`).

## Validation constraints

Checked by the tests (AC-09) on each level of `levels.ts`:

- `id` unique, in kebab-case;
- `sheet`: 3 to 6 rows of the same length, 3 to 6 characters, all in the encoding alphabet; its paper squares are connected (by their sides); its first and last rows, its first and last columns each contain at least one paper square;
- `pins`: at most three, each on a paper square;
- `goal`: rows of the same length, characters from the alphabet, dimensions at most equal to those of `sheet`; its first and last rows, its first and last columns each contain at least one non-empty position;
- the initial state is not solved;
- the solver finds a solution, `par` equals its depth and is at most 6.

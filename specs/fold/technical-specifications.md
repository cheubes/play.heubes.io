# Technical specifications: Fold

## Rendering

DOM and CSS, with 3D transforms for the folds. The sheet is a grid of `div` (one per position, showing the top layer of its stack) in a container with `transform-style: preserve-3d` and a `perspective`. The goal card is a second grid, scaled down, built with the same square styles.

Fold animation: on release, the positions of the moving part are grouped in a layer that rotates 180° around the fold line (`transform-origin` on the line, `rotateY` or `rotateX`). Each position of this layer has two faces, with `backface-visibility: hidden`: the front shows the top layer of its stack, the back the bottom layer, which will be the top one once the flap has landed. The back face, flipped by the rotation, naturally appears mirrored. At the end of the animation, the sheet is rebuilt from the new state.

Size: `fitCellSize` (`src/games/shell/dom.ts`) called with dimensions increased by the room taken by the goal card (card squares at 40% of the sheet's, plus a half-square gap): `rows + 0.4 × goal.rows + 0.5` rows in portrait, `cols + 0.4 × goal.cols + 0.5` columns in landscape. Sheet squares capped at 72px. The size is computed for the starting sheet and stays fixed during the level: the sheet only shrinks. A flap that overflows during the preview or the animation stays visible, without clipping, within the bounds of the play area.

Rejected alternatives:
- **SVG**: no 3D transforms. A flattened flip (scale from 1 to -1, like Prism's prism) would lose the impression of paper being folded, which is the charm of the game.
- **Canvas 2D**: we would have to project the perspective rotation ourselves and handle clicks. The DOM does it natively for 36 positions at most.
- **WebGL** (3D engine): new dependency, out of proportion for a flat sheet rotating around an axis.

## Code organization

| Module | Role |
|---|---|
| `logic/types.ts` | Types from `game-model.md`. |
| `logic/level-parser.ts` | `parseLevel`. |
| `logic/sheet.ts` | Applying a fold, normalization, `visibleFace`. |
| `logic/fold.ts` | `createState`, `canFold`, `fold`, `undo`, `restart`, `isSolved`. |
| `logic/solver.ts` | Solver and count of fold sequences, for the tests only. |
| `levels/levels.ts` | The 20 levels. |
| `render/board.ts` | Building the sheet and the goal card, layout according to orientation, sizing, preview (fold line, ghost flap, blocking pins). |
| `render/animations.ts` | Fold, impossible fold, undo, victory. |
| `render/input.ts` | Fold gesture and keyboard fold line: computing the fold and the cursor, event binding. |
| `render/sounds.ts` | Sound synthesis. |
| `index.ts` | `GameDefinition`. |

Shared utilities: `progress.ts` and `fitCellSize` (`src/games/shell/`), shared with the other games. The shared keyboard selection (Prism, Delta) does not apply: Fold selects lines, not elements.

## Controls

- Gesture: a `pointerdown` on the sheet or within a one-square margin around it starts a gesture. As long as the movement stays under 10px, nothing happens. Beyond that, the dominant axis of the movement (horizontal or vertical) and its direction give the fold: dragging to the right folds the left part (`vertical`, `before`), to the left the right part (`vertical`, `after`), down the top part, up the bottom part. The axis and direction are recomputed on each move.
- Line: with d the movement along the axis, in squares, the line is `round(d / 2)` squares from the pulled edge, clamped between 1 and the dimension minus 1. Under a movement of one square, no line is retained and no preview is shown.
- Preview: fold line highlighted and ghost flap at its landing position. If `canFold` is `pinned`, the preview shows the blocking pins instead of the ghost.
- Release: folds if a line is retained and `canFold` is `ok`, triggers the impossible fold animation if `pinned`, does nothing otherwise. `pointercancel` gives up the fold.
- Keyboard: the cursor is a fold line. It starts on the middle vertical line (`floor(cols / 2)`). `←` and `→` move it from one vertical line to the next, without wrapping; if the cursor is horizontal, they place it on the middle vertical line. `↑` and `↓` do the same for horizontal lines. `Shift` + `→` folds the left part over the selected vertical line, `Shift` + `←` the right part, `Shift` + `↓` the top part over the horizontal line, `Shift` + `↑` the bottom part; `Shift` + an arrow of an orientation other than the cursor's has no effect. After a fold, the cursor goes back to the middle line of its orientation in the new sheet. `z`, `Z` and `Backspace` undo.
- The keyboard cursor is shown only after a first key press, and hidden as soon as the pointer is used. An arrow or `Shift` + arrow that makes the cursor appear only shows it. Undo always acts.
- An input received during an animation calls `finish()` on the running animations, then is processed (shared rule).

## Animations

| Animation | Normal | Reduced motion |
|---|---|---|
| Preview during the gesture | Line highlighted, ghost flap at 40% opacity, both following the gesture without transition | Identical |
| Fold | 180° rotation of the flap around the line, in perspective, 280ms, `--ease-in-out`; the sheet slides at the same time to end up centered | Instant |
| Impossible fold | The blocking pins pulse (scale 1 → 1.3 → 1), 200ms | Pins ringed with the double stroke of the fold line (see `style-guide.md`) for 400ms, without movement |
| Undo | Reverse rotation of the last flap, 200ms, `--ease-in-out` | Instant |
| Victory | The sheet presses (scale 1.03 → 1) and the goal card lights up, 320ms, then `complete()` | Card lit up without transition, `complete()` immediate |

No continuous animation.

## Sound

Web Audio synthesis, without files, connected to `context.audio.output()`:

| Sound | Synthesis | Trigger |
|---|---|---|
| Fold | Rustle: band-pass filtered noise whose frequency rises from 800Hz to 2.5kHz, 220ms, bell envelope; then a dull click (low-pass noise, 30ms) when the flap lands | Fold |
| Impossible fold | Two low clicks 40ms apart | Impossible fold |
| Undo | Short rustle whose frequency falls, 150ms | Undo |
| Victory | Opening chord (three notes of a pentatonic scale offset by 60ms), 900ms | Level solved |

## Tests

- Tests of criteria AC-01 to AC-09 in `logic/*.test.ts`.
- AC-09 runs a breadth-first search per level, pruned by the dimensions of the goal: the full test stays under 10 seconds in CI.
- The non-triviality criteria of the levels ("Implementation decisions") are checked by `logic/levels.difficulty.ts`, outside AC-09 and outside `vitest run`: the count of fold sequences explores all states up to the par, whereas AC-09 stops at the first solution. They are run by `npm run test:difficulty`, in CI as well as on each change to the levels.

## Performance

- A fold and the computation of the visible face stay under 1ms for a 6 × 6 sheet.
- The fold animation animates only `transform` and `opacity`: it stays smooth on an entry-level phone.
- The published module stays under 30 KB compressed.

## New dependencies

None.

## Implementation decisions

- **2026-11-02 / Solver depth**: the search stops at 6 folds, the maximum par; beyond that, the level is declared unsolvable. Reason: without a limit, an unsolvable level makes the search explore the whole space of sheets, which exhausts memory for a 6 × 6 sheet and a 1 × 1 goal.
- **2026-11-02 / Non-triviality of the levels**: checked by `logic/levels.difficulty.ts` (see "Tests"). Criteria: par of at most 2 for levels 1, 6, 11 and 16, of 1 or 2 in series 1, of at least 3 for the other levels of series 2 to 4, never decreasing from one level to the next within a series; except for level 1, among the sequences of at most "par" folds that lead to the dimensions of the goal, at most 50% (series 1) or 20% (series 2 to 4) solve the level; in series 2 to 4, the state solved by the solver's solution has at least three layers on one position; in series 3, the solution replayed on the sheet whose cut-outs are replaced with plain paper gives a different face on at least one non-empty position of the goal; in series 4, the level without its pins is solved in fewer folds than the par, and each pin blocks at least one fold in a state of the solution; levels 18 to 20 have cut-outs and pins; at most two inks in series 1, at least three in levels 8 to 10 and 18 to 20. Reason: "Progression" (`functional-specifications.md`) asks for a difficulty suited to the level's place without measuring it; these criteria rule out levels that are solved by folding at random until reaching the right size, and decorative mechanics. Sequences shorter than the par that reach the dimensions of the goal count among the failures: they are traps like the others.
- **2026-11-02 / AC-09 budget**: the solver takes about 0.3 s for the 20 levels, 135ms for the most expensive one (level 15), and the difficulty test about 2 s. Reason: measurements on a 6 × 6 sheet showed up to 5 s for a single level of par 6 with a 2 × 2 goal; deep levels therefore have goals of at least 6 squares, and pins reduce the possible folds.
- **2026-11-02 / Ghost flap outline**: each square of the ghost flap is ringed with a thin `--fold-ink` stroke. Reason: at 40% opacity, plain paper on plain paper showed nothing of where the flap was going to land, whereas AC-10 requires the preview to show its landing position.
- **2026-11-02 / Fold perspective**: the `perspective` is carried by the sheet grid, and the rotating flap is a layer with `transform-style: preserve-3d` inside it. Reason: the sheet's drop shadow (`filter: drop-shadow`) flattens it, which would cut off a perspective set on a container above; set on the sheet itself, it applies to the flap, which also receives the shadow.
- **2026-11-02 / Announcement agreement**: "<k> cases sur <total> conformes." agrees with the number of matching squares ("1 case sur 9 conforme." in French), according to the plural rules of the language. Reason: `functional-specifications.md` only gives the plural form; Prism makes its announcements agree the same way.
- **2026-11-02 / Goal card glow**: on victory, the goal card gets `--glow-accent` (site token), which appears over 320ms and stays until the level is restarted. Reason: `style-guide.md` says that the card "lights up" without setting its appearance; the site token is already used to highlight a tile or the current level.
- **2026-11-02 / Save on solve**: the result is recorded as soon as the winning fold is made, before the victory animation. Reason: leaving during the animation keeps the progression, as in Prism.
- **2026-11-02 / Input after solving**: once the level is solved, "Undo" is disabled and any input finishes the running animations, victory included, which opens the end panel; it has no other effect. Reason: this is the shared rule (an input finishes the running animations) applied to the victory, as in Prism and Tilt.

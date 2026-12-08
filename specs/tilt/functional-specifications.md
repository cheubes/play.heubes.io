# Functional specification: Tilt

## Concept

A sliding puzzle (genre `puzzle`). The player tilts a board in one of the four directions, and all the blocks slide together until they hit an obstacle. The goal is to bring each colored block onto a target of its color. The game relies on collective movement: you never move a single block, you have to work with the trajectory of all the others. Sticky tiles and neutral blocks add mechanics as the levels progress.

## Player goal

Solve each level by placing all the colored blocks on their targets, ideally in the minimum number of moves. There is no losing: a stuck position is fixed by undoing or restarting.

## Rules

1. The board is a rectangular grid of 5 × 5 to 8 × 8 cells. The edges of the board behave like walls.
2. A cell is a floor, a wall, a target (of one of the four colors) or a sticky tile. Targets and sticky tiles are floors.
3. A block occupies a cell that is not a wall, and a cell holds at most one block. A block is either colored (one of the four colors: amber, azure, rose, mint) or neutral.
4. Tilting the board in a direction makes all the blocks slide in that direction, simultaneously. Each block moves forward cell by cell until the next cell is a wall, the edge of the board, or a block that has already stopped.
5. The blocks closest to the side being tilted toward stop first: two blocks aligned in the direction of the tilt end up against each other.
6. A block that enters a sticky tile stops there, even if the next cell is free. A block that starts a tilt on a sticky tile leaves it normally.
7. Targets do not stop blocks: a block passes through a target, including one of its own color, without stopping on it.
8. A move is a tilt that moves at least one block. A tilt with no effect is not counted.
9. The level is solved when, after a move, every colored block is on a target of its color. Each level has exactly as many targets of a color as blocks of that color. Neutral blocks can be anywhere.
10. Undo returns to the position before the last move and decrements the move counter. You can undo back to the initial position of the level.
11. Restart returns to the initial position and resets the counter to zero.

## Controls

| Action | Keyboard | Mouse | Touch |
|---|---|---|---|
| Tilt the board | Arrow keys | Click the side of the board to tilt toward | Swipe across the play area in the chosen direction |
| Undo the last move | `Z` or `Backspace` | "Undo" button in the HUD | "Undo" button in the HUD |
| Restart the level | `R` (shared) | "Restart" button in the HUD (shared) | "Restart" button in the HUD (shared) |
| Pause | `Esc` or `P` (shared) | Pause button in the HUD (shared) | Pause button in the HUD (shared) |

With the mouse, the diagonals of the board split the play area into four sides: a click tilts the board toward the clicked side, and the targeted side is highlighted on hover. A drag also tilts the board, as with a finger. With a finger, a brief tap or a gesture that is too short is ignored (see `technical-specifications.md`).

## Progression

- 20 levels, in four series of five that introduce the mechanics one by one:
  - levels 1 to 5: one or two blocks of a single color, walls;
  - levels 6 to 10: several colors, then neutral blocks;
  - levels 11 to 15: sticky tiles;
  - levels 16 to 20: combination of all the mechanics, up to four colors.
- The first level of a series that introduces a mechanic makes it obvious, with a short solution (three moves at most).
- Unlocking: level 1 is available at the start; each completed level unlocks the next one.
- Each level has a "par": the minimum number of moves to solve it, computed by the solver (see `game-model.md`).
- `perfect` status: the player's best result on this level equals par.

## Statistics and results

- HUD: "Moves" / "Coups" (moves played) and "Par" / "Par" (the level's par). Game action: "Undo" / "Annuler", disabled when there is nothing to undo.
- End-of-level panel: moves played, par, best result ("Best" / "Record").
- Perfect result message: "Perfect! Solved in the minimum number of moves." / "Parfait ! Résolu en un minimum de coups."
- Otherwise: "Solved in <n> moves. Can you do it in <par>?" / "Résolu en <n> coups. Sauras-tu le faire en <par> ?"

## Game-specific screens and states

- **Start of level**: the board appears directly in its initial position, ready to play.
- **Tilt with no effect**: the board hints at the tilt and comes back, with a dull sound, without counting a move.
- **Block reaching its target**: when a block stops on a target of its color, it lights up and a sound accompanies it. It goes dark if it leaves.
- **Victory**: after the last movement, the blocks light up in sequence, then the end-of-level panel opens.

## Orientation

Both orientations are supported: the board is scaled to fit in the play area.

## Accessibility

- Each block color carries a distinct symbol (circle, triangle, square, diamond), echoed in outline by the targets of that color. The game can be played without perceiving colors.
- Neutral blocks are distinguished from walls by their shape (rounded hatched block, versus solid cell).
- Announcements after each move: "Move <n>. <k> of <total> blocks on target." / "Coup <n>. <k> blocs sur <total> en place." Tilts with no effect are also announced ("No block moved." / "Aucun bloc n'a bougé.") as well as undos ("Undo. Move <n>." / "Annulé. Coup <n>.").
- Known limitation: the board layout is not described cell by cell to screen readers. The game is fully playable with the keyboard, but it assumes the board can be seen.

## Texts

Tagline:
- EN: "Tilt the board and slide every block onto its target."
- FR: "Incline le plateau et fais glisser chaque bloc sur sa cible."

How to play / Comment jouer:
- EN: "Tilt the board to slide all the blocks at once. Blocks slide until they hit a wall or another block. Get every colored block onto a target of the same color and shape. Sticky tiles stop any block that slides onto them. Grey blocks have no target: use them as obstacles."
- FR: "Incline le plateau pour faire glisser tous les blocs à la fois. Ils glissent jusqu'à heurter un mur ou un autre bloc. Amène chaque bloc coloré sur une cible de même couleur et de même forme. Les cases collantes arrêtent tout bloc qui glisse dessus. Les blocs gris n'ont pas de cible : sers-t'en comme obstacles."

Controls / Contrôles: the table from the "Controls" section, translated.

## Acceptance criteria

- **AC-01** [test] Given a single block on a free row, when tilting right, then it stops on the last cell before the wall or the edge.
- **AC-02** [test] Given two blocks on the same row, when tilting right, then they end up side by side against the obstacle, in the same order as before.
- **AC-03** [test] Given a block whose trajectory crosses a sticky tile, when tilting, then it stops on the sticky tile.
- **AC-04** [test] Given a block resting on a sticky tile, when tilting, then it leaves it and slides normally.
- **AC-05** [test] Given a block whose trajectory crosses a target of its color, when tilting, then it does not stop on it.
- **AC-06** [test] Given a position where no block can move in a direction, when tilting in that direction, then the state, the counter and the history are unchanged.
- **AC-07** [test] The level is solved if and only if every colored block is on a target of its color, regardless of the position of the neutral blocks.
- **AC-08** [test] Undo restores exactly the previous position and decrements the counter; undoing in the initial position has no effect.
- **AC-09** [test] Restart restores the initial position, a counter at zero and an empty history.
- **AC-10** [test] With no save, level 1 is `available` and the following ones `locked`; completing level n makes level n+1 `available`; a level whose best result equals par is `perfect`.
- **AC-11** [test] The best result of a level is the smallest number of moves with which it was solved.
- **AC-12** [test] Every level of the game is valid, is not solved in its initial position, is solvable, and its par equals the minimum number of moves found by the solver.
- **AC-13** [manual] The arrow keys tilt the board on desktop; a click tilts it toward the clicked side, highlighted on hover, and a mouse drag tilts it too; a finger swipe tilts it on mobile, a brief tap or a gesture that is too short is ignored.
- **AC-14** [manual] An input received during an animation immediately finishes the current animation, then is processed.
- **AC-15** [manual] In reduced motion, blocks move almost instantly and the board does not visually tilt.
- **AC-16** [manual] In grayscale, each color remains identifiable by its symbol, on blocks as well as on targets.
- **AC-17** [manual] An 8 × 8 board fits entirely in the play area of a 360 × 640 px phone, in portrait as well as landscape, with cells of at least 32 px.
- **AC-18** [manual] The end-of-level panel shows moves, par and best result, and the "perfect" highlight when par is reached.

## Out of scope

- Timer and time-based score.
- Hints and displayable solution.
- Level editor, randomly generated levels.
- Other mechanics (holes, ice, teleporters, blocks stuck together): candidates for a second series of levels.

# Functional specification: Fold

Title: "Fold" in English, "Pli" in French.

## Concept

A folding puzzle (genre `puzzle`). A sheet of grid paper carries a pattern of colored squares. The player folds it along the grid lines, and each flap flips over and lands on top of the rest. The sheet is opaque: only the top layer is visible. The goal is to get, on the visible face, the pattern of a goal card. Everything comes down to the order of the folds: the last flap laid down is the one you see, and flipping reverses what it carries.

## Player goal

Reproduce the pattern of the goal card, in size and in colors, in as few folds as possible. There is no defeat.

## Rules

1. The starting sheet is a rectangular grid of 3 × 3 to 6 × 6 squares. A square is plain paper, paper printed with one ink (vermilion, indigo, ochre or green), or a cut-out (no paper).
2. The paper is printed identically on both sides: a flipped square keeps its color.
3. At any time, the sheet is a set of stacks laid on a grid. A stack is a sequence of paper layers, from bottom to top. The sheet occupies the smallest rectangle that contains all non-empty stacks.
4. A fold follows an inner line of this rectangle, vertical or horizontal, and folds one of the two parts (the moving part) over the other (the fixed part). Each stack of the moving part is flipped, top layer to the bottom, and laid on top of the stack at its mirror position across the line.
5. The moving part can be larger than the fixed part: it then extends beyond the edge of the fixed part.
6. The visible face of a position is the color of the top layer of its stack; a position with no layer is empty. A cut-out is not a layer: through it, you see the layer below.
7. A square can be pinned. A stack that contains a pinned square no longer moves: a fold whose moving part contains such a stack is impossible. A flap can land on a pinned stack, which in turn holds it in place.
8. Each fold counts as one move. An impossible fold has no effect and does not count.
9. The level is solved as soon as the visible face of the sheet is identical to the pattern of the goal card: same dimensions, and same content (ink, plain paper or empty) at each position.
10. Undo brings back the state before the last fold and decrements the counter, down to the initial state. Restart brings back the unfolded sheet and resets the counter to zero.

## Controls

| Action | Keyboard | Mouse | Touch |
|---|---|---|---|
| Fold | `Shift` + arrow: folds the part opposite the arrow over the selected line, in the direction of the arrow | Drag across the sheet in the direction of the fold, then release | Drag your finger across the sheet in the direction of the fold, then release |
| Choose the fold line | Arrows: next line of the same orientation; an arrow of the other orientation moves to the middle line of that orientation | The line follows the gesture (see below) | The line follows the gesture (see below) |
| Give up a fold in progress | Not applicable | Go back to the starting point before releasing | Go back to the starting point before releasing |
| Undo the last fold | `Z` or `Backspace` | "Undo" button in the HUD | "Undo" button in the HUD |
| Restart the level | `R` (shared) | "Restart" button in the HUD (shared) | "Restart" button in the HUD (shared) |
| Pause | `Esc` or `P` (shared) | Pause button in the HUD (shared) | Pause button in the HUD (shared) |

The gesture mimics the one made with paper: dragging to the right pulls the left edge of the sheet to the right. The fold line follows the midpoint between this edge and its pulled position, snapped to the nearest grid line, and a preview shows where the flap will land. The gesture can start anywhere on the sheet: only the movement counts, not the starting point, which avoids the system's screen-edge gestures. Thresholds and calculation in `technical-specifications.md`.

## Progression

- 20 levels, in four series of five:
  - levels 1 to 5: one or two folds, two inks at most;
  - levels 6 to 10: order of the folds, overlaps across several layers, up to four inks;
  - levels 11 to 15: cut-outs, which let the layers below show through;
  - levels 16 to 20: pins, combination of all the mechanics.
- The first level of a series that introduces a mechanic makes it obvious, with a solution of two folds at most.
- Unlocking: level 1 is available from the start; each completed level unlocks the next one.
- Par: minimum number of folds to solve the level, computed by the solver (see `game-model.md`), at most 6.
- `perfect` status: the player's best result on this level equals the par.

## Statistics and results

- HUD: "Moves" / "Coups" and "Par" / "Par". Game action: "Undo" / "Annuler", disabled when there is nothing to undo.
- End-of-level panel: moves played, par, best result ("Best" / "Record").
- Perfect result message: "Perfect! Solved in the minimum number of moves." / "Parfait ! Résolu en un minimum de coups."
- Message otherwise: "Solved in <n> moves. Can you do it in <par>?" / "Résolu en <n> coups. Sauras-tu le faire en <par> ?"

## Game-specific screens and states

- **Layout**: the play area shows the sheet and, next to it, the goal card ("Goal" / "Modèle"), scaled down. The card is above the sheet in portrait, to its left in landscape.
- **Start of level**: the sheet appears unfolded, centered.
- **Fold in progress**: during the gesture, the fold line is highlighted and a translucent preview of the flap appears at its landing position.
- **Fold**: on release, the flap rotates around the line and lands on the fixed part; the sheet slides to stay centered.
- **Impossible fold**: the pins blocking the fold are highlighted, with a dull sound, without counting a move.
- **Victory**: the sheet presses briefly and the goal card lights up, then the end-of-level panel opens.

## Orientation

Both orientations are supported: the goal card changes place (see "Layout"), and the sheet is scaled to fit in the play area.

## Accessibility

- Each ink carries, in addition to its color, its own pattern (see "Game elements" in `style-guide.md`): the visible face and the goal card can be read without perceiving colors. The patterns are symmetrical, so that a flipped square reads the same way.
- Plain paper, ink and empty are told apart by their lightness and their pattern; a cut-out has a dotted edge.
- Pins are told apart by their shape (round ringed head).
- The selected fold line is drawn with a double stroke, readable on the paper as well as on the background.
- Announcements after each fold: "Move <n>. Sheet <w> by <h>." / "Coup <n>. Feuille de <w> sur <h>.", followed, when the sheet has the dimensions of the goal, by "<k> of <total> squares match." / "<k> cases sur <total> conformes." Also announces impossible folds ("A pin holds this side." / "Une épingle retient ce côté.") and undos ("Undo. Move <n>." / "Annulé. Coup <n>.").
- Known limitation: the pattern of the sheet and of the card is not described to screen readers. The game is fully playable with the keyboard, but it assumes you can see the board.

## Texts

Tagline:
- EN: "Fold the sheet until its top layer matches the pattern."
- FR: "Plie la feuille jusqu'à ce que sa face visible reproduise le modèle."

How to play / Comment jouer:
- EN: "Drag across the sheet to fold it: the fold line follows halfway between the edge you pull and where it lands. The folded part flips over and lands on top, so the last fold is the one you see. Match the pattern on the card, same size and same colors. Cut-out squares let the layers below show through, and pinned squares hold their part in place."
- FR: "Fais glisser ton doigt sur la feuille pour la plier : la ligne de pli suit le milieu entre le bord que tu tires et l'endroit où il arrive. La partie pliée se retourne et se pose par-dessus, c'est donc le dernier pli qu'on voit. Reproduis le motif de la carte, même taille et mêmes couleurs. Les découpes laissent voir les couches du dessous, et les épingles retiennent leur partie de la feuille."

Controls / Contrôles: the table of the "Controls" section, translated.

## Acceptance criteria

- **AC-01** [test] Given a vertical or horizontal fold, with either part moving, then each stack of the moving part ends up, in the reverse order of its layers, on top of the stack at its mirror position across the line, and the stacks of the fixed part do not move.
- **AC-02** [test] After a fold, the sheet is reduced to the smallest rectangle that contains its non-empty stacks; a moving part larger than the fixed part extends beyond its edge.
- **AC-03** [test] The visible face of a position is the color of the top layer; a position with no layer is empty; a cut-out in a flap lets the layer below show through.
- **AC-04** [test] A fold whose moving part contains a pinned stack, or that does not follow an inner line of the sheet, changes neither the state nor the counter; a flap laid on a pinned stack no longer moves afterwards.
- **AC-05** [test] A possible fold increments the counter by 1.
- **AC-06** [test] The level is solved if and only if the visible face has the dimensions of the goal and the same content at each position.
- **AC-07** [test] Undo restores exactly the previous state and decrements the counter; undo in the initial state has no effect; restart restores the unfolded sheet with a counter at zero.
- **AC-08** [test] Without a save, level 1 is `available` and the following ones `locked`; completing level n makes level n+1 `available`; a level whose best equals the par is `perfect`; the best is the smallest number of moves.
- **AC-09** [test] Each level of the game is valid, is not solved in its initial state, is solvable, and its par equals the minimum number of folds found by the solver.
- **AC-10** [manual] With the mouse as with a finger, the fold line follows half of the movement, the preview shows the landing position of the flap, releasing folds, and going back to the starting point before releasing gives up the fold; with the keyboard, the arrows move the line and `Shift` + arrow folds.
- **AC-11** [manual] An input received during a fold animation immediately finishes the animation, then is processed.
- **AC-12** [manual] In reduced motion, folds and undos are instant.
- **AC-13** [manual] In grayscale, each ink, plain paper, empty, the pins and the fold line remain readable, on the sheet as well as on the goal card.
- **AC-14** [manual] A 6 × 6 sheet and its goal card fit together in the play area of a 360 × 640 px phone, in portrait as well as in landscape, with squares of at least 40 px on the sheet.
- **AC-15** [manual] The end-of-level panel shows moves, par and best, and the "perfect" highlight when the par is reached.

## Out of scope

- Diagonal folds or folds off the grid lines.
- Flap tucked under the fixed part ("valley" or "mountain" fold): a flap always lands on top.
- Different faces on the front and back, flipping the whole sheet.
- Unfolding a fold other than by undoing.
- Timer, hints, level editor.

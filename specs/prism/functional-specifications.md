# Functional specification: Prism

Title: "Prism" in English, "Prisme" in French.

## Concept

An optics puzzle (genre `puzzle`). Sources emit beams of colored light across a board. The player turns mirrors and flips prisms to guide the beams toward targets, each one expecting a specific color. Light follows a simplified additive synthesis: prisms split a beam into its primary colors, and a target that receives several beams adds them up. The beams are always on: each rotation immediately redraws their path.

## Player goal

Light up all the targets at the same time, each with exactly its color, in a minimum number of rotations. There is no losing.

## Rules

1. The board is a rectangular grid of 5 × 5 to 8 × 8 cells. A cell is empty or holds an element: wall, source, target, mirror, prism or filter.
2. Colors are combinations of three primaries (red, green, blue): red, green, blue, yellow (red + green), cyan (green + blue), magenta (red + blue), white (red + green + blue).
3. A source permanently emits a beam of its color, in its direction (up, down, left or right).
4. A beam travels in a straight line, cell by cell. It passes through empty cells. It is stopped by a wall, a source or the edge of the board. Two beams that cross or overlap do not interact.
5. A mirror is a diagonal (`/` or `\`), reflective on both sides: it deflects the beam by 90°.
6. A prism splits the beam that passes through it into its primaries: green continues straight ahead, red turns a quarter turn to one side and blue to the other. The prism's spin (red to the left or red to the right, relative to the beam's direction) is visible on the element. A single-primary beam therefore passes through a prism, changing direction only if it is red or blue.
7. A filter only lets through the primaries of its color. If none pass, the beam is stopped.
8. A target absorbs all the beams that reach it, from any side. The received color is the union of the primaries of these beams. The target is lit if the received color is exactly its color: one primary too many or too few turns it off.
9. A beam that passes through a cell again in the same direction and with the same color stops (no infinite loop).
10. Mirrors and prisms are turnable, unless they are fixed (marked as such). Tapping a turnable element toggles it between its two states: `/` and `\` for a mirror, red to the left and red to the right for a prism. Each toggle counts as a move.
11. Tapping a fixed element or a cell without a turnable element has no effect and does not count.
12. The level is solved as soon as all the targets are lit at the same time.
13. Undo returns to the state before the last move and decrements the counter, back to the initial state. Restart returns to the initial state and resets the counter to zero.

## Controls

| Action | Keyboard | Mouse | Touch |
|---|---|---|---|
| Toggle an element | `Space` or `Enter` on the selected element | Click the element | Tap the element |
| Select an element | Arrow keys: selects the nearest turnable element in that direction | Not applicable | Not applicable |
| Undo the last move | `Z` or `Backspace` | "Undo" button in the HUD | "Undo" button in the HUD |
| Restart the level | `R` (shared) | "Restart" button in the HUD (shared) | "Restart" button in the HUD (shared) |
| Pause | `Esc` or `P` (shared) | Pause button in the HUD (shared) | Pause button in the HUD (shared) |

## Progression

- 20 levels, in four series of five:
  - levels 1 to 5: mirrors, one source, single-color targets;
  - levels 6 to 10: several sources, targets that require a mixed color (yellow, cyan, magenta, white);
  - levels 11 to 15: prisms, splitting of white or mixed beams;
  - levels 16 to 20: filters and fixed elements, combination of all the mechanics.
- The first level of a series that introduces a mechanic makes it obvious, with a solution of two moves at most.
- Unlocking: level 1 is available at the start; each completed level unlocks the next one.
- Par: minimum number of toggles to solve the level, computed by the solver (see `game-model.md`).
- `perfect` status: the player's best result on this level equals par.

## Statistics and results

- HUD: "Moves" / "Coups" and "Par" / "Par". Game action: "Undo" / "Annuler", disabled when there is nothing to undo.
- End-of-level panel: moves played, par, best result ("Best" / "Record").
- Perfect result message: "Perfect! Solved in the minimum number of moves." / "Parfait ! Résolu en un minimum de coups."
- Otherwise: "Solved in <n> moves. Can you do it in <par>?" / "Résolu en <n> coups. Sauras-tu le faire en <par> ?"

## Game-specific screens and states

- **Start of level**: the board appears with its beams already computed for the initial state.
- **Toggle**: the element turns or flips, then the beams are redrawn.
- **Target lit or turned off**: each change of state of a target is marked visually and by a sound.
- **Victory**: all the beams intensify, the targets pulse, then the end-of-level panel opens.

## Orientation

Both orientations are supported: the board is scaled to fit in the play area.

## Accessibility

- Each target, source and filter shows its color as three sectors in fixed positions (red at the top, green at the bottom right, blue at the bottom left). On a target, each sector shows whether the primary is expected and whether it is received, without depending on color (see "Game elements" in `style-guide.md`). The state of a target can therefore be read without perceiving colors.
- Turnable elements are distinguished from fixed ones by their shape (pivot base versus rivets).
- Announcements after each move: "Move <n>. <k> of <total> targets lit." / "Coup <n>. <k> cibles sur <total> allumées." Undos are also announced ("Undo. Move <n>." / "Annulé. Coup <n>.").
- Known limitation: the path of the beams is not described to screen readers. The game is fully playable with the keyboard, but it assumes the board can be seen.

## Texts

Tagline:
- EN: "Turn mirrors and split light to color every target."
- FR: "Oriente les miroirs et décompose la lumière pour allumer chaque cible."

How to play / Comment jouer:
- EN: "Light beams travel in straight lines. Tap a mirror to turn it, tap a prism to flip it. Prisms split light into red, green and blue. Each target needs one exact color: beams reaching the same target add up, so yellow is red plus green, and white is all three. Filters only let their own colors through. Light up every target to win."
- FR: "Les faisceaux de lumière vont en ligne droite. Touche un miroir pour le faire pivoter, un prisme pour le retourner. Les prismes décomposent la lumière en rouge, vert et bleu. Chaque cible attend une couleur exacte : les faisceaux qui atteignent une même cible s'additionnent, le jaune est fait de rouge et de vert, le blanc des trois. Les filtres ne laissent passer que leurs couleurs. Allume toutes les cibles pour gagner."

Controls / Contrôles: the table from the "Controls" section, translated.

## Acceptance criteria

- **AC-01** [test] A beam passes through empty cells in a straight line and stops on a wall, a source or the edge of the board.
- **AC-02** [test] A `/` mirror and a `\` mirror deflect a beam according to the reflection table of `game-model.md`, for the four incoming directions.
- **AC-03** [test] Given a white beam passing through a prism, then three red, green and blue beams come out of it, in the directions given by the prism's spin; a green beam alone passes through it without deflecting; a red beam alone is deflected to the red side.
- **AC-04** [test] A filter only lets through the intersection of the beam's color and its own, and stops the beam if it is empty.
- **AC-05** [test] The color received by a target is the union of the primaries of all the beams that reach it; the target is lit if and only if this color is exactly its own.
- **AC-06** [test] Two crossing beams continue their path unchanged.
- **AC-07** [test] The beam computation terminates, including when the path comes back to its source.
- **AC-08** [test] Toggling a turnable element changes its state and increments the counter; tapping a fixed element or a cell without a turnable element changes neither the state nor the counter.
- **AC-09** [test] The level is solved if and only if all the targets are lit.
- **AC-10** [test] Undo restores exactly the previous state and decrements the counter; undoing in the initial state has no effect; restart restores the initial state with a counter at zero.
- **AC-11** [test] With no save, level 1 is `available` and the following ones `locked`; completing level n makes level n+1 `available`; a level whose best result equals par is `perfect`; the best result is the smallest number of moves.
- **AC-12** [test] Every level of the game is valid, is not solved in its initial state, is solvable, and its par equals the minimum number of toggles found by the solver.
- **AC-13** [manual] Tapping or clicking a turnable element toggles it; with the keyboard, the arrow keys move the selection from one turnable element to another and `Space` or `Enter` toggles it.
- **AC-14** [manual] An input received during a toggle animation immediately finishes the animation, then is processed.
- **AC-15** [manual] In reduced motion, toggles are instantaneous and the beams are not animated.
- **AC-16** [manual] In grayscale, the state of each target (expected, received and extra primaries) remains readable.
- **AC-17** [manual] An 8 × 8 board fits entirely in the play area of a 360 × 640 px phone, in portrait as well as landscape, with cells of at least 32 px.
- **AC-18** [manual] The end-of-level panel shows moves, par and best result, and the "perfect" highlight when par is reached.

## Out of scope

- Moving elements (dragging a mirror from one cell to another).
- Mirrors with four orientations or 45° angles.
- Timer, hints, level editor.
- Interactions between beams (interference, beams that stop each other).

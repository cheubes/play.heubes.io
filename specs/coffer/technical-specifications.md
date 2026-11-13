# Technical specifications: Coffer

## Rendering

DOM and SVG, with CSS 3D transforms for the rotations.

- The box is a CSS cube (`transform-style: preserve-3d`, `perspective`) whose faces are each an `<svg>` with `viewBox="0 0 100 100"`. A rotation turns the cube a quarter turn; for the top and the bottom reached from a face other than the front, the cube also turns around the vertical axis, to end up aligned with the front (rule 2).
- Mechanisms are SVG groups drawn by type, with `role="button"`, an accessible name (`aria-label`) and a state (`aria-pressed` or state text) kept up to date. Inscriptions have `role="img"` and an accessible name.
- Hidden faces stay in the DOM, with `aria-hidden="true"` and `inert`, so that only the displayed face is read and operable.
- The inventory and the edge arrows are HTML `<button>`s in the play area, with their accessible name.

Size: the face is the largest square that fits in the play area together with the inventory (a row of six 48px slots below the face in portrait, a column to its right in landscape) and the edge arrows (44px), with a margin of `--space-4`, capped at 560px.

Rejected alternatives:
- **Canvas 2D**: we would have to handle click hit-testing, perspective rotation and all of the accessibility ourselves; SVG provides named elements that are operable and readable by screen readers.
- **3D engine**: rejected along with free rotation (see "Out of scope" in `functional-specifications.md`).

## Code organization

| Module | Role |
|---|---|
| `logic/types.ts` | Types from `game-model.md`. |
| `logic/level-parser.ts` | `parseLevel`, index of elements and contents. |
| `logic/conditions.ts` | Evaluation of conditions, visibility. |
| `logic/coffer.ts` | `createState`, `rotate`, `activate`, automatic openings. |
| `logic/search.ts` | Abstract states and actions, breadth-first search (shared by the hints and the tests). |
| `logic/hints.ts` | `hint`. |
| `logic/progress.ts` | `CofferSave` save, play sessions in progress, `perfect` status rule, around `getUnlockEntries`. |
| `levels/levels.ts` | The 12 boxes. |
| `render/box.ts` | Cube, faces, edge arrows, sizing. |
| `render/elements.ts` | Drawing of each element type and its states, accessible names. |
| `render/inventory.ts` | Inventory and object selection. |
| `render/animations.ts` | Rotations, openings, picked-up objects, hints, victory. |
| `render/input.ts` | Pointer and keyboard. |
| `render/sounds.ts` | Sound synthesis. |
| `index.ts` | `GameDefinition`, "hint" action, resume. |

Shared utilities: `getUnlockEntries` (`unlock.ts`) and `nextSelection` (`selection.ts`) for the keyboard cursor, with the on-screen centers of the elements.

## Resume

- `getLevels` flags the boxes present in `inProgress` (see "Game contract" in `technical-specifications.md`).
- `start(levelId)` creates the state from the play session in progress if there is one, otherwise from the initial state of the box; the time resumes at `elapsedMs`.
- `restart()` erases the play session in progress and restarts the box. Confirmation is asked by the host before the call (see "Level resume" in `game-page.md`).
- `pause()` writes the play session in progress, so that closing the page after a loss of focus loses nothing.

## Controls

- Pointer: a `pointerup` on an element calls `activate`, unless the pointer has moved more than 10px since the `pointerdown`. A movement of more than 40px, predominantly horizontal or vertical, rotates the box on release: to the left, rotation `right`; to the right, `left`; downward, `up`; upward, `down`. A swipe toward an unavailable rotation does nothing.
- Keyboard: the cursor moves, with `nextSelection`, through the operable elements of the face, the objects in the inventory and the edge arrows. It starts on the first operable element of the face, in reading order, and returns there after each rotation. `Space` and `Enter` activate the element under the cursor; `Shift` + arrow rotates (`Shift` + `→` shows the right face, `Shift` + `↑` the top); `Backspace` deselects the object; `H` asks for a hint (shortcut for the HUD action).
- The keyboard cursor is shown only after a first keyboard key press, and hidden as soon as the pointer is used. A key press that makes the cursor appear only shows it.
- An input received during an animation calls `finish()` on the running animations, then is processed (shared rule).

## Hints

The breadth-first search for a hint runs on the main thread, on the current abstract state. With at most 200,000 states (see "Validation constraints" in `game-model.md`), it stays under 150ms on a mid-range mobile device; the button switches to a loading state (`aria-busy`) for the duration of the computation.

## Animations

| Animation | Normal | Reduced motion |
|---|---|---|
| Rotation | Quarter turn of the cube, 400ms, `--ease-in-out` | 150ms crossfade between the two faces |
| Blocked mechanism | Horizontal shake of 2 units, 200ms | Thickened outline for 200ms, without movement |
| Drawer, panel, hatch | The drawer slides out, the panel slides, the hatch swings open, 300ms, `--ease-out` | Immediate change |
| Dial | The value scrolls by one notch, 150ms | Immediate change |
| Button, lever | Pressing in or flipping, 120ms | Immediate change |
| Object picked up | The object flies to its slot in the inventory, 300ms | It appears directly in the inventory |
| Hint | Bubble fading in, 150ms; at tier 2, a ring pulsing around the mechanism | Bubble without fade; static ring |
| Charm | 400ms sparkle in its compartment, then travel to the inventory | It appears directly in its slot |
| Victory | The lid slowly opens onto a glow, 800ms, then `complete()` | Immediate `complete()` |

## Sound

Web Audio synthesis, without files, connected to `context.audio.output()`:

| Sound | Synthesis | Trigger |
|---|---|---|
| Rotation | Wood rubbing (band-pass filtered noise), 250ms, quiet | Rotation |
| Blocked | Dull knock (very brief low sine wave and low-pass noise) | Blocked mechanism |
| Compartment | Wood sliding then a click, 300ms | Compartment opening |
| Dial | Notch clicking (two very brief clicks) | Dial turned |
| Button, lever | Mechanical click | Button or lever toggled |
| Object picked up | Soft chime depending on the material (metal, stone) | Object picked up |
| Socket filled | Lock click, lower | Object placed |
| Charm | Clear three-note chime | Charm found |
| Victory | Short music box melody (five notes of a pentatonic scale), 1.5 s | Lid opened |

## Tests

- Tests of criteria AC-01 to AC-09 in `logic/*.test.ts`, on small boxes built in the tests for AC-01 to AC-07.
- AC-09 walks through all abstract states of each box (at most 200,000) to check there is no dead end: the full test stays under 10 seconds in CI.

## Performance

- `activate` stays under 1ms.
- A rotation animates only `transform`; faces are not redrawn.
- The published module stays under 40 KB compressed.

## New dependencies

None.

## Implementation decisions

None so far.

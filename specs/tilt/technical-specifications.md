# Technical specifications: Tilt

## Rendering

DOM and CSS. The board has at most 64 cells and a few blocks: the DOM is more than enough, it gives crisp elements at any scale and smooth animations through hardware-accelerated CSS transforms.

- Terrain: a CSS grid (`display: grid`), one grid cell per board cell, drawn once when the level starts.
- Blocks: absolutely positioned elements above the terrain, placed with `transform: translate()` in cell units.
- Cell size: custom property `--cell`, computed by the play area (`ResizeObserver` on the container) as the largest integer such that the board fits in the available space with a `--space-4` margin, capped at 72px.

Rejected alternatives:
- **Canvas 2D**: we would have to handle sharpness on high-density screens, the drawing of symbols and accessibility ourselves, with no noticeable performance gain at this scale.
- **SVG**: suitable, but animated CSS transforms on HTML elements are simpler to orchestrate with the Web Animations API.

## Code organization

| Module | Role |
|---|---|
| `logic/types.ts` | Types from `game-model.md`. |
| `logic/level-parser.ts` | `parseLevel`. |
| `logic/tilt.ts` | `createState`, `tilt`, `undo`, `restart`, `isSolved`. |
| `logic/solver.ts` | Solver, for the tests only. |
| `levels/levels.ts` | The 20 levels. |
| `render/board.ts` | Creation of the board DOM, block placement, sizing. |
| `render/animations.ts` | Slide, stop, tilt and victory animations. |
| `render/input.ts` | Keyboard, swipe gesture, click on a side and targeted side. |
| `render/sounds.ts` | Sound synthesis. |
| `index.ts` | `GameDefinition`: connects the logic, the rendering and the host context. |

The progression (level statuses, best result, HUD stats, end panel) comes from `src/games/shell/progress.ts` and the cell size from `fitCellSize` (`src/games/shell/dom.ts`), shared with Prism (see "File structure" in `technical-specifications.md`).

`index.ts` does not import `solver.ts`, which is therefore not included in the published module.

## Controls

- Keyboard: `keydown` on the container. `ArrowUp`, `ArrowDown`, `ArrowLeft`, `ArrowRight` tilt (with `preventDefault` to prevent scrolling); `z`, `Z` and `Backspace` undo. Auto-repeat of a held key is ignored (`event.repeat`).
- Swipe: `pointerdown` on the play area (pointer capture), then `pointerup`. If the total displacement exceeds 30px, the direction is the dominant axis (`|dx|` versus `|dy|`); otherwise it is a mouse click, and the gesture is ignored with a finger. Only one tilt per gesture.
- Click: for `pointerType` `mouse` or `pen`, a gesture that does not exceed 30px tilts toward the side where the button was pressed. This point is taken relative to the center of the board, then divided by the width and height of the board; the dominant axis gives the direction. The diagonals of the board thus separate the four sides, including outside the board, across the whole play area.
- Targeted side: on each `pointermove` of the mouse or pen, the board shows the direction a release would take at that moment (click, or drag once the threshold is exceeded). `pointerleave`, pause and solving the level clear it.
- An input received during an animation calls `finish()` on the running animations, then is processed (shared rule).

## Animations

| Animation | Normal | Reduced motion |
|---|---|---|
| Block slide | `transform`, duration 60ms + 30ms per cell traveled (240ms at most), ease-in (`cubic-bezier(0.5, 0, 0.9, 0.6)`), all blocks start together | 60ms, linear |
| Block stop (`stoppedBy`: `wall` or `block`) | 80ms squash along the axis of movement (scale 1.08 × 0.92, then back) | None |
| Stop on a sticky tile | Slight 80ms press-in (scale 0.94, then back) | None |
| Board tilt | 3D rotation of 3° toward the direction (perspective 900px) during the slide, back to flat at the end | None |
| Tilt with no effect | 3D rotation of 2° and back, 160ms | None |
| Block on its target | Glow in the block's color, 120ms fade | Glow without fade |
| Victory | Blocks pulse one after another (80ms apart, 320ms each), then `complete()` is called | No pulse, immediate `complete()` |

During an animation, the logical state is already up to date: the animation only catches up with the display.

## Sound

Web Audio synthesis, without files, connected to `context.audio.output()`:

| Sound | Synthesis | Trigger |
|---|---|---|
| Slide | Band-pass filtered noise, 90ms, soft envelope | Start of a move |
| Impact | 140Hz sine wave, 90ms decay | Stop of the last block |
| Tilt with no effect | 90Hz sine wave, 70ms, low volume | Tilt with no effect |
| Block on its target | Two brief notes, pitch specific to each color | Block that stops on its target |
| Victory | Ascending four-note arpeggio | Level solved |
| Undo | Brief reversed click | Undo |

## Tests

- Tests of criteria AC-01 to AC-12 in `logic/*.test.ts`.
- AC-12 runs every level of `levels.ts` through the solver. The total time of this test stays under 10 seconds in CI; beyond that, the offending level must be simplified.

## Performance

No particular constraint: the published module (excluding sounds, which are synthesized) stays under 30 KB compressed.

## New dependencies

None.

## Implementation decisions

- **2026-10-30 / Save on solve**: the best result is written as soon as the level is solved, before the victory animation. Reason: leaving the page during the animation must not lose progress.
- **2026-10-30 / Input after solving**: once the level is solved, an input no longer plays a move; it finishes the victory animation, which opens the end panel. Reason: the board must no longer move, and the player can skip the animation.
- **2026-10-30 / Victory order**: only colored blocks pulse, in reading order (row, then column). Reason: neutral blocks have no target, they take no part in solving.
- **2026-10-30 / Interrupted sounds**: sounds scheduled for the end of an animation (impact, target notes) are canceled when an input finishes that animation, as well as when a level loads and on restart. Reason: a late sound must not overlap the next move or the level that is starting. Revised on 2026-11-01: closing the game no longer cancels anything, since the host already cuts all sounds when leaving the play session (see "Sound" in the general technical specifications).
- **2026-10-30 / Sound pitches**: target notes C6, D6, E6, G6 (amber, azure, rose, mint), each followed by its fifth; victory arpeggio C5, E5, G5, C6. Reason: consonant intervals, higher and higher from one color to the next (see "Sounds" in `style-guide.md`).
- **2026-10-30 / Keys with modifiers**: a key pressed with `Ctrl`, `Cmd` or `Alt` is not intercepted. Reason: leave the browser its own shortcuts (`Cmd+Z`, `Alt+←` ...).
- **2026-10-30 / Gesture**: only the primary pointer and, with the mouse, the left button start a gesture; a `pointercancel` abandons it. Reason: a second finger or a right click must not tilt the board.
- **2026-11-01 / Click reserved for the mouse**: clicking on a side only applies to the mouse and pen; with a finger, only the swipe tilts the board. Reason: an accidental touch, while holding the phone or aiming at the HUD, must not play a move, and the swipe is the expected gesture with a finger.
- **2026-10-30 / Announcement agreement**: the move announcement exists in singular and plural forms, chosen by `Intl.PluralRules` according to the number of blocks in place. Reason: French uses the singular at 0 and 1 ("0 bloc sur 4 en place").

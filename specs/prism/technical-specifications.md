# Technical specifications: Prism

## Rendering

SVG. A single `<svg>` element whose `viewBox` is expressed in cell units (`0 0 cols rows`): the board scales without computation, the beams are crisp segments at any size, and each element is a clickable group.

Layers, from bottom to top:

1. grid (background and markers);
2. beams: for each segment, a wide translucent stroke (halo) then a thin opaque stroke (core), in a group with `mix-blend-mode: screen` so that overlapping beams add up visually;
3. elements;
4. keyboard selection cursor;
5. touch zones: one transparent rectangle per cell, above everything else (see "Controls").

Size: the `<svg>` element is sized to fit in the play area while keeping square cells, with a `--space-4` margin, cells capped at 72px.

Rejected alternatives:
- **Canvas 2D**: glows are easy to get, but we would have to handle high density, click hit-testing and redrawing ourselves. The number of objects (64 cells at most) does not justify this cost.
- **DOM and CSS**: drawing beams as `div` segments is contrived. SVG is made for this.
- **SVG filters for the glows** (`feGaussianBlur`): costly on mobile at each redraw. The double halo + core stroke gives a close result at a negligible cost.

## Code organization

| Module | Role |
|---|---|
| `logic/types.ts` | Types from `game-model.md`. |
| `logic/level-parser.ts` | `parseLevel`. |
| `logic/beams.ts` | `computeBeams`. |
| `logic/prism.ts` | `createState`, `toggle`, `undo`, `restart`, `isSolved`. |
| `logic/solver.ts` | Solver, for the tests only. |
| `levels/levels.ts` | The 20 levels. |
| `render/board.ts` | Creation of the SVG, drawing of the elements, sizing. |
| `render/beams.ts` | Drawing of the beams from `BeamResult`. |
| `render/animations.ts` | Toggles, target state changes, victory. |
| `render/input.ts` | Pointer and keyboard selection. |
| `render/sounds.ts` | Sound synthesis. |
| `index.ts` | `GameDefinition`. |

The progression (level statuses, best result, HUD stats, end panel) comes from `src/games/shell/progress.ts` and the cell size from `fitCellSize` (`src/games/shell/dom.ts`), shared with Tilt (see "File structure" in `technical-specifications.md`). `render/input.ts` delegates to `nextSelection` (`src/games/shell/selection.ts`) the choice of the next element with the keyboard, passing it the positions of the turnable elements; it keeps the starting selection.

## Controls

- Pointer: each cell carries a transparent rectangle that covers the whole cell (maximum touch zone). A `pointerup` on a cell calls `toggle` at that position. A displacement of more than 10px between `pointerdown` and `pointerup` cancels the tap. Tapping a turnable element also moves the selection there, so that switching to the keyboard resumes where the player tapped.
- Keyboard selection: the selection starts on the first turnable element (reading order). An arrow key selects, among the turnable elements located strictly in that direction, the one that minimizes `distance along the axis + 2 × perpendicular offset`. If there is none, the selection does not move. `Space` and `Enter` toggle the selected element; `z`, `Z` and `Backspace` undo.
- The selection cursor is shown only after a first keyboard key press, and hidden as soon as the pointer is used. An arrow key, `Space` or `Enter` that makes the cursor appear only shows it, on the selected element: the player sees the selection before acting on it. Undo always acts.
- An input received during an animation calls `finish()` on the running animations, then is processed (shared rule).

## Animations

| Animation | Normal | Reduced motion |
|---|---|---|
| Mirror toggle | 90° rotation around the center of the cell, 150ms, `--ease-out`; beams redrawn at the end | Instantaneous |
| Prism toggle | Flip (horizontal scale 1 → 0 → -1), 150ms; beams redrawn at the end | Instantaneous |
| Beam flow | Slow scrolling of a dashed pattern along the core (`stroke-dashoffset`), continuous | None, solid stroke |
| Target lighting up | Sectors filling and glowing ring, 200ms pulse | Immediate change |
| Target turning off | 120ms fade | Immediate change |
| Victory | Beam halos intensified (doubled opacity) over 320ms, targets pulsing one after another (80ms apart), then `complete()` | Halos intensified without transition, immediate `complete()` |

The flow animation stops during pause, like any animation (shared rule).

## Sound

Web Audio synthesis, without files, connected to `context.audio.output()`:

| Sound | Synthesis | Trigger |
|---|---|---|
| Toggle | Brief click: high-pass filtered noise, 40ms, plus a very short 2kHz sine wave | Each toggle |
| Target lit | Bell note (harmonic sine waves, 600ms decay), pitch according to the target's color | Target lighting up |
| Target off | Brief descending note, low volume | Target turning off |
| Sector received | Short bell note (200ms decay), very low volume, pitch of the received primary | Expected primary arriving on a target without lighting it |
| Sector lost | Brief descending note, quieter than "Target off" | Expected primary leaving a target without turning it off |
| Victory | Opening chord (three notes offset by 60ms), 900ms | Level solved |
| Undo | Brief click, lower than the toggle | Undo |

Pitches of lit targets: notes of a pentatonic scale, one per color (red, green, blue, yellow, cyan, magenta, white in ascending order), so that several targets lit in a row always sound in tune together. A received sector takes the pitch of the target of the same color as its primary (red, green or blue). A primary not expected by the target plays no sound: its sector signals an error, a bell note would make it sound like progress.

## Tests

- Tests of criteria AC-01 to AC-12 in `logic/*.test.ts`.
- AC-12 enumerates at most 2^14 configurations per level: the full test stays under 10 seconds in CI.

## Performance

- `computeBeams` is recomputed after each toggle: it stays under 1ms for an 8 × 8 board.
- The beams are redrawn by replacing the content of their layer, without rebuilding the rest of the SVG.
- The published module stays under 30 KB compressed.

## New dependencies

None.

## Implementation decisions

- **2026-10-31 / One target per level in series 1**: with a single source and no prism, there is only one beam, absorbed by the first target it reaches. Levels 1 to 5 therefore have a single target; their difficulty comes from the path (detours, crossings, mirrors used on both sides).
- **2026-10-31 / Number of sources in series 2**: without a prism, each beam ends in a single target, so the sum of the primaries expected by the targets cannot exceed the number of primary sources. Levels 6 to 10 have up to four sources.
- **2026-10-31 / Non-triviality of the levels**: checked with the solver when designing the levels, not by AC-12. Criteria: a single minimum-size solution; except for par 1 levels, no ordering of this solution in which each move decreases the number of wrong primaries on the targets; each source feeds a target in the solution; each mirror, prism or filter is hit by a beam in the initial state or in the solution; in series 3, a prism splits a beam of at least two primaries, in series 4 a filter removes at least one primary; increasing par within each series. Reason: "Progression" (`functional-specifications.md`) requires a difficulty suited to the level's place without measuring it; these criteria rule out levels that can be solved by following the visible improvement, move by move, and decorative elements.
- **2026-10-31 / Beam blending**: `mix-blend-mode: screen` is carried by one group per color, inside the beam layer, and not by the layer itself. Each color has a single halo path and a single core path. Reason: applied to the whole layer, the `screen` mode blends the beams with the board but not with each other; and a translucent halo drawn segment by segment gets lighter at each joint, whereas a single path is painted only once.
- **2026-10-31 / Prism fan**: the fan is drawn for a beam going right (red upward, green straight ahead, blue downward) with `spin: 'left'`; `spin: 'right'` is its horizontal mirror image. Reason: the prism's spin is relative to the beam's direction, only the rotation order of the colors matters, and horizontal symmetry reverses it, which matches the animated flip.
- **2026-10-31 / Visual additions**: a `--prism-floor` disc under the sectors of sources and filters, and a thin `--prism-metal` outline on the disc of unlit targets. Reason: without a background, an empty sector (absent primary) disappears instead of reading as an empty slot; the target outline echoes that of sources and filters, following the use of `--prism-metal` defined in the palette ("element outlines", `style-guide.md`).
- **2026-10-31 / Victory pulse**: each target grows to 1.15 times its size then returns, in 320ms, `ease-in-out`, in reading order. Reason: "Animations" sets the gap between two targets (80ms) but neither the shape nor the duration of the pulse; the duration matches that of the halo intensification and of Tilt's victory.
- **2026-10-31 / Start of victory**: the victory animation starts when the beams of the winning move are drawn, at the end of the toggle (150ms); the save is written as soon as the move is played, without waiting. Reason: the intensified halos are those of the winning move, which are only drawn at the end of the toggle; saving right away keeps the progress if the player leaves during the animation.
- **2026-10-31 / Input after solving**: once the level is solved, "Undo" is disabled and any input, including during the toggle of the winning move, finishes the running animations, victory included, which opens the end panel; it has no other effect. Reason: this is the shared rule (an input finishes the running animations) applied to victory, as in Tilt; the input itself no longer has a purpose once the level is solved.
- **2026-10-31 / Target sounds on undo**: an undo that changes what a target receives plays the corresponding sounds (target or sector); restarting a level plays none. Reason: the trigger is the target changing state, whatever the cause, and undo already animates this change; restart resets the board without animating the targets.
- **2026-10-31 / Victory chord**: the chord starts at the beginning of the victory animation, at the same time as the note of the last lit target. Reason: victory starts when the beams of the winning move are drawn (see "Start of victory"), at the same moment as this target lights up; all the notes belong to the same pentatonic scale, so they sound in tune together.

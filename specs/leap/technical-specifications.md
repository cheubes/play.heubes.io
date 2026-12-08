# Technical specifications: Leap

## Rendering

Canvas 2D, at the screen density (`devicePixelRatio`), over the room's `--leap-bg` background:

1. **backdrop gears**: one small `<canvas>` per large gear, drawn once and rotated by the Web Animations API;
2. **decor**: walls, spikes, fixed platforms, springs, exit, rails of the moving platforms; drawn once per room (and on each resize), since it does not change;
3. **scene**: doors, levers, moving platforms, cog, automaton and effects; redrawn on every frame.

The decor and the scene form the part that slides on room change; the backdrop gears stay in place.

Size: `fitCellSize` (`src/games/shell/dom.ts`) with a room of 12 × 12 cells, cells capped at 48px. Logic positions (in units, 240 per cell) are converted to pixels when drawing.

Alternatives rejected:
- **DOM and CSS**: a single moving character would be manageable, but interpolation between ticks, particle effects and drawing tiles in code are simpler and safer at 60 frames per second on a canvas.
- **SVG**: same limits for effects, and nothing to gain on click hit-testing, since the button is tapped anywhere.
- **2D game engine (Phaser...)**: a heavy new dependency for physics made of a few rules, which the pure logic must carry anyway to be tested.

## Game loop

- The logic advances in fixed ticks of 1/60 s (`step`). A `requestAnimationFrame` loop accumulates elapsed time and applies as many ticks as needed, at most four per frame (beyond that, the backlog is dropped).
- Presses are recorded between two ticks and passed to the next tick (`pressed`). Several presses between two ticks count as one.
- Rendering interpolates the position of the automaton and of the moving platforms between the previous tick and the current tick, for smooth motion on a 120Hz screen.
- `pause()` stops the loop and forgets the accumulated time; `resume()` restarts it without catching up.
- When `outcome` becomes `complete`, the loop plays the automaton's exit, then calls `complete()` with the `completed` or `perfect` status.

## Code organization

| Module | Role |
|---|---|
| `logic/types.ts` | Types and constants from `game-model.md`. |
| `logic/level-parser.ts` | `parseLevel`: grids, entries, moving platforms. |
| `logic/collision.ts` | Boxes, overlaps, contacts with cells. |
| `logic/leap.ts` | `createState`, `step`. |
| `logic/solver.ts` | Solver and jump window measurement, for tests only. |
| `logic/progress.ts` | Best time and `LeapSave` save. Level statuses through `src/games/shell/unlock.ts`. |
| `levels/levels.ts` | The 20 levels. |
| `render/canvas.ts` | Canvas, density, sizing. |
| `render/draw.ts` | Drawing of the decor and the scene. |
| `render/loop.ts` | Game loop on top of `src/games/shell/loop.ts`, shared with Delta: press read at the next tick, interpolation between two states, end of level. |
| `render/input.ts` | Keyboard and pointer presses, start indicator. |
| `render/effects.ts` | Stretching, dust, fall, cog, room change. |
| `render/sounds.ts` | Sound synthesis. |
| `index.ts` | `GameDefinition`. |

## Controls

- Pointer: a `pointerdown` anywhere in the play area counts as a press. No threshold or gesture: responsiveness comes first.
- Keyboard: `keydown` of `Space`, `Enter` or `ArrowUp`, ignoring repeats (`event.repeat`).
- The start indicator shows the text matching the last input used (pointer or keyboard).
- A press during a fall or room change effect ends the effect (shared rule), then is passed to the next tick: it launches the automaton.

## Animations

The movement of the automaton and of the moving platforms is the simulation: it does not change in reduced motion nor on an input (see "Animations" in `technical-specifications.md`).

| Animation | Normal | Reduced motion |
|---|---|---|
| Stretch on jump, squash on landing | Vertical scale 1.15 on jump, 0.85 on landing, back in 120ms | None |
| Dust | A few particles on landing and on turning around, 250ms | None |
| Fall | The automaton breaks apart into four pieces that fall down, 400ms, then respawn at the entry | The automaton disappears, 400ms wait, then respawn |
| Cog collected | The cog flies toward the automaton with a flash, 200ms | It disappears |
| Door swap | The bars slide, 150ms | Immediate change |
| Room change | The new room slides in to replace the old one, in the direction of the exit, 300ms, `--ease-in-out` | Immediate change |
| Backdrop gears | Slow, continuous rotation of large gears in the background | Fixed gears |
| End of level | The automaton enters the exit arch and fades out in it, 300ms, then `complete()` | Immediate `complete()` |

The 400ms wait after a fall is kept in reduced motion: it marks the fall, without movement.

## Sound

Web Audio synthesis, without files, connected to `context.audio.output()`:

| Sound | Synthesis | Trigger |
|---|---|---|
| Jump | Short rising beep (filtered square, 300 to 600Hz), 80ms | Jump |
| Landing | Mechanical tick (band-pass filtered noise), 30ms, quiet | Landing |
| Turn around | Very brief metallic click, quiet | Turning around against a wall |
| Spring | "Boing": sine wave from 200 to 700Hz with vibrato, 250ms | Spring |
| Lever | Mechanical clack (two clicks 30ms apart) | Lever |
| Cog | Bright chime (two rising notes), 300ms | Cog collected |
| Fall | Descending scrap-metal noise (filtered noise with falling frequency), 350ms | Fall |
| Room exit | Two notes a third apart, 250ms | End of the first room |
| End of level | Opening chord (three notes staggered by 60ms), 900ms | End of level |

## Tests

- Tests of criteria AC-01 to AC-12 in `logic/*.test.ts`, on small rooms built in the tests for AC-01 to AC-10.
- AC-12 runs the solver twice per room (40 rooms): the full test stays under 10 seconds in CI. If that cannot be held, the solver results are recorded in "Implementation decisions" with the measurement, before any change to the constraint.
- The room difficulty criteria ("Implementation decisions") are checked by `logic/levels.difficulty.ts`, outside AC-12 and outside `vitest run`: they explore all the states of each room (up to 3.5 million with a moving platform) and take about a minute. They are run by `npm run test:difficulty`, in CI as well as on every change to the levels.

## Performance

- A simulation tick stays under 0.1ms.
- Drawing a frame stays under 2ms on a recent mid-range phone: the decor is not redrawn on every frame.
- The published module stays under 40 KB compressed.

## New dependencies

None.

## Implementation decisions

- **2026-11-02 / Spring geometry**: the spring is a pass-through surface at the bottom of its cell, at floor level; it triggers as soon as the automaton lands on it, by falling or walking onto it, if its box overlaps the cell. When level with the neighboring floor, the spring wins. Reason: `game-model.md` did not set its height; a spring on the path always bounces, without requiring precision.
- **2026-11-02 / Spring tolerance**: a spring's bounce resets `coyote` to 0. Reason: landing on the spring sets `coyote` to 6, and a press (or a buffered press) in the following ticks replaced the bounce with a normal, lower jump.
- **2026-11-02 / Contact zones**: lever, cog and exit are touched over their whole cell; a contact requires a strict overlap (a shared edge does not count), as for solids and spikes. Reason: only the spike box is set by `game-model.md`.
- **2026-11-02 / Landing**: among the surfaces crossed during a tick, the automaton lands on the highest one. A moving platform is crossed if the bottom of the box, before the tick, was not below its top at the previous tick, and reaches or passes it after the tick, at its position for the current tick. Reason: "at the previous tick" (step 4) must account for the platform's movement during the tick.
- **2026-11-02 / Carrying by a moving platform**: the transmitted movement stops on contact with a solid, without turning around, and, upward, under a ceiling. Reason: only the automaton's run makes it turn around (rule 3).
- **2026-11-02 / Lever touched again during a pending swap**: the two swaps cancel each other out, and nothing is pending anymore. Reason: each contact swaps the doors (rule 8).
- **2026-11-02 / Jump window**: a room's difficulty is measured by its window W, in ticks: the largest width w such that there is a path to the goal where each required press can fall anywhere within a range of w consecutive ticks. It is computed on the full state graph of the room, for the exit and for the exit with the cog; it is infinite if the goal is reached without a press. A level's window is the smallest exit window of its two rooms. Reason: the width of the narrowest window measures the precision required, regardless of the path chosen.
- **2026-11-02 / Difficulty criteria**: every window, cog included, is at least 4 ticks; a level's window is at least 10, 8, 6 then 5 ticks depending on the series, and does not grow from one level to the next within a series; each room requires at least one jump, unless a spring is enough; the fastest exit takes from 2 to 20 seconds, with no minimum for the first room of levels 1, 6, 11 and 16; that first room has an exit window of at least 15 ticks; in series 2 to 4, each room has a mechanic of its series without which the exit is unreachable (pass-through platforms or springs, levers, moving platforms); the cog requires a detour of at least 2 seconds, or has a narrower window than the exit. Reason: "Progression" (`functional-specifications.md`) asks for increasing difficulty, a mechanic that is obvious when introduced and a riskier cog, without measuring them. The minimum, first set to 3 seconds without exception, is lowered to 2: a room is crossed in 1.7 seconds, and 3 seconds forced a full round trip even in the introduction rooms.
- **2026-11-02 / Constants**: no adjustment of the `game-model.md` constants for the design of the 40 rooms.
- **2026-11-02 / Solver state key**: the solver prunes states based on the whole state of the automaton (including `grounded`, `coyote` and `onLever`) and the pending swap, in addition to the fields listed by `game-model.md`. Reason: two states that differ only by these fields do not have the same future; merging them can make a solution be missed.
- **2026-11-02 / Moving platform periods**: the moving platforms of the same room have the same period. Reason: the number of states grows with the least common multiple of the periods; with two periods of 90 and 60 ticks, a single room required 9 seconds of solver time, beyond the AC-12 budget.
- **2026-11-02 / Moving platform rail**: the dotted rail is drawn in `--leap-platform` at 35% opacity, not in `--leap-backdrop`. Reason: in `--leap-backdrop`, it was almost invisible on the background and disappeared over the backdrop gears, of the same color; the platform color ties it to the platform it guides.
- **2026-11-02 / Separate backdrop gears**: the background and the large gears are no longer drawn in the decor canvas, but in one canvas per gear, under the decor, rotated by the Web Animations API. Reason: the continuous rotation required redrawing the decor on every frame, which the spec reserves for the scene; a rotation by the compositor costs nothing in drawing and pauses with the other animations.
- **2026-11-02 / Dust**: the dust particles are in `--leap-wall-edge`. Reason: the style guide did not set their color; the light brass evokes dust raised from the clock's floor.
- **2026-11-02 / Start indicator before any input**: as long as the player has neither tapped nor pressed a key, the indicator assumes touch if the device has a coarse pointer (`pointer: coarse`), the keyboard otherwise. The mouse counts as touch ("Tap to start" / "Touche pour partir"): the spec only defines one text per input type, pointer or keyboard.
- **2026-11-02 / Start indicator pill**: the start indicator sits on a `--leap-bg` pill and is kept inside the room. Reason: under the entry, it falls on the brass of the wall, where `--color-text-muted` was almost unreadable (contrast of about 1.3:1, about 7:1 on the pill); centered under an entry that touches a wall, it overflowed the room.
- **2026-11-02 / Save at the end of the level**: the result is saved as soon as the level is complete, before the exit animation, and a press during it opens the end panel immediately. Reason: leaving during the animation keeps the progress (as in Prism); the press follows the shared rule, an input ends the current animation.

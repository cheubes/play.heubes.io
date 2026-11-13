# Technical specifications: Delta

## Rendering

Canvas 2D. A single `<canvas>` that fills the play area, at the screen density (`devicePixelRatio`), redrawn on every frame. Several hundred units moving at 60 frames per second: a canvas draws them in a single pass, whereas the DOM or SVG would have to modify as many elements on every frame.

Scaling: the 16 × 10 unit map is scaled to fit in the play area with a `--space-4` margin. In portrait (area taller than wide), it is rotated a quarter turn clockwise: the point (x, y) of the map is drawn at (10 - y, x). Numbers and symbols are drawn upright.

Layers, drawn from bottom to top on every frame:

1. `--delta-water` background;
2. channels (channel bed, tide state and arc of the time left);
3. route chevrons;
4. units in transit, with their trail;
5. basins (shape, size rings, number of units), capture ripples;
6. selection: source basin, highlighted neighbors, drag line;
7. keyboard cursor.

Rejected alternatives:
- **SVG or DOM**: each unit would be an element to move on every frame; beyond a few hundred, the layout and rendering cost becomes noticeable on mobile.
- **WebGL or 2D engine (PixiJS...)**: new dependency, unnecessary at the targeted volume; Canvas 2D stays within budget (see "Performance").

## Game loop

- The logic advances in fixed steps of 100ms (`step`). A `requestAnimationFrame` loop accumulates the elapsed time and applies as many ticks as needed, five at most per frame (beyond that, the backlog is dropped, so as not to freeze the display after a slowdown).
- The rendering interpolates the position of the units between the current tick and the next one, for smooth movement at any display refresh rate.
- `pause()` stops the loop and forgets the accumulated time; `resume()` restarts it without catching up.
- Before the first tick, the loop draws the map without advancing: time starts at the player's first order or after 3 seconds of play (excluding pause).
- At the end (`outcome` other than `playing`), the loop plays the victory or defeat animation, then calls `complete()` with the status `completed`, `perfect` or `failed`.

## Code organization

| Module | Role |
|---|---|
| `logic/types.ts` | Types and constants from `game-model.md`. |
| `logic/level-parser.ts` | `parseLevel`: channels, lengths, durations, neighborhoods. |
| `logic/random.ts` | Seeded generator (mulberry32), pure functions on `rng`. |
| `logic/simulation.ts` | `createState`, `setRoute`, `hold`, `step`. |
| `logic/strategy.ts` | `decide`, and `REFERENCE_STRATEGY`, the parameters of the reference strategy. |
| `logic/progress.ts` | Best and `DeltaSave` save. Level statuses through `src/games/shell/unlock.ts`. |
| `levels/levels.ts` | The 20 levels. |
| `render/canvas.ts` | Canvas, density, scaling and rotation, conversion between screen and map. |
| `render/draw.ts` | Drawing of the layers. |
| `render/loop.ts` | Game loop on top of `src/games/shell/loop.ts`: delayed start, orders applied between two ticks, end of level. |
| `render/input.ts` | Pointer and keyboard. |
| `render/effects.ts` | Capture ripples, victory, defeat. |
| `render/sounds.ts` | Sound synthesis. |
| `index.ts` | `GameDefinition`. |

Shared utilities: `fitCellSize` does not apply (no grid); the shared keyboard selection (`src/games/shell/selection.ts`, taken from Prism) drives the cursor, with the basin centers in screen coordinates; the level statuses come from `src/games/shell/unlock.ts`, shared with Leap; the fixed-step loop comes from `src/games/shell/loop.ts`, shared with Leap: the wait before the start is a zero speed factor there.

## Controls

- Touch areas: a disc around each basin, with a radius equal to the larger of the basin's radius and 22px. The maps guarantee that they do not overlap (basins at least 2 map units apart).
- Pointer: a `pointerdown` on a player basin selects it as source. If the pointer moves more than 10px, a line follows it; on `pointerup` over a neighbor, `setRoute`, elsewhere, nothing. Without movement, it is a tap: on the already selected source, `hold`; on a neighbor of the source, `setRoute`; on another player basin, that basin becomes the source; elsewhere, the selection is abandoned.
- Keyboard: the arrows move the cursor from one basin to another (shared selection, in screen coordinates). `Space` or `Enter` on a player basin selects it as source; the arrows then only go through its neighbors; `Space` or `Enter` on a neighbor calls `setRoute`, on the source `hold`. `Backspace` abandons the selection.
- The keyboard cursor is shown only after a first key press, and hidden as soon as the pointer is used. A key that makes the cursor appear only shows it.
- Orders are applied to the current state, between two ticks: they take effect on the next tick.
- The shared rule "an input finishes the running animations" does not cover the simulation (see "Animations" in `technical-specifications.md`): an input only finishes the decorative effects, which never prevent an order.

## Animations

The simulation (units advancing, numbers changing) is not an animation: it changes neither in reduced motion nor on an input.

| Animation | Normal | Reduced motion |
|---|---|---|
| Unit trail | Three previous positions, with decreasing opacity | None |
| Route chevrons | Slow scrolling in the direction of the current | Static chevrons |
| Basin capture | Circular ripple in the color of the new side, 300ms, and color change with a fade | Immediate change |
| Tide | The channel bed fills or empties in 300ms when opening or closing | Immediate change |
| Victory | The player's basins pulse one after the other (80ms apart), then `complete()` | `complete()` immediate |
| Defeat | The player's last glows fade out, 400ms, then `complete()` | `complete()` immediate |

## Sound

Web Audio synthesis, without files, connected to `context.audio.output()`:

| Sound | Synthesis | Trigger |
|---|---|---|
| Selection | Soft tick, 1.2kHz sine wave, 30ms | Basin chosen as source |
| Route set | Short rising glissando (sine wave from 400 to 700Hz), 120ms | `setRoute` |
| Hold | Brief falling note, 100ms | `hold` |
| Basin won | Bell note, 500ms decay, pitch in a pentatonic scale that rises with the number of basins held | Capture by the player |
| Basin lost | Low falling note, 300ms | Capture by the rival of a player basin |
| Tide | Breath of filtered noise, very faint, 400ms | Opening or closing of a tidal channel |
| Victory | Opening chord (three notes offset by 60ms), 900ms | Victory |
| Defeat | Low minor chord fading out, 900ms | Defeat |

The sounds of a capture by the rival of a neutral basin are not played: only changes that concern the player have a sound.

## Tests

- Tests of criteria AC-01 to AC-11 in `logic/*.test.ts`.
- AC-11 simulates, for each level, at most twice 3,000 ticks: the full test stays under 10 seconds in CI.
- The difficulty criteria of the levels ("Implementation decisions") are checked by `logic/levels.difficulty.ts`, outside AC-11 and outside `vitest run`, run by `npm run test:difficulty` as for the other games. It simulates about ten play sessions per level, in less than a second.

## Performance

- A simulation tick stays under 1ms with 14 basins and 300 units in transit.
- Drawing a frame stays under 4ms on a recent mid-range mobile device.
- The published module stays under 40 KB compressed.

## New dependencies

None.

## Implementation decisions

- **2026-11-02 / Crossings per pair of sides**: step 6 of the tick compares, in each channel and for each side, the most advanced unit of that side toward `b` and the most advanced unit of the other side toward `a`. Reason: the rule compared the two leading units of the channel; when both belonged to the player, a rival unit placed behind one of them went through the opposite player unit without canceling out.
- **2026-11-02 / Threat threshold**: a basin is only threatened if at least one opposing unit is in transit toward it. Reason: taken literally, every empty basin was threatened (0 ≥ 0), even with no opponent in transit, and attracted a reinforcement; its neighbors emptied themselves toward the empty basins in the rear.
- **2026-11-02 / Reading of the strategy**: a basin of another side includes neutral ones, in all phases; pursuit only counts the units of its side going toward the target; a relay with no reachable basin of another side leaves the basin on hold. Reason: `game-model.md` only specified neutral basins for the attack, and said nothing about the two other cases.
- **2026-11-02 / Tie draws**: the generator only draws in case of a tie; the choice is the candidate at index `floor(value × n)` among the n tied candidates, in the level's channel order. Reason: `game-model.md` left ties to the generator without setting how it is used; a draw at each decision would consume the generator to no effect.
- **2026-11-02 / Reference strategy play session**: it decides for the player on each tick whose `tick` is a multiple of its reaction, before `step`, from tick 0. Reason: `game-model.md` sets its parameters, not the timing of its decisions.
- **2026-11-02 / Difficulty measures**: T_ref is the victory time of the reference strategy; the margin of a level is the largest reaction R among 5, 10, 20, 40 and 80 ticks such that the reference strategy played with R (and `margin` = 0) wins for R and for all lower values of the list; the crossing share is the share of units emitted by the rival, in the reference play session, that disappear from a channel before their arrival (units canceled on the tick of their emission or of their arrival are not counted). Reason: the margin measures the slowness a player can afford, the constraint a human faces against a rival that reacts within a few seconds; a unit bonus for the rival, which was tried, did not vary monotonically.
- **2026-11-02 / Difficulty criteria**: checked by `logic/levels.difficulty.ts`. The rival's reaction never increases from one level to the next and is 40 in series 1 (level 1 is the example of `game-model.md`), 35 to 25 in series 2, 25 to 20 in series 3, 15 to 10 in series 4; its `margin` is 6, 4, 3 then 2 depending on the series; 3 to 6 basins in series 1, 5 to 9 in series 2, 6 to 10 in series 3, 10 to 14 in series 4, and 14 on level 20; T_ref under 90 seconds for levels 1, 6, 11 and 16, from 20 seconds to 3 minutes for the others; the margin is at least 40 in series 1, 20 in series 2 and 3, 10 in series 4, and does not increase within a series; from series 2 on, the reference strategy played with a reaction of 80 ticks does not win. Reason: "Progression" (`functional-specifications.md`) asks for an increasingly quick rival and larger maps without measuring the difficulty; these criteria make it increase and rule out levels that a distracted player would win.
- **2026-11-02 / Interest criteria**: each level has a neutral basin, and a player who gives no order loses in less than 5 minutes; from level 6 on, the rival starts with at least as many units as the player; on levels 3 to 5, a player basin starts with only neighbors of its own (relay); in series 2 and 4, a level has at least two basin sizes; level 6 introduces sizes: with all basins medium, the reference strategy loses or wins 1.5 times more slowly; on levels 6 to 10, the crossing share reaches 20% (counter-currents); on level 11, the player cannot reach the rival without a tidal channel; on levels 12 to 15, two or more tidal channels, and channels that are always open change the outcome or T_ref by at least 20%; in series 4, at least one tidal channel. Reason: "Progression" requires each mechanic to be required and obvious on the level that introduces it; series 2 introduces two, sizes are made obvious on level 6, counter-currents are guaranteed across the whole series.
- **2026-11-02 / Constants**: no constant of `game-model.md` was adjusted for level design.
- **2026-11-03 / Press on a neighbor of the source**: a `pointerdown` on a player basin that is a neighbor of the selected source does not select it right away; the tap that follows gives the `setRoute` order toward that neighbor. Reason: taken literally, the press made this basin the new source, and an order by tap toward a player basin was impossible.
- **2026-11-03 / Canceled pointer**: a `pointercancel` (system gesture) abandons the order in progress, like a release away from a neighbor. Reason: the spec said nothing about this case.
- **2026-11-03 / Selection highlight**: with a source chosen, everything that is neither its channels nor its neighbors drops to 50% opacity; the drag line starts from the edge of the source. Reason: "highlighted neighbors" did not set the means, and a line starting from the center covered the source's number.
- **2026-11-03 / Save at the end of the level**: the result is recorded as soon as `outcome` changes, before the end animation, and an input during that animation immediately opens the panel. Reason: leaving during the animation keeps the progression, as in Leap and Prism; the input follows the shared rule.
- **2026-11-03 / End animations**: on victory, each player basin pulses for 300ms, in the level's basin order; on defeat, it is the player's basins and units of the previous tick that fade out, since the player has none left on the final tick. Reason: the duration of a pulse and the order were not set, and "the player's last glows" no longer exist at the end.
- **2026-11-03 / "Most held"**: displayed as `k/total`, like the "Basins" counter of the HUD. Reason: the number alone did not say out of how many basins.
- **2026-11-03 / Sounds**: the bell follows the G pentatonic scale starting from G4, one degree per basin held; the victory chord is C-E-G, the defeat chord a low A-C-E; the sound of the last capture overlaps the end chord. Reason: the spec set the shape of the sounds, not their pitches.

# Technical specifications: Slash

## Rendering

Canvas 2D, as in Delta and Leap. Two stacked `<canvas>` elements, at the screen density (`devicePixelRatio`):

1. **decor**: stage floor, pillars, wings; drawn once per level (and on each resize);
2. **scene**: wave marks, attack zones, puppets and their strings, projectiles, hero, aiming line, gauge and effects; redrawn on every frame.

The cooling of the colors during slow motion is a CSS filter (`filter: saturate() hue-rotate()`) applied to both canvases, without redrawing.

Size: `fitCellSize` (`src/games/shell/dom.ts`) with an arena of 12 × 12 cells, cells capped at 48px. Logic positions (240 units per cell) are converted to pixels when drawing.

Alternatives rejected:
- **SVG or DOM**: dozens of moving objects, trails and sparks on every frame; the canvas draws them in one pass.
- **2D game engine (Phaser...)**: a heavy new dependency; the physics fits in a few rules that the pure logic must carry anyway to be tested.

## Game loop

- The logic advances in fixed ticks of 1/60 s of game time (`step`). The `requestAnimationFrame` loop accumulates the elapsed real time, multiplied by 0.2 when `slowed` is true at the last tick, and applies as many ticks as needed, at most four per frame.
- The loop is the one from `src/games/shell/loop.ts` (fixed tick, bounded catch-up, interpolation, speed factor, pause), extracted from Delta and Leap when Slash was built (see "Current shared utilities" in `technical-specifications.md`).
- The inputs (aim in progress, requested dash) are read at the start of each tick.
- Rendering interpolates positions between the previous tick and the current tick.
- `pause()` stops the loop, forgets the accumulated time and abandons an aim in progress, without a dash; `resume()` restarts the loop without catching up.
- When `outcome` becomes `won` or `lost`, the result is saved, the loop plays the end animation, then calls `complete()` with the `completed`, `perfect` or `failed` status.

## Code organization

| Module | Role |
|---|---|
| `logic/types.ts` | Types and constants from `game-model.md`. |
| `logic/level-parser.ts` | `parseLevel`. |
| `logic/geometry.ts` | Integer vectors, sweeping a circle along a segment, sectors. |
| `logic/pathing.ts` | Distance field toward the hero. |
| `logic/enemies.ts` | Behavior of the puppets and the projectiles. |
| `logic/slash.ts` | `createState`, `step`, `previewDash`. |
| `logic/reference.ts` | Reference strategy, for tests only. |
| `logic/progress.ts` | `SlashSave` save and `perfect` status rule, around `getUnlockEntries`. |
| `levels/levels.ts` | The 20 levels. |
| `render/canvas.ts` | Canvas, density, sizing. |
| `render/draw.ts` | Drawing of the decor and the scene. |
| `render/input.ts` | Aiming and dashes with the pointer and the keyboard, start indicator. |
| `render/effects.ts` | Trail, sparks, collapse, puppets coming down, end of level. |
| `render/sounds.ts` | Sound synthesis. |
| `index.ts` | `GameDefinition`. |

Shared utilities: `fitCellSize`, `getUnlockEntries` and the shared loop (`src/games/shell/`).

## Controls

- Pointer: a `pointerdown` anywhere in the play area starts an aim. Beyond 24px of movement, the aimed direction is that of the vector between the starting point and the pointer. On `pointerup`, a dash starts in that direction; without movement beyond 24px, it goes toward the release point (nothing if that point is inside the hero's circle). `pointercancel` abandons the aim without a dash.
- Keyboard: holding an arrow, or two perpendicular arrows, aims in one of the eight directions. The direction follows the held arrows; when all of them are released, a dash starts in the last aimed direction. If the two arrows of a diagonal are released less than 100ms apart, the diagonal is kept. Key repeats (`event.repeat`) are ignored.
- The aim and the aiming line are shown even during the cooldown or the stun; the dash starts as soon as it can (request held for 6 ticks, see `game-model.md`).
- The start indicator follows the last input used, with the same rule as Leap before any input (`pointer: coarse`).

## Animations

The simulation (movements of the hero, the puppets and the projectiles, attack windups) and slow motion are not animations: they do not change in reduced motion nor on an input (see "Animations" in `technical-specifications.md`).

| Animation | Normal | Reduced motion |
|---|---|---|
| Dash trail | Ribbon that fades out in 200ms behind the hero | None |
| String cut | Spark at the cut point, strings falling down, 250ms | None |
| Puppet defeated | The puppet collapses and fades out, 300ms | Immediate disappearance |
| Shield stopping a dash | Burst of sparks on the shield, 200ms | Shield outline thickened for 200ms, without movement |
| Hit taken | 3px shake of the arena, 150ms, and blinking of the hero during their invulnerability | No shake; hero at 50% opacity during their invulnerability |
| Wave arrival | The puppets come down at the end of their strings onto their marks, 300ms | Immediate appearance |
| Slow motion | The colors cool down in 120ms | Immediate change |
| Victory | The curtains part and the stage lights up, 500ms, then `complete()` | Immediate `complete()` |
| Defeat | The hero's light fades out, 400ms, then `complete()` | Immediate `complete()` |

## Sound

Web Audio synthesis, without files, connected to `context.audio.output()`:

| Sound | Synthesis | Trigger |
|---|---|---|
| Aim | Low, continuous breath (low-pass filtered noise), as long as slow motion lasts | Slow motion active |
| Dash | Brief whoosh (high-pass filtered noise, descending sweep), 120ms | Start of a dash |
| String cut | String pluck (Karplus-Strong synthesis), pitch rising with each string cut in the same dash | Puppet or colossus string cut |
| Shield | Metallic clang (inharmonic sine waves, 300ms decay) | Dash stopped by a shield |
| Windup | Discreet wooden creak, 150ms | Start of a windup |
| Hit taken | Low, dull note, 250ms | Heart lost |
| New wave | Three knocks of a theater staff (filtered noise, 60ms, 250ms apart) | Announcement of a wave |
| Victory | Opening chord (three notes staggered by 60ms), 900ms | Victory |
| Defeat | Low minor chord that fades out, 900ms | Defeat |

## Tests

- Tests of criteria AC-01 to AC-12 in `logic/*.test.ts`, on small arenas built in the tests for AC-01 to AC-10.
- AC-12 simulates, for each level, at most 10,800 ticks with the reference strategy and 3,600 without dashes: the full test stays under 10 seconds in CI. The reference strategy is the most expensive item (about forty dashes simulated at each tick where it can dash); if the budget is not held, the measurement is recorded in "Implementation decisions" before any change.
- The difficulty and interest criteria of the levels ("Implementation decisions") are checked by `logic/levels.difficulty.ts`, outside AC-12 and outside `vitest run`, run by `npm run test:difficulty` as for the other games: it simulates about 25 play sessions per level, in about fifteen seconds.

## Performance

- A simulation tick stays under 0.5ms with 8 puppets and 20 projectiles.
- Drawing a frame stays under 3ms on a recent mid-range phone.
- The published module stays under 40 KB compressed.

## New dependencies

None.

## Implementation decisions

- **2026-11-04 / Level difficulty**: measured with the reference strategy. It wins in less than 60 s in levels 1, 6, 11 and 16, between 20 s and 2 min 30 s in the others, and finishes with at least 2 hearts. The reaction margin is the largest value R among 5, 10, 15, 20, 30 and 40 such that the strategy, which only decides one tick out of R, wins for R and for every smaller value, in each of the four phases (decisions offset by 0, R/4, R/2 and 3R/4 ticks): at least 30 in series 1, 15 in series 2, 10 in series 3 and 5 in series 4, without growing from one level to the next within a series. From series 2 on, it wins in none of the four phases with R = 40. The number of dashes is recorded, without a threshold. Reason: "Progression" (`functional-specifications.md`) asks for rising difficulty without measuring it; the reaction margin approximates the reaction time a level leaves the player. A single phase depends too much on the luck of the slicing: the same value of R won or lost depending on the starting tick.
- **2026-11-04 / Level interest**: in series 1, from level 2 on, at least one dash of the reference strategy cuts 2 or more puppets, and from level 3 on the arena has pillars; in levels 1, 6, 11 and 16, the first wave contains only the introduced type, at most 3 (2 for the colossus); in series 2, replacing the shield bearers with simple puppets lowers the strategy's winning time by at least 20%; in series 3, at least 3 projectiles are fired during its play session; from level 17 on, all four types are present, and the last wave of level 20 contains them all; the total number of puppets does not decrease from one level to the next within a series. Reason: these criteria rule out decorative mechanics, such as a shield that is never hit or a thrower that has no time to fire.
- **2026-11-04 / Reading of the reference strategy**: the directions toward a puppet's back and sides aim at the point at its radius in those directions; "excluding puppets cut" means the score without the puppets-cut term; an end point is also dangerous on the line of a thrower winding up; a strike or a projectile "would reach the hero within the next 20 ticks" if the hero, standing still, is in the sector of a windup that ends within that delay, or on the path a projectile travels within that delay; `previewDash` simulates a single dash, against the puppets at their current position. Reason: `game-model.md` does not specify these points, and these are the simplest readings that keep the strategy deterministic.
- **2026-11-04 / Flank bonus and approach of throwers**: the strategy counts +5 per shield bearer it could take from behind on the next dash, and the approach of throwers looks two dashes ahead. Reason: without the bonus, it waited indefinitely in front of shield bearers turned toward it, no dash having a positive score; with only one dash ahead, it stayed stuck in the inner corner of an L-shaped pillar, each dash first taking it away from the thrower. The bonus requires that a real `previewDash` cuts the bearer: without this condition, it circled endlessly around a bearer pressed against the corner of a pillar.
- **2026-11-04 / Puppet movement**: a puppet only re-centers on its cell if it is more than 24 units away from it; it waits when all the useful neighboring cells are occupied; it only gives way to the hero and to puppets closer to the hero, and places itself on their contact circle if it is stopped dead; if re-centering is blocked, it goes straight toward the next cell (see step 5 in `game-model.md`). Reason: the reference play sessions jammed groups of puppets. A re-centering of a few units pushed them into each other between two pillars; going around by the tangent ran into the obstacle because of rounding, then oscillated with the re-centering; a colossus, without margin between two pillars, could no longer re-center; three shield bearers against an edge blocked each other. Letting the leading puppet through allows brief overlaps, but guarantees that a crowd always moves forward.
- **2026-11-04 / Constants**: no constant of `game-model.md` was adjusted for the levels. Reason: the criteria were met by tuning the waves and the arenas.
- **2026-11-04 / AC-12 budget**: the 20 reference play sessions take about 2 s, and the full test less than 3 s; the difficulty test, about 16 s. Reason: measurement made when the levels were created, on the development machine.
- **2026-11-04 / Room for the curtains**: the curtains form a `--space-3` band around the arena, taken from the `--space-4` margin that `fitCellSize` keeps around it; the two canvases cover the arena and this band. Reason: in landscape on a 360 × 640 px phone, the play area is 304px high, giving cells of just 22px (AC-17); curtains taken from the arena would push them below this minimum.
- **2026-11-04 / Slow-motion filter**: `saturate(0.5) hue-rotate(-20deg)`, with a 120ms transition (none in reduced motion). Reason: "Rendering" sets the form of the filter without its values; seen while aiming, these clearly cool down the scene without hindering the reading of the silhouettes.
- **2026-11-04 / Aiming line before the threshold**: as long as the pointer has not moved by more than 24px, the aiming line aims at the point under the pointer, where the dash would go if released; nothing if that point is inside the hero's circle. Reason: "Controls" sets the dash direction on release, not what the line shows before the threshold.
- **2026-11-04 / Announcement of the first wave**: "Wave 1 of <total>." is announced at the start of the level, the following ones as soon as the logic announces them, one second before their marks. Reason: the first wave is announced from the start (step 8 of `game-model.md`).
- **2026-11-04 / Agreement of announcements**: "Hit! <k> hearts left." agrees with the number of hearts ("Hit! 1 heart left.", "Touché ! Il te reste 1 cœur."), according to the language's plural rules. Reason: "Accessibility" (`functional-specifications.md`) only gives the plural form; Fold and Prism make their announcements agree in the same way.
- **2026-11-04 / Input during effects**: a gesture (start of an aim or a dash) ends the current effects, shake included, before being processed. Reason: this is the shared rule ("An input received during an animation finishes it immediately", `technical-specifications.md`); the simulation, for its part, is not affected.
- **2026-11-04 / Hero blinking**: during their invulnerability, the hero alternates every 5 ticks between full opacity and 25%. Reason: "Animations" asks for a blink without setting its rhythm; it follows the simulation ticks, so it freezes during pause and slows down with slow motion, like the invulnerability it shows.
- **2026-11-04 / Time format**: `m:ss.t` (tenths), for the time of the end panel as for the best time, from `tick` (ticks of 1/60 s, slow motion included at its slowed speed). Reason: "Statistics and results" does not set the format; levels last from 13 s to 1 min 20 s, and tenths separate best times that seconds would merge. It is Leap's format, which has the same tick.
- **2026-11-04 / End animations**: on victory, the curtains draw back outward over 70% of their width, uncovering the floor beneath them, and a `--slash-hero` light (`lighter` mode, up to 18%) lights up the arena; on defeat, the hero and their halo fade out. The result is saved as soon as the level ends, before the animation; a gesture during the animation ends it and opens the panel. Reason: "Animations" describes these gestures without their form; the curtains fit in a 12px band, they can only draw back. Leaving during the animation keeps the progress, as in Delta and Leap.
- **2026-11-04 / Sound synthesis**: the cut strings climb the major pentatonic scale from A3 (220 Hz), one degree per string cut in the same dash; the shield clang mixes four sine waves with ratios 1, 2.32, 4.25 and 6.63 from 520 Hz; the aiming breath is a low-pass noise at 300 Hz, which rises and fades out in 80ms; the three staff knocks also sound at the start of the level, with the announcement of the first wave; at most one windup creak per tick. Reason: "Sound" sets the nature of each synthesis, not its pitches; the pentatonic scale keeps strings cut in quick succession consonant, like Delta's bells.

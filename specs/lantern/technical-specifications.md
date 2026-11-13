# Technical specifications: Lantern

## Rendering

Canvas 2D. Three stacked `<canvas>` elements, at the screen density (`devicePixelRatio`):

1. **room**: floor, walls, braziers, plates, doors, drawn in full light; redrawn on each room change or change of fixed state (door opened, brazier lit, plate pressed, ghost wall revealed);
2. **scene**: items, crates, shadows, explorer; redrawn on every frame;
3. **darkness**: a `--lantern-dark` veil over the whole room, pierced (`globalCompositeOperation: 'destination-out'`) by a radial gradient around each cell lit according to `litCells`, then the "memory" drawing of the dark cells (`--lantern-memory` outlines) and the shadows' eyes; redrawn on every frame.

A fourth `<canvas>`, next to the board, draws the map and the items in hand.

The displayed light follows `litCells` exactly (cell by cell), softened by the gradients: what the player sees lit is what the logic considers lit.

Size: the interior room is 8 × 8 cells, and its border is drawn on a quarter of a cell. The board therefore measures 8.5 × 8.5 cells. The cell size follows the `fitCellSize` formula (`src/games/shell/dom.ts`), applied in `render/canvas.ts` to the play area minus the map and items strip (72px below the room in portrait, to its right in landscape), cells capped at 64px.

Alternatives rejected:
- **SVG or DOM**: darkness pierced by gradients on every frame, and moving shadows, are natural on a canvas and costly in SVG (masks recomputed).
- **WebGL (shader lighting)**: prettier, but a new technical layer for cell-by-cell lighting that Canvas 2D renders very well.

## Game loop

The shared fixed-tick loop (`src/games/shell/loop.ts`, extracted by Slash): 1/60 s ticks, bounded catch-up, interpolation of positions between two cells, pause without catch-up. Inputs are read at the start of each tick.

## Code organization

| Module | Role |
|---|---|
| `logic/types.ts` | Types and constants of `game-model.md`. |
| `logic/level-parser.ts` | `parseLevel`: rooms, doors, patrols. |
| `logic/light.ts` | `litCells`, lines of sight. |
| `logic/pathing.ts` | Shortest path of the explorer, path of the shadows through the dark cells. |
| `logic/shadows.ts` | Flight, chase, patrol. |
| `logic/lantern.ts` | `createState`, `step`, checkpoints. |
| `logic/solver.ts` | Solver and reference playthrough, for the tests only. |
| `logic/progress.ts` | `LanternSave` save, play sessions in progress, `perfect` status rule, around `getUnlockEntries`. |
| `levels/levels.ts` | The 6 dungeons. |
| `render/canvas.ts` | Canvases, density, sizing, map layout. |
| `render/draw.ts` | Room, scene, darkness, room map. |
| `render/input.ts` | Tap, held drag, keyboard. |
| `render/effects.ts` | Flame, room change, catch, victory. |
| `render/sounds.ts` | Sound synthesis. |
| `index.ts` | `GameDefinition`, "lantern" and "room" actions, resume. |

## Resume

- `getLevels` flags the dungeons present in `inProgress` (see "Game contract" in `technical-specifications.md`).
- `start(levelId)` creates the state from the checkpoint if it exists, otherwise from the dungeon's start.
- `restart()` erases the dungeon's checkpoint and starts over from the start. Confirmation is requested by the host before the call (see "Level resume" in `game-page.md`).
- The checkpoint is written to the save when a dungeon that has none is launched, then each time a room is entered, and erased when the dungeon is completed, before the victory animation.

## Controls

- Pointer: a `pointerdown` then a `pointerup` without a movement of more than 24px sends `goTo` toward the target cell (the shortest path leads there, or stops as close as possible if it is impassable). Beyond 24px, the dominant axis of the drag gives a direction, sent as `hold` as long as the pointer stays down, and replaced if the finger changes direction; on release, `hold` becomes `null`. `pointercancel` is equivalent to a release.
- Keyboard: a pressed arrow sends `hold` in its direction; the last pressed arrow wins; when all are released, `hold` becomes `null`. `Space` veils or relights the lantern; `Backspace` brings back to the room entrance. Key repeats are ignored.
- A cell targeted by touch is marked with a small circle until the explorer reaches it or changes order.
- An input received during a decorative effect (room change, catch veil) ends the effect, then is processed (shared rule).

## Animations

The simulation (movements of the explorer and the shadows, extent of the light) is not an animation: it changes neither in reduced motion nor on an input (see "Animations" in `technical-specifications.md`).

| Animation | Normal | Reduced motion |
|---|---|---|
| Flame | Flicker of the light gradients (±4% of radius), continuous | Fixed light |
| Lantern veiled or relit | The light narrows or opens in 200ms | Immediate change |
| Brazier lit | Burst of the flame and wave of light, 400ms | Immediate change |
| Chasing shadow | The eyes stretch toward the explorer | Fixed eyes, larger |
| Catch | Black veil closing in, 400ms, then reappearance at the entrance | Immediate black 300ms, then reappearance |
| Room change | The new room slides in the direction of the door, 300ms, `--ease-in-out` | Immediate change |
| Victory | The great brazier blazes up and the light floods the room, 800ms, then `complete()` | Immediate `complete()` |

## Sound

Web Audio synthesis, without files, connected to `context.audio.output()`:

| Sound | Synthesis | Trigger |
|---|---|---|
| Footstep | Very brief rub (filtered noise), quiet, once per cell | Explorer step |
| Flame | Very faint continuous breath (filtered pink noise), which follows the state of the lantern | Lantern lit |
| Veil | Metallic click | Lantern veiled or relit |
| Brazier | Blaze (noise that rises then crackles), 600ms | Brazier lit |
| Item | Jingle, lower for a key, chime for a shard | Item picked up |
| Door | Creak and click; heavier for the great door | Door opened |
| Crate | Stone scrape, 200ms | Crate pushed |
| Chasing shadow | Low murmur (modulated filtered noise), louder as it gets closer | Shadow chasing |
| Catch | Descending rush, 400ms | Catch |
| Low oil | Two low notes, once | Oil dropping below 20 |
| Victory | Chord that opens and crackling, 1.5 s | Great brazier lit |

## Tests

- Tests of criteria AC-01 to AC-11 in `logic/*.test.ts`, on small dungeons built in the tests for AC-01 to AC-09.
- AC-11 explores the states of each dungeon without the shadows, then plays the reference playthrough: the full test stays under 10 seconds in CI. The size of the exploration depends mostly on the crates; if the budget is not held, the measurement is recorded in "Implementation decisions" before any change of the constraints.
- The difficulty criteria of the dungeons ("Implementation decisions") are checked by `logic/levels.difficulty.ts`, outside AC-11 and outside `vitest run`, run by `npm run test:difficulty` as for the other games.

## Performance

- A simulation tick stays under 0.5ms, `litCells` included (at most about ten sources over 64 cells).
- Drawing a frame stays under 4ms on a recent mid-range mobile: the room layer is not redrawn on every frame.
- The published module stays under 50 KB compressed.

## New dependencies

None.

## Implementation decisions

- **2026-11-04 / Shadow with no refuge**: a shadow whose cell becomes lit and that has no neighboring cell to flee to (dark, or not strongly lit for a dense shadow) dissipates until the next entry into the room. Reason: it is the only reading that holds rule 6 (a shadow is never on a lit cell) when the light corners it; it also makes it possible to drive a dense shadow away at the back of a dead end with the long wick.
- **2026-11-04 / Room of a sealed door**: it is the first room in `between`; its braziers (great brazier excluded) or its plates open the door, from both sides. Reason: "Doors" (`game-model.md`) speaks of "its room" without saying which of the two.
- **2026-11-04 / Entering a room**: the explorer arrives on the interior cell in front of the door, in a 12-tick step from the door; if a crate occupies that cell, the door cannot be passed, just as a crate pushed in front of a door blocks it from the other side. An item on the entrance cell is picked up before the checkpoint is recorded. Reason: the border is only drawn on a quarter of a cell ("Rendering"), the explorer cannot stand on it.
- **2026-11-04 / Crates**: a crate can be pushed onto a floor, a plate or a revealed ghost wall, with no crate, shadow or item not yet picked up. Reason: rule 3 says "free floor" without defining it; an item under a crate would be hidden and lost.
- **2026-11-04 / Revealed ghost wall**: it becomes a floor for the explorer, the crates and the shadows, and lets the light through. It is revealed when the lantern is veiled or empty. Reason: rule 11 only mentions the veiled lantern, but an empty lantern gives no more light; the passage is seen "in the dark".
- **2026-11-04 / Flask and empty lantern**: a flask picked up relights an empty lantern (`out`). Reason: the lantern went out by itself; without this, the player would have to remember to relight it after each flask found in the dark.
- **2026-11-04 / Great key**: it is not consumed by the great brazier's door and stays in hand. Reason: rule 10 only consumes the small key.
- **2026-11-04 / Brazier at the end of a path**: an unlit brazier is accepted as the last step of a `goTo`: tapping a brazier leads the explorer there and lights it. Reason: without this, tapping a brazier stopped the explorer next to it without lighting it, and on mobile one still had to drag toward it; a lit brazier stays impassable and the explorer stops as close as possible.
- **2026-11-04 / Shadows off their patrol**: a shadow that has chased rejoins its patrol through the dark cells, toward the patrol cell it was heading for, at patrol speed; it keeps the index of that cell, since a patrol can pass twice through the same cell. A flight is an 18-tick step, triggered even in the middle of another step. Reason: "How a tick runs" does not say how a shadow gets back to its patrol, nor the duration of a flight.
- **2026-11-04 / Fields added to the state**: `burn` (ticks with the lantern lit since the last oil consumed, reset to 0 at the checkpoint) and `duration` in `Movement` (12, 18 or 30, for the rendering interpolation). Reason: consuming oil on the global `tick` would make consumption depend on the moment the lantern is relit.
- **2026-11-04 / Checkpoint counters**: the checkpoint keeps `caught` and `runTicks` as they were on entering the room; a catch or a return to the entrance keeps them in the current state, not in the checkpoint. Resuming a dungeon later therefore starts again from the time and catches at the room entry. Reason: the checkpoint is recorded at the entrance of each room and nowhere else ("Persisted data"); to be revisited at step 6 if the lost time is a problem.
- **2026-11-05 / Solver and dense shadows**: the solver counts dense shadows as fixed obstacles as long as the explorer does not have the long wick, then ignores them. Reason: by always ignoring them ("without the shadows"), the solver found paths that went through them without the wick, and the reference playthrough failed on a valid dungeon.
- **2026-11-05 / Braziers and ghost walls in the solver**: the solver lights a brazier and reveals a ghost wall as soon as the explorer passes next to it, instead of making it a choice; the path and the reference playthrough contain these moves against the braziers, and the lantern is veiled for one step for each reveal. Reason: without shadows or oil, these actions only open passages; exploring them as choices multiplied the states without changing anything about reachability.
- **2026-11-05 / Refills for the oil constraint**: a brazier lit while walking along the shortest path counts as a refill. Reason: without this, the shortest path never lights an optional brazier, and only the flasks counted.
- **2026-11-05 / Reduced solver state**: the state key ignores the shards, the flasks of rooms without crates and the braziers that seal no door; a shard is reached when the explorer is on its cell. Reason: they change no movement; the crates remain the factor that sets the computation time.
- **2026-11-05 / Difficulty criteria**: measured by the solver and the reference playthrough, checked by `logic/levels.difficulty.ts`. Per dungeon (1 to 6), the shortest path counts 80 to 140, 120 to 200, 140 to 240, 160 to 260, 180 to 280 and 250 to 400 steps; the longest stretch without a refill, at most 60, 100, 120, then 120 to 180, at most 160, then 120 to 190; the normal shadows of the rooms crossed, 4 to 8, 6 to 10, 6 to 12, 8 to 14, 8 to 14 and 14 to 20; the dense shadows, none up to dungeon 4, then 3 to 6 and 2 to 5. The shortest path and the number of shadows do not decrease from one dungeon to the next; each shard is at least 3 steps from the path in its room (a detour of at least 6 steps); the exploration of a dungeon stays under 80,000 states. Reason: "Progression" (`functional-specifications.md`) asks for a rising difficulty without measuring it; the stretch without a refill in dungeon 4 is long on purpose, so that veiling the lantern is useful.
- **2026-11-05 / Dungeon measurements**: shortest path, stretch without a refill, normal shadows, dense shadows and explored states: `first-light` 82, 27, 8, 0, 375; `iron-keys` 132, 75, 8, 0, 11,646; `stone-and-plates` 140, 96, 10, 0, 35,635; `veiled-paths` 160, 160, 13, 0, 7,394; `long-wick` 183, 101, 14, 6, 1,232; `deep-crypt` 252, 136, 17, 3, 38,688. Reason: recorded when the dungeons were created, to track their adjustments.
- **2026-11-05 / Deviations from the dungeon plans**: `iron-keys`: room D, with key 3, a shard and the access to the closet, is an optional annex, keys 2 and 4 being in C; `stone-and-plates` has 7 rooms, the B-C door opens with a plate held by the explorer and the braziers seal the D-F door; `long-wick` has 10 rooms (two dark corridors between D and F) and no dense shadow in E; `deep-crypt` places the great key in E, on the cell in front of the exit door, sealed by the braziers of E, and H takes up the crate puzzle of `stone-and-plates`, transposed. Reason: each original plan left a dead end (a key used on the wrong door, a crate room left with a stuck crate, room H reached without the great key) or missed the length and stretch criteria.
- **2026-11-05 / One-way doors**: a crate room where a push can get a crate stuck is entered through a door sealed by a plate that only the explorer can hold, in the previous room: from the other side, the door stays closed. Reason: leaving the room with a stuck crate would record elsewhere a checkpoint with no way out; with a one-way entrance, the player stays in the room and goes back to its entrance.
- **2026-11-05 / Constants**: no constant of `game-model.md` was adjusted. Reason: the criteria were met by tuning the rooms.
- **2026-11-05 / AC-11 budget**: the full test takes about 3 s; the solver, at most 1.3 s, for `deep-crypt`. Reason: measurement taken when the dungeons were created, on the development machine.
- **2026-11-06 / Ghost wall runes**: a hidden ghost wall shows its `--lantern-rune` runes as soon as its cell is dark, lantern lit or not. Reason: this is what the game's style guide says ("in the dark, runes glow on it"); "nearby ghost walls show their runes" (`functional-specifications.md`) is the particular case of the veiled lantern.
- **2026-11-06 / Memory drawing**: in the dark, each cell keeps a shape specific to its type: floor as a very faint outline, wall as a dimmed solid block, revealed ghost wall as rubble, brazier as a basin with its ashes, plate as a square (doubled when pressed), crate as a crossed square, items as silhouettes, door with its lock or its seal; the explorer in the dark is drawn as a `--lantern-hero` outline. Reason: AC-15 requires everything to stay readable in the dark, in grayscale, without color.
- **2026-11-06 / Light gradients**: around each lit cell, the darkness is pierced by a radial gradient of 0.8 cell, solid up to 0.6 cell. Reason: neighboring lit cells blend without leaving dark corners, and the light spills a third of a cell over the darkness and over the room border, without lighting one more cell.
- **2026-11-06 / Size of the border symbols**: door locks and seals have a radius of up to 0.2 cell and spill over from the quarter-cell border into the room; the great brazier and its pedestal cover 1.6 cells. Reason: with 32px cells (landscape on a 360 × 640 phone), a symbol kept within the border had a radius of only 3px.
- **2026-11-06 / Explorer silhouette**: a round cloak whose hood points backward, the dark face toward the front, and the lantern in his right hand. Reason: a disc with a dark dot read as an eye; the point of the hood gives the direction of the gaze.
- **2026-11-06 / Map strip**: the map fits in a square as wide as the strip, a visited room takes up 62% of its space there; the keys and the wick in hand line up next to the map in portrait, in two columns below it in landscape. Reason: "Layout" (`functional-specifications.md`) places the map and the items in the strip without setting their arrangement.
- **2026-11-06 / Measured sizes**: 64px cells on a 1280 × 720 screen, 38px in portrait and 32px in landscape on a 360 × 640 phone, room and strip entirely within the play area. Reason: AC-16 check when the rendering was created.
- **2026-11-06 / Drag direction**: the direction is read from the movement since the last point where it was read, every 24px. Reason: measured from the start of the gesture, a finger that had dragged far to the right had to come back as far before it could turn down.
- **2026-11-06 / Held direction**: as long as an arrow or a drag is held, its direction is sent as `hold` at each tick, and `hold: null` only once on release; pause releases everything. Reason: after a catch or a return to the entrance, the order is cleared, and the explorer must set off again if the player is still holding the direction.
- **2026-11-06 / Target cell**: the small circle marks the last cell of the path being followed, which can differ from the tapped cell when the latter is unreachable. Reason: it shows where the explorer will actually stop.
- **2026-11-06 / Lantern gauge**: below 20 oil, it is the flame of the lantern held by the explorer that blinks (500ms on, 500ms off), also in reduced motion. Reason: the HUD has no gauge, only the number; the blinking carries information, it is not decorative.
- **2026-11-06 / Veil and relight**: the lantern's light closes in on the explorer's cell, or opens out from it, cell by cell, in 200ms; the braziers' light does not move. Reason: "the light narrows"; the displayed light stays made of the cells of `litCells`.
- **2026-11-06 / Brazier and catch effects**: a lit brazier sends out a `--lantern-flame` wave up to 2.5 cells and a flame that falls back from 1.8 times its size; the catch closes the darkness in a circle on the cell where the explorer was caught. The simulation continues during these effects. Reason: "Animations" does not set their shape; stopping the simulation would make the game differ in reduced motion.
- **2026-11-06 / Flicker**: the light range varies by ±4% through the sum of two sine waves with periods of about 0.6 s and 0.2 s. Reason: an irregular flicker, without randomness.
- **2026-11-06 / Room number in announcements**: "Room <n> of <total>" numbers the rooms in the order of `levels.ts`, and is also announced on entering the first room. Reason: "Accessibility" does not set the numbering; the file order is stable from one play session to the next.
- **2026-11-06 / Action shortcuts**: the actions declare `' '` and `Backspace`; the HUD shows them by name, "Space" / "Espace" and "Backspace" / "Retour arrière" (shared texts `game.keys.*`), and `aria-keyshortcuts` names the space bar "Space". Reason: `formatShortcut` displayed the value `' '` as is.
- **2026-11-06 / Pushed crates**: a pushed crate changes cell without sliding. Reason: "Animations" plans no animation for it; to be revisited at step 8 if the jump is a problem.
- **2026-11-09 / Writing the checkpoint**: it is written when a dungeon is launched, each time a room is entered, but not on restart, which erases it: it comes back on entering another room. Reason: AC-10 wants a started dungeon flagged as in progress, and no longer in progress once restarted; right after a restart there is nothing to lose, so nothing to confirm.
- **2026-11-09 / Stored form of the checkpoint**: the sets (`taken`, `opened`, `lit`, `revealed`, `visited`) are stored as arrays. On reading, a checkpoint is rejected if a field is unreadable, if an identifier no longer exists in the dungeon, if the number of crates in a room has changed, if the explorer or a crate is no longer on a floor, or if the oil and the lantern state contradict each other. Reason: JSON does not preserve `Set`s, and "Persisted data" asks to erase an inconsistent checkpoint without giving the criteria.
- **2026-11-09 / Counters on resume**: the "Checkpoint counters" decision stays as is: leaving then resuming forgets the time and catches elapsed since entering the room. Reason: the gap is bounded to one room, and writing the checkpoint on each catch would go beyond the "each time a room is entered" rule.
- **2026-11-09 / Dungeon result**: the time is displayed as `m:ss`; the panel is `perfect` when this play session found the three shards, the selector when at least one play session found them; the plural message also applies to 3 shards still hidden, since a dungeon can be completed without any. Reason: the dungeons last several minutes and have no best time, tenths add nothing; "n is 1 or 2" missed the case with no shard, corrected in `functional-specifications.md`.
- **2026-11-09 / Victory animation**: the light spreads from the great brazier until it covers the room in 800ms, and its flame grows 2.2 times; an input ends it and opens the panel. The result is saved before the animation. Reason: "Animations" describes the gesture without its shape; leaving during the animation keeps the progression, as in Slash.
- **2026-11-09 / Very short press**: an arrow pressed then released between two ticks counts as one step. Reason: the release cleared the press before it was read, which lost the input when the browser lagged.
- **2026-11-09 / Sound triggers**: "Door" plays when a key opens a door and when a seal opens, including a plate that sinks in; "Veil" does not play when the lantern goes out for lack of oil; the great brazier only plays "Victory", not "Brazier"; going back to a room entrance plays neither footstep nor crate. Reason: "Sound" names the triggers without these edge cases; the silence of the empty lantern leaves the only alert to "Low oil".
- **2026-11-09 / Murmur volume**: it follows the straight-line distance of the nearest chasing shadow, from 10% at 7 cells to 100% on the explorer's cell. Reason: "louder as it gets closer" does not set the law; the chase distance is counted as a path, but it is the perceived proximity that matters to the ear.
- **2026-11-09 / Continuous sounds**: the flame and the murmur stop at the end of the dungeon and on each new start; during pause, they stay in place, the host suspending the `AudioContext`. Reason: the end-of-level panel does not suspend the audio, only pause does.
- **2026-11-09 / Sound synthesis**: footstep: band-pass noise at 900 Hz, 50ms; click: two square waves at 1850 and 2940 Hz; blaze: noise whose filter rises from 300 to 3200 Hz in 250ms, then 7 crackles; items: two sine waves, 1175 and 1760 Hz (flask, wick), 587 and 880 Hz (small key), 392 and 587 Hz (great key); shard: arpeggio 1319, 1760 and 2637 Hz; sawtooth creak, from 165 to 110 Hz in 260ms, or from 93 to 62 Hz in 420ms for the great door, followed by a click; scrape: band-pass noise at 320 Hz chopped at 34 Hz; murmur: low-pass noise at 240 Hz modulated at 5 Hz; low oil: 196 then 147 Hz; victory: five-note chord from 196 to 587 Hz that opens note by note, and 16 crackles. Reason: "Sound" sets the nature of each synthesis, not its pitches; to be listened to again at step 8.
- **2026-11-09 / Checkpoint oil**: a checkpoint keeps at least 30 oil, and an empty lantern is relit there; the current state does not change, so "Room", a catch or a resume restore that level, not the entry itself. Reason: entering a room with an empty lantern recorded a checkpoint with no oil, where no brazier could be lit anymore, not even the great brazier, since the solver ignores oil; 30 oil covers 75 steps, more than crossing any room.

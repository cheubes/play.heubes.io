# Build plan: Lantern

Nine steps, each one demonstrable before moving on to the next. Game specs: `functional-specifications.md`, `game-model.md`, `technical-specifications.md`, `style-guide.md` in this folder.

Prerequisites: game specs validated, `game/lantern` branch created from `dev`.

## 1. Simulation

**Criterion:** AC-01 to AC-09 covered by tests; `vitest run` passes.

**Status:** done.

**Prompt:**
```
Implement step 1 of specs/lantern/BUILD-PLAN.md: Lantern simulation.

Create src/games/lantern/logic/ (types.ts, level-parser.ts, light.ts, pathing.ts, shadows.ts,
lantern.ts) following specs/lantern/game-model.md ("How a tick runs", "Light") and the
rules of specs/lantern/functional-specifications.md.

Write the tests for AC-01 to AC-09 (names prefixed with the criterion's identifier), on small
dungeons built in the tests. No rendering at this step.

Done when: vitest run passes.
```

## 2. Solver and dungeons

**Criterion:** AC-11 passes for the 6 dungeons, in less than 10 seconds.

**Status:** done.

**Prompt:**
```
Implement step 2 of specs/lantern/BUILD-PLAN.md: Lantern solver and dungeons.

Create src/games/lantern/logic/solver.ts (see "Solver" in specs/lantern/game-model.md) and
src/games/lantern/levels/levels.ts. Design 6 dungeons according to "Progression" in
specs/lantern/functional-specifications.md. First propose to me the plan of each dungeon
(map of the rooms, chain of items and doors, hiding places of the shards) and measurable
difficulty criteria (length of the shortest path, longest stretch without a refill, number
of shadows on the path), and record the ones retained, as well as any adjustment of the constants,
in "Implementation decisions" (specs/lantern/technical-specifications.md).

Write the AC-11 test (all the "Validation constraints" of game-model.md).

Done when: vitest run passes, the AC-11 test takes less than 10 seconds.
```

## 3. Level resume in the shared core

The shared core gains the resume of a level in progress (see "Level resume" in `game-page.md` and "Game contract" in `technical-specifications.md`).

**Criterion:** the other games work as before; a test game that flags a level in progress shows the mark, "Resume" and the restart confirmation.

**Status:** done.

**Prompt:**
```
Implement step 3 of specs/lantern/BUILD-PLAN.md: level resume in the shared core.

In src/games/shell/, src/components/game-ui/ and src/i18n/, add the resume of a level in
progress according to "Level resume" in specs/game-page.md, the inProgress field of LevelEntry
("Game contract" in specs/technical-specifications.md) and the selector mark
("Level selector" in specs/style-guide.md). Check that the other games are not
affected.

Done when: vitest run passes; the other games checked in the browser; the mark,
"Resume" and the confirmation checked with a simulated level in progress.
```

## 4. Rendering and light

**Criterion:** "Play" shows the first room of dungeon 1, lit according to `litCells`; AC-15 and AC-16 checked by hand.

**Status:** done.

**Prompt:**
```
Implement step 4 of specs/lantern/BUILD-PLAN.md: Lantern rendering.

Create src/games/lantern/index.ts (GameDefinition, "lantern" and "room" actions),
render/canvas.ts, render/draw.ts and lantern.css, following "Rendering" and "Game loop" in
specs/lantern/technical-specifications.md and specs/lantern/style-guide.md. Add the
flame and door-open icons to src/icons/ (see "Iconography" in specs/style-guide.md). Create the
minimal content file (src/content/games/lantern.en.md and .fr.md) and a temporary
cover. HUD statistics (oil, shards).

Done when: the /lantern/ page shows a lit and dark room, with the map; AC-15
and AC-16 checked in the browser, with a test room that contains all the elements, in
portrait and in landscape.
```

## 5. Controls and effects

**Criterion:** AC-12 and AC-14 checked by hand, on desktop and on mobile.

**Status:** done.

**Prompt:**
```
Implement step 5 of specs/lantern/BUILD-PLAN.md: Lantern controls and effects.

Create src/games/lantern/render/input.ts and render/effects.ts according to "Controls" and "Animations"
in specs/lantern/technical-specifications.md. Add the announcements of "Accessibility" in
specs/lantern/functional-specifications.md.

Done when: AC-12 and AC-14 checked in the browser, desktop and mobile.
```

## 6. Progression, resume and results

**Criterion:** AC-10 covered by tests; AC-13 and AC-17 checked by hand; the reset also erases the play sessions in progress.

**Status:** done.

**Prompt:**
```
Implement step 6 of specs/lantern/BUILD-PLAN.md: progression, resume and results.

Create src/games/lantern/logic/progress.ts (see "Persisted data" in
specs/lantern/game-model.md) and wire up the resume (see "Resume" in
specs/lantern/technical-specifications.md), getLevels, complete() with the results and
messages of "Statistics and results" (specs/lantern/functional-specifications.md), and
the victory animation. Write the tests for AC-10.

Done when: vitest run passes; AC-13 and AC-17 checked; completing a dungeon unlocks
the next one, including after a reload; the reset clears the selector and
erases the play sessions in progress.
```

## 7. Sound

**Criterion:** each sound triggers at the right moment, respects the "Sound" setting and stops during pause.

**Status:** done.

**Prompt:**
```
Implement step 7 of specs/lantern/BUILD-PLAN.md: Lantern sounds.

Create src/games/lantern/render/sounds.ts according to "Sound" (specs/lantern/technical-specifications.md)
and "Sounds" (style-guide.md), connected to context.audio.output().

Done when: each sound triggers at the right moment; muting the sound mutes them all; no
sound during pause.
```

## 8. Game entry and finishing touches

**Criterion:** all the [manual] criteria checked again on a real phone.

**Status:** done.

**Prompt:**
```
Implement step 8 of specs/lantern/BUILD-PLAN.md: Lantern game entry and finishing touches.

Finalize src/content/games/lantern.en.md and .fr.md ("Texts" in
specs/lantern/functional-specifications.md), the texts of src/games/lantern/i18n/, and the
cover public/covers/lantern.webp ("Cover" in specs/lantern/style-guide.md).

Go over all the [manual] criteria again (AC-12 to AC-17) on desktop and on a phone, play
the 6 dungeons in full while noting the time and the catches, and list for me what remains to
be fixed, including rooms that are too hard, ghost passages that cannot be found and dungeons
outside the 8 to 15 minute range.

Done when: all the acceptance criteria are checked.
```

## 9. Merge into `dev`

Consistency review of all the specs (see "Before each commit" in `CLAUDE.md`), update of "Implementation decisions", addition of Lantern to the credits of "About" if it uses third-party assets (none planned), merge of `game/lantern` into `dev`. The game is published at the next merge of `dev` into `main`.

**Status:** done.

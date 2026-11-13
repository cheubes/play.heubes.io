# Build plan: Slash

Nine steps, each one demonstrable before moving on to the next. Game specs: `functional-specifications.md`, `game-model.md`, `technical-specifications.md`, `style-guide.md` in this folder.

Prerequisites: game specs validated, `game/slash` branch created from `dev`.

## 1. Hero and dash simulation

**Criterion:** AC-01 to AC-04 and AC-08 covered by tests; `vitest run` passes.

**Status:** done.

**Prompt:**
```
Implement step 1 of specs/slash/BUILD-PLAN.md: hero and dash simulation.

Create src/games/slash/logic/ (types.ts, level-parser.ts, geometry.ts, slash.ts) following
specs/slash/game-model.md ("How a tick runs", steps 1 to 4 and 7) and the rules of
specs/slash/functional-specifications.md. The puppets are stationary at this step (step 5
skipped), except in the hit tests, where a strike is placed directly in the state.

Write the tests for AC-01 to AC-04 and AC-08 (names prefixed with the criterion's identifier), on
small arenas built in the tests. No rendering at this step.

Done when: vitest run passes.
```

## 2. Puppets and waves

**Criterion:** AC-05 to AC-07, AC-09 and AC-10 covered by tests; `vitest run` passes.

**Status:** done.

**Prompt:**
```
Implement step 2 of specs/slash/BUILD-PLAN.md: puppets and waves.

Create src/games/slash/logic/pathing.ts and logic/enemies.ts, and complete step (steps 5, 6, 8 and 9)
according to specs/slash/game-model.md.

Write the tests for AC-05 to AC-07, AC-09 and AC-10.

Done when: vitest run passes.
```

## 3. Reference strategy and levels

**Criterion:** AC-12 passes for the 20 levels, in less than 10 seconds.

**Status:** done.

**Prompt:**
```
Implement step 3 of specs/slash/BUILD-PLAN.md: reference strategy and levels.

Create src/games/slash/logic/reference.ts (see "Reference strategy" in
specs/slash/game-model.md) and src/games/slash/levels/levels.ts. Design 20 levels according to
"Progression" in specs/slash/functional-specifications.md. Propose difficulty and interest
criteria to me before designing the levels (for example the remaining hearts and the
number of dashes of the reference strategy, or the smallest gauge with which it
wins), and record the ones chosen, along with any adjustment of the constants, in "Implementation
decisions" (specs/slash/technical-specifications.md).

Write the AC-12 test (all the "Validation constraints" of game-model.md).

Present the list of levels to me (id, puppets per wave, difficulty measurements) before
wrapping up.

Done when: vitest run passes, the AC-12 test takes less than 10 seconds.
```

## 4. Shared loop

Extraction of a shared fixed-tick loop from Delta and Leap (see "Game loop" in `technical-specifications.md` in this folder).

**Criterion:** Delta and Leap play as before; `vitest run` passes.

**Status:** done.

**Prompt:**
```
Implement step 4 of specs/slash/BUILD-PLAN.md: shared loop.

Compare src/games/delta/render/loop.ts and src/games/leap/render/loop.ts, and extract their
common part into src/games/shell/loop.ts: fixed tick, bounded catch-up, interpolation, pause
without catch-up, and a speed factor read on each frame (for Slash's slow motion). Adapt
Delta and Leap. Update specs/technical-specifications.md ("Current shared utilities"),
and the "Code organization" sections of specs/delta/technical-specifications.md and
specs/leap/technical-specifications.md. Propose these spec changes to me before
applying them.

Done when: vitest run passes; Delta and Leap checked in the browser (full play
session, pause, resume).
```

## 5. Rendering

**Criterion:** "Play" starts level 1, the simulation runs and is displayed consistently with the style guide; AC-16 and AC-17 checked by hand.

**Status:** done.

**Prompt:**
```
Implement step 5 of specs/slash/BUILD-PLAN.md: Slash rendering.

Create src/games/slash/index.ts (GameDefinition), render/canvas.ts, render/draw.ts and slash.css,
following "Rendering" and "Game loop" in specs/slash/technical-specifications.md and
specs/slash/style-guide.md, with the shared loop. Create the minimal content file
(src/content/games/slash.en.md and .fr.md) and a temporary cover. HUD statistics
(hearts, wave).

No controls yet: to check, make the reference strategy play behind a
development parameter, removed at the next step.

Done when: the /slash/ page shows a play session unfolding; AC-16 and AC-17 checked
in the browser, with a wave that contains the four puppet types, in portrait and in
landscape.
```

## 6. Controls and effects

**Criterion:** AC-13, AC-14 and AC-15 checked by hand, on desktop and on mobile.

**Status:** done.

**Prompt:**
```
Implement step 6 of specs/slash/BUILD-PLAN.md: Slash controls and effects.

Create src/games/slash/render/input.ts and render/effects.ts according to "Controls" and "Animations"
in specs/slash/technical-specifications.md, with the aiming line, the gauge and the start
indicator. Remove the development parameter from step 5. Add the announcements from
"Accessibility" in specs/slash/functional-specifications.md.

Done when: AC-13, AC-14 and AC-15 checked in the browser, desktop and mobile.
```

## 7. Progression and results

**Criterion:** AC-11 covered by tests; AC-18 checked by hand; progress survives a reload; the reset works.

**Status:** done.

**Prompt:**
```
Implement step 7 of specs/slash/BUILD-PLAN.md: Slash progression and results.

Create src/games/slash/logic/progress.ts around getUnlockEntries (src/games/shell/unlock.ts),
see "Persisted data" in specs/slash/game-model.md. Wire up getLevels, complete() with
the results and messages from "Statistics and results"
(specs/slash/functional-specifications.md), and the victory and defeat animations.
Write the tests for AC-11.

Done when: vitest run passes; AC-18 checked; winning a level unlocks the next one,
including after a reload; a defeat changes nothing; the reset clears the
selector.
```

## 8. Sound and finishing touches

**Criterion:** each sound triggers at the right moment, respects the "Sound" setting and is cut during pause; all the [manual] criteria rechecked on a real phone.

**Status:** done.

**Prompt:**
```
Implement step 8 of specs/slash/BUILD-PLAN.md: Slash sounds and finishing touches.

Create src/games/slash/render/sounds.ts according to "Sound" (specs/slash/technical-specifications.md)
and "Sounds" (style-guide.md), connected to context.audio.output(). Finalize
src/content/games/slash.en.md and .fr.md ("Texts" in
specs/slash/functional-specifications.md), the texts of src/games/slash/i18n/, and the
cover public/covers/slash.webp ("Cover" in specs/slash/style-guide.md).

Go back over all the [manual] criteria (AC-13 to AC-18) on desktop and on a phone, play
the 20 levels, and list for me what remains to be fixed, including levels that are too easy or
too hard.

Done when: each sound triggers at the right moment, none during pause; all the
acceptance criteria are checked.
```

## 9. Merge into `dev`

Consistency review of all the specs (see "Before each commit" in `CLAUDE.md`), update of "Implementation decisions", addition of Slash to the credits of "About" if it uses third-party assets (none planned), merge of `game/slash` into `dev`. The game is published at the next merge of `dev` into `main`.

**Status:** done.

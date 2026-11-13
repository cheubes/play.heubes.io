# Build plan: Delta

Nine steps, each one demonstrable before moving on to the next. Game specs: `functional-specifications.md`, `game-model.md`, `technical-specifications.md`, `style-guide.md` in this folder.

Prerequisites: game specs validated, Fold merged into `dev`, branch `game/delta` created from `dev`.

## 1. Simulation

**Criterion:** AC-01 to AC-07 and AC-09 covered by tests; `vitest run` passes.

**Status:** done.

**Prompt:**
```
Implement step 1 of specs/delta/BUILD-PLAN.md: simulation of Delta.

Create src/games/delta/logic/ (types.ts, level-parser.ts, random.ts, simulation.ts) following
specs/delta/game-model.md ("How a tick runs") and the rules of
specs/delta/functional-specifications.md. The rival does not play yet (decide does not exist):
step 2 of the tick is skipped.

Write the tests of AC-01 to AC-07 and AC-09 (names prefixed with the criterion identifier), on
small maps built in the tests. No rendering at this step.

Done when: vitest run passes.
```

## 2. Rival strategy

**Criterion:** AC-08 covered by tests; `vitest run` passes.

**Status:** done.

**Prompt:**
```
Implement step 2 of specs/delta/BUILD-PLAN.md: rival strategy.

Create src/games/delta/logic/strategy.ts (decide, see "Strategy" in specs/delta/game-model.md)
and wire it into step (step 2 of the tick).

Write the tests of AC-08: one case per phase (threat, reinforcement, pursuit, attack, relay,
hold) and one case of a tie broken by the generator.

Done when: vitest run passes.
```

## 3. Levels and validation

**Criterion:** AC-11 passes for the 20 levels, in less than 10 seconds.

**Status:** done.

**Prompt:**
```
Implement step 3 of specs/delta/BUILD-PLAN.md: levels of Delta.

Create src/games/delta/levels/levels.ts. Design 20 levels according to "Progression" in
specs/delta/functional-specifications.md, using the reference strategy to
measure the difficulty (victory time, margin). Propose difficulty and
interest criteria to me before designing the levels, and record the ones chosen, as well as any adjustment
of the constants, in "Implementation decisions"
(specs/delta/technical-specifications.md).

Write the AC-11 test (all the "Validation constraints" of game-model.md).

Show me the list of levels (id, mechanics, basins, time of the reference
strategy) before wrapping up.

Done when: vitest run passes, the AC-11 test takes less than 10 seconds.
```

## 4. Rendering and game loop

**Criterion:** "Play" starts level 1, the simulation runs and is displayed consistently with the style guide; AC-13, AC-15 and AC-16 checked by hand.

**Status:** done.

**Prompt:**
```
Implement step 4 of specs/delta/BUILD-PLAN.md: rendering and loop of Delta.

Create src/games/delta/index.ts (GameDefinition), render/canvas.ts, render/draw.ts,
render/loop.ts and delta.css, following "Rendering" and "Game loop" in
specs/delta/technical-specifications.md and specs/delta/style-guide.md. Create the minimal
content file (src/content/games/delta.en.md and .fr.md) and a temporary cover.
HUD statistics (time, basins).

No controls yet: to check, have the reference strategy play for the player
behind a development parameter, removed at the next step.

Done when: the /delta/ page shows a play session in progress; AC-13, AC-15 and AC-16
checked in the browser, with a 14-basin map, in portrait and in landscape.
```

## 5. Controls and effects

Delta is the first game after Prism to need keyboard selection: `nextSelection` is extracted from Prism into `src/games/shell/selection.ts` in this step (see "Current shared utilities" in `technical-specifications.md`).

**Criterion:** AC-12 and AC-14 checked by hand, on desktop and on mobile.

**Status:** done.

**Prompt:**
```
Implement step 5 of specs/delta/BUILD-PLAN.md: controls and effects of Delta.

Create src/games/delta/render/input.ts and render/effects.ts according to "Controls" and "Animations"
in specs/delta/technical-specifications.md. Remove the development parameter of
step 4. Add the announcements of "Accessibility" in specs/delta/functional-specifications.md.

Done when: AC-12 and AC-14 checked in the browser, desktop and mobile.
```

## 6. Level failure and progression

The shared core gains a failed end of level (see "End of level" in `game-page.md` and "Game contract" in `technical-specifications.md`), then Delta wires up its progression.

**Criterion:** the other games work as before; AC-10 covered by tests; AC-17 checked by hand; progression survives a reload; the reset works.

**Status:** done.

**Prompt:**
```
Implement step 6 of specs/delta/BUILD-PLAN.md: level failure and progression of Delta.

1. In the shared core (src/games/shell/, src/components/game-ui/, src/i18n/), add the
   'failed' status to LevelResult and the failure panel, according to "End of level" in
   specs/game-page.md and "Panels" in specs/style-guide.md. Check that Tilt, Prism,
   Fold and Leap are not affected.
2. Delta's status logic is the same as Leap's (src/games/leap/logic/progress.ts):
   extract it into src/games/shell/, adapt Leap and its tests, and update
   specs/technical-specifications.md ("Current shared utilities"), specs/leap/game-model.md,
   specs/leap/technical-specifications.md and specs/delta/game-model.md. Propose these
   spec changes to me before applying them. Then create src/games/delta/logic/progress.ts
   (see "Persisted data" in specs/delta/game-model.md), getLevels, complete() with the results and messages of
   "Statistics and results" (specs/delta/functional-specifications.md), victory and
   defeat animations.

Write the tests of AC-10.

Done when: vitest run passes, Leap's tests included; AC-17 checked; winning a level unlocks the next one,
including after a reload; a defeat changes nothing; the reset clears the
selector.
```

## 7. Sound

**Criterion:** each sound plays at the right moment, respects the "Sound" setting and stops during pause.

**Status:** done.

**Prompt:**
```
Implement step 7 of specs/delta/BUILD-PLAN.md: sounds of Delta.

Create src/games/delta/render/sounds.ts according to "Sound" (specs/delta/technical-specifications.md)
and "Sounds" (style-guide.md), connected to context.audio.output().

Done when: each sound plays at the right moment; muting the sound mutes them all; no
sound during pause.
```

## 8. Game entry and finishing touches

**Criterion:** all [manual] criteria rechecked on a real phone.

**Status:** done.

**Prompt:**
```
Implement step 8 of specs/delta/BUILD-PLAN.md: game entry and finishing touches of Delta.

Finalize src/content/games/delta.en.md and .fr.md ("Texts" in
specs/delta/functional-specifications.md), the texts of src/games/delta/i18n/, and the
cover public/covers/delta.webp ("Cover" in specs/delta/style-guide.md).

Go over all the [manual] criteria (AC-12 to AC-17) on desktop and on a phone, play
the 20 levels, and list for me what remains to be fixed, including levels that are too easy or
too hard.

Done when: all acceptance criteria are checked.
```

## 9. Merge into `dev`

Consistency review of all the specs (see "Before each commit" in `CLAUDE.md`), update of "Implementation decisions", addition of Delta to the credits of "About" if it uses third-party assets (none planned), merge of `game/delta` into `dev`. The game is published at the next merge of `dev` into `main`.

**Status:** done.

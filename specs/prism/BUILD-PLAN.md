# Build plan: Prism

Eight steps, each one demonstrable before moving on to the next. Game specs: `functional-specifications.md`, `game-model.md`, `technical-specifications.md`, `style-guide.md` in this folder.

Prerequisites: Tilt merged into `dev` (the games' shared core has been proven by a first game), branch `game/prism` created from `dev`.

## 1. Shared progression and pure logic

Extraction of the progression logic from Tilt into `src/games/shell/` (it now serves two games, see "File structure" in `technical-specifications.md`), then pure logic of Prism.

**Criterion:** Tilt's tests still pass; AC-01 to AC-11 of Prism covered by tests; `vitest run` passes.

**Status:** done.

**Prompt:**
```
Implement step 1 of specs/prism/BUILD-PLAN.md: shared progression and pure logic of Prism.

1. Move the progression logic from src/games/tilt/logic/progress.ts to
   src/games/shell/ (level statuses and best result from { best }, with the par of each
   level), adapt Tilt and its tests, and update specs/tilt/technical-specifications.md
   ("Code organization"). Propose these spec changes to me before applying them.
2. Create src/games/prism/logic/ (types.ts, level-parser.ts, beams.ts, prism.ts) following
   specs/prism/game-model.md and the rules of specs/prism/functional-specifications.md.

Write the tests for AC-01 to AC-11 of Prism (names prefixed with the criterion identifier).
No rendering at this step.

Done when: vitest run passes, Tilt's tests included.
```

## 2. Levels and solver

**Criterion:** AC-12 passes for the 20 levels, in less than 10 seconds.

**Status:** done.

**Prompt:**
```
Implement step 2 of specs/prism/BUILD-PLAN.md: solver and levels of Prism.

Create src/games/prism/logic/solver.ts (see "Solver" in specs/prism/game-model.md) and
src/games/prism/levels/levels.ts. Design 20 levels following "Progression" in
specs/prism/functional-specifications.md. Use the solver to compute the par and to check
that each level has no trivial solution given its place in the series.

Write the AC-12 test (all the "Validation constraints" of game-model.md).

Show me the list of levels (id, mechanics, par) before concluding.

Done when: vitest run passes, the AC-12 test takes less than 10 seconds.
```

## 3. Board and beam rendering

**Criterion:** "Play" shows level 1 with its beams, matching the style guide; AC-16 and AC-17 checked by hand.

**Status:** done.

**Prompt:**
```
Implement step 3 of specs/prism/BUILD-PLAN.md: rendering of Prism.

Create src/games/prism/index.ts (GameDefinition), render/board.ts, render/beams.ts and
prism.css, following "Rendering" in specs/prism/technical-specifications.md and
specs/prism/style-guide.md (palette, game elements, target sectors). Create the minimal
content file (src/content/games/prism.en.md and .fr.md) and a temporary cover.

No controls or animations yet.

Done when: the /prism/ page shows level 1 with its beams; AC-16 and AC-17
checked in the browser, with an 8 × 8 level that uses every element type.
```

## 4. Controls and animations

**Criterion:** AC-13, AC-14 and AC-15 checked by hand, on desktop and on mobile.

**Status:** done.

**Prompt:**
```
Implement step 4 of specs/prism/BUILD-PLAN.md: controls and animations of Prism.

Create src/games/prism/render/input.ts and render/animations.ts following "Controls" and
"Animations" in specs/prism/technical-specifications.md. Declare the "undo" action in the
GameDefinition and handle its state. Add the announcements from "Accessibility" in
specs/prism/functional-specifications.md.

Done when: AC-13, AC-14 and AC-15 checked in the browser, desktop and mobile.
```

## 5. Progression and results

**Criterion:** AC-18 checked by hand; progression survives a reload; reset works.

**Status:** done.

**Prompt:**
```
Implement step 5 of specs/prism/BUILD-PLAN.md: progression and results of Prism.

Wire the shared progression (src/games/shell/): getLevels, HUD statistics, complete()
with the result and the messages of "Statistics and results"
(specs/prism/functional-specifications.md), PrismSave save. Add the victory
animation.

Done when: AC-18 checked; completing a level unlocks the next one, including after
reload; reset sets the selector back to zero.
```

## 6. Sound

**Criterion:** each sound triggers at the right moment, respects the "Sound" setting and stops during pause.

**Status:** done.

**Prompt:**
```
Implement step 6 of specs/prism/BUILD-PLAN.md: sounds of Prism.

Create src/games/prism/render/sounds.ts following "Sound" (specs/prism/technical-specifications.md)
and "Sounds" (style-guide.md), connected to context.audio.output().

Done when: each sound triggers at the right moment; muting the sound mutes them all; no
sound during pause.
```

## 7. Game entry and finishing touches

**Criterion:** all [manual] criteria rechecked on a real phone.

**Status:** done.

**Prompt:**
```
Implement step 7 of specs/prism/BUILD-PLAN.md: game entry and finishing touches of Prism.

Finalize src/content/games/prism.en.md and .fr.md ("Texts" in
specs/prism/functional-specifications.md), the texts of src/games/prism/i18n/, and the
cover public/covers/prism.webp ("Cover" in specs/prism/style-guide.md).

Go over all the [manual] criteria (AC-13 to AC-18) on desktop and on a phone, and
list what remains to be fixed.

Done when: all acceptance criteria are checked.
```

## 8. Merge into `dev`

Consistency review of all the specs (see "Before each commit" in `CLAUDE.md`), update of "Implementation decisions", addition of Prism to the "About" credits if it uses third-party assets (none planned), merge of `game/prism` into `dev`. The game is published with the deployment (step 12 of `BUILD-PLAN.md`).

**Status:** done.

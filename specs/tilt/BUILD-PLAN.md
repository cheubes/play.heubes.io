# Build plan: Tilt

Eight steps, each one demonstrable before moving on to the next. Game specs: `functional-specifications.md`, `game-model.md`, `technical-specifications.md`, `style-guide.md` in this folder.

Prerequisites: steps 1 to 10 of `BUILD-PLAN.md` done (site shared core and game host), branch `game/tilt` created from `dev`.

## 1. Pure logic

Types, level parser, tilt, undo, victory, progression. See "Entities", "Game state", "Transitions" and "Persisted data" in `game-model.md`.

**Criterion:** AC-01 to AC-11 covered by tests, `vitest run` passes.

**Status:** done.

**Prompt:**
```
Implement step 1 of specs/tilt/BUILD-PLAN.md: pure logic of Tilt.

Create src/games/tilt/logic/ (types.ts, level-parser.ts, tilt.ts, progress.ts) following
specs/tilt/game-model.md, and the rules of specs/tilt/functional-specifications.md. Respect
"Logic / rendering separation" in specs/technical-specifications.md: no DOM access,
pure functions, immutable state.

Write the tests for AC-01 to AC-11 (names prefixed with the criterion identifier), with small
levels built in the tests. No rendering at this step.

Done when: vitest run passes.
```

## 2. Levels and solver

Solver, then the 20 levels following the "Progression" curve (`functional-specifications.md`).

**Criterion:** AC-12 passes for the 20 levels, in less than 10 seconds.

**Status:** done.

**Prompt:**
```
Implement step 2 of specs/tilt/BUILD-PLAN.md: solver and levels of Tilt.

Create src/games/tilt/logic/solver.ts (see "Solver" in specs/tilt/game-model.md) and
src/games/tilt/levels/levels.ts. Design 20 levels following "Progression" in
specs/tilt/functional-specifications.md: each series introduces its mechanic with an obvious
level, then ramps up in difficulty. Use the solver to compute the par of each level
and to check that the solution is not trivial given the level's place in the
series.

Write the AC-12 test (all the "Validation constraints" of game-model.md).

Show me the list of levels (id, mechanics, par) before concluding.

Done when: vitest run passes, the AC-12 test takes less than 10 seconds.
```

## 3. Board rendering

Board and blocks in the DOM, without animation, wired to the host contract (`start`, `restart`, `destroy`, `resize`). See "Rendering" in `technical-specifications.md` and "Game elements" in `style-guide.md`.

**Criterion:** "Play" shows level 1 matching the style guide; AC-16 and AC-17 checked by hand.

**Status:** done.

**Prompt:**
```
Implement step 3 of specs/tilt/BUILD-PLAN.md: board rendering of Tilt.

Create src/games/tilt/index.ts (GameDefinition, see "Game contract" in
specs/technical-specifications.md), src/games/tilt/render/board.ts and tilt.css, following
"Rendering" in specs/tilt/technical-specifications.md and specs/tilt/style-guide.md (palette,
game elements, symbols). Create the minimal content file (src/content/games/tilt.en.md
and .fr.md, see "Texts" in functional-specifications.md) and a temporary cover so
that the page exists.

No controls or animations yet.

Done when: the /tilt/ page shows level 1 in game; AC-16 (grayscale) and
AC-17 (8 × 8 on 360 × 640, portrait and landscape) checked in the browser, with an
8 × 8 level.
```

## 4. Controls and animations

Keyboard, swipe, undo, animations and reduced motion. See "Controls" and "Animations" in `technical-specifications.md`.

**Criterion:** AC-13, AC-14 and AC-15 checked by hand, on desktop and on mobile.

**Status:** done.

**Prompt:**
```
Implement step 4 of specs/tilt/BUILD-PLAN.md: controls and animations of Tilt.

Create src/games/tilt/render/input.ts and render/animations.ts following "Controls" and
"Animations" in specs/tilt/technical-specifications.md. Declare the "undo" action in the
GameDefinition (HUD) and handle its enabled or disabled state. Add the announcements described in
"Accessibility" of specs/tilt/functional-specifications.md.

Done when: AC-13, AC-14 and AC-15 checked in the browser, desktop and mobile.
```

## 5. Progression and results

HUD statistics, end of level, save, level selector. See "Progression" and "Statistics and results" in `functional-specifications.md`.

**Criterion:** AC-18 checked by hand; progression survives a page reload; reset works.

**Status:** done.

**Prompt:**
```
Implement step 5 of specs/tilt/BUILD-PLAN.md: progression and results of Tilt.

Wire logic/progress.ts to the host context: getLevels, HUD statistics
(Moves, Par), complete() with the result and the messages of "Statistics and results"
(specs/tilt/functional-specifications.md), TiltSave save (game-model.md, "Persisted
data"). Add the victory animation (technical-specifications.md).

Done when: AC-18 checked; completing a level unlocks the next one in the
selector, including after reload; reset sets the selector back to zero.
```

## 6. Sound

See "Sound" in `technical-specifications.md` and "Sounds" in `style-guide.md`.

**Criterion:** each sound triggers at the right moment, respects the "Sound" setting and stops during pause.

**Status:** done.

**Prompt:**
```
Implement step 6 of specs/tilt/BUILD-PLAN.md: sounds of Tilt.

Create src/games/tilt/render/sounds.ts: Web Audio synthesis of the sounds listed in "Sound"
(specs/tilt/technical-specifications.md), character described in "Sounds" (style-guide.md),
connected to context.audio.output().

Done when: each sound triggers at the right moment; muting the sound in the HUD mutes
them all; no sound during pause.
```

## 7. Game entry and finishing touches

Final texts, cover, review of accessibility and mobile.

**Criterion:** all [manual] criteria rechecked on a real phone; Lighthouse with no regression on the game page.

**Status:** done.

**Prompt:**
```
Implement step 7 of specs/tilt/BUILD-PLAN.md: game entry and finishing touches of Tilt.

Finalize src/content/games/tilt.en.md and .fr.md ("Texts" in
specs/tilt/functional-specifications.md, required sections of specs/game-page.md),
the texts of src/games/tilt/i18n/, and the cover public/covers/tilt.webp ("Cover"
in specs/tilt/style-guide.md, "Cover images" in specs/style-guide.md).

Go over all the [manual] criteria (AC-13 to AC-18) on desktop and on a phone, and
list what remains to be fixed.

Done when: all acceptance criteria are checked.
```

## 8. Merge into `dev`

Consistency review of all the specs (see "Before each commit" in `CLAUDE.md`), update of "Implementation decisions" in `technical-specifications.md`, merge of `game/tilt` into `dev`. The game is published with the deployment (step 12 of `BUILD-PLAN.md`).

**Status:** done.

# Build plan: Fold

Eight steps, each one demonstrable before moving on to the next. Game specs: `functional-specifications.md`, `game-model.md`, `technical-specifications.md`, `style-guide.md` in this folder.

Prerequisites: game specs validated, branch `game/fold` created from `dev`.

## 1. Pure logic

**Criterion:** AC-01 to AC-08 covered by tests; `vitest run` passes.

**Status:** done.

**Prompt:**
```
Implement step 1 of specs/fold/BUILD-PLAN.md: pure logic of Fold.

Create src/games/fold/logic/ (types.ts, level-parser.ts, sheet.ts, fold.ts) following
specs/fold/game-model.md and the rules of specs/fold/functional-specifications.md.

Write the tests of AC-01 to AC-08 (names prefixed with the criterion identifier). AC-08 relies
on the shared progression (src/games/shell/progress.ts). No rendering at this step.

Done when: vitest run passes.
```

## 2. Levels and solver

**Criterion:** AC-09 passes for the 20 levels, in less than 10 seconds.

**Status:** done.

**Prompt:**
```
Implement step 2 of specs/fold/BUILD-PLAN.md: solver and levels of Fold.

Create src/games/fold/logic/solver.ts (see "Solver" in specs/fold/game-model.md) and
src/games/fold/levels/levels.ts. Design 20 levels according to "Progression" in
specs/fold/functional-specifications.md. Use the solver to compute the par and check
that no level has a trivial solution given its place in the series. Propose
non-triviality criteria to me before designing the levels, and record the ones chosen in
"Implementation decisions" (specs/fold/technical-specifications.md).

Write the AC-09 test (all the "Validation constraints" of game-model.md).

Show me the list of levels (id, mechanics, par) before wrapping up.

Done when: vitest run passes, the AC-09 test takes less than 10 seconds.
```

## 3. Rendering of the sheet and the goal card

**Criterion:** "Play" shows level 1, sheet and goal card, consistent with the style guide; AC-13 (except the fold line, which only appears at step 4) and AC-14 checked by hand.

**Status:** done.

**Prompt:**
```
Implement step 3 of specs/fold/BUILD-PLAN.md: rendering of Fold.

Create src/games/fold/index.ts (GameDefinition), render/board.ts and fold.css, following
"Rendering" in specs/fold/technical-specifications.md and specs/fold/style-guide.md (palette,
ink patterns, cut-outs, pins, goal card). Create the minimal content file
(src/content/games/fold.en.md and .fr.md) and a temporary cover.

No controls or animations yet.

Done when: the /fold/ page shows level 1 with its goal card; AC-13 and AC-14
checked in the browser, with a 6 × 6 sheet that uses all four inks, cut-outs
and a pin, in portrait and in landscape.
```

## 4. Controls and animations

**Criterion:** AC-10, AC-11 and AC-12 checked by hand, on desktop and on mobile; the fold line of AC-13 checked in grayscale.

**Status:** done.

**Prompt:**
```
Implement step 4 of specs/fold/BUILD-PLAN.md: controls and animations of Fold.

Create src/games/fold/render/input.ts and render/animations.ts according to "Controls" and
"Animations" in specs/fold/technical-specifications.md (gesture, preview, keyboard fold
line, 3D rotation of the flap). Declare the "undo" action in the GameDefinition and manage its
state. Add the announcements of "Accessibility" in specs/fold/functional-specifications.md.

Done when: AC-10, AC-11 and AC-12 checked in the browser, desktop and mobile, including
a fold that overflows and a fold blocked by a pin.
```

## 5. Progression and results

**Criterion:** AC-15 checked by hand; progression survives a reload; the reset works.

**Status:** done.

**Prompt:**
```
Implement step 5 of specs/fold/BUILD-PLAN.md: progression and results of Fold.

Wire up the shared progression (src/games/shell/progress.ts): getLevels, HUD statistics,
complete() with the result and the messages of "Statistics and results"
(specs/fold/functional-specifications.md), FoldSave save. Add the victory
animation.

Done when: AC-15 checked; completing a level unlocks the next one, including after
a reload; the reset clears the selector.
```

## 6. Sound

**Criterion:** each sound plays at the right moment, respects the "Sound" setting and stops during pause.

**Status:** done.

**Prompt:**
```
Implement step 6 of specs/fold/BUILD-PLAN.md: sounds of Fold.

Create src/games/fold/render/sounds.ts according to "Sound" (specs/fold/technical-specifications.md)
and "Sounds" (style-guide.md), connected to context.audio.output().

Done when: each sound plays at the right moment; muting the sound mutes them all; no
sound during pause.
```

## 7. Game entry and finishing touches

**Criterion:** all [manual] criteria rechecked on a real phone.

**Status:** done.

**Prompt:**
```
Implement step 7 of specs/fold/BUILD-PLAN.md: game entry and finishing touches of Fold.

Finalize src/content/games/fold.en.md and .fr.md ("Texts" in
specs/fold/functional-specifications.md), the texts of src/games/fold/i18n/, and the
cover public/covers/fold.webp ("Cover" in specs/fold/style-guide.md).

Go over all the [manual] criteria (AC-10 to AC-15) on desktop and on a phone, and
list for me what remains to be fixed.

Done when: all acceptance criteria are checked.
```

## 8. Merge into `dev`

Consistency review of all the specs (see "Before each commit" in `CLAUDE.md`), update of "Implementation decisions", addition of Fold to the credits of "About" if it uses third-party assets (none planned), merge of `game/fold` into `dev`. The game is published at the next merge of `dev` into `main`.

**Status:** done.

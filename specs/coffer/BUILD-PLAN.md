# Build plan: Coffer

Eight steps, each demonstrable before moving on to the next. Game specs: `functional-specifications.md`, `game-model.md`, `technical-specifications.md`, `style-guide.md` in this folder.

Prerequisites: game specs validated, `game/coffer` branch created from `dev` after the merge of Lantern, which added the resume of a level in progress to the shared core.

## 1. Pure logic

**Criterion:** AC-01 to AC-06 and AC-08 covered by tests; `vitest run` passes.

**Status:** to do.

**Prompt:**
```
Implement step 1 of specs/coffer/BUILD-PLAN.md: pure logic of Coffer.

Create src/games/coffer/logic/ (types.ts, level-parser.ts, conditions.ts, coffer.ts,
progress.ts) following specs/coffer/game-model.md and the rules of
specs/coffer/functional-specifications.md. progress.ts relies on getUnlockEntries
(src/games/shell/unlock.ts).

Write the tests for AC-01 to AC-06 and AC-08 (names prefixed with the criterion identifier), on
small boxes built in the tests. No rendering at this step.

Done when: vitest run passes.
```

## 2. Search and hints

**Criterion:** AC-07 covered by tests; `vitest run` passes.

**Status:** to do.

**Prompt:**
```
Implement step 2 of specs/coffer/BUILD-PLAN.md: search and hints.

Create src/games/coffer/logic/search.ts (abstract states and actions, breadth-first search) and
logic/hints.ts (see "Hints" in specs/coffer/game-model.md).

Write the tests for AC-07: tiers, return to tier 1, target value of a dial, mechanism
in a compartment, and no hint toward the secret compartment.

Done when: vitest run passes.
```

## 3. Boxes and validation

**Criterion:** AC-09 passes for the 12 boxes, in less than 10 seconds.

**Status:** to do.

**Prompt:**
```
Implement step 3 of specs/coffer/BUILD-PLAN.md: boxes of Coffer.

Create src/games/coffer/levels/levels.ts. Design 12 boxes according to "Progression" in
specs/coffer/functional-specifications.md. First propose to me, for each series, the principle
of the boxes (mechanisms, chain of steps, role of the inscriptions, hiding place of the charm) and
measurable difficulty criteria (length of the shortest path, number of faces
traversed, objects in hand), and record the ones chosen in "Implementation
decisions" (specs/coffer/technical-specifications.md).

Write the AC-09 test (all the "Validation constraints" of game-model.md).

Present me the list of boxes (id, wood, mechanisms, length of the shortest path) before
concluding.

Done when: vitest run passes, the AC-09 test takes less than 10 seconds.
```

## 4. Rendering

**Criterion:** "Play" displays the front face of box 1, matching the style guide; AC-13 and AC-14 checked manually.

**Status:** to do.

**Prompt:**
```
Implement step 4 of specs/coffer/BUILD-PLAN.md: rendering of Coffer.

Create src/games/coffer/index.ts (GameDefinition, "hint" action), render/box.ts,
render/elements.ts, render/inventory.ts and coffer.css, following "Rendering" in
specs/coffer/technical-specifications.md and specs/coffer/style-guide.md, with the accessible
names. Add the lightbulb icon to src/icons/ (see "Iconography" in
specs/style-guide.md). Create the minimal content file (src/content/games/coffer.en.md and
.fr.md) and a placeholder cover.

No controls or animations yet.

Done when: the /coffer/ page displays the front face of box 1; AC-13 and AC-14
checked in the browser, with a test box that uses all the elements on the
four woods, in portrait and in landscape.
```

## 5. Controls and animations

**Criterion:** AC-10, AC-11 and AC-12 checked manually, on desktop and on mobile.

**Status:** to do.

**Prompt:**
```
Implement step 5 of specs/coffer/BUILD-PLAN.md: controls and animations of Coffer.

Create src/games/coffer/render/input.ts and render/animations.ts according to "Controls", "Hints" and
"Animations" in specs/coffer/technical-specifications.md. Add the announcements from
"Accessibility" in specs/coffer/functional-specifications.md.

Done when: AC-10, AC-11 and AC-12 checked in the browser, desktop and mobile.
```

## 6. Results, resume and accessibility

**Criterion:** AC-15, AC-16 and AC-17 checked manually; progression survives a reload; the reset works and erases the play sessions in progress.

**Status:** to do.

**Prompt:**
```
Implement step 6 of specs/coffer/BUILD-PLAN.md: results, resume and accessibility of
Coffer.

Wire up getLevels, complete() with the results and messages of "Statistics and results"
(specs/coffer/functional-specifications.md), the CofferSave save with the play sessions in
progress (see "Resume" in specs/coffer/technical-specifications.md) and the victory
animation. Then check AC-15 with VoiceOver on desktop and on iPhone, and fix the accessible
names and states that are not sufficient.

Done when: AC-15, AC-16 and AC-17 checked; opening a box unlocks the next one,
including after a reload; the reset clears the selector and erases the play sessions
in progress.
```

## 7. Sound and finishing touches

**Criterion:** each sound triggers at the right moment, respects the "Sound" setting and stops on pause; all [manual] criteria rechecked on a real phone.

**Status:** to do.

**Prompt:**
```
Implement step 7 of specs/coffer/BUILD-PLAN.md: sounds and finishing touches of Coffer.

Create src/games/coffer/render/sounds.ts according to "Sound" (specs/coffer/technical-specifications.md)
and "Sounds" (style-guide.md), connected to context.audio.output(). Finalize
src/content/games/coffer.en.md and .fr.md ("Texts" in
specs/coffer/functional-specifications.md), the texts of src/games/coffer/i18n/, and the
cover public/covers/coffer.webp ("Cover" in specs/coffer/style-guide.md).

Go over all the [manual] criteria (AC-10 to AC-17) again on desktop and on a phone, open
the 12 boxes without hints while noting the time, and list for me what remains to fix, including
boxes that are too easy, too long or with a confusing inscription.

Done when: each sound triggers at the right moment, none during the pause; all
acceptance criteria are checked.
```

## 8. Merge into `dev`

Consistency review of all the specs (see "Before each commit" in `CLAUDE.md`), update of "Implementation decisions", addition of Coffer to the "About" credits if it uses third-party assets (none planned), merge of `game/coffer` into `dev`. The game is published at the next merge of `dev` into `main`.

**Status:** to do.

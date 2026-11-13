# Build plan: Leap

Eight steps, each one demonstrable before moving on to the next. Game specs: `functional-specifications.md`, `game-model.md`, `technical-specifications.md`, `style-guide.md` in this folder.

Prerequisites: game specs validated, Prism merged into `dev`, `game/leap` branch created from `dev`.

## 1. Simulation

**Criterion:** AC-01 to AC-10 covered by tests; `vitest run` passes.

**Status:** done.

**Prompt:**
```
Implement step 1 of specs/leap/BUILD-PLAN.md: Leap simulation.

Create src/games/leap/logic/ (types.ts, level-parser.ts, collision.ts, leap.ts) following
specs/leap/game-model.md ("How a tick runs") and the rules of
specs/leap/functional-specifications.md.

Write the tests for AC-01 to AC-10 (names prefixed with the criterion's identifier), on small
rooms built in the tests. No rendering at this step.

Done when: vitest run passes.
```

## 2. Solver and rooms

**Criterion:** AC-12 passes for the 40 rooms, in less than 10 seconds.

**Status:** done.

**Prompt:**
```
Implement step 2 of specs/leap/BUILD-PLAN.md: Leap solver and levels.

Create src/games/leap/logic/solver.ts (see "Solver" in specs/leap/game-model.md) and
src/games/leap/levels/levels.ts. Design 20 levels of two rooms according to "Progression" in
specs/leap/functional-specifications.md. Propose difficulty criteria to me before
designing the rooms (for example the width of the narrowest jump window, measured
with the solver), and record the ones chosen, along with any adjustment of the constants, in
"Implementation decisions" (specs/leap/technical-specifications.md).

Write the AC-12 test (all the "Validation constraints" of game-model.md).

Present the list of levels to me (id, mechanics, narrowest window per room) before
wrapping up.

Done when: vitest run passes, the AC-12 test takes less than 10 seconds.
```

## 3. Rendering and game loop

**Criterion:** "Play" shows the first room of level 1, consistent with the style guide; AC-16 and AC-17 checked by hand.

**Status:** done.

**Prompt:**
```
Implement step 3 of specs/leap/BUILD-PLAN.md: Leap rendering and loop.

Create src/games/leap/index.ts (GameDefinition), render/canvas.ts, render/draw.ts,
render/loop.ts and leap.css, following "Rendering" and "Game loop" in
specs/leap/technical-specifications.md and specs/leap/style-guide.md. Create the minimal
content file (src/content/games/leap.en.md and .fr.md) and a temporary cover.
HUD statistics (cogs, time).

Done when: the /leap/ page shows the room and the automaton runs in it as soon as a press happens (temporary
controls); AC-16 and AC-17 checked in the browser, with a room that uses all
the cell types, in portrait and in landscape.
```

## 4. Controls and effects

**Criterion:** AC-13, AC-14 and AC-15 checked by hand, on desktop and on mobile.

**Status:** done.

**Prompt:**
```
Implement step 4 of specs/leap/BUILD-PLAN.md: Leap controls and effects.

Create src/games/leap/render/input.ts and render/effects.ts according to "Controls" and "Animations"
in specs/leap/technical-specifications.md, with the start indicator. Add the announcements
from "Accessibility" in specs/leap/functional-specifications.md.

Done when: AC-13, AC-14 and AC-15 checked in the browser, desktop and mobile.
```

## 5. Progression and results

**Criterion:** AC-11 covered by tests; AC-18 checked by hand; progress survives a reload; the reset works.

**Status:** done.

**Prompt:**
```
Implement step 5 of specs/leap/BUILD-PLAN.md: Leap progression and results.

Create src/games/leap/logic/progress.ts (see "Persisted data" in specs/leap/game-model.md):
the status logic stays specific to Leap, Delta will extract it into src/games/shell/ at its step 6.
Then getLevels, complete() with the result and the messages from "Statistics and results"
(specs/leap/functional-specifications.md), and the end-of-level animation. Write the tests
for AC-11.

Done when: vitest run passes; AC-18 checked; completing a level
unlocks the next one, including after a reload; the reset clears the
selector.
```

## 6. Sound

**Criterion:** each sound triggers at the right moment, respects the "Sound" setting and is cut during pause.

**Status:** done.

**Prompt:**
```
Implement step 6 of specs/leap/BUILD-PLAN.md: Leap sounds.

Create src/games/leap/render/sounds.ts according to "Sound" (specs/leap/technical-specifications.md)
and "Sounds" (style-guide.md), connected to context.audio.output().

Done when: each sound triggers at the right moment; muting the sound mutes them all; no
sound during pause.
```

## 7. Game entry and finishing touches

**Criterion:** all the [manual] criteria rechecked on a real phone.

**Status:** done.

**Prompt:**
```
Implement step 7 of specs/leap/BUILD-PLAN.md: Leap game entry and finishing touches.

Finalize src/content/games/leap.en.md and .fr.md ("Texts" in
specs/leap/functional-specifications.md), the texts of src/games/leap/i18n/, and the
cover public/covers/leap.webp ("Cover" in specs/leap/style-guide.md).

Go back over all the [manual] criteria (AC-13 to AC-18) on desktop and on a phone, play
the 20 levels, and list for me what remains to be fixed, including rooms that are too easy or too
hard.

Done when: all the acceptance criteria are checked.
```

## 8. Merge into `dev`

Consistency review of all the specs (see "Before each commit" in `CLAUDE.md`), update of "Implementation decisions", addition of Leap to the credits of "About" if it uses third-party assets (none planned), merge of `game/leap` into `dev`. The game is published at the next merge of `dev` into `main`.

**Status:** done.

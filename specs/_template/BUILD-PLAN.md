# Build plan: <Game title>

> Template to copy into `specs/<slug>/`. Each step can be demonstrated before moving on to the next one, has a "done when" criterion that cites the relevant acceptance criteria (`AC-xx`) and a ready-to-use prompt. The status of each step is tracked here, not in the general `BUILD-PLAN.md`. Adapt the steps to the game, keeping the first one (pure logic) and the last one (merge).

Prerequisites: game specs validated, branch `game/<slug>` created from `dev`.

## 1. Pure logic

Model and rules in `logic/`, with the tests of the relevant [test] acceptance criteria.

**Criterion:** `vitest run` passes.

**Status:** to do.

**Prompt:**
```
Implement step 1 of specs/<slug>/BUILD-PLAN.md: ...
```

## 2. Content

## 3. Rendering

## 4. Controls and animations

## 5. Progression and HUD

## 6. Sound

## 7. Game entry and finishing touches

## 8. Merge into `dev`

Specs consistency review, all acceptance criteria checked, merge of the branch into `dev`. The game is published at the next merge of `dev` into `main`.

**Status:** to do.

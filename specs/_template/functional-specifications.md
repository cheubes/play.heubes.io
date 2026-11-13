# Functional specification: <Game title>

> Template to copy into `specs/<slug>/`. All sections are mandatory; a section that does not apply says so explicitly ("Not applicable: ..."). The shared rules (`functional-specifications.md`, `game-page.md`) are not repeated: only what is specific to the game appears here.

## Concept

> The game in two or three sentences, its genre (see "Genre" in `data-model.md`), and what makes it original. The game is original or belongs to a genre: it is not the recreation of a specific existing game.

## Player goal

> What the player must accomplish to complete a level or a play session, and how they can lose, if applicable.

## Rules

> Complete and unambiguous rules, numbered. Each rule must be verifiable by a test on the pure logic.

## Controls

| Action | Keyboard | Mouse | Touch |
|---|---|---|---|
| | | | |

> The shared shortcuts (`Esc`, `P`, `R`) are not reassigned.

## Progression

> Levels (number, difficulty curve, introduction of the mechanics), unlock rule, definition of the `perfect` result. For a game without levels: how a play session unfolds.

## Statistics and results

> Statistics displayed in the HUD, statistics and message of the end-of-level panel.

## Game-specific screens and states

> What happens in the play area beyond the shared modes (`game-page.md`): start of level, victory, defeat...

## Orientation

> Both orientations are supported, or a justified exception.

## Accessibility

> How the information is doubled beyond color, what is announced to screen readers, known limitations.

## Texts

> Content of the "How to play" / "Comment jouer" and "Controls" / "Contrôles" sections of the content file, in English and in French. Tagline in both languages.

## Acceptance criteria

> Numbered list `AC-01`, `AC-02`... Each criterion is marked [test] (covered by a test on the logic, whose name starts with its identifier) or [manual] (checked in the browser, desktop and mobile). Wording: "Given..., when..., then...".

## Out of scope

> What was considered for this game and deliberately ruled out.

# Game model: <Game title>

> Template to copy into `specs/<slug>/`. Describes the game's data independently of the rendering: it is the contract of `src/games/<slug>/logic/`.

## Entities

> Elements of the game (pieces, cells, enemies...), with their attributes and their possible values.

## Game state

> Structure of the state of a play session in progress (indicative TypeScript if useful). What is kept for undo, if applicable.

## Transitions

> Player actions and events, and their effect on the state. Resolution algorithms when they are not trivial (processing order, edge cases).

## Content

> Levels or game content: encoding format, file location, stable identifiers, list or construction principles. Possible dependency on the language.

## Persisted data

> Content of `data` in the shared envelope (see "Persistence" in `data-model.md`), version number, migrations.

## Validation constraints

> Rules checked by the tests on the content (validity, solvability of the levels...).

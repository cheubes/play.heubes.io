# Data model

This file describes the entities of the site and the shared persistence conventions. The game state, the levels and the save format specific to a game are described in its `game-model.md`.

## Entities

### Game

A game published in the catalog. Each game is described by two content files, one per language (see "File organization").

| Attribute | Type | Translated | Description |
|---|---|---|---|
| `slug` | string | no | Unique identifier in English, kebab-case. Derived from the name of the content files. It is also the name of the game's specs folder and code folder. |
| `title` | string | yes | Title of the game, 30 characters maximum. Can be identical in both languages. |
| `tagline` | string | yes | One-sentence tagline, 90 characters maximum. Displayed on the catalog tile and under the title of the game page, reused as the meta description. |
| `genre` | Genre | no | Genre of the game (see "Genre"). |
| `cover` | image | no | Cover image, `public/covers/<slug>.webp` (see "Cover images" in `style-guide.md`). |
| file body | Markdown | yes | Rules of the game, with two mandatory sections: "How to play" / "Comment jouer" and "Controls" / "Contrôles" (see `game-page.md`). |

Reserved slugs, forbidden for a game because they conflict with routes of the site: `about`, `fr`, `en`, `covers`, `fonts`, `404`; or with the preferences storage key: `settings` (see "Persistence").

### Genre

Closed list. Adding a genre requires declaring it here first, with its labels in both languages.

| Value | English label | French label |
|---|---|---|
| `puzzle` | Puzzle | Réflexion |
| `platformer` | Platformer | Plateforme |
| `hack-and-slash` | Hack 'n' slash | Hack 'n' slash |
| `point-and-click` | Point & click | Point & click |
| `action-adventure` | Action-adventure | Action-aventure |
| `real-time-strategy` | Real-time strategy | Stratégie en temps réel |

### Player preferences

Settings shared by all games, saved in the browser.

| Attribute | Type | Default | Description |
|---|---|---|---|
| `sound` | boolean | `true` | Sound on or muted (see "Sound" in `functional-specifications.md`). |

### Game save

Data persisted by a game (progress, best results, and the state of an in-progress level for a game that keeps it). Its content is specific to each game and described in the "Persisted data" section of its `game-model.md`. Its envelope is shared (see "Persistence").

### Level status

For games with levels, the shared level selector (see `game-page.md`) displays each level with one of these statuses, computed by the game from its save:

| Value | Meaning |
|---|---|
| `locked` | Not accessible yet. |
| `available` | Accessible, never completed. |
| `completed` | Completed at least once. |
| `perfect` | Completed with the optimal result. Each game defines what an optimal result is. |

Independently of its status, a level can be in progress, for a game that keeps started levels (see "Level resume" in `game-page.md`). This is not a status: the game reports it separately.

## Persistence

### General conventions

- Storage: `localStorage`, one key per game and one key for the preferences.
- Keys: `play:` prefix, followed by `settings` for the preferences or by the slug of the game (`play:tilt`).
- Value: JSON, always wrapped with a version number: `{ "version": 1, "data": { ... } }`.
- Reading: an unreadable value, of unknown version or non-migratable, is ignored and replaced by the initial state at the next write.
- Migration: when the format of `data` changes, the game increments `version` and provides a migration from the previous version if the progress is worth keeping. Otherwise, the old save is ignored.
- A game never accesses `localStorage` directly: it goes through the storage service provided by the game host (see "Game contract" in `technical-specifications.md`), which applies these conventions and handles storage unavailability.
- Unavailable storage (blocked or full): the service keeps the writes in memory for the duration of the visit, so that progress stays consistent during the play session (next level unlocked, selector up to date on return). Nothing survives a reload.

### Reset

Resetting a game's progress (see `game-page.md`) deletes its `play:<slug>` key. It touches neither the preferences nor the other games.

## File organization

- Content of a game: `src/content/games/<slug>.en.md` and `src/content/games/<slug>.fr.md`. The frontmatter holds `title`, `tagline`, `genre` (identical in both files); the body holds the rules.
- Cover: `public/covers/<slug>.webp`.
- Code of the game: `src/games/<slug>/` (see "File structure" in `technical-specifications.md`).
- Specs of the game: `specs/<slug>/`.
- Interface texts of the game: `src/games/<slug>/i18n/en.json` and `fr.json`, same keys in both files.
- Content of the "About" page: `src/content/pages/about.en.md` and `about.fr.md`.

## Constraints and validation rules

Checked automatically, the CI fails in case of a discrepancy (see "Content validation" in `technical-specifications.md`):

- each game has its two content files (`.en.md` and `.fr.md`), with the same `genre`;
- the body of each content file contains its two mandatory sections, as level-2 headings (`## How to play` and `## Controls` in English, `## Comment jouer` and `## Contrôles` in French);
- `title` and `tagline` respect their maximum length;
- `genre` belongs to the closed list;
- the slug is in kebab-case and is not reserved;
- `public/covers/<slug>.webp` and `src/games/<slug>/index.ts` exist;
- a game's `i18n/en.json` and `i18n/fr.json` files have exactly the same keys;
- `src/i18n/en.json` and `src/i18n/fr.json` have exactly the same keys;
- no two games have the same title in the same language.

The constraints specific to a game's content (validity of the levels, for example) are described in its `game-model.md` and checked by its tests.

## Workflow for adding a game

1. Copy `specs/_template/` to `specs/<slug>/` and write the five files. Have the specs validated before any line of code.
2. Create the game's branch.
3. Follow `specs/<slug>/BUILD-PLAN.md`, whose first step is the pure logic and its tests, and whose last step is the merge into `dev`.
4. Add the game to the "Games" section of `BUILD-PLAN.md` as soon as the specs folder is created.
5. If the game uses third-party assets, add them to the credits of the "About" page (see `about-page.md`).

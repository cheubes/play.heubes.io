# play.heubes.io

Catalog of original web mini games, playable in the browser with keyboard and mouse on desktop, and by touch on mobile. Static site, bilingual (English by default, French), generated with Astro and hosted on GitHub Pages.

## Project status

The site implementation follows `BUILD-PLAN.md`, which defines the order in incremental steps. Each game has its own plan, `specs/<game-slug>/BUILD-PLAN.md`, referenced from the "Games" section of the general plan. `specs/` remains the source of truth for every design decision: before writing or changing code, read the spec files that the task touches.

The `BUILD-PLAN.md` files describe the build order and progress: they are not specs. They point to the specs, they do not complete them.

## Structure of `specs/`

- **`functional-specifications.md`**: context, scope, target users, user journeys, cross-cutting rules (multilingual, navigation, controls, sound, persistence, reduced motion), out of scope.
- **`data-model.md`**: site entities (Game, Genre, Player preferences, Game save), organization of content files, persistence conventions, validation constraints, workflow for adding a game.
- **`technical-specifications.md`**: technical stack, hosting and deployment, architecture (routing, content collections, game host), contract shared by all games, tests, performance, accessibility, SEO, code conventions.
- **`style-guide.md`**: visual identity (colors, typography, spacing, animations), site components (header, footer, tiles) and shared game interface (HUD, panels, level selector), what a game can or cannot override.
- **`home-page.md`**: home page (catalog).
- **`about-page.md`**: "About" page (presentation, licenses, credits).
- **`not-found-page.md`**: 404 page (English only).
- **`game-page.md`**: shared template of a game page (out-of-game and in-game modes, pause, end of level, level selector, fullscreen).
- **`_template/`**: template of a game folder, to copy when specifying a new game. It sets the mandatory files and sections.
- **`<game-slug>/`**: one folder per game, with:
  - `functional-specifications.md`: concept, rules, controls (keyboard, mouse and touch), progression, screens, acceptance criteria.
  - `game-model.md`: game state, content (levels and their encoding), persisted data, validation constraints.
  - `technical-specifications.md`: rendering choices, logic / rendering split, animations, game-specific constraints, new dependencies if any.
  - `style-guide.md`: art direction of the play area (palette, shapes, animations, sounds, third-party assets).
  - `BUILD-PLAN.md`: build steps of the game, from the pure logic to the merge into `dev`.

Eight `<game-slug>/` folders exist at this point: `tilt/`, `prism/`, `fold/`, `delta/`, `leap/`, `slash/`, `coffer/` and `lantern/`.

## When and how to use these specs

- **Before any implementation**, read the file or files the task touches. The eight general specs (`functional-specifications.md`, `data-model.md`, `technical-specifications.md`, `style-guide.md`, `home-page.md`, `about-page.md`, `not-found-page.md`, `game-page.md`) apply to the whole site; each `<game-slug>/` folder adds what is specific to that game.
- **The files constantly reference each other** ("see `X.md`") instead of duplicating information. Follow these references rather than guessing: if a spec mentions a rule defined elsewhere (the game contract, a color of the style guide...), the source of truth is the referenced file.
- **The acceptance criteria** of a game spec are the verification contract: those about game logic are covered by tests, the others are checked in the browser (see "Tests" in `technical-specifications.md`).
- **When a spec changes**, look for the other files that reference it (`grep` the file name in `specs/`) and check that they stay consistent with the change. A change to a general spec that affects the game contract requires rereading `_template/` and every game folder.
- **When in doubt, or when the specs are silent** on a point needed for the implementation, ask rather than assume: these are design choices, not implementation details left open.
- **When the code and a spec contradict each other**, the spec prevails; if the implementation shows that a spec must change, update the spec and explain why, rather than silently departing from it in the code.

## Before each commit

- **Check all the files of `specs/`** for consistency, not only those this commit changes directly.
- **If one or more specs must be adjusted** (to stay consistent with each other, or with the change in progress), block the commit: propose the necessary updates and wait for approval before applying them, then commit.
- **Update `BUILD-PLAN.md`** (general or of the game concerned) if needed (progress status).
- **Update `README.md`** if needed.

## Established conventions

- Everything in the repository is written in English: code, specs (`specs/`), `BUILD-PLAN.md` files, this file and `README.md`. The only French texts are the French locale of the site (`src/i18n/fr.json`, `src/games/*/i18n/fr.json`, `src/content/**/*.fr.md`) and the French strings the specs quote from it; they follow French typography (a non-breaking space before `?`, `!`, `:`, `;` and `...`).
- File names, folders, data attributes and technical identifiers are in English, in kebab-case (slugs, data, CSS classes) or in PascalCase for Astro components (see "Naming conventions" in `technical-specifications.md`).
- The colors and components of the style guide are defined only once, in `style-guide.md`: do not introduce new color values or new component styles elsewhere without adding them there first. Only exception: the palette of the play area, defined in the game's `style-guide.md`.
- Any new dependency (rendering engine, library, npm package) specific to a game is documented in that game's `technical-specifications.md` and discussed before being added (see the project's global security rules).
- A new game starts with a copy of `specs/_template/` and the complete writing of its specs, approved before any line of code. It is developed on its own branch, created from `dev`, and merged into `dev` once playable. `dev` is merged into `main` to publish: a game present on `main` is published.

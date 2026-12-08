# General functional specifications

## Context and goals

play.heubes.io is a catalog of original web mini games, playable directly in the browser, with no install and no account. Each game is a piece designed for the site: its own concept, rules and art direction, built on a shared core (game page, lifecycle, controls, sound, save) that guarantees a consistent experience from one game to the next.

Goals:

- offer short play sessions, reachable in a few seconds from the catalog;
- offer the same quality of play with keyboard and mouse on desktop, and by touch on mobile;
- make it possible to add a game without touching the shared core, by following a single spec template (`_template/`).

## Project scope

- A home page listing the games (see `home-page.md`).
- One page per game, built on a shared template (see `game-page.md`).
- An "About" page (see `about-page.md`).
- A 404 page (see `not-found-page.md`).
- Single-player games, of any genre eventually (puzzle, platformer, hack 'n' slash, point & click, action-adventure, real-time strategy...). The first games are puzzle games.
- The site in English (default language) and in French.
- The player's progress and preferences saved in their browser.

## Target users

- **Casual player**: arrives on the site through a shared link or through the catalog, wants to understand the rules in a few seconds and play right away, often on mobile.
- **Regular player**: comes back to progress through the levels of a game or improve their results, expects to find their progress again.
- **Web enthusiast**: is interested in how it is made (original games, open code), visits the "About" page.

## Main user journeys

1. **Discover and start a game**: home page, choice of a tile, game page (title, tagline, rules, controls), "Play", play session.
2. **Resume one's progress**: game page, level selector showing the completed levels and the next available one, choice of a level, play session. A game can also keep a started level: the player resumes it where they left it.
3. **Interrupt a play session**: pause (button, key or loss of focus of the tab), then resume, restart or return to the level selector.
4. **Finish a level**: end-of-level panel with the result, then next level, replay or return to the selector. In a game where the player can lose, a failure opens a panel that offers to try again or to go back to the selector.
5. **Change language**: language selector in the header, same page in the other language.
6. **Mute the sound**: "Sound" button in the game interface, setting kept for all games.

## Cross-cutting rules

### Multilingual

- Two languages: English (default) and French. Every page exists in both languages, no content is published in only one language. Only exception: the 404 page, in English only (see `not-found-page.md`).
- English is served without a URL prefix, French under `/fr/` (see "URL structure" in `technical-specifications.md`).
- No detection of the browser language and no automatic redirection: the language is the one in the URL.
- The language selector in the header leads to the same page in the other language. It is absent from the 404 page, which has no French version, and hidden during pause and at the end of a level, where changing language would lose the current level.
- Every displayed text, including in the games (HUD, panels, messages), goes through a translation dictionary: no hard-coded text in a game's code.
- Tone: direct and warm. In French, the player is addressed informally ("tu").

### Navigation

- The header (logo leading to the home page, language selector) and the fixed footer (license, About, credit) are present on every page, except during a play session (see "Page modes" in `game-page.md`).
- No navigation menu: the catalog is the home page, and each game page leads back to it through the logo.
- External links (to a site other than play.heubes.io) open in a new tab, including those in Markdown content.

### Lifecycle of a play session

Each game follows the same lifecycle, defined in `game-page.md`: game page (out of a play session), play session in progress, pause, end of level (succeeded or failed) or of the play session. A game does not invent its own pause or end screens: it provides the content (result, statistics) displayed by the shared panels.

### Controls

- Every action of a game can be performed with the keyboard, the mouse and by touch. No action depends on hover: a game can use it as visual feedback, never as the condition for an action.
- The functional spec of each game describes its controls in a four-column table (action, keyboard, mouse, touch).
- Shortcuts shared by all games: `Esc` or `P` pauses, `R` restarts the current level. A game does not reassign these keys.
- The mouse is a pointer, just like the finger: by default, each touch control applies to it as is (a click for a tap, a drag for a finger drag). When the touch gesture is awkward with the mouse, the game prefers a control of its own (a click instead of a drag, for example), and can keep the touch gesture as well.
- Gamepads are not supported (see "Out of scope").

### Sound

- A single "Sound" setting (on or muted), shared by all games and remembered in the browser.
- On by default, but no sound is played before a first interaction from the player (the "Play" button acts as the trigger).
- Sound is muted during pause and when the tab loses focus, and resumes with the play session.
- A game may have no sound. The sounds of a game are described in its `style-guide.md`.

### Persistence

- The progress of each game and the player's preferences are saved in the browser (see "Persistence" in `data-model.md`). Nothing is sent to a server.
- If storage is unavailable (strict private browsing, full storage), the games remain playable without saving, with no error message.
- A save in an obsolete, non-migratable format is ignored: the player starts over from scratch on that game.
- Each game's page makes it possible to reset its progress, after confirmation.

### Reduced motion

When the player's system asks to reduce animations (`prefers-reduced-motion`), decorative animations are removed and animations that carry information (the movement of a piece, for example) are shortened to the point of being nearly instantaneous. In a real-time game, movements that are part of the simulation (units, characters) are not animations: they stay unchanged, and only the decorative effects are removed or simplified. Each game specifies in its `technical-specifications.md` what becomes of each of its animations.

### Screen orientation

A game works in both orientations, unless an exception is documented in its functional spec. In that case, the page displays a prompt to rotate the device as long as the orientation is not suitable.

## Out of scope

- Multiplayer, local or online.
- Online leaderboards, accounts, syncing progress across devices.
- Audience measurement and cookies.
- Filter or search in the catalog (the genre is stored to allow a later filter, see `data-model.md`).
- Light theme.
- Separate settings for music and sound effects.
- Gamepad support.
- Offline mode (PWA) and installation on the home screen.
- Detection and remembering of the browser language.

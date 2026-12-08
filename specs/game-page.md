# Game page

Template shared by all games. The game provides its content (rules, levels, play area, statistics); the page provides everything else, identically from one game to the next. The technical implementation (game host, contract) is described in `technical-specifications.md`.

## Goal

Make it possible to understand a game in a few seconds, to start it immediately, to resume one's progress, and to play in the best conditions on desktop as well as on mobile.

## Access

`/<slug>/` in English, `/fr/<slug>/` in French, from a catalog tile or a direct link.

## Page modes

| Mode | Site chrome (header, footer) | Play area |
|---|---|---|
| Out of game | Visible | Not displayed |
| In game | Hidden | Fullscreen under the HUD |
| Pause | Displayed again on top | Visible, dimmed, frozen, pause panel |
| End of level | Displayed again on top | Visible, dimmed, end panel |

The chrome is hidden only during actual play: as soon as a panel opens, the header and the footer reappear on top of the play area (see "Layers" in `style-guide.md`). The header then displays the name of the game after the logo, without the language selector (see "Header" in `style-guide.md`).

## Out-of-game mode

Content, in order:

1. **Title** (`h1`), genre badge, tagline.
2. **"Play" / "Jouer" button** (primary). It starts the first `available` level (the next one to play), or the first level if all are completed. If there is an in-progress level, it resumes it, and is labeled "Resume" / "Reprendre" (see "Level resume"). For a game without levels, it starts a play session.
3. **Level selector**, for games with levels (see "Level selector").
4. **Rules**: the body of the game's content file, with its two mandatory sections:
   - "How to play" / "Comment jouer": goal of the game and rules, in a few sentences;
   - "Controls" / "Contrôles": a four-column table, action, keyboard, mouse, touch.
5. **Reset progress** (danger button, at the bottom of the page), only if a save exists. It opens a confirmation panel ("Reset your progress in <title>? This can't be undone." / "Réinitialiser ta progression dans <title> ? C'est irréversible.") with "Reset" (danger) and "Cancel" (secondary). Once the reset is confirmed, the level selector is updated.

## In-game mode

- The play area takes up the whole screen, under the HUD. The header and the footer are hidden, and the page no longer scrolls.
- The HUD (see `style-guide.md`) displays: pause, level label, statistics provided by the game, game actions, restart, sound, fullscreen.
- Focus moves to the play area.
- **Restart** (button or `R`): restarts the current level immediately, without confirmation, except for a level kept in progress by the game (see "Level resume").
- **Sound**: toggles the shared setting (see "Sound" in `functional-specifications.md`). The icon reflects the state.
- **Native fullscreen**: the button is displayed only if the browser allows it (`document.fullscreenEnabled`). It requests fullscreen for the whole page, not only for the play area, and the icon reflects the state. On iPhone, where the API does not exist, only the "in game" mode applies, with no button.
- Native fullscreen is kept during pause and at the end of a level, and exited when leaving the play session.

## Pause

- **Triggers**: pause button of the HUD, `Esc` or `P`, loss of focus of the tab or the window (automatic pause).
- The game is frozen (no animation, no timer, no input processed) and the sound is muted.
- The "Paused" / "Pause" panel recalls the current level under its title (the HUD label), for a game with levels. It offers:
  - "Resume" / "Reprendre" (primary);
  - "Restart level" / "Recommencer le niveau";
  - "Levels" / "Niveaux" (for a game with levels) or "Quit" / "Quitter" (without levels): return to out-of-game mode, the progress in the current level is lost, except for a game that keeps it (see "Level resume").
- `Esc` or `P` in the panel resumes the play session.
- Resuming after an automatic pause always happens through a player action, never automatically when focus returns.

## End of level

- The game reports the end of a level with its result (status `completed`, `perfect` or `failed`, statistics, optional message). The save is updated before the panel is displayed.
- The "Level complete" / "Niveau terminé" panel recalls the level played under its title (the HUD label), then displays the statistics of the result, and the "perfect" highlight if applicable (see "Panels" in `style-guide.md`). It offers:
  - "Next level" / "Niveau suivant" (primary), if there is a next level;
  - "Replay" / "Rejouer";
  - "Levels" / "Niveaux".
- After the last level, the title becomes "All levels complete!" / "Tous les niveaux sont terminés !", and "Levels" becomes the primary action.
- A failed level (status `failed`, for games where the player can lose) opens the "Level failed" / "Niveau perdu" panel: reminder of the level played, statistics, optional message, then "Try again" / "Réessayer" (primary) and "Levels" / "Niveaux". A failure does not change the progress.
- For a game without levels, the "Game over" / "Partie terminée" panel offers "Play again" / "Rejouer" and "Quit" / "Quitter".

## Level selector

- Grid of the levels, in the order defined by the game, each with its status (`locked`, `available`, `completed`, `perfect`, see `data-model.md`). Appearance in `style-guide.md`.
- A `locked` level cannot be selected. The others directly start the play session on that level.
- The unlock rule is specific to each game and described in its functional spec.
- Keyboard navigation: `Tab` between the available levels, `Enter` or `Space` to start.

## Level resume

- A game can keep a level that was started then left (selector, reload, closing the page): that level is then "in progress". The game decides what it keeps and where it resumes (see its `game-model.md`).
- In the selector, an in-progress level carries a mark, whatever its status (see "Level selector" in `style-guide.md`), and its accessible name says so ("Level 3, completed, in progress" / "Niveau 3, terminé, en cours"). Choosing it resumes it.
- The "Play" button resumes the first in-progress level, in level order.
- Restarting an in-progress level (HUD button, `R`, or "Restart level" in the pause panel) first opens a confirmation panel, with the play session paused: "Restart <level> from the beginning? Your progress in it will be lost." / "Recommencer <niveau> depuis le début ? Ta progression dans ce niveau sera perdue.", with "Restart" (danger) and "Cancel" (secondary). "Cancel" returns to the previous screen, without resuming the play session if it was paused.
- A completed level is no longer in progress: "Replay" / "Rejouer" restarts it without confirmation.
- Resetting progress also clears the in-progress levels.

## States

- **Game loading**: the game module is loaded in the background as soon as the page is displayed. If the player presses "Play" before loading has finished, the button displays a loading indicator and the play session starts as soon as the module is ready.
- **Loading error**: message "The game couldn't be loaded." / "Le jeu n'a pas pu être chargé." under the "Play" button, which becomes "Retry" / "Réessayer".
- **JavaScript disabled**: out-of-game mode is displayed (rules included), with a `<noscript>` message "This game needs JavaScript." / "Ce jeu a besoin de JavaScript." in place of the "Play" button.
- **Unavailable storage**: no message, the level selector displays the initial state when the page loads and progress is kept only for the duration of the visit (see "Persistence" in `data-model.md`).
- **Unsupported orientation** (only for games that require one): orientation prompt on top of the play area, and automatic pause.

## Responsive

- Out of game: one column on mobile; from 1024px, rules and level selector side by side under the title, if the content allows it.
- In game: the play area adapts to the available space (`100dvh` minus the HUD and the safe areas) and the game is notified of every resize or orientation change.

## Accessibility

- See "Accessibility" in `technical-specifications.md` for focus management and announcements.
- The controls table is a real HTML table, with column headers. Its elements carry their explicit ARIA roles (`table`, `row`, `cell`...), which keep its table semantics when it is displayed as cards on mobile (see "Rules and controls" in `style-guide.md`); the column labels repeated in each card are not read by screen readers.
- The HUD buttons have an accessible name and a native tooltip (`title` attribute) indicating their keyboard shortcut, backed by `aria-keyshortcuts`.

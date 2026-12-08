# Home page

## Goal

Present the catalog of games and make it possible to start one in a single click. The page must make clear at a glance what the site is: original mini games, playable right away in the browser.

## Content and structure

1. Shared header and footer (see `style-guide.md`).
2. Short introduction: a title (`h1`) and a sentence presenting the site, in `src/i18n/`.
   - English: "Original mini games" / "Small games made for the web. No install, no account: pick one and play."
   - French: "Mini jeux originaux" / "Des petits jeux conçus pour le web. Rien à installer, pas de compte : choisis-en un et joue."
3. Grid of tiles, one per game (see "Tiles" in `style-guide.md`): cover, title, tagline, genre badge.

Tile order: alphabetical by title, in the language of the page (comparison with the language's `Intl.Collator`, case- and accent-insensitive).

## Interactions

- The whole tile is a link to the game page, in the current language.
- No filter, sort or search (see "Out of scope" in `functional-specifications.md`).

## States

- **Loading**: the page is static, the first three covers (a full row on the widest grid) are loaded immediately, the following ones lazily (`loading="lazy"`), with fixed dimensions to avoid layout shifts.
- **Empty catalog**: the introduction stays displayed, followed by a message "New games are on the way." / "De nouveaux jeux arrivent bientôt."
- **Missing cover**: impossible in production (validation, see `data-model.md`).

## Responsive

One-column grid on mobile, two from 640px, three from 1024px (see `style-guide.md`).

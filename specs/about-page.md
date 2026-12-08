# "About" page

## Goal

Explain what the site is, who made it, under which licenses the code and the content are published, and credit the third-party resources.

## Access

- "About" / "À propos" link in the footer: `/about/` or `/fr/about/`.
- "License" / "Licence" link in the footer: same page, `#license` anchor.

## Content and structure

Content written in Markdown in `src/content/pages/about.en.md` and `about.fr.md`, same sections and same anchors in both languages.

1. **Title** (`h1`): "About" / "À propos".
2. **The site**: original mini games, designed for the web, single-player, playable with the keyboard, the mouse and by touch, with no account and no tracking. Progress stays in the player's browser.
3. **Author**: Christophe Heubès, with a link to the author's site, https://christophe.heubes.org/.
4. **Licenses** (`#license` anchor):
   - code and original content (graphics, sounds, texts of the games and of the site): CC0 1.0 Universal (public domain dedication), with a link to the text of the license and to the repository's `LICENSE` file;
   - third-party resources remain under their own license (see "Credits").
5. **Credits** (`#credits` anchor): one line per third-party resource, with its name, its author, a link to its source and its license. Initially: the Chakra Petch and Inter fonts (SIL Open Font License) and the Lucide icons (ISC). A game's third-party assets are added there when the game is merged, grouped under the title of the game.
6. **Source code**: link to the GitHub repository.

### Third-party asset rule

Only resources under CC0 or CC BY (and, for fonts and code, under a permissive license: OFL, MIT, ISC, Apache 2.0) are accepted. Third-party licenses with an NC or SA clause are excluded, so as not to constrain the license of the site. Each third-party asset of a game is first declared in the "Third-party assets" section of its `style-guide.md`.

## Format

Plain text page, column of 68 characters at most, section headings in `h2` with anchors.

## States

Static page, with no particular state.

## Responsive

A single column at every size, margins of the shared container.

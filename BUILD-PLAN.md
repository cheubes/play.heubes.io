# Incremental build plan

Twelve steps for the site, each one demonstrable in a browser before moving on to the next, plus one plan per game. See `CLAUDE.md` for the structure of `specs/` and the rules for using the specifications.

Steps 4 to 10 rely on a throwaway test game (`sandbox`, see step 4), which makes it possible to build and stress-test the shared core of the games without depending on a real game. It stays in place while the two pilot games, Tilt and Prism, are built, each following its own plan. Step 11 removes it, then the site is deployed (step 12).

Overall order: steps 1 to 10, Tilt, Prism, step 11, step 12.

## 1. Astro skeleton + shared chrome

Astro project, style guide tokens, fonts, icons, header and fixed footer on an empty page. See "Technical stack" and "File structure" in `technical-specifications.md`, and `style-guide.md` ("Colors", "Typography", "Spacing, grid and responsive", "Header", "Footer").

**Criterion:** `astro dev` runs; the header and the fixed footer follow the style guide, on mobile and on desktop.

**Status:** done.

**Prompt:**
```
Implement step 1 of the build plan (BUILD-PLAN.md): Astro skeleton and shared chrome.

Initialize the Astro project in strict TypeScript (see "Technical stack" and "Dependencies" in
specs/technical-specifications.md: exact versions, latest stable version of each
package).

Create src/styles/tokens.css and global.css (all the tokens of specs/style-guide.md), the
fonts hosted in public/fonts/ with their license ("Fonts" in
technical-specifications.md), the Lucide icons listed in "Iconography" (style-guide.md)
in src/icons/ with the Icon.astro component, then BaseLayout.astro, Header.astro (text logo,
visual language selector, not functional yet) and Footer.astro (fixed footer).

Create a minimal test page (src/pages/index.astro). Nothing beyond this step.

Done when: astro dev runs, the header and the footer are displayed in line with the
style guide, on mobile and on desktop.
```

## 2. Quality tooling and CI

Type checking, Vitest, GitHub Actions workflow without deployment. See "Hosting and deployment" and "Tests" in `technical-specifications.md`.

**Criterion:** `astro check`, `vitest run` and `astro build` pass locally and in a pull request.

**Status:** done.

**Prompt:**
```
Implement step 2 of the build plan (BUILD-PLAN.md): quality tooling and CI.

Add @astrojs/check and vitest (exact versions, see "Dependencies" in
specs/technical-specifications.md), the matching npm scripts, the strict TypeScript
config with noUncheckedIndexedAccess ("JavaScript: conventions"), a first trivial test
to validate the Vitest config, and .github/workflows/ci.yml with the check job (types,
tests, build) on pull request and push. No deployment job yet (step 12).

Done when: the three commands pass locally; the workflow passes on a pull request.
```

## 3. Multilingual

`/` and `/fr/` routing, interface texts, working language selector, views shared between the two languages. See "Multilingual" in `functional-specifications.md`, "URL structure" and "Interface texts" in `technical-specifications.md`.

**Criterion:** the test page exists at `/` and `/fr/`, the selector switches from one to the other, the footer is translated.

**Status:** done.

**Prompt:**
```
Implement step 3 of the build plan (BUILD-PLAN.md): multilingual.

Configure Astro's i18n ("URL structure" in specs/technical-specifications.md), create
src/i18n/en.json, fr.json and index.ts ("Interface texts"), the pages -> views pattern
("File structure"), and make the language selector functional (same page in the other
language, see "Multilingual" in specs/functional-specifications.md and "Header" in
specs/style-guide.md). Keep <html lang> up to date.

Done when: / and /fr/ are displayed in their language, the selector switches from one to the other.
```

## 4. Content collection and test game

`games` collection, content validation, throwaway `sandbox` test game. See "Game" and "Constraints and validation rules" in `data-model.md`, "Content collections schema" and "Content validation" in `technical-specifications.md`.

**Criterion:** the build passes with `sandbox`; removing a required field or the cover makes the build or the tests fail.

**Status:** done.

**Prompt:**
```
Implement step 4 of the build plan (BUILD-PLAN.md): content collection and test game.

Create src/content.config.ts ("Content collections schema" in
specs/technical-specifications.md, attributes of "Game" in specs/data-model.md) and
src/content/content.test.ts for the cross-file checks ("Content validation").

Add a throwaway test game, slug sandbox: src/content/games/sandbox.en.md and .fr.md (with
the "How to play" and "Controls" sections), public/covers/sandbox.webp, src/games/sandbox/index.ts
(an empty GameDefinition at this stage) and src/games/sandbox/i18n/. Mark it explicitly as
throwaway content to be removed in step 11.

Done when: astro build and vitest run pass; deliberately remove a required field
then the cover, check that either one fails, then put them back.
```

## 5. Home page

See `home-page.md`, "Tiles" and "Genre badge" in `style-guide.md`.

**Criterion:** the `sandbox` tile is displayed in both languages and leads to its page; the "empty catalog" state is displayed if the game is temporarily removed.

**Status:** done.

**Prompt:**
```
Implement step 5 of the build plan (BUILD-PLAN.md): home page.

Build HomePage.astro and GameCard.astro following specs/home-page.md (introduction, grid,
alphabetical sort per language, lazy loading of the covers, empty catalog) and
specs/style-guide.md ("Tiles", "Genre badge").

Done when: the sandbox tile is displayed on the home page in both languages and leads to
/sandbox/ (even if the page does not exist yet); the empty state is displayed with no game.
```

## 6. Game page: out-of-game mode

Title, tagline, "Play" button, rules, controls table, message without JavaScript. See "Out-of-game mode" and "States" in `game-page.md`.

**Criterion:** `/sandbox/` and `/fr/sandbox/` display the full game entry; the "Play" button is present but inactive.

**Status:** done.

**Prompt:**
```
Implement step 6 of the build plan (BUILD-PLAN.md): game page, out-of-game mode.

Build GamePage.astro and the [slug].astro routes (two languages) following "Out-of-game
mode" in specs/game-page.md: title, badge, tagline, Play button (not wired yet),
rules from the Markdown body, styled controls table, <noscript> message. No level
selector or game host yet.

Done when: /sandbox/ and /fr/sandbox/ display the full game entry, in line with the style guide.
```

## 7. Game host: contract and lifecycle

Module loading, in-game, pause and end-of-level modes, HUD, panels, shared shortcuts, automatic pause, focus management, fullscreen. `sandbox` becomes a minimal game that exercises the whole contract.

**Criterion:** with `sandbox`, you can chain Play, play session, pause (button, `Esc`, tab change), resume, restart, end of level and return, with the keyboard as well as by touch; the chrome hides and reappears as described in `game-page.md`.

**Status:** done.

**Prompt:**
```
Implement step 7 of the build plan (BUILD-PLAN.md): game host.

Create src/games/shell/ ("Game host" and "Game contract" in
specs/technical-specifications.md) and the src/components/game-ui/ components (HUD, pause and
end panels, see "Shared game interface" in specs/style-guide.md). Implement the
modes of specs/game-page.md ("Page modes", "In-game mode", "Pause", "End of level",
loading and error states), the shared shortcuts, the automatic pause, the management of
focus and announcements ("Accessibility" in technical-specifications.md), fullscreen.

Make sandbox a minimal three-level game that exercises the whole contract (for example:
press Space or touch the play area N times to finish level N, with an "undo"
action and a statistic in the HUD). No storage or sound yet (step 8).

Done when: the whole lifecycle works with sandbox, with the keyboard and by touch, on
desktop and on mobile.
```

## 8. Shared services: storage, sound, levels

Versioned storage envelope, preferences, audio service, level selector, progress reset. See "Persistence" in `data-model.md`, "Sound" and "Persistence" in `functional-specifications.md`, "Level selector" in `game-page.md`.

**Criterion:** the progress of `sandbox` survives a reload; the "Sound" setting is kept; the reset works; the site remains usable with `localStorage` blocked.

**Status:** done.

**Prompt:**
```
Implement step 8 of the build plan (BUILD-PLAN.md): shared services.

In src/games/shell/: storage service (versioned envelope, play: keys, migrations,
unavailable storage, see "Persistence" in specs/data-model.md) with its Vitest tests;
player preferences (sound); audio service (AudioContext created on the first Play, output
node muted according to the setting, suspended during pause, see "Sound" in
specs/functional-specifications.md). Add the level selector and the reset
with confirmation (specs/game-page.md, "Level selector" in specs/style-guide.md).

Make sandbox save its progress and play a simple sound, to exercise these services.

Done when: progress and sound setting kept after a reload; reset
working; no crash with localStorage blocked.
```

## 9. "About" page and licenses

See `about-page.md`.

**Criterion:** `/about/` and `/fr/about/` display all the sections; the "License" link in the footer leads to the `#license` anchor; the `LICENSE` file (CC0 1.0 Universal) exists at the root.

**Status:** done.

**Prompt:**
```
Implement step 9 of the build plan (BUILD-PLAN.md): About page and licenses.

Create src/content/pages/about.en.md and about.fr.md, AboutPage.astro and the routes, following
specs/about-page.md (sections, anchors, font and icon credits). Add the
LICENSE file (CC0 1.0 Universal) at the root. Wire the footer links, including the "Created by" link (see "Footer"
in specs/style-guide.md).

Done when: the page is displayed in both languages, the footer links lead to the
right anchors.
```

## 10. SEO and accessibility

Meta, alternate links, Open Graph, sitemap, robots, skip link, audit. See "SEO" and "Accessibility" in `technical-specifications.md`.

**Criterion:** each page has its meta and its `hreflang` links; `sitemap.xml` lists all the pages in both languages; Lighthouse (mobile) above 90 in accessibility, best practices and SEO on the home page, `/sandbox/` and `/about/`.

**Status:** done.

**Prompt:**
```
Implement step 10 of the build plan (BUILD-PLAN.md): SEO and accessibility.

Add to BaseLayout the elements of "SEO" (specs/technical-specifications.md): title,
description, canonical, hreflang, Open Graph, Twitter Card, with public/og-image.png
("Default share image" in specs/style-guide.md). Create src/pages/sitemap.xml.ts and
public/robots.txt. Add the skip link and check every point of "Accessibility"
(technical-specifications.md), in particular the focus management of the game host.

Done when: Lighthouse mobile above 90 in accessibility, best practices and SEO
on /, /sandbox/ and /about/, in both languages.
```

## Games

Each game has its plan and its status in its specs folder. This list only gives the build order.

1. **Tilt**: `specs/tilt/BUILD-PLAN.md`. Prerequisites: steps 1 to 10.
2. **Prism**: `specs/prism/BUILD-PLAN.md`. Prerequisites: Tilt merged.
3. **Fold**: `specs/fold/BUILD-PLAN.md`. Prerequisites: Prism merged.
4. **Delta**: `specs/delta/BUILD-PLAN.md`. Prerequisites: Fold merged.
5. **Leap**: `specs/leap/BUILD-PLAN.md`. Prerequisites: Prism merged. Built before Fold and Delta, out of the list order.
6. **Slash**: `specs/slash/BUILD-PLAN.md`. Prerequisites: Delta and Leap merged (Slash extracts the shared loop from them).
7. **Coffer**: `specs/coffer/BUILD-PLAN.md`. Prerequisites: Delta, Leap and Lantern merged (Coffer uses `unlock.ts` and the resume of a level in progress, added to the shared core by Lantern); independent of Slash.
8. **Lantern**: `specs/lantern/BUILD-PLAN.md`. Prerequisites: Delta, Leap and Slash merged (Lantern uses `unlock.ts` and the shared loop); adds the resume of a level in progress to the shared core.

## 11. Removing the test game

Prerequisites: Tilt and Prism merged.

**Criterion:** no trace of `sandbox` left; the home page only displays Tilt and Prism; build and tests pass.

**Status:** done.

**Prompt:**
```
Implement step 11 of the build plan (BUILD-PLAN.md): removing the test game.

Delete everything related to sandbox (content, cover, src/games/sandbox/, translations,
any references). Check that no shared core code depended on it.

Done when: grep -ri sandbox no longer returns anything outside of BUILD-PLAN.md; the home page
only displays Tilt and Prism; astro build and vitest run pass.
```

## 12. Deployment

GitHub Pages deployment job, custom domain, 404 page (see `not-found-page.md`) and favicon (see "Favicon" in `style-guide.md`), both done. See "Hosting and deployment" in `technical-specifications.md`. Merging `dev` into `main` publishes the site.

Prerequisites: Tilt and Prism merged, step 11 done, so as to publish neither an empty catalog nor the test game.

**Criterion:** a push to `main` deploys the site to `https://play.heubes.io` over HTTPS; an unknown URL, with or without a trailing slash (`/xxxx`, `/fr/xxxx`), displays the 404 page, and `/about` redirects to `/about/`; the share preview of the home page and of a game page, in both languages, displays title, description and image in Facebook's Sharing Debugger and LinkedIn's Post Inspector; a failing test blocks the deployment.

**Status:** done.

**Prompt:**
```
Implement step 12 of the build plan (BUILD-PLAN.md): deployment.

Add the deployment job to .github/workflows/ci.yml (on push to main only, after
the check job, see "Hosting and deployment" in
specs/technical-specifications.md). The favicon and the 404 page are already in place, and the
domain is declared in the Pages settings, not through a CNAME file. List for me the
settings to make on the GitHub side (Pages: GitHub Actions source, domain, HTTPS) and on the DNS side
(CNAME record), which I will do myself.

Done when: the site is served at https://play.heubes.io; a deliberately broken test
on a branch blocks the workflow.
```

# Technical specifications

## Technical stack

### Site generation

- **Astro**, in pure static generation (`output: 'static'`), with no server adapter.
- **TypeScript** in strict mode for all code (pages, components, games, scripts).
- Astro's native multilingual routing (see "URL structure").

### CSS / UI

- Native CSS with custom properties. The style guide tokens (`style-guide.md`) are declared only once, in `src/styles/tokens.css`.
- Scoped styles of Astro components for the site chrome and the shared game interface.
- No UI framework (React, Vue, Svelte...): the site's interactivity is limited to the game host, written in plain TypeScript.

### Fonts

- **Chakra Petch** (600, 700) for headings and the game interface, **Inter** (variable, 400 to 600) for text. See "Typography" in `style-guide.md`.
- `woff2` files (latin and latin-ext subsets) hosted by the site in `public/fonts/<family>/`, along with their license (SIL Open Font License). No call to a third-party font service.
- `font-display: swap`. Preloading (`<link rel="preload">`) of the two most used latin files: Inter and Chakra Petch 700.

### Icons

SVG icons from Lucide (ISC license), copied one by one into `src/icons/` and rendered inline by an `Icon.astro` component. No icon package as a dependency. List of icons in "Iconography" (`style-guide.md`).

### Games

- Each game is a standalone TypeScript module (`src/games/<slug>/`), loaded only on its page.
- The rendering technique is free and chosen game by game (DOM and CSS, SVG, Canvas 2D, WebGL, third-party engine), documented in the game's `technical-specifications.md`. A third-party engine is a new dependency, to be discussed before adding it.
- Sound: Web Audio API, through the host's audio service (see "Game contract").

### What we do not use

- No UI framework and no Tailwind.
- No backend, database or external API.
- No audience measurement tool and no cookie.
- No third-party CDN at runtime: everything is served from the site.
- No end-to-end tests for now (see "Tests").

## Hosting and deployment

- **GitHub Pages**, custom domain `play.heubes.io`, declared in the repository's Pages settings (when publishing through GitHub Actions, GitHub ignores any `CNAME` file), DNS `CNAME` record to `<account>.github.io`, HTTPS enforced.
- **GitHub Actions**, single workflow `.github/workflows/ci.yml`:
  - on every pull request and every push: `npm ci`, type checking (`astro check`), unit tests (`vitest run`), level difficulty checks (`npm run test:difficulty`), build (`astro build`), end-to-end tests on the build (`playwright test`);
  - on push to `main` only, if all steps pass: deployment of the `dist/` folder to GitHub Pages (`actions/upload-pages-artifact`, `actions/deploy-pages`).
- A failing test or type check blocks the deployment.

## Dependencies (pinned versions)

Exact versions in `package.json` (no `^` or `~`), `package-lock.json` committed.

| Package | Type | Role |
|---|---|---|
| `astro` | dependency | Site generation. |
| `@astrojs/markdown-satteri` | dependency | Astro's default Markdown engine, already installed by `astro`: imported in `astro.config.mjs` to plug plugins into it: external links in a new tab (see "Navigation" in `functional-specifications.md`), column labels and ARIA roles of tables (see "Accessibility" in `game-page.md`). Same version as the one required by `astro`. |
| `typescript` | dev | Typing. |
| `@astrojs/check` | dev | Type checking of `.astro` and `.ts` files. |
| `vitest` | dev | Unit tests (see "Tests"). |
| `@playwright/test` | dev | End-to-end tests of the game host (see "Tests"). Only Chromium is installed (`npx playwright install chromium`, with its system dependencies in CI). |
| `@types/node` | dev | Node types for the scripts in `scripts/`, checked by `astro check`. Major version aligned with the project's minimum Node version (22, imposed by `astro`), so as not to type any API missing from that runtime. |

The chosen versions are the latest stable version of each package at the time of step 1 of `BUILD-PLAN.md`, provided they are compatible with each other: TypeScript stays on 6.x as long as `@astrojs/check` does not accept 7 (peer `typescript ^5 || ^6`). Any other dependency is discussed before adding it and documented here (site dependency) or in the game's `technical-specifications.md` (game-specific dependency).

## File structure

```
.github/workflows/ci.yml
playwright.config.ts           end-to-end test configuration
vitest.difficulty.config.ts    configuration of the level difficulty checks (*.difficulty.ts)
e2e/                           end-to-end tests (*.e2e.ts)
public/
  robots.txt
  og-image.png                 default share image
  favicon.svg, favicon.ico, apple-touch-icon.png   favicon (see "Favicon" in style-guide.md)
  covers/<slug>.webp
  fonts/<family>/*.woff2, OFL.txt
src/
  content.config.ts            content collections schema
  content/
    content.test.ts            cross-file validation checks
    games/<slug>.en.md, <slug>.fr.md
    pages/about.en.md, about.fr.md
  i18n/
    en.json, fr.json           interface texts of the site and of the shared game interface
    index.ts                   access to translations
  icons/*.svg, LICENSE         Lucide icons and their license (ISC)
  styles/
    tokens.css                 style guide tokens
    global.css                 reset, fonts, base styles
  layouts/
    BaseLayout.astro           <head>, header, footer
  components/
    Header.astro, Footer.astro, LanguageSelector.astro, Icon.astro
    GameCard.astro
    game-ui/                   shared game interface (HUD, panels, level selector)
  views/
    HomePage.astro, GamePage.astro, AboutPage.astro
  pages/
    index.astro, about.astro, [slug].astro
    404.astro                  404 page, in English only, with no associated view
    fr/index.astro, fr/about.astro, fr/[slug].astro
    sitemap.xml.ts
  games/
    shell/                     game host: contract, lifecycle, storage, audio, i18n, shared utilities
    <slug>/
      index.ts                 entry point: exports the game definition
      logic/                   pure logic, without DOM, and its tests (*.test.ts)
      render/                  rendering and controls
      levels/                  content (levels), if the game has any
      i18n/en.json, fr.json    game texts
      <slug>.css               play area styles
scripts/                       development scripts (outside the build)
  generate-favicons.ts         favicon.ico and apple-touch-icon.png, generated from favicon.svg
```

The pages in `src/pages/` are simple entry points that pass the language to the views in `src/views/`, so as not to duplicate the markup between the two languages.

A utility only goes into `src/games/shell/` once at least two games need it. Until then, it stays in the game's folder. Current shared utilities:

- `progress.ts`: move-and-par progression, for a game with levels (level statuses and selector entries, record saved on solving, HUD stats, content of the end panel). The texts stay in the game's dictionary, which keeps its own wording, under fixed keys: `stats.moves`, `stats.par`, `stats.best`, `result.perfect` and `result.solved` (parameters `{moves}` and `{par}`).
- `dom.ts`: `fitCellSize`, the largest integer cell size that fits a board of square cells in the play area with a `--space-4` margin, under a game-specific cap. The game applies it to its rendering.
- `selection.ts`: `nextSelection`, the keyboard selection that follows an arrow key. Among candidates whose on-screen position the game provides, it picks the one located strictly in the direction of the arrow that minimizes `distance along the axis + 2 × perpendicular offset`. If there is none, the selection does not move. Prism and Delta use it. The starting selection stays specific to each game, because it depends on the order of its elements.
- `unlock.ts`: `getUnlockEntries`, the selector entries for a game whose levels unlock one after another. A saved level is `completed`, or `perfect` according to a rule given by the game. The first unsaved level that follows a saved level (or level 1) is `available`. The others are `locked`. The save format and the record stay specific to the game. Leap, Delta, Slash and Lantern use it.
- `loop.ts`: `startFixedStepLoop`, the fixed-step `requestAnimationFrame` loop of real-time games. It accumulates the elapsed real time, multiplied by a speed factor that the game provides and that is read on every frame (0 holds time, 0.2 slows it down). It applies as many steps as needed, up to a per-frame cap beyond which the lag is dropped, and gives each frame the fraction of the next step already elapsed, for interpolation. A step that ends the level stops the catch-up. `pause()` stops the loop and forgets the accumulated time; `resume()` restarts it without catch-up. The step duration, the cap, the game state, the inputs and the end of level stay specific to the game. Delta, Leap, Slash and Lantern use it; Slash uses it for its slow motion.

### Content collections schema (indicative)

```ts
// src/content.config.ts
const games = defineCollection({
  loader: glob({
    pattern: '*.{en,fr}.md',
    base: './src/content/games',
    generateId: ({ entry }) => entry.replace(/\.md$/, ''),
  }),
  schema: z.object({
    title: z.string().max(30),
    tagline: z.string().max(90),
    genre: z.enum(['puzzle', 'platformer', 'hack-and-slash', 'point-and-click', 'action-adventure', 'real-time-strategy']),
  }),
});
```

The identifier of an entry is `<slug>.<locale>` (`tilt.en`), from which the slug and the language are derived. Without `generateId`, the loader derives the identifier from the file name by removing the dot (`tilten`), which makes slug and language impossible to separate.

## Architecture

### Rendering

All pages are generated at build time. The only JavaScript sent to the browser is that of the game page: the game host and the game module. The home, "About" and 404 pages send no JavaScript, apart from what the header strictly needs, if anything.

### URL structure

| Page | English | French |
|---|---|---|
| Home | `/` | `/fr/` |
| Game | `/<slug>/` | `/fr/<slug>/` |
| About | `/about/` | `/fr/about/` |
| 404 | Any unknown URL (`404.html`) | Same page, in English (see `not-found-page.md`) |

Astro i18n configuration: `defaultLocale: 'en'`, `locales: ['en', 'fr']`, `prefixDefaultLocale: false`. URLs with a trailing slash.

### Interface texts

- Texts of the site and of the shared game interface: `src/i18n/en.json` and `fr.json`, hierarchical keys in kebab-case (`footer.license`, `game.pause.resume`).
- Game-specific texts: `src/games/<slug>/i18n/`, loaded with the game module and exposed by the game context (`t()`).
- A key missing in one language is a validation error (see `data-model.md`), never a silent fallback to the other language.

### Game host

The game host (`src/games/shell/`) is the client script of the game page. It:

- loads the game module by dynamic import (`import.meta.glob('/src/games/*/index.ts')`), which produces one chunk per game; loading starts as soon as the page is idle (`requestIdleCallback`), so that "Play" responds without delay;
- manages the page modes (out-of-game, in-game, pause, end of level) described in `game-page.md`;
- displays the HUD, the panels and the level selector, whose markup is generated at build time by the `game-ui/` components;
- captures the shared shortcuts (`Esc`, `P`, `R`), the loss of focus (`visibilitychange`, `blur`) and fullscreen;
- provides the game with its context (storage, audio, translations, HUD, announcements);
- calls the game's lifecycle methods.

### Game contract

Indicative interface, to be refined during implementation without changing its spirit:

```ts
// src/games/<slug>/index.ts default-exports a GameDefinition
export interface GameDefinition {
  // Absent for a game without levels: the selector is then not displayed.
  getLevels?(storage: GameStorage): LevelEntry[];
  // Game-specific actions displayed in the HUD (e.g. undo a move).
  actions?: GameAction[];
  // Save format. Absent: version 1, without migration.
  save?: SaveFormat;
  create(context: GameContext): GameInstance;
}

export interface SaveFormat {
  version: number;
  // migrations[n] converts the data of a save in version n to version n + 1.
  migrations?: Record<number, (data: unknown) => unknown>;
}

export interface LevelEntry {
  id: string;
  label: string;
  status: 'locked' | 'available' | 'completed' | 'perfect';
  inProgress?: boolean;  // level started and kept by the game (see "Level resume" in game-page.md)
}

export interface GameAction {
  id: string;
  icon: string;          // name of an icon from src/icons/
  labelKey: string;      // game translation key
  shortcut?: string;     // KeyboardEvent.key value, displayed in the tooltip, by its name for `Escape`, `' '` and `Backspace` (shared texts `game.keys.*`)
}

export interface GameContext {
  container: HTMLElement;        // play area, empty, sized by the host
  locale: 'en' | 'fr';
  t(key: string, params?: Record<string, string | number>): string;
  storage: GameStorage;          // key play:<slug>, versioned envelope managed by the host
  audio: GameAudio;
  hud: {
    setLevelLabel(label: string): void;
    setStats(stats: { id: string; label: string; value: string }[]): void;
    setActionEnabled(actionId: string, enabled: boolean): void;
  };
  announce(message: string): void;   // aria-live region
  reducedMotion(): boolean;
  complete(result: LevelResult): void;
  signal: AbortSignal;               // aborted on destruction: listeners added with { signal }
}

export interface LevelResult {
  status: 'completed' | 'perfect' | 'failed';
  stats: { label: string; value: string }[];
  message?: string;
}

export interface GameStorage {
  read<T>(): T | undefined;
  write<T>(data: T): void;
}

export interface GameAudio {
  context(): AudioContext | undefined; // undefined until the player has interacted
  output(): AudioNode | undefined;     // output node of the play session, muted by the host according to the Sound setting
}

export interface GameInstance {
  start(levelId?: string): void;
  pause(): void;
  resume(): void;
  restart(): void;
  action?(actionId: string): void;
  resize?(): void;
  destroy(): void;
}
```

Rules:

- The game only touches its `container`. It accesses neither the rest of the DOM, nor `localStorage`, nor `document` for global listeners (the shared shortcuts belong to the host). Its keyboard listeners are set on `container`, which receives focus during the play session.
- `pause()` stops every animation loop, every timer and all input handling. `resume()` restarts them.
- `start()` and `restart()` leave the game running, even if it was paused or if the level was over. The host does not call `resume()` afterwards.
- `index.ts` is also imported at build time, to generate the HUD action buttons. It does not access the DOM at module level and does not import its stylesheet. The host loads `<slug>.css` with the module and injects it into the page.
- The host sets the `.game-<slug>` class on `container`.
- `destroy()` releases all resources. Using `signal` for listeners is mandatory.
- A game that keeps a level in progress saves its state itself in its save and reports it through `inProgress` in `getLevels`. `start(levelId)` resumes that state if it exists; `restart()` erases it and starts the level over from the beginning. The host asks for confirmation before calling `restart()` on a level in progress (see "Level resume" in `game-page.md`).
- `complete()` is called only once per level. The game no longer handles any input afterwards, until the next `start()` or `restart()`.
- Save versioning is declared by the game (`save`: version number and migrations) and applied by the host (see "Persistence" in `data-model.md`). A migration that throws an exception makes the save unmigratable.

## Rules shared by all games

### Logic / rendering separation

- `logic/` contains the game state and rules in pure TypeScript: no access to the DOM, to browser APIs, to real time or to `Math.random`. Randomness goes through a seeded pseudo-random generator, injected.
- The functions of `logic/` take a state and return a new state, without mutation. Undoing a move is achieved by keeping the previous states.
- `render/` reads the state and translates it into display, and translates the player's inputs into calls to `logic/`.
- Real-time games (platformer, action) apply the same separation: `logic/` exposes a fixed-duration simulation step function, testable without an animation loop.

### Controls

- Pointer: Pointer Events only (no separate `mouse*` or `touch*` listeners). `touch-action: none` on the play area during the play session. A mouse-specific control is distinguished by `pointerType`.
- Touch targets: at least 44 × 44 CSS px for interface buttons; at least 32 × 32 px for the touchable elements of a game grid, which cannot always fit at 44px on a phone in landscape (the WCAG 2.2 AA minimum is 24px).
- An input received during an animation finishes it immediately, then is handled: the game neither loses nor queues an input. In a real-time game, the simulation is not an animation (see "Animations"): an input neither finishes nor speeds it up.

### Animations

- Animations go through CSS, the Web Animations API or the game's render loop, never through timers.
- In a real-time game, the simulation (movements of units, of characters) is not an animation: it does not change in reduced motion (see "Reduced motion" in `functional-specifications.md`).
- `context.reducedMotion()` is read again at the start of each level. The game's `technical-specifications.md` states what each animation becomes in reduced motion.

### Sound

- Sounds are synthesized with Web Audio or loaded from files (`.mp3`, for Safari compatibility) placed in `src/games/<slug>/sounds/`.
- Every sound is connected to `context.audio.output()`, read again at the moment each sound is played. A game does not create its own `AudioContext`.
- The host keeps a single `AudioContext` for the whole visit, but provides a fresh output node for each play session: on exit, it disconnects the one of the finished play session. A sound still playing or scheduled can therefore no longer be heard, and does not resume in the next play session when the host resumes the `AudioContext`. A game does not need to stop its sounds in `destroy()`.

### Performance

- 60 frames per second targeted on a recent mid-range mobile device.
- A game's module stays lightweight. A game-specific budget can be set in its `technical-specifications.md`.

## Tests

- **Tools**: Vitest for unit tests, colocated with the tested code (`logic/*.test.ts`); Playwright for end-to-end tests, in `e2e/*.e2e.ts` (a suffix that keeps them away from Vitest). The slow level difficulty checks of a game, when it has any, are in `logic/*.difficulty.ts`, kept away from `vitest run` and run by `npm run test:difficulty` (configuration `vitest.difficulty.config.ts`).
- **Mandatory scope**: the pure logic of each game (`logic/`), the content of the games (validity of the levels, see each game's `game-model.md`) and the pure utilities of `shell/` (storage envelope, migrations, progression).
- **Traceability**: each acceptance criterion of a game spec carries an identifier (`AC-01`, `AC-02`...). A criterion about the logic is covered by at least one test whose name starts with this identifier (`it('AC-03: a block stops on a sticky tile', ...)`). Criteria marked "manual check" are checked in the browser, on desktop and on mobile, at the "done when" criterion of the matching step of the game's `BUILD-PLAN.md`.
- **End to end**: the lifecycle of the game host, which depends on the real DOM, focus and layout. Scenarios: start a game; pause (focus trapped, resume, restart); end of level and next level; exit (focus on "Play", selector up to date, progression kept after reload); progression reset. They play the first level of Tilt in English, in Chromium only, on the built site (`astro preview`), and test neither the rendering nor the rules of the games.
- **Out of scope**: rendering, DOM and animations outside these scenarios, visual tests, other browsers.
- Tests run in CI and block the deployment (see "Hosting and deployment").

## Content validation

The rules of `data-model.md` ("Constraints and validation rules") are checked automatically: the Zod schema of the content collections makes the build fail, and the cross-file checks (cover and entry point present, mandatory sections of the rules, identical translation keys, uniqueness of titles) are written as Vitest tests in `src/content/content.test.ts`.

## Accessibility

- WCAG 2.2 level AA for the site and the shared game interface.
- Full keyboard navigation, focus always visible (see "Focus" in `style-guide.md`).
- Focus management by the host: it moves to the play area when a play session starts, to the panel opened on pause or at the end of a level (focus trapped in the panel), and returns to the "Play" button when leaving the play session.
- The play area has an accessible name (game title) and a description that points to the controls. Important state changes (move played, goal reached, level completed) are announced through `context.announce()`.
- A piece of game information is never conveyed by color alone: shape, symbol or text doubles it.
- Correct `lang` on `<html>`; skip link to the main content.
- An external link, opened in a new tab (see "Navigation" in `functional-specifications.md`), signals it to screen readers: `aria-describedby` points to a hidden text, present once per page in `BaseLayout` (`link.new-tab` in `src/i18n/`).

## SEO

- `<title>`: `<page title> | play.heubes.io` (home: `play.heubes.io | <site tagline>`).
- Meta description: the game's tagline, or a dedicated text for the home page and "About" (in `src/i18n/`).
- `<link rel="canonical">`, `<link rel="alternate" hreflang>` for `en`, `fr` and `x-default` (English).
- Open Graph: site name (`og:site_name`, "play.heubes.io"), page language (`og:locale`, `en_US` or `fr_FR`, the other one as `og:locale:alternate`), title, description, URL and image. The image is the game's cover on its page, the site's generic image elsewhere, declared with its type, its dimensions and an alternative text (`src/i18n/`). Absolute URLs, built from `site` in `astro.config.mjs`. Twitter Card `summary_large_image`, which reuses the Open Graph tags, plus `twitter:image:alt`.
- Covers serve as share images as is, in WebP: the format is accepted by the main platforms (Facebook, X, LinkedIn, Slack, Discord, iMessage, WhatsApp). The generic image stays in PNG.
- `<meta name="theme-color">` set to the value of `--color-bg`, so that the interface of mobile browsers blends into the site's background.
- `sitemap.xml` generated by an Astro endpoint (`src/pages/sitemap.xml.ts`), without dependency. Static `robots.txt` that references it.
- 404 page: `noindex`, no `canonical`, no `hreflang`, no Open Graph, absent from the sitemap (see `not-found-page.md`).

## Naming conventions

- Slugs, data files, CSS classes, translation keys: kebab-case.
- Astro components: PascalCase (`GameCard.astro`).
- TypeScript files: kebab-case (`level-parser.ts`). Types and interfaces in PascalCase, functions and variables in camelCase, module constants in SCREAMING_SNAKE_CASE.
- Level identifiers: specific to each game, stable over time (they serve as keys in saves).

## CSS: conventions

- Colors, sizes and durations come from the tokens (`var(--color-...)`). No hard-coded color value outside `tokens.css`, except the `theme-color` of `BaseLayout` (an HTML tag does not read custom properties, so the value is copied there from `--color-bg`) and the play area palette, declared as custom properties at the root of the play area (`.game-<slug>`) and documented in the game's `style-guide.md`.
- A game's styles are prefixed by its root class `.game-<slug>` and do not overflow the play area.
- Mobile first, `min-width` in media queries.
- `@media (prefers-reduced-motion: reduce)` handled in every stylesheet that animates.

## JavaScript: conventions

- Strict TypeScript, with `noUncheckedIndexedAccess`. No `any`; `unknown` then narrowing for external data (saves, JSON).
- ES modules, named exports, except the default export of `GameDefinition` in `src/games/<slug>/index.ts`.
- No global variable and no module-level state in a game: the whole state of an instance lives in `create()`.

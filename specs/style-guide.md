# Style guide

## Direction

A modern game launcher, with a single dark theme. Deep background, highlighted game cards, a vivid accent color for focus and actions, strong visual feedback on hover and focus (slight elevation, glowing outline). The site chrome stays understated to leave the spotlight to the art direction of each game, which can range from a clean puzzle to pixel art.

This style guide applies to the site chrome and to the shared game interface. The play area has its own art direction, defined in the game's `style-guide.md` (see "What a game can override").

## Colors

Tokens declared in `src/styles/tokens.css`. Contrasts computed according to WCAG 2.2, on `--color-bg` unless stated otherwise.

### Surfaces

| Token | Value | Usage |
|---|---|---|
| `--color-bg` | `#0B0F17` | Background of the page and of the play area. |
| `--color-surface` | `#131A26` | Tiles, footer, HUD. |
| `--color-surface-raised` | `#1B2433` | Panels, level buttons, hovered elements. |
| `--color-border` | `#2B3648` | Borders and separators, decorative only. |
| `--color-scrim` | `rgb(6 9 14 / 0.72)` | Scrim behind the pause and end panels. |

### Text

| Token | Value | Contrast | Usage |
|---|---|---|---|
| `--color-text` | `#E9EEF6` | 16.5:1 | Main text, headings. |
| `--color-text-muted` | `#9BA7BA` | 7.9:1 (6.4:1 on `surface-raised`) | Secondary text, labels, footer. |

### Accents and states

| Token | Value | Contrast | Usage |
|---|---|---|---|
| `--color-accent` | `#3BD9F5` | 11.4:1 | Primary action, links, focus, next level to play, mark of a level in progress. |
| `--color-accent-hover` | `#7BE7FA` | | Hover of the primary action. |
| `--color-on-accent` | `#06121A` | 11.2:1 on `accent` | Text on an accent background. |
| `--color-highlight` | `#FF5FA2` | 6.8:1 | Occasional emphasis: perfect result, star. Never for an action. |
| `--color-success` | `#5EE08F` | 11.5:1 | Level completed, confirmation. |
| `--color-warning` | `#FFC857` | 12.5:1 | Warning. |
| `--color-danger` | `#FF6B6B` | 6.9:1 | Destructive action (reset the progression). |

### Glows

| Token | Value | Usage |
|---|---|---|
| `--glow-accent` | `0 0 0 1px var(--color-accent), 0 0 20px rgb(59 217 245 / 0.35)` | Hover and focus of tiles, next level to play. |
| `--glow-highlight` | `0 0 0 1px var(--color-highlight), 0 0 20px rgb(255 95 162 / 0.35)` | `perfect` level, perfect result panel. |

## Typography

| Role | Font | Weight | Specifics |
|---|---|---|---|
| Headings, logo, buttons, HUD, badges | Chakra Petch | 600, 700 | Slightly spaced lettering (`0.02em`); short labels in spaced capitals (`0.08em`). |
| Body text, descriptions, rules | Inter | 400 to 600 | |
| Numbers of the HUD and of the results | Chakra Petch | 700 | `font-variant-numeric: tabular-nums`, so that counters do not shift. |

Scale (`--font-size-*`): `xs` 0.75rem, `sm` 0.875rem, `base` 1rem, `lg` 1.25rem, `xl` 1.5rem, `2xl` 2rem, `3xl` 2.75rem.

- Line height: 1.6 for text, 1.15 for headings.
- Line length of body text: 68 characters at most.
- Page title (`h1`): `2xl` on mobile, `3xl` from 640 px.

## Spacing, grid and responsive

- Spacing (`--space-*`), base 4 px: `1` 4px, `2` 8px, `3` 12px, `4` 16px, `5` 24px, `6` 32px, `7` 48px, `8` 64px.
- Radii: `--radius-sm` 6px (badges), `--radius-md` 10px (buttons), `--radius-lg` 16px (tiles, panels).
- Breakpoints: 640px and 1024px. Mobile-first design.
- Container: maximum width 1200px, side margins of `--space-4` on mobile, `--space-5` from 640px, `--space-6` from 1024px.
- Safe areas (notches, home bar) respected with `env(safe-area-inset-*)`, in particular for the footer, the HUD and the play area.

### Layers (`z-index`)

| Layer | Value | Content |
|---|---|---|
| Content | 0 | Pages. |
| Chrome | 10 | Header and footer, outside a play session. |
| Play session | 100 | Play area and HUD in "in-game" mode. |
| Panels | 200 | Scrim and panels (pause, end of level, confirmation). |
| Chrome on pause | 300 | Header and footer shown again during pause and end of level. |

## Animations

| Token | Value | Usage |
|---|---|---|
| `--duration-fast` | 120ms | Hovers, button state changes. |
| `--duration-base` | 200ms | Appearance of panels, mode transitions. |
| `--duration-slow` | 320ms | Emphasis of a result. |
| `--ease-out` | `cubic-bezier(0.2, 0.8, 0.2, 1)` | Appearances, elevations. |
| `--ease-in-out` | `cubic-bezier(0.6, 0, 0.4, 1)` | Movements. |

In reduced motion: no more translation or scaling, only opacity transitions are kept, in `--duration-fast`.

## Site components

### Header

- Height 56px (64px from 1024px), background `--color-bg`, bottom border `--color-border`, sticky at the top of the page.
- On the left, the text logo: "play" in `--color-accent` followed by ".heubes.io" in `--color-text-muted`, Chakra Petch 700, `lg`. Link to the home page of the current language.
- On pause and at the end of a level (see "Page modes" in `game-page.md`), the logo is followed by the name of the game: separator "/" in `--color-text-muted`, then the title in `--color-text`, same font as the logo, as plain text (not a link). The language selector is then hidden, which leaves room for the title from 320px; a title that is too long stays truncated with an ellipsis.
- On the right, the language selector: two text buttons "EN" and "FR" in Chakra Petch 600 `sm`. The current language is in `--color-accent`, underlined, with `aria-current="true"`; the other one in `--color-text-muted`, `--color-text` on hover. No flags.
- Skip link: first focusable element of the page, "Skip to content" / "Aller au contenu" (French), to `#main`. Off screen as long as it does not have focus; on focus, it appears over the header, aligned with the container margin, with the look of a primary button. It is in the header, so hidden with it during a play session.

### Footer

- Fixed at the bottom of the screen, on all pages, except during a play session (see `game-page.md`).
- Height 40px plus the bottom safe area, background `--color-surface`, top border `--color-border`, `sm` text in `--color-text-muted`, centered. Below 640px, `xs` text and tighter separators (`--space-1`), so that the content fits on one line from 320px wide.
- Content, separated by middle dots: "License" (link to the licenses section of "About"), "About" (link to "About"), "Created by Christophe Heubès" (link to https://christophe.heubes.org/, opened in a new tab like any external link, see "Navigation" in `functional-specifications.md`). In French: "Licence", "À propos", "Créé par Christophe Heubès".
- Links turn `--color-text` on hover and focus.
- The page body has a bottom margin equal to the footer height, so that nothing is hidden beneath it.

### Buttons

| Variant | Appearance | Usage |
|---|---|---|
| Primary | Background `--color-accent`, text `--color-on-accent`, Chakra Petch 600 in capitals, height 48px, `--radius-md`. Hover: `--color-accent-hover` and `--glow-accent`. | A single primary action per screen ("Play", "Next level"). |
| Secondary | Transparent background, border `--color-border`, text `--color-text`. Hover: border `--color-accent`. | Alternative actions ("Replay", "Levels"). |
| Icon | 44px square, 24px icon in `--color-text-muted`. Hover: background `--color-surface-raised`, icon `--color-text`. Accessible name and tooltip mandatory. | HUD. |
| Danger | Like the secondary one, text and border in `--color-danger`. Hover: background `--color-danger`, text `--color-bg` (6.9:1). | Reset the progression. |

Disabled: opacity 0.4, no hover.

Loading: the button's icon is replaced by a 20px spinning ring (one turn in 800ms), the label stays displayed, with `aria-busy="true"`. In reduced motion, the ring no longer spins and pulses in opacity.

### Focus

2px outline in `--color-accent`, offset by 2px, on all interactive elements (`:focus-visible`). Exception: the play area itself shows no outline; the game materializes focus through its own cursor or its own selection.

### Genre badge

Chakra Petch 600 `xs` in spaced capitals, text `--color-text-muted`, 1px border `--color-border`, `--radius-sm`, padding 2px × 8px. Same appearance for all genres.

### Tiles (catalog)

- Background `--color-surface`, 1px border `--color-border`, `--radius-lg`, image corners rounded with the tile.
- 16:9 cover at the top, then, with `--space-4` margins: title (Chakra Petch 700 `xl`), tagline (Inter `sm`, `--color-text-muted`), genre badge.
- The whole tile is a link. Hover and focus: 4px elevation, border `--color-accent`, `--glow-accent`, transition in `--duration-fast`.
- Grid: one column, two from 640px, three from 1024px, gap `--space-5`.

### Rules and controls (game page)

- Rules sections (`h2`): Chakra Petch 700 `xl`, `--space-5` spacing between sections. Inter `base` text, 68 characters at most per line.
- Controls table: width 100%, 68 characters at most, `sm` text, without horizontal scrolling. Column labels in Chakra Petch 600 `xs`, spaced capitals, `--color-text-muted`.
  - Below 640px, one card per action, the cards separated by a 1px `--color-border` border and vertical padding of `--space-3`. The action in Inter 600, then one line per column, spaced by `--space-2`: the column label on the left, over a fixed width of `--space-8` + `--space-4`, then the control, indented by `--space-3`, whose following lines stay aligned under the first one. The header row is not displayed.
  - From 640px, a table: header row, rows separated by a 1px `--color-border` border, cells with padding of `--space-3` × `--space-4`.
- Keys (Markdown inline code, `` `Space` ``): Chakra Petch 600 `sm`, background `--color-surface-raised`, 1px border `--color-border`, `--radius-sm`, padding 2px × 6px, with no line break inside a key.

## Shared game interface

Components of `src/components/game-ui/`, used by all games. Their behavior is described in `game-page.md`.

### HUD

- Bar at the top of the screen during the play session, height 56px plus the top safe area, background `--color-surface` at 85% opacity with background blur, bottom border `--color-border`.
- On the left: pause button, then level label (Chakra Petch 600 `base`).
- In the center: game statistics, each with a label (`xs`, capitals, `--color-text-muted`) above its value (Chakra Petch 700 `lg`, tabular numbers).
- On the right: game actions (e.g. undo), restart, sound, fullscreen (if available).
- Below 640px, the level label is hidden if space runs short; the statistics and the buttons stay visible.

### Play area

Takes up the whole height below the HUD, background `--color-bg` by default. The game centers its content in it and can override the background.

### Panels (pause, end of level, confirmation)

- `--color-scrim` scrim over the play area, centered panel: background `--color-surface-raised`, `--radius-lg`, maximum width 400px, padding `--space-6`.
- Title in Chakra Petch 700 `2xl`, followed on pause and at the end of a level by the level label (Chakra Petch 600 `base`, `--color-text-muted`), then statistics as a label / value list, then the buttons stacked at full width (the primary one first).
- Appearance: fade and scale from 0.96 to 1 in `--duration-base`.
- Failed level: same panel, without icon or glow.
- Perfect result: star icon in `--color-highlight` above the title, `--glow-highlight` on the panel, emphasis in `--duration-slow`.

### Level selector

- Grid of 64px square buttons (56px below 640px), gap `--space-3`, level number in Chakra Petch 700 `lg`.

| Status | Appearance |
|---|---|
| `locked` | Background `--color-surface`, number in `--color-text-muted` replaced by a padlock icon, disabled. |
| `available` | Background `--color-surface-raised`, border `--color-border`. |
| `completed` | Like `available`, with a small check mark in `--color-success` in the top right corner. |
| `perfect` | Like `available`, with a small star in `--color-highlight` in the top right corner and a `--color-highlight` border. |

- A level in progress (see "Level resume" in `game-page.md`) also carries a small `play` icon in `--color-accent` in the bottom right corner.
- The first `available` level (the next one to play) carries `--glow-accent`.
- The status is also given in the button's accessible name ("Level 4, completed").
- 404 page variant (see `not-found-page.md`): same cells, decorative and non-interactive. Level 404 keeps its number, in `--color-text-muted` on a `--color-surface` background, with a small padlock icon in `--color-text-muted` in the top right corner, and carries `--glow-accent`. The other levels follow the status table.

### Orientation prompt

Fullscreen panel, a device icon that rotates and a short message, for games that impose an orientation (see `functional-specifications.md`).

## What a game can override

A game's `style-guide.md` freely defines, in the play area only:

- its palette, declared as custom properties on `.game-<slug>`;
- its shapes, sprites, scenery, effects and animations;
- its display fonts, if they are hosted by the site and under a compatible license;
- its sounds.

It does not override the site chrome, the HUD, the panels, the level selector or the buttons. If it needs a variant of these components, the variant is first added to this file.

Game elements respect the WCAG non-text contrasts (3:1 against their background) and never convey a piece of information by color alone.

## Images

### Cover images

- `public/covers/<slug>.webp`, 16:9 format, 1280 × 720 px, 120 KB at most.
- An illustration or a staged screenshot of the game, without embedded text (the title is displayed by the tile).
- Readable at small size: the catalog tile displays it about 360px wide on mobile.

### Default share image

`public/og-image.png`, 1200 × 630 px, text logo of the site on `--color-bg`. Used by the home page and "About".

### Favicon

- Design: a "p" in `--color-accent`, in the spirit of the Chakra Petch 700 "p" of the text logo (straight stem, rectangular bowl with chamfered right angles), centered on a `--color-bg` square with rounded corners. The outline is vectorized in the file, without depending on the font.
- Files in `public/`:
  - `favicon.svg`: the source, on a 32-unit grid;
  - `favicon.ico`: 16 and 32 px, for browsers that request `/favicon.ico` on their own;
  - `apple-touch-icon.png`: 180 px, full square, without rounded corners or transparency (iOS applies its own mask).
- `favicon.ico` and `apple-touch-icon.png` are generated from `favicon.svg` by `scripts/generate-favicons.ts` (requires `rsvg-convert`, from librsvg), to be run again after any change to the SVG.
- Declared by `BaseLayout` on all pages. No manifest: installing to the home screen is out of scope (see `functional-specifications.md`).

## Iconography

Lucide icons (see "Icons" in `technical-specifications.md`), 2px stroke, size 24px in buttons, 16px in status badges. Initial list:

| Lucide icon | Usage |
|---|---|
| `play` | "Play" button, mark of a level in progress. |
| `pause` | Pause (HUD). |
| `rotate-ccw` | Restart the level. |
| `undo-2` | Undo a move (game action). |
| `volume-2`, `volume-x` | Sound on, muted. |
| `maximize`, `minimize` | Enter and exit fullscreen. |
| `layout-grid` | Back to the level selector. |
| `chevron-right` | Next level. |
| `lock`, `check`, `star` | Level statuses. |
| `smartphone` | Orientation prompt. |
| `lightbulb` | Ask for a hint (game action, Coffer). |
| `flame` | Veil or relight the lantern (game action, Lantern). |
| `door-open` | Go back to the room's entrance (game action, Lantern). |

Adding an icon requires declaring it first in this table.

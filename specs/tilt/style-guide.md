# Style guide: Tilt

## Art direction

A physical game board, clean and tactile: a dark board resting in the play area, raised walls, and brightly colored blocks, like glossy candy pieces engraved with a symbol. The movement should convey a sense of weight: acceleration while sliding, a small squash on impact.

## Palette

Custom properties declared on `.game-tilt`. Contrasts measured against `--tilt-floor`.

| Custom property | Value | Contrast | Usage |
|---|---|---|---|
| `--tilt-floor` | `#161E2C` | | Floor cells. |
| `--tilt-grid` | `#222C3E` | | Separation between cells (decorative). |
| `--tilt-wall` | `#5A6984` | 3.0:1 | Walls. |
| `--tilt-wall-edge` | `#7B8AA6` | | Lit top edge of the walls. |
| `--tilt-sticky` | `#8B73FF` | 4.8:1 | Pattern of the sticky tiles. |
| `--tilt-amber` | `#FFB627` | 9.5:1 | Amber block and target. |
| `--tilt-azure` | `#3D9BFF` | 5.8:1 | Azure block and target. |
| `--tilt-rose` | `#FF5C8A` | 5.7:1 | Rose block and target. |
| `--tilt-mint` | `#3EE0A5` | 9.9:1 | Mint block and target. |
| `--tilt-neutral` | `#8A96AD` | 5.6:1 | Neutral block. |
| `--tilt-symbol` | `#0B0F17` | 4.3:1 to 11.3:1 depending on the block | Symbol engraved on the blocks. |

## Game elements

| Element | Appearance |
|---|---|
| Board | `--tilt-floor` background, cells separated by a `--tilt-grid` hairline, rounded outer corners (`--radius-lg`), soft drop shadow on `--color-bg`. |
| Wall | Solid `--tilt-wall` cell, `--tilt-wall-edge` top edge for the raised effect, sharp corners. |
| Sticky tile | Floor with a `--tilt-sticky` dot pattern. |
| Target | Symbol of the color in outline (2px stroke), on a cell background tinted at 12% of the color. |
| Colored block | Rounded square at 84% of the cell (radius 18%), slight top-to-bottom gradient, solid `--tilt-symbol` symbol centered (40% of the cell). |
| Neutral block | Same shape, `--tilt-neutral`, diagonal hatching, no symbol. |
| Block on its target | Outer glow in its color. |
| Targeted side (mouse) | Gradient of `--tilt-wall-edge` at 35% opacity, from the targeted edge of the board inward over one cell, below the blocks. Appears and disappears without transition. |

Symbols per color: amber = circle, azure = triangle, rose = square, mint = diamond.

## Animations

Sense of weight: blocks accelerate while sliding, squash slightly on impact, the board barely tilts during the movement. Victory makes the blocks pulse in cascade. Durations and reduced motion behavior: see `technical-specifications.md`.

## Sounds

Short, muffled and woody sounds, never harsh: a whoosh on the slide, a "knock" on impact, two crystalline notes when a block finds its target (higher and higher from one color to the next: amber, azure, rose, mint), a brief arpeggio on victory. Synthesis details in `technical-specifications.md`.

## Third-party assets

None.

## Cover

The board seen in slight perspective, four colored blocks mid-slide with a motion trail, a lit target, on `--color-bg`.

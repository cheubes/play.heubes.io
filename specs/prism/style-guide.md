# Style guide: Prism

## Art direction

An optical bench in the dim light. The board is almost black, so that light is the star. The beams are vivid, with a halo that adds up where they overlap. The elements are made of glass and light metal, thin and precise, like laboratory instruments. A successful play session should feel like switching on a light installation.

## Palette

Custom properties declared on `.game-prism`. Contrasts measured against `--prism-floor`.

| Custom property | Value | Contrast | Usage |
|---|---|---|---|
| `--prism-floor` | `#111826` | | Board background. |
| `--prism-grid` | `#1E2738` | | Grid markers (decorative). |
| `--prism-wall` | `#5A6984` | 3.2:1 | Walls. |
| `--prism-metal` | `#C9D3E3` | 11.8:1 | Mirrors, element outlines, rivets. |
| `--prism-housing` | `#2B3648` | | Body of sources and targets. |
| `--prism-red` | `#FF5050` | 5.5:1 | Red beam and sector. |
| `--prism-green` | `#45F07A` | 11.8:1 | Green beam and sector. |
| `--prism-blue` | `#5B8CFF` | 5.6:1 | Blue beam and sector. |
| `--prism-yellow` | `#FFE45C` | 14.0:1 | Yellow beam. |
| `--prism-cyan` | `#5CF2FF` | 13.2:1 | Cyan beam. |
| `--prism-magenta` | `#FF5CF0` | 6.8:1 | Magenta beam. |
| `--prism-white` | `#F5F7FA` | 16.6:1 | White beam, ring of lit targets. |

## Game elements

| Element | Appearance |
|---|---|
| Board | `--prism-floor` background, a `--prism-grid` dot at each cell intersection, rounded corners (`--radius-lg`). |
| Wall | Solid `--prism-wall` cell. |
| Source | Rounded square `--prism-housing` housing, `--prism-metal` outline, a glowing notch on the emitting side, and the three sectors of its color in the center. |
| Target | `--prism-housing` disc divided into three sectors in fixed positions: red at the top, green at the bottom right, blue at the bottom left. |
| Mirror | Thick diagonal `--prism-metal` bar, with a gradient highlight. |
| Prism | Glass triangle (white fill at 12%, `--prism-white` outline), with a small red-green-blue fan inside that shows the side toward which red goes. |
| Filter | Square pane tinted with its color at 35%, `--prism-metal` outline, the three sectors of its color in a corner. |
| Turnable element | Discreet circular base under the element (the pivot). |
| Fixed element | Two `--prism-metal` rivets at the ends, no base. |
| Beam | Core of 0.08 cell in its color, halo of 0.3 cell in its color at 25% opacity, rounded ends. |
| Keyboard cursor | Rounded square around the cell, 2px `--color-accent` stroke (site token). |

### Target sectors

Each sector combines two pieces of information, readable without color:

| Primary expected | Primary received | Sector appearance |
|---|---|---|
| Yes | No | Outline only, in the color of the primary. |
| Yes | Yes | Filled, in the color of the primary. |
| No | Yes | Filled, hatched, with a small cross: extra primary. |
| No | No | Empty, no outline. |

Lit target: glowing `--prism-white` outer ring and small check mark in the center.

Sources and filters use the same sectors, in filled version only (they have no expected or received state).

## Animations

Crisp, fast toggles, like adjusting an instrument. The beam flow is slow and discreet, it brings the board to life without distracting. On victory, the light intensifies and the targets pulse in cascade. Durations and reduced motion behavior: see `technical-specifications.md`.

## Sounds

Crystalline, soft sounds: a crisp click on each toggle, a bell note when a target lights up (one note per color, all in the same pentatonic scale), a brief descending note when it turns off, a shorter and more discreet note when it receives or loses one of its primaries without lighting up or turning off, an opening chord on victory. Synthesis details in `technical-specifications.md`.

## Third-party assets

None.

## Cover

A white beam entering a prism and opening into three red, green and blue beams, sent by mirrors toward lit targets, on an almost black board.

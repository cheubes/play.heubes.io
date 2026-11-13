# Style guide: Fold

## Art direction

A print workshop, at night, under a lamp: a sheet of cream paper with a light grain, laid on the dark background of the site, printed with matte inks in the tones of traditional printing (vermilion, indigo, ochre, green). The patterns are crisp, as if fresh off a press. Folding must feel tactile: the sheet has a thickness, the folds leave a shadow, the flap lands with a slight weight.

## Palette

Custom properties declared on `.game-fold`. Contrasts measured on `--fold-paper`, unless stated otherwise. The four inks have a similar lightness (from 1.0:1 to 1.9:1 between them): only their pattern tells them apart without color (see "Game elements").

| Custom property | Value | Contrast | Usage |
|---|---|---|---|
| `--fold-paper` | `#F3EBD8` | 16.2:1 on `--color-bg` | Plain paper, patterns drawn on the inks. |
| `--fold-crease` | `#DDD0B4` | | Grid lines on the paper (decorative). |
| `--fold-paper-edge` | `#C9B996` | | Edge of the stacked layers (decorative). |
| `--fold-ink` | `#1E1B24` | 14.3:1 | Outlines, pins, inner stroke of the fold line. |
| `--fold-vermilion` | `#C8432F` | 4.1:1 | Vermilion ink. |
| `--fold-indigo` | `#2E4691` | 7.4:1 | Indigo ink. |
| `--fold-ochre` | `#9A6A12` | 4.0:1 | Ochre ink. |
| `--fold-green` | `#1F7A5C` | 4.4:1 | Green ink. |
| `--fold-pin` | `#D4A72C` | 7.6:1 on `--fold-ink` | Head of the pins. |

## Game elements

| Element | Appearance |
|---|---|
| Sheet | Adjoining squares, `--fold-paper`, light grain (noise at 4% opacity), thin `--fold-crease` grid lines, slightly rounded sheet corners. Soft drop shadow on the background. |
| Plain paper | `--fold-paper`, no pattern. |
| Ink square | Filled with its ink, with its pattern in `--fold-paper`. Patterns, all symmetrical about both axes: vermilion, three rows of three dots; indigo, three horizontal stripes; ochre, a central cross; green, a central diamond. |
| Cut-out and empty position | The background of the play area shows through, surrounded by a dotted `--fold-paper-edge` edge. |
| Thickness | Under a stack of several layers, a `--fold-paper-edge` border offset by 1px per layer, up to three (decorative). |
| Pin | Round `--fold-pin` head of 0.3 square, ringed with `--fold-ink`, at the center of the square, always above its stack. |
| Goal card | The face to obtain, drawn like the sheet (same squares, patterns and cut-outs), scaled down, without thickness or pins. Label "Goal" / "Modèle" above, in Chakra Petch 600 `sm`, `--color-text-muted`. |
| Fold line (preview and keyboard cursor) | 2px `--color-accent` stroke (site token) doubled on the inside by a 2px `--fold-ink` stroke, along the whole length of the sheet: the ink stays readable on the paper, the cyan on the background. |
| Ghost flap | The moving part, flipped, at its landing position, at 40% opacity, squares ringed with a thin `--fold-ink` stroke. |

## Animations

Paper gestures: the flap rotates around the line with a slight slowdown on arrival, like a sheet being laid down, and the sheet slides to stay centered. On victory, the sheet presses as if under a press and the goal card lights up. Durations and reduced motion behavior: see `technical-specifications.md`.

## Sounds

Paper sounds: a rising rustle when the flap rotates and a dull click when it lands, two low clicks when a pin blocks, a falling rustle on undo, an opening chord on victory. Synthesis details in `technical-specifications.md`.

## Third-party assets

None.

## Cover

A cream sheet half folded, seen in three-quarter view: the flap, in the middle of rotating, shows patterned vermilion and indigo squares, and is about to cover an ochre and green part. A golden pin holds a corner. Dark background.

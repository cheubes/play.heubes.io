# Style guide: Coffer

## Art direction

A cabinetmaker's workbench, in the evening, under a lamp. Each box is carved from a different wood (blond maple, walnut, ebony, red lacquer), with brass fittings and ivory inlays. The mechanisms are precise and satisfying to handle: a drawer that slides, a dial that clicks into place, a key that turns. The engravings are fine, almost hidden in the grain. Opening the lid releases a warm glow, like a music box treasure.

## Palette

Custom properties declared on `.game-coffer`. No color contrasts with all four woods at once: each mechanism combines a `--coffer-brass` body and a `--coffer-ink` outline. Brass is readable on walnut, ebony and lacquer, ink on maple.

| Custom property | Value | Contrast | Usage |
|---|---|---|---|
| `--coffer-maple` | `#D8B98A` | 10.3:1 on `--color-bg` | Maple wood. |
| `--coffer-walnut` | `#7A5233` | | Walnut wood. |
| `--coffer-ebony` | `#2B2420` | 1.3:1 on `--color-bg` | Ebony wood (the box's brass edge sets it apart from the background). |
| `--coffer-lacquer` | `#8E2B2B` | | Red lacquer. |
| `--coffer-grain` | `rgb(0 0 0 / 0.12)` | | Wood grain (decorative). |
| `--coffer-brass` | `#E3BD6B` | 1.0 / 3.8 / 8.5 / 4.6:1 on maple, walnut, ebony, lacquer; 9.8:1 on `--color-surface` | Body of mechanisms, fittings, objects. |
| `--coffer-ink` | `#1A1410` | 9.7 / 2.7 / 1.2 / 2.2:1 on maple, walnut, ebony, lacquer; 10.2:1 on `--coffer-brass` | Outlines, engravings on maple, dial symbols. |
| `--coffer-ivory` | `#F3EAD8` | 1.6 / 5.7 / 12.8 / 6.9:1 on maple, walnut, ebony, lacquer | Engravings on dark woods, inlays. |
| `--coffer-glow` | `#FFD98A` | | Glow of the box's interior on victory (decorative). |

Engravings are in `--coffer-ink` on maple, in `--coffer-ivory` on the three other woods.

## Game elements

| Element | Appearance |
|---|---|
| Face | Square of wood with its grain, brass edge, reinforced corners. |
| Edge arrow | `--color-text` chevron (site token) on a `--color-surface` disc at 85%, outside the face, at the middle of the edge. |
| Drawer | Rectangular front with a brass handle; when open, it sticks out of the face and shows its darker bottom. |
| Sliding panel | Slightly raised wooden plate, grooves on two edges; when open, it has slid and reveals a cavity. |
| Hatch | Square plate with a brass hinge; when open, it is swung over and shows the cavity. |
| Blocked compartment | No distinctive sign before it is tapped: the shake and the sound indicate it. |
| Dial | Brass disc ringed with ink, a window showing the current value in `--coffer-ink`, a notch at the top. |
| Button | Brass disc; when out, drop shadow and highlight; when pressed in, inner circle and no shadow. |
| Lever | Brass handle on a base, tilted to the left or to the right. |
| Lock | Brass plate with a keyhole whose shape repeats the bow of the awaited key; when filled, the key is visible in it. |
| Slot | Recess in the shape of the awaited object; when filled, the object sits in it. |
| Lid | The whole top face, with a central fitting; opens toward the back. |
| Engraving | Fine dots, symbols or digits, in ink or ivory depending on the wood. |
| Keys | Brass shank, round, square or triangular bow. |
| Gems | Round or square stone, light facets on a `--coffer-brass` background (same hue, different shapes). |
| Coin, crank | Engraved brass disc; bent crank. |
| Charm | Small star-shaped pendant, in polished brass, in a separate slot, to the left of the inventory. |
| Inventory | Six square 48px slots, `--color-surface` background, `--color-border` edge (site tokens); the selected object is circled with `--color-accent`. |
| Keyboard cursor, hint ring | 2px `--color-accent` stroke (site token) lined on the inside with a 2px `--coffer-ink` stroke: the cyan stays readable on dark woods, the ink on maple. |
| Hint bubble | `--color-surface-raised` background, `--color-text` text (site tokens), `--radius-md`, above the face. |

## Animations

The gestures of a precious object: the box rotates with a little inertia, drawers slide, dials click into place, objects fly to the inventory. On victory, the lid slowly opens onto a warm glow. Durations and reduced motion behavior: see `technical-specifications.md`.

## Sounds

Sounds of wood and fine metal: rubbing on rotation, a dull knock on a blocked mechanism, the slide then click of a drawer, the clicking of a dial, the click of a button or lever, the chime of a picked-up object, the click of a lock, the charm's chime, and a short music box melody on opening. Synthesis details in `technical-specifications.md`.

## Third-party assets

None.

## Cover

A walnut box with brass fittings, seen in three-quarter view under a lamp: a hidden drawer, ajar, reveals a small key, a three-digit dial on the front face, and the lid, slightly open, lets a golden glow seep out.

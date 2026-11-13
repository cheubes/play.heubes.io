# Style guide: Delta

## Art direction

A delta at night, seen from the sky. The water is almost black, the channels are lighter beds, and two bioluminescent currents clash in them: yours, amber and warm, the rival's, pink and cold. The units are glows that speed along the channels, leaving a trail. The basins are glowing discs that fill up. A won play session must feel like you lit up the whole delta.

## Palette

Custom properties declared on `.game-delta`. Contrasts measured on `--delta-water`. The rival and the neutral basins have the same lightness (1.0:1 between them) and the player's is close to it (1.7:1): shape tells the sides apart (see "Game elements").

| Custom property | Value | Contrast | Usage |
|---|---|---|---|
| `--delta-water` | `#0A1520` | | Background of the play area. |
| `--delta-channel` | `#4A6680` | 3.1:1 | Channel beds. |
| `--delta-player` | `#FFB627` | 10.5:1 | Player basins, units and routes. |
| `--delta-rival` | `#FF5C8A` | 6.3:1 | Rival basins, units and routes. |
| `--delta-neutral` | `#8A97AB` | 6.2:1 | Outline and number of neutral basins. |
| `--delta-ink` | `#0A1520` | 10.5:1 on `--delta-player`, 6.3:1 on `--delta-rival` | Numbers on filled basins. |

## Game elements

| Element | Appearance |
|---|---|
| Channel | `--delta-channel` stroke of 0.18 map unit, rounded ends. |
| Tidal channel | Same stroke, dotted with small waves; closed: dotted line and 40% opacity. A thin `--delta-channel` arc in the middle of the channel shows the time left before the next change. |
| Player basin | Filled `--delta-player` disc, halo of the same color at 25%, `--delta-ink` number in the center (Chakra Petch 700). |
| Rival basin | Filled `--delta-rival` diamond (square rotated by 45°) inscribed in the same diameter, halo, `--delta-ink` number. |
| Neutral basin | Hollow circle, dotted `--delta-neutral` outline, `--delta-neutral` number. |
| Size | Diameter according to size (see `game-model.md`), and one, two or three thin concentric rings around the basin. |
| Route | Chevrons in the side's color, spaced 0.5 map unit apart, along the channel, in the direction of the current. |
| Unit in transit | Round dot of 0.12 map unit for the player, small diamond of the same size for the rival, with a trail. |
| Selected source | White ring (`--color-text`, site token) around the basin; its channels and its neighbors go to full opacity, the other elements to 50%. |
| Drag line | Dotted `--delta-player` line from the source basin to the pointer. |
| Keyboard cursor | 2px `--color-accent` ring (site token) around the basin. |

## Animations

Everything flows: the glows speed along with their trail, the chevrons scroll slowly in the direction of the current, a capture spreads as a ripple. On victory, the player's basins pulse in a cascade; on defeat, the player's last glows fade out. Durations and reduced motion behavior: see `technical-specifications.md`.

## Sounds

Aquatic and crystalline sounds: a tick on selection, a rising glissando when a route is set, a falling note for hold, a bell that rises with each basin won, a low note for a basin lost, a discreet breath with the tide, an opening chord on victory and a low chord fading out on defeat. Synthesis details in `technical-specifications.md`.

## Third-party assets

None.

## Cover

A nighttime delta seen from the sky: amber currents run up the channels from the bottom left and strike pink diamond-shaped basins, at the top right; in the middle, two currents cross in a channel and cancel out in a burst of sparks.

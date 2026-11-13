# Style guide: Lantern

## Art direction

Stone crypts, seen from above, in almost complete darkness. Only the lantern cuts out a circle of warm, flickering light, where the stone gets its colors back. Outside the light, the room is only a memory of purplish outlines, and pairs of pale eyes prowl there. The relit braziers leave behind them stable islands of light: as you move forward, the dungeon lights up again. The mood is unsettling without being frightening, and each flame is a relief.

## Palette

Custom properties declared on `.game-lantern`. Contrasts measured on `--lantern-floor` (light) then on `--lantern-dark` (darkness).

| Custom property | Value | Contrast | Usage |
|---|---|---|---|
| `--lantern-floor` | `#2E2A27` | | Lit stone floor. |
| `--lantern-dark` | `#0B0A0F` | | Veil of darkness, play area background. |
| `--lantern-wall` | `#82786C` | 3.3:1 | Lit walls. |
| `--lantern-memory` | `#666173` | 3.3:1 on `--lantern-dark` | Outlines of the cells in the dark. |
| `--lantern-flame` | `#FFB347` | 8.0 / 11.1:1 | Flames, lantern light, lit braziers. |
| `--lantern-brass` | `#E0B060` | 7.1 / 9.9:1 | Keys, locks, wick. |
| `--lantern-crate` | `#B07C45` | 3.9 / 5.5:1 | Crates, closed great door. |
| `--lantern-plate` | `#A4ADB8` | 6.3 / 8.7:1 | Plates, door seals, flask. |
| `--lantern-hero` | `#F2E6D0` | 11.5 / 16.0:1 | Explorer. |
| `--lantern-eyes` | `#E8F0FF` | 12.4 / 17.2:1 | Shadow eyes. |
| `--lantern-shard` | `#9FE7FF` | 10.4 / 14.4:1 | Light shards. |
| `--lantern-rune` | `#9B8CFF` | 5.1 / 7.1:1 | Ghost wall runes, visible in the dark. |

## Game elements

| Element | Appearance |
|---|---|
| Floor | `--lantern-floor` flagstones with darker joints; in the dark, only their `--lantern-memory` outlines remain. |
| Wall | `--lantern-wall` block with a light edge; the room border on a quarter of a cell. |
| Ghost wall | Like a wall in the light; in the dark, `--lantern-rune` runes glow on it; revealed, a passage of crumbled stone. |
| Brazier | Stone basin; unlit, gray ashes; lit, `--lantern-flame` flame. The great brazier is one and a half times wider, on a stepped pedestal. |
| Crate | `--lantern-crate` square of planks, bound with iron. |
| Plate | `--lantern-plate` flagstone; pressed, sunken with an inner outline. |
| Open door | Passage in the border. |
| Locked door | Grate with a small `--lantern-brass` lock. |
| Great door | Massive leaves with a large ornate `--lantern-brass` lock. |
| Sealed door | Grate with a round `--lantern-plate` seal: an engraved flame (braziers) or an engraved square (plates). |
| Items | Flask (rounded silhouette, `--lantern-flame` glint), small key, great key (ornate ring), wick (`--lantern-brass` spiral), shard (`--lantern-shard` diamond). |
| Explorer | Round `--lantern-hero` cloak whose hood points backward, lantern held in front of him, in his right hand. |
| Shadow | Black blot with blurry edges, two `--lantern-eyes` eyes; dense shadow: larger, spiky edges, three eyes. |
| Room map | Small `--lantern-memory` squares for the visited rooms, the current room in `--lantern-flame`, the known doors as lines. |
| Target cell | Small `--lantern-hero` circle at 50%. |

## Animations

The light is alive: the flame flickers, the light narrows when the lantern is veiled and opens wide when a brazier blazes up. The shadows glide, and their eyes stretch when they chase. A catch closes the darkness over the explorer. Durations and behavior in reduced motion: see `technical-specifications.md`.

## Sounds

Crypt sounds: muffled footsteps, breath of the flame, click of the lantern, blaze of the braziers, jingle of the keys and chime of the shards, creak of the doors, scrape of the crates, low murmur of the chasing shadows, rush of the catch, and a warm chord at the great brazier. Synthesis details in `technical-specifications.md`.

## Third-party assets

None.

## Cover

The explorer at the center of a dark crypt, his lantern cutting out a circle of warm light on the flagstones; at the edge of the circle, three pairs of pale eyes back away; in the background, a relit brazier lights a great door with a golden lock.

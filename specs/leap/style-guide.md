# Style guide: Leap

## Art direction

The inside of a giant clock, in the half-light. The rooms are made of patinated brass beams, large gears turn slowly in the background, and a small cream automaton, with a winding key on its back and a glowing eye, trots through them without stopping. Danger is a frank red-orange, and the useful mechanisms (springs, levers, doors) each have their own bright color. The whole evokes a mechanical toy: precise, a little endearing.

## Palette

Custom properties declared on `.game-leap`. Contrasts measured on `--leap-bg`. Elements placed on a wall (spikes, springs) are outlined with `--leap-bg`, which sets them apart from the brass.

| Custom property | Value | Contrast | Usage |
|---|---|---|---|
| `--leap-bg` | `#121A1F` | | Room background, outline of elements placed on walls. |
| `--leap-backdrop` | `#1A252C` | | Backdrop gears (decorative). |
| `--leap-wall` | `#B08A4E` | 5.5:1 | Walls. |
| `--leap-wall-edge` | `#E0B56A` | 9.2:1 | Top edge of walls. |
| `--leap-spike` | `#FF6B4A` | 6.2:1 | Spikes. |
| `--leap-platform` | `#C9D3DA` | 11.6:1 | Pass-through and moving platforms. |
| `--leap-spring` | `#5EE08A` | 10.5:1 | Springs. |
| `--leap-mechanism` | `#4FC3F7` | 8.8:1 | Levers and doors. |
| `--leap-runner` | `#F4EBDD` | 14.9:1 | Automaton. |
| `--leap-cog` | `#FFD24A` | 12.2:1 | Cog to collect, automaton's eye. |
| `--leap-exit` | `#B9A6FF` | 8.3:1 | Exit arch. |

## Game elements

| Element | Appearance |
|---|---|
| Wall | Solid `--leap-wall` cell, `--leap-wall-edge` top edge when the cell above is not a wall, discreet rivets. |
| Spikes | Three `--leap-spike` triangles outlined with `--leap-bg`, pointing up (floor) or down (ceiling), over half of the cell. |
| Pass-through platform | Thin `--leap-platform` blade (1/6 of a cell) at the top of the cell, with small notches. |
| Moving platform | Same blade, over 1 to 3 cells, with a small dotted `--leap-platform` rail at 35% opacity that shows its path. |
| Spring | `--leap-spring` coil at the bottom of the cell, topped with a plate. |
| Lever | `--leap-mechanism` handle on a base, tilted left or right depending on the state of the doors. |
| Closed door | Cell of vertical `--leap-mechanism` bars. |
| Open door | Dotted `--leap-mechanism` outline, without bars. |
| Entry | Small brass base on the floor (decorative). |
| Exit | `--leap-exit` arch filling the cell, with an inner glow. |
| Cog | `--leap-cog` toothed wheel with eight teeth, floating slightly. |
| Automaton | Round `--leap-runner` silhouette, two small legs, `--leap-cog` eye on the side it runs toward, winding key on its back. |
| Start indicator | Text (Chakra Petch 600 `sm`, `--color-text-muted`, site token) under the entry, on a `--leap-bg` pill (`--radius-sm`) kept inside the room when the entry touches a wall, with a small arrow in the starting direction. |

## Animations

A mechanical toy: the automaton stretches when jumping and squashes when landing, kicks up a little dust, breaks apart into pieces when falling and winds itself back up at the entry. The large background gears turn slowly. Rooms follow one another with a slide. Durations and reduced motion behavior: see `technical-specifications.md`.

## Sounds

Miniature mechanical sounds: a beep that rises on the jump, clockwork ticks on landing and on turning around, a "boing" for the spring, a lever clack, a chime for the cog, a scrap-metal noise on falling, two notes on leaving a room and a chord at the end of the level. Synthesis details in `technical-specifications.md`.

## Third-party assets

None.

## Cover

The automaton mid-jump above a row of spikes, in a brass room, a golden cog just ahead of it; in the background, large dark gears and the purple exit arch.

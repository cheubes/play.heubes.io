# Style guide: Slash

## Art direction

A small puppet theater, at night, seen from the fly loft. The stage floor is dark, the pillars are painted sets, purple curtains frame the arena. The puppets are made of turned wood and fabric, hanging from light strings that rise into the darkness. The hero is a ribbon of golden light, lively and precise, that leaves a trail with each dash. Danger is read on the floor: hatched red sectors that fill up. Slow motion cools the whole scene, as if time were holding its breath.

## Palette

Custom properties declared on `.game-slash`. Contrasts measured on `--slash-floor`. The puppets and the attack zones have similar luminances (1.1:1 to 1.3:1 between them): the attack zones are distinguished by their hatching and their outline, the puppets by their silhouette (see "Game elements").

| Custom property | Value | Contrast | Usage |
|---|---|---|---|
| `--slash-floor` | `#1C1519` | | Stage floor, play area background. |
| `--slash-plank` | `#251C21` | | Floor planks (decorative). |
| `--slash-pillar` | `#806A76` | 3.6:1 | Pillars and arena edges. |
| `--slash-curtain` | `#5A1E3A` | | Curtains around the arena (decorative). |
| `--slash-hero` | `#FFE9B0` | 15.0:1 | Hero, trail, aiming line. |
| `--slash-string` | `#E8DCC8` | 13.2:1 | Puppet strings, wave marks. |
| `--slash-puppet` | `#D49A66` | 7.4:1 | Simple puppets. |
| `--slash-shield` | `#9FB4C8` | 8.4:1 | Shield bearers and their shield. |
| `--slash-thrower` | `#C38BE8` | 7.0:1 | Throwers. |
| `--slash-colossus` | `#E07A5F` | 6.1:1 | Colossi. |
| `--slash-danger` | `#FF4D5E` | 5.5:1 | Attack zones being wound up, projectiles. |
| `--slash-gauge` | `#7FE0C2` | 11.4:1 | Slow-motion gauge. |

## Game elements

| Element | Appearance |
|---|---|
| Floor | `--slash-floor`, horizontal `--slash-plank` planks. |
| Pillar | Solid `--slash-pillar` cell, light edge at the top, discreet painted-set pattern. |
| Hero | Elongated `--slash-hero` diamond pointing in the last dash direction, with a halo. |
| Aiming line | Dotted `--slash-hero` line from the hero to the end point, ending in a small circle; broken off by a cross on the first shield that would stop the dash. |
| Slow-motion gauge | 3px `--slash-gauge` arc around the hero, visible while aiming and while it recharges, which drains clockwise. |
| Puppet | Round body, smaller round head, color of its type; a small `--slash-string` dot above the head and a short string toward the top of the screen, suggesting suspension. |
| Shield bearer | Puppet body and, on the side of its `facing`, a thick 120° arc (`--slash-shield`, light outline). |
| Thrower | Puppet body with a long arm on the side it aims at. |
| Colossus | Puppet body one and a half times larger, two strings; one string disappears at the first dash. |
| Attack zone being wound up | Sector with a thick `--slash-danger` outline, hatched, which fills from the base outward until the strike. |
| Shot being wound up | Dotted `--slash-danger` line from the thrower to the first obstacle. |
| Projectile | Small `--slash-danger` ball ringed with `--slash-string`. |
| Wave mark | `--slash-string` cross on the floor, which pulses until the puppet arrives. |
| Start indicator | Text (Chakra Petch 600 `sm`, `--color-text-muted`, site token) on a `--slash-floor` pill (`--radius-sm`), under the hero, kept inside the arena. |

## Animations

Showmanship gestures: the dash leaves a ribbon of light, each cut string throws a spark and the puppet collapses like a dropped marionette, new waves come down at the end of their strings, the curtains open on victory. Durations and reduced motion behavior: see `technical-specifications.md`.

## Sounds

Theater sounds: a low breath during slow motion, a whoosh with each dash, a string pluck for each cut string (higher and higher within the same dash), a metallic clang on a shield, a wooden creak when a puppet winds up an attack, three staff knocks at each new wave, a chord on victory and a low chord on defeat. Synthesis details in `technical-specifications.md`.

## Third-party assets

None.

## Cover

The hero, a ribbon of golden light, slices diagonally through three puppets whose strings snap in a burst of sparks; a shield bearer turns around too late, and purple curtains frame the stage.

# Functional specification: Slash

Title: "Slash", in English as in French.

## Concept

A one-gesture arena hack 'n' slash (genre `hack-and-slash`). On the stage of a puppet theater, at night, a small ribbon of light faces waves of animated puppets. The hero does not walk: their only gesture is to dash in a straight line, and they cut the strings of every puppet they pass through. The same gesture is used to attack and to dodge. As soon as the player aims, time slows down, giving them time to choose their dash. Shield-bearing puppets stop a dash from the front: they must be taken from the side or from behind, and dashes must be chained so as never to stay where an attack is about to land.

## Player goal

Cut the strings of all the puppets of each wave, up to the last one. The player has three hearts; if they lose them all, the level is lost.

## Rules

Game time advances in fixed ticks of 1/60 s. The numeric values (speeds, distances, durations) are set in `game-model.md`.

1. The arena is a grid of 12 × 12 cells, seen from above. A cell is a floor or a pillar. The edges of the arena and the pillars are solid.
2. The hero stays still between two dashes. A dash makes them rush in a straight line, in a direction chosen by the player, over a fixed distance; it stops earlier against a pillar or an edge. During a dash, the hero is invulnerable. After a dash, a short cooldown precedes the next one.
3. Aiming slows time down to 20% of its speed, as long as the slow-motion gauge is not empty. The gauge drains during slow motion and refills when the player is not aiming. With the gauge empty, aiming continues at normal speed.
4. A dash cuts the strings of each puppet whose body it passes through: the puppet is defeated, except a colossus, which takes two dashes. A dash also cuts the projectiles it passes through.
5. A shield bearer holds its shield facing the hero and turns it toward them at a limited speed. A dash that arrives on the front of the shield is stopped dead: the puppets passed through before it are cut, the hero bounces back and stays stunned for a moment, unable to dash or be invulnerable.
6. The puppets walk toward the hero, going around the pillars. Within range, a puppet winds up an attack: the zone it is about to strike is shown, then the attack strikes. A thrower does not move: it winds up and throws projectiles in a straight line, stopped by the pillars and the edges.
7. An attack or a projectile that reaches the hero outside a dash takes away one heart. The hero is then invulnerable for a short moment.
8. A level is a sequence of waves. The spots of a wave's puppets are marked on the floor before they arrive. The next wave arrives shortly after the end of the previous one.
9. The level starts at the player's first gesture: before that, the marks of the first wave are visible and nothing moves.
10. Victory: the last wave is defeated. Defeat: the hero has no hearts left.
11. There is no undo. Restarting puts the level back in its initial state.

## Controls

| Action | Keyboard | Mouse | Touch |
|---|---|---|---|
| Aim (slows time down) | Hold an arrow, or two for a diagonal | Hold the button and drag | Put a finger down and swipe |
| Dash | Release the arrows: dash in the last aimed direction | Release: dash in the direction of the drag; without dragging, dash toward the clicked point | Release: dash in the direction of the swipe; without swiping, dash toward the tapped point |
| Restart the level | `R` (shared) | HUD "Restart" button (shared) | HUD "Restart" button (shared) |
| Pause | `Esc` or `P` (shared) | HUD pause button (shared) | HUD pause button (shared) |

The drag can start anywhere in the play area: its direction gives the direction of the dash, not its starting point. With the keyboard, eight directions; with the pointer, any direction. Thresholds in `technical-specifications.md`.

## Progression

- 20 levels, in four series of five:
  - levels 1 to 5: simple puppets, dashes that cut several of them, pillars;
  - levels 6 to 10: shield-bearing puppets;
  - levels 11 to 15: throwers and projectiles;
  - levels 16 to 20: colossi, combination of all the puppets.
- The first level of a series that introduces a puppet makes it obvious: its first wave contains only that puppet, in small numbers.
- A level has from two to five waves.
- Unlocking: level 1 is available from the start; each level won unlocks the next one. A defeat does not change the progression.
- `perfect` status: the level has been won at least once without losing a heart.
- Best time: the shortest winning time (game time, slow motion included at its slowed speed).

## Statistics and results

- HUD: "Hearts" / "Cœurs" (`3/3`) and "Wave" / "Vague" (`2/4`). No game action.
- Victory panel: time, hits taken ("Hits taken" / "Coups reçus"), best time ("Best" / "Record").
- Perfect result message: "Flawless! You didn't take a single hit." / "Sans faute ! Tu n'as pris aucun coup."
- Message otherwise: "Cleared in <time>. Can you do it without taking a hit?" / "Terminé en <time>. Sauras-tu le faire sans prendre un coup ?"
- Failure panel (shared): time, wave reached ("Wave" / "Vague", `3/4`), message "The puppets got the better of you." / "Les marionnettes ont eu raison de toi."

## Game-specific screens and states

- **Start of level**: the arena and the marks of the first wave are shown, with a discreet indicator ("Swipe to slash" / "Glisse pour trancher" with the pointer, "Hold an arrow" / "Maintiens une flèche" with the keyboard, depending on the last input used).
- **Aiming**: time slows down, the colors of the scene grow colder, a line shows the dash's path up to its end point, and the slow-motion gauge is shown around the hero.
- **Dash**: the hero streaks forward leaving a trail; each cut string throws a spark and the puppet collapses.
- **Shield**: a stopped dash makes sparks fly off the shield; the hero bounces back, stunned.
- **Hit taken**: the hero blinks during their invulnerability.
- **New wave**: the marks appear on the floor, then the puppets come down at the end of their strings.
- **Victory**: the curtain opens wider and the stage lights up, then the end-of-level panel opens.
- **Defeat**: the hero's light goes out, then the failure panel opens.

## Orientation

Both orientations are supported: the arena is square and scaled to fit in the play area.

## Accessibility

- Slow motion while aiming, and starting at the first gesture, leave time to read the scene and aim.
- Attacks announce themselves by their shape, not only by their color: the zone about to be struck is a sector with a thick, hatched outline, which fills up until the strike; a thrower winding up a shot shows a dotted line.
- Each puppet type has its own silhouette (round puppet, shield bearer with a thick arc on the shield side, long-armed thrower, colossus one and a half times larger); a colossus that has been hit loses one of its two strings, visibly.
- The aiming line shows the dash's end point and breaks off, with a mark, on the first shield that would stop it.
- Announcements: new wave ("Wave <n> of <total>." / "Vague <n> sur <total>."), hit taken ("Hit! <k> hearts left." / "Touché ! Il te reste <k> cœurs.").
- Known limitations: the game requires seeing the arena and reacting in real time; the scene is not described to screen readers; there is no difficulty setting (see "Out of scope").

## Texts

Tagline:
- EN: "One gesture to dash and slash: cut the puppets' strings before they cut you down."
- FR: "Un seul geste pour foncer et trancher : coupe les fils des pantins avant qu'ils t'aient."

How to play / Comment jouer:
- EN: "Swipe to dash in a straight line: you cut the strings of every puppet in your path, and nothing can hit you mid-dash. Time slows down while you aim. Shield bearers block a dash from the front, so strike them from the side or from behind. Watch the floor: a filling zone shows where an attack is about to land. Clear every wave to win, and keep at least one of your three hearts."
- FR: "Glisse pour foncer en ligne droite : tu coupes les fils de chaque pantin sur ton chemin, et rien ne peut te toucher pendant le trait. Le temps ralentit pendant que tu vises. Les porteurs de bouclier arrêtent un trait de face : prends-les de flanc ou de dos. Surveille le sol : une zone qui se remplit montre où une attaque va tomber. Viens à bout de chaque vague pour gagner, en gardant au moins un de tes trois cœurs."

Controls / Contrôles: the table from the "Controls" section, translated.

## Acceptance criteria

- **AC-01** [test] A dash moves the hero in a straight line over the distance given in `game-model.md`, stops against a pillar or an edge, and can only start after the cooldown; before the first gesture, nothing moves.
- **AC-02** [test] The slow-motion gauge drains while aiming and refills when not aiming, at the rates given in `game-model.md`; with the gauge empty, slow motion stops even if aiming continues.
- **AC-03** [test] A dash cuts each puppet and each projectile whose body it passes through; a colossus takes two dashes.
- **AC-04** [test] A dash that arrives on the front of a shield stops on contact, cuts the puppets passed through before it, makes the hero bounce back and stuns them; the same dash from the side or from behind cuts the bearer.
- **AC-05** [test] The shield turns toward the hero without exceeding its rotation speed.
- **AC-06** [test] A puppet walks toward the hero along the shortest path between the pillars, winds up its attack within range, and strikes the zone set at the start of the windup.
- **AC-07** [test] A projectile travels in a straight line, stops on a pillar or an edge, and takes away one heart from the hero it reaches outside a dash.
- **AC-08** [test] An attack that reaches the hero outside a dash and outside their invulnerability takes away one heart and makes them invulnerable for the duration given in `game-model.md`; during a dash or a stun, invulnerability follows rule 2 and rule 5.
- **AC-09** [test] Waves follow one another according to rule 8; victory and defeat are detected according to rule 10.
- **AC-10** [test] Two simulations of the same level with the same sequence of inputs give exactly the same state at every tick.
- **AC-11** [test] Without a save, level 1 is `available` and the following ones `locked`; winning level n makes level n+1 `available`; a defeat changes nothing; a level won once without losing a heart is `perfect`; the best time is the shortest winning time.
- **AC-12** [test] Every level of the game is valid, is won by the reference strategy in less than 3 minutes of game time, and a hero who makes no dash loses in less than a minute.
- **AC-13** [manual] With a finger and with the mouse, a drag aims and slows time down, releasing dashes in its direction, a tap or a click without dragging dashes toward the aimed point; with the keyboard, holding one or two arrows aims, releasing them dashes.
- **AC-14** [manual] Pause freezes the simulation and the gauge; an aim in progress is abandoned, without a dash.
- **AC-15** [manual] In reduced motion, the simulation and slow motion are unchanged, and the decorative effects (trail, sparks, collapse, puppets coming down, screen shake) are removed or replaced by an immediate change.
- **AC-16** [manual] In grayscale, each puppet type, the orientation of the shields, the attack zones being wound up, the projectiles and the aiming line stay readable.
- **AC-17** [manual] The arena fits entirely in the play area of a 360 × 640 px phone, in portrait as in landscape, with cells of at least 22 px, and stays smooth (60 frames per second targeted).
- **AC-18** [manual] The victory panel shows time, hits taken and best time, and the "perfect" highlight with no hit taken; the failure panel shows its statistics and offers to try again.

## Out of scope

- Free movement of the hero, other attacks, items, upgrades.
- Adjustable dash length: a dash always goes its fixed distance, or up to an obstacle.
- Random generation of waves, endless survival mode, score.
- Difficulty or game speed setting.
- Multiple players, scripted bosses.

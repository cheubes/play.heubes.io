# Functional specification: Delta

Title: "Delta", in English as in French.

## Concept

A minimalist real-time strategy game (genre `real-time-strategy`). A delta, at night: basins linked by fixed channels, and two glowing currents, yours and that of a computer-controlled rival, fighting over the basins. You do not command an army: you point the route of each of your basins toward a neighboring basin, and its light flows there continuously, unit by unit. A basin without a route keeps its light and defends itself. The strategy lies in the network: relaying light from the rear to the front, cutting off an opposing flow with a counter-current, choosing when to empty a basin to attack. Few actions per minute, each one decisive: the game plays as well with a finger as with the keyboard.

## Player goal

Take all of the rival's basins and put out all of its light in transit. The player loses if the rival does the same on its side.

## Rules

Game time advances in fixed steps of 100ms (the "ticks"). The numerical values (rates, capacities, speed) are set in `game-model.md`.

1. The map is a set of basins linked by channels. A channel links two neighboring basins and can be traveled in both directions.
2. A basin belongs to the player, to the rival, or to no one (neutral). It contains a whole number of units of light. It is small, medium or large.
3. A player or rival basin produces one unit at a fixed rate, depending on its size, as long as it is below its capacity (which also depends on its size). A neutral basin produces nothing.
4. A player or rival basin has at most one route: one of its neighbors. As long as it has a route and at least one unit, it emits one unit into the channel toward that neighbor, at a fixed rate, whatever its size. Without a route, it keeps its units.
5. A unit travels along its channel at constant speed. Once emitted, it no longer depends on its basin of origin.
6. Two units of opposing sides that cross in the same channel, in opposite directions, both cancel out. Units going in the same direction do not affect each other.
7. A unit arriving at a basin of its own side is added to its units, even beyond the capacity. A unit arriving at a basin of another side, or neutral, removes one unit from it; if the basin had none left, the unit takes it: it switches to the unit's side with one unit, and without a route.
8. Some channels are subject to the tide: they are alternately open and closed, according to a cycle specific to each one. No unit enters a closed channel; those already in it continue their journey.
9. The player can at any time give one of their basins a route toward a neighbor, change it, or remove it. These orders are free and immediate.
10. The rival follows a fixed strategy (described in `game-model.md`), reevaluated at a regular interval, shorter the further along the level is.
11. Victory: the rival has no basin and no unit in transit left. Defeat: the player has no basin and no unit in transit left. If both happen on the same tick, it is a defeat.
12. There is no undo. Restart puts the level back in its initial state.

## Controls

| Action | Keyboard | Mouse | Touch |
|---|---|---|---|
| Set the route of a basin | `Space` or `Enter` on one of your basins, arrows toward a neighbor, then `Space` or `Enter` | Drag from one of your basins to a neighbor, or click one then the other | Drag from one of your basins to a neighbor, or tap one then the other |
| Remove the route of a basin (put it on hold) | `Space` or `Enter` on one of your basins, then `Space` or `Enter` again | Click the basin twice | Tap the basin twice |
| Move the cursor | Arrows: nearest basin in that direction | Not applicable | Not applicable |
| Give up an order in progress | `Backspace` | Release away from a neighbor, or click elsewhere | Release away from a neighbor, or tap elsewhere |
| Restart the level | `R` (shared) | "Restart" button in the HUD (shared) | "Restart" button in the HUD (shared) |
| Pause | `Esc` or `P` (shared) | Pause button in the HUD (shared) | Pause button in the HUD (shared) |

A basin chosen as source stays selected, with its channels highlighted, until the order is given or abandoned. Thresholds and touch areas in `technical-specifications.md`.

## Progression

- 20 levels, in four series of five:
  - levels 1 to 5: routes, capture of neutral basins, relays from the rear to the front; slow rival;
  - levels 6 to 10: counter-currents, basin sizes (production and capacity); quicker rival;
  - levels 11 to 15: tidal channels;
  - levels 16 to 20: combination, larger maps (up to 14 basins), fast rival.
- The first level of a series that introduces a mechanic makes it obvious: it is required to win, and a play session that uses it is won in less than 90 seconds.
- Unlocking: level 1 is available from the start; each level won unlocks the next one. A defeat changes nothing in the progression.
- `perfect` status: the level has been won at least once without losing any basin (a player basin taken by the rival). A neutral basin the player never owned does not count.
- Best: the shortest victory time.

## Statistics and results

- HUD: "Time" / "Temps" (elapsed time, `m:ss`) and "Basins" / "Bassins" (player basins out of the total, `4/9`). No game action.
- Victory panel (shared end of level): time, basins lost ("Lost" / "Perdus"), best time ("Best" / "Record").
- Perfect result message: "Flawless! You didn't lose a single basin." / "Sans faute ! Tu n'as perdu aucun bassin."
- Message otherwise: "Won in <time>. Can you win without losing a basin?" / "Gagné en <time>. Sauras-tu gagner sans perdre un seul bassin ?"
- Failure panel (shared, see "End of level" in `game-page.md`): time, largest number of basins held ("Most held" / "Au plus fort"), message "The rival took your last basin." / "Le rival a pris ton dernier bassin."

## Game-specific screens and states

- **Start of level**: the map appears, with the simulation stopped, then time starts at the player's first order or after 3 seconds, whichever comes first. The player thus has time to read the map.
- **Selected basin**: its channels and its neighbors are highlighted; a line follows the finger during a drag.
- **Route**: a player route is marked by chevrons along the channel, in the direction of the current; the rival's routes too, in its color.
- **Captured basin**: it changes side with a ripple, and a different sound depending on whether it is won or lost.
- **Tide**: a closed channel is darkened and dotted, with an arc showing the time left before it opens; an open channel likewise shows the time before it closes.
- **Victory**: the player's basins pulse one after the other, then the end-of-level panel opens.
- **Defeat**: the player's light goes out, then the failure panel opens.

## Orientation

Both orientations are supported. The maps are designed in landscape; in portrait, the map is rotated a quarter turn to fill the screen (numbers and symbols stay upright). The keyboard arrows follow the screen, not the map.

## Accessibility

- The sides are told apart by shape in addition to color: player basins round and filled, rival basins as filled diamonds, neutral basins round and hollow, with a dotted outline. Units in transit use the same shapes (round dots for the player, small diamonds for the rival).
- The number of units is written in each basin. The size of a basin can be read from its diameter and from a number of rings (one, two or three).
- The direction of a route is marked by chevrons, not only by color; a channel closed by the tide is dotted.
- Announcements: orders ("Route set." / "Courant établi.", "Holding." / "En réserve."), captures ("You took a basin. <k> of <total>." / "Tu as pris un bassin. <k> sur <total>.", "The rival took one of your basins. <k> of <total>." / "Le rival t'a pris un bassin. <k> sur <total>.").
- Pause is available at any time and fully freezes the simulation.
- Known limitations: the game requires seeing the map and reacting in real time; the map is not described to screen readers; there is no speed setting (see "Out of scope").

## Texts

Tagline:
- EN: "Steer glowing currents through the delta and flood every basin before your rival."
- FR: "Guide tes courants de lumière dans le delta et prends chaque bassin avant ton rival."

How to play / Comment jouer:
- EN: "Your basins fill with light. Drag from one of your basins to a neighbor: its light flows there, unit by unit, until you change its route. Tap a basin twice to hold its light instead. Light arriving at a rival or empty basin drains it, and takes it once it's empty. Currents meeting head-on in a channel cancel out, and some channels open and close with the tide. Take every rival basin to win."
- FR: "Tes bassins se remplissent de lumière. Fais glisser ton doigt de l'un d'eux vers un voisin : sa lumière y coule, unité par unité, jusqu'à ce que tu changes de route. Touche deux fois un bassin pour qu'il garde sa lumière. La lumière qui arrive dans un bassin rival ou neutre le vide, puis le prend quand il est vide. Deux courants qui se croisent dans un canal s'annulent, et certains canaux s'ouvrent et se ferment avec la marée. Prends tous les bassins du rival pour gagner."

Controls / Contrôles: the table of the "Controls" section, translated.

## Acceptance criteria

- **AC-01** [test] A player or rival basin produces one unit at each interval of its size as long as it is below its capacity, and no more beyond it; a neutral basin produces nothing.
- **AC-02** [test] A basin with a route and at least one unit emits one unit at each emission interval; without a route or without units, it emits nothing; a unit takes, to travel a channel, the number of ticks given by its length.
- **AC-03** [test] Two units of opposing sides in opposite directions in the same channel cancel out on the tick when they cross; two units in the same direction do not affect each other.
- **AC-04** [test] A unit arriving at a basin of its own side increases it by 1, even beyond the capacity; at a basin of another side or neutral, it decreases it by 1, or takes it if it is at 0 (side changed, one unit, no route).
- **AC-05** [test] A closed tidal channel accepts no new unit and lets those in transit finish; its state follows its cycle.
- **AC-06** [test] Giving, changing or removing the route of a player basin toward a neighbor modifies the state; an order on a basin that does not belong to the player, or toward a basin that is not a neighbor, changes nothing.
- **AC-07** [test] Victory and defeat are detected according to rule 11, including the simultaneous case; the counter of basins lost only counts player basins taken by the rival.
- **AC-08** [test] The rival follows the strategy of `game-model.md`: putting a threatened basin on hold and reinforcing it, pursuit and choice of attacks, relaying toward the front.
- **AC-09** [test] Two simulations of the same level with the same sequence of orders give exactly the same state at each tick.
- **AC-10** [test] Without a save, level 1 is `available` and the following ones `locked`; winning level n makes level n+1 `available`; a defeat changes nothing; a level won once without loss is `perfect`; the best is the shortest victory time.
- **AC-11** [test] Each level of the game is valid, is won by the reference strategy in less than 5 minutes of play, and is not won in 5 minutes by a player who gives no order.
- **AC-12** [manual] Dragging or tapping two basins gives a route, tapping a basin twice puts it on hold, releasing away from a neighbor gives up; with the keyboard, the arrows move the cursor, `Space` or `Enter` selects then gives the order, `Backspace` gives up.
- **AC-13** [manual] Pause freezes the simulation, time and sounds; resuming restarts from exactly the same state.
- **AC-14** [manual] In reduced motion, units move normally, and decorative effects (trails, ripples, scrolling chevrons) are removed.
- **AC-15** [manual] In grayscale, the side and size of each basin, the direction of routes and the state of tidal channels remain readable.
- **AC-16** [manual] A 14-basin map fits in the play area of a 360 × 640 px phone, in portrait as well as in landscape, with touch areas of at least 44 px per basin, and stays smooth (60 frames per second targeted).
- **AC-17** [manual] The victory panel shows time, basins lost and best, and the "perfect" highlight without loss; the failure panel shows its statistics and offers to try again.

## Out of scope

- Several rivals, rivals fighting each other, multiplayer.
- Building channels or basins, upgrades, unit types.
- Sending a given quantity of units: a route flows continuously.
- Setting the game speed or the rival's difficulty.
- Tactical pause (giving orders during pause).
- Fog of war.

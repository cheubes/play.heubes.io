# Functional specification: Leap

Title: "Leap" in English, "Bond" in French.

## Concept

A one-button platformer (genre `platformer`). A small wind-up automaton crosses the rooms of a giant clock. It runs on its own and turns around as soon as it hits a wall; the player's only gesture is to make it jump. Each room fits entirely on screen, without scrolling, and forms a small timing puzzle: knowing where and when to jump, using walls to change direction, getting onto a platform at the right moment. A fall only costs a return to the start of the room.

## Player goal

Reach the exit of each of the level's two rooms. There is no defeat: a fall sends the player back to the start of the room, without limit. Secondary goal: collect the cog hidden in each room.

## Rules

Game time advances in fixed ticks of 1/60 s. The numeric values (speeds, jump heights, collision boxes) are set in `game-model.md`.

1. A level is a sequence of two rooms. A room is a grid of 12 × 12 cells. A cell is empty, a wall, spikes (on the floor or the ceiling), a pass-through platform, a spring, a lever, a door, the entry, the exit or the cog. Moving platforms are added on top.
2. When entering a room, or respawning in it, the automaton waits on the entry, facing the direction given by the room. The first press launches it, without making it jump.
3. Once launched, the automaton runs at constant speed. When it hits a wall from the side, on the ground or in the air, it turns around without stopping.
4. A press makes it jump, at a fixed height, if it is on the ground or has just left the ground (tolerance of a few ticks). A press shortly before touching the ground is buffered and makes it jump on landing. Any other press in the air is ignored. The duration of the press does not matter.
5. The automaton falls under gravity, up to a maximum fall speed. It stops rising if it bumps into a ceiling.
6. A pass-through platform only carries the automaton if it arrives from above while falling; it passes through it from below and from the sides.
7. A spring launches the automaton that lands on it, higher than a jump, without a press.
8. Touching a lever swaps all the doors of the room (open and closed doors trade places). The lever only swaps again once the automaton has left and come back. A door that must close on the automaton waits until it has left it.
9. A moving platform travels back and forth between two points at constant speed. It behaves like a pass-through platform and carries the automaton standing on it.
10. Touching spikes or falling out through the bottom of the room is a fall: the automaton respawns at the room's entry, and the room returns to its initial state (levers, doors, moving platforms, the room's cog). The cogs of rooms already cleared stay collected.
11. Touching the cog collects it. Touching the exit completes the room: the automaton moves on to the next room, or the level is complete.
12. The level time only runs while the automaton is launched: waiting on the entry is not counted.
13. Restarting brings the player back to the level's first room, with cogs, falls and time reset to zero.

## Controls

| Action | Keyboard | Mouse | Touch |
|---|---|---|---|
| Launch the automaton, then jump | `Space`, `Enter` or `↑` | Click anywhere in the play area | Tap anywhere in the play area |
| Restart the level | `R` (shared) | HUD "Restart" button (shared) | HUD "Restart" button (shared) |
| Pause | `Esc` or `P` (shared) | HUD pause button (shared) | HUD pause button (shared) |

The jump fires on press (`keydown`, `pointerdown`), not on release. A held key does not repeat the jump.

## Progression

- 20 levels of two rooms, in four series of five:
  - levels 1 to 5: jumps, turning around against walls, spikes;
  - levels 6 to 10: pass-through platforms and springs;
  - levels 11 to 15: levers and doors;
  - levels 16 to 20: moving platforms, combination of all the mechanics.
- The first level of a series that introduces a mechanic makes it obvious: its first room can be cleared without a fall by using the mechanic once, without any particular precision.
- In each room, the exit is reachable without the cog; the cog requires a detour or a riskier jump.
- Unlocking: level 1 is available from the start; each completed level unlocks the next one.
- `perfect` status: the level has been completed at least once with both its cogs.
- Best time: the shortest time on this level, with or without cogs.

## Statistics and results

- HUD: "Cogs" / "Rouages" (`1/2`) and "Time" / "Temps" (`m:ss.d`). No game action.
- End-of-level panel: time, cogs, falls ("Falls" / "Chutes"), best time ("Best" / "Record").
- Perfect result message: "Perfect! Both cogs collected." / "Parfait ! Les deux rouages sont à toi."
- Message otherwise: "Finished in <time>. Can you find both cogs?" / "Terminé en <time>. Sauras-tu trouver les deux rouages ?"

## Game-specific screens and states

- **Start of room**: the room appears, the automaton waits on the entry, with a discreet press indicator ("Tap to start" / "Touche pour partir" for touch, "Press Space" / "Appuie sur Espace" for the keyboard, depending on the last input used).
- **Jump, landing, spring**: the automaton stretches when jumping and squashes when landing, with a little dust.
- **Lever**: it flips, and the doors open or close.
- **Fall**: the automaton breaks apart into a few pieces, then respawns at the entry after a short moment.
- **Cog**: it is drawn into the automaton with a flash.
- **Room change**: the next room slides in to replace the previous one.
- **End of level**: the automaton goes through the exit, then the end-of-level panel opens.

## Orientation

Both orientations are supported: rooms are square and scaled to fit in the play area. The button is tapped anywhere, so the cell size only affects readability.

## Accessibility

- A single button, tapped anywhere; no pointing precision.
- The automaton waits for the first press at the start of each room and after each fall: the player reads the room at their own pace.
- Elements are distinguished by shape in addition to color: spikes as triangles, spring as a coil, pass-through platform as a thin blade, lever as a handle, closed door with bars and open door in dotted lines, exit as an arch, cog as a toothed wheel.
- Announcements: start of room ("Room <n> of 2." / "Salle <n> sur 2."), cog ("Cog collected." / "Rouage récupéré."), fall ("Fall. Back to the start of the room." / "Chute. Retour au début de la salle.").
- Known limitations: the game requires seeing the room and reacting in real time; there is no slow-motion mode (see "Out of scope").

## Texts

Tagline:
- EN: "A wind-up runner, one button: jump at the right time to cross the clockwork rooms."
- FR: "Un automate, un seul bouton : saute au bon moment pour traverser les salles de l'horloge."

How to play / Comment jouer:
- EN: "Your little automaton runs on its own and turns around when it hits a wall. Tap anywhere to make it jump. Reach the exit of each room, and grab the cog hidden in each one if you dare. Springs bounce you high, thin platforms can be jumped through from below, levers open and close doors. Hit spikes or fall, and you're back at the start of the room."
- FR: "Ton petit automate court tout seul et fait demi-tour quand il touche un mur. Touche n'importe où pour le faire sauter. Atteins la sortie de chaque salle, et attrape le rouage caché dans chacune si tu l'oses. Les ressorts te propulsent, les plateformes fines se traversent par le dessous, les leviers ouvrent et ferment les portes. Si tu touches des piques ou si tu tombes, tu repars du début de la salle."

Controls / Contrôles: the table from the "Controls" section, translated.

## Acceptance criteria

- **AC-01** [test] Once launched, the automaton moves at constant speed and turns around on side contact with a wall, on the ground or in the air, without losing speed; before the first press, it does not move.
- **AC-02** [test] A press on the ground, or within the tolerance after leaving the ground, makes it jump at the height and for the duration given in `game-model.md`; a press buffered before landing makes it jump on landing; any other press in the air is ignored.
- **AC-03** [test] Gravity applies up to the maximum fall speed; the automaton lands on a floor and stops rising against a ceiling.
- **AC-04** [test] A pass-through platform carries the automaton that arrives from above while falling, and can be passed through from below and from the sides.
- **AC-05** [test] A spring launches the automaton that lands on it at the height given in `game-model.md`.
- **AC-06** [test] Touching a lever swaps all the doors of the room, only once per contact; a door that must close on the automaton waits until it has left it.
- **AC-07** [test] A moving platform follows its back-and-forth path and carries the automaton standing on it.
- **AC-08** [test] Touching spikes or leaving through the bottom is a fall: the automaton respawns at the entry, stopped, the room and its cog return to their initial state, the cogs of cleared rooms stay collected, and the fall counter increases by 1.
- **AC-09** [test] Touching the cog collects it; touching the exit moves on to the next room or completes the level; the time only counts the ticks where the automaton is launched.
- **AC-10** [test] Two simulations of the same room with the same sequence of presses give exactly the same state at every tick.
- **AC-11** [test] Without a save, level 1 is `available` and the following ones `locked`; completing level n makes level n+1 `available`; a level completed once with both its cogs is `perfect`; the best time is the shortest time.
- **AC-12** [test] Every room of the game is valid, and the solver finds a sequence of presses that reaches the exit, and another that collects the cog then reaches the exit.
- **AC-13** [manual] Tapping or clicking anywhere in the play area, or pressing `Space`, `Enter` or `↑`, launches then makes the automaton jump; a held key does not repeat the jump.
- **AC-14** [manual] A press during the fall or the room change ends the current effect, then is processed (it launches the automaton).
- **AC-15** [manual] In reduced motion, the automaton moves normally, and the decorative effects (stretching, dust, fall pieces, sliding between rooms, rotation of the backdrop) are removed.
- **AC-16** [manual] In grayscale, each cell type, the state of the doors, the automaton and the cog stay readable.
- **AC-17** [manual] A room fits entirely in the play area of a 360 × 640 px phone, in portrait as in landscape, with cells of at least 22 px, and the game stays smooth (60 frames per second targeted).
- **AC-18** [manual] The end-of-level panel shows time, cogs, falls and best time, and the "perfect" highlight with both cogs.

## Out of scope

- Variable jump height, double jump, wall jump, stopping the automaton.
- Enemies, combat, scrolling rooms.
- Slow-motion mode or difficulty assistance.
- Ghost of the best run, leaderboards, level editor.

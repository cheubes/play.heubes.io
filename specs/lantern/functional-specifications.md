# Functional specification: Lantern

Title: "Lantern" in English, "Lanterne" in French.

## Concept

A dungeon action-adventure (genre `action-adventure`). A small explorer goes down into crypts plunged in darkness, lantern in hand. Shadows roam the rooms: they flee the light, but pounce on him as soon as it is dark. The lantern burns oil, which runs out; the braziers he relights push the shadows back for good and refill his lantern. Veiling the lantern saves oil and reveals passages that can only be seen in the dark, at the cost of drawing the shadows in. Each dungeon is explored room by room: keys and doors, crates to push onto plates, a longer wick to push back the dense shadows, up to the great brazier in the last room.

## Player goal

Relight the great brazier at the end of the dungeon. Secondary goal: find the three light shards hidden in each dungeon. There is no defeat: a shadow that catches the explorer sends him back to the room entrance.

## Rules

Game time advances in fixed ticks of 1/60 s. The numeric values (speeds, ranges, oil) are set in `game-model.md`.

1. A dungeon is a set of rooms laid out on a map and connected by doors. A room is a grid of 8 × 8 cells surrounded by a wall pierced with doors. A cell is a floor, a wall, a ghost wall, a brazier, a crate, a plate, or holds an item.
2. The explorer moves one cell at a time, at constant speed, in the four directions. He cannot pass through walls, braziers, unrevealed ghost walls or dense shadows.
3. Pushing a crate: walking toward a crate moves it one cell in the same direction if the next cell is a free floor; otherwise the explorer does not move.
4. Light: a cell is lit if it is within range of a light source (the lit lantern, a lit brazier) and in sight of that source (walls, ghost walls and crates block the light). The lantern with the long wick is a strong source, wider; the other sources are normal.
5. Lantern: lit, it consumes oil at a fixed rate; veiled, it consumes nothing and gives no light. The player can veil it or relight it at any time, as long as there is oil left. Without oil, it goes out.
6. Shadows: a shadow cannot be on a lit cell. It patrols along a fixed route; when the explorer is near, it chases him through the dark cells. If its cell becomes lit, it flees to a neighboring dark cell; if it has none, it dissipates until the next return to the room. A dense shadow only retreats before a strong source; it blocks its cell.
7. A shadow that reaches the explorer's cell catches him: he goes back to the room entrance, and the dungeon returns to the state it was in when he entered the room.
8. Braziers: walking against an unlit brazier, with the lantern lit, lights it for good and refills the lantern. The great brazier of the last room ends the dungeon when it is lit.
9. Items, picked up by walking over them: oil flask (partly refills the lantern, and relights it if it was empty), small key, great key, long wick (the lantern becomes a strong source), light shard.
10. Doors: an open door can be passed; a locked door opens on contact with a small key, which is consumed, and stays open; the great brazier's door opens with the great key, which stays in hand; a sealed door opens when all the braziers of its room are lit, or as long as all the plates of its room are pressed (by a crate or by the explorer).
11. Ghost walls: they look like walls. A ghost wall near the explorer while the lantern is veiled or empty is revealed for good and becomes passable.
12. Checkpoint: on entering a room, the state of the dungeon is recorded, with at least 30 oil (an empty lantern is relit there). It is used when a shadow catches the explorer, when the player asks to go back to the room entrance (for example after getting a crate stuck), and when he resumes the dungeon later (see "Progression").
13. Restarting starts the dungeon over from the beginning, after confirmation, and erases its play session in progress.

## Controls

| Action | Keyboard | Mouse | Touch |
|---|---|---|---|
| Go to a cell | Not applicable | Click the cell: the explorer takes the shortest path there | Tap the cell: the explorer takes the shortest path there |
| Walk in a direction | Hold an arrow | Hold the button and drag in the direction | Put a finger down and drag in the direction, then hold it |
| Veil or relight the lantern | `Space` | HUD "Lantern" button | HUD "Lantern" button |
| Go back to the room entrance | `Backspace` | HUD "Room" button | HUD "Room" button |
| Restart the dungeon | `R` (shared, with confirmation) | HUD "Restart" button (shared) | HUD "Restart" button (shared) |
| Pause | `Esc` or `P` (shared) | HUD pause button (shared) | HUD pause button (shared) |

Pushing a crate, opening a door, lighting a brazier or picking up an item is done by walking onto or against it. A new movement order replaces the previous one. Thresholds in `technical-specifications.md`.

## Progression

- 6 dungeons, of 6 to 10 rooms, 8 to 15 minutes each. Each dungeon introduces a mechanic:
  - dungeon 1: light, shadows, oil, braziers;
  - dungeon 2: small keys, locked doors, great key;
  - dungeon 3: crates, plates, sealed doors;
  - dungeon 4: veiled lantern and ghost walls;
  - dungeon 5: long wick and dense shadows;
  - dungeon 6: combination of all the mechanics.
- The first room where a mechanic appears makes it obvious, with no shadow and no oil constraint.
- Unlocking: dungeon 1 is available from the start; each completed dungeon unlocks the next one.
- Resume: a dungeon started and left (selector, reload, closing the page) is kept in progress; reopening it resumes at the entrance of the last room reached, in the state it was in on entry (see "Level resume" in `game-page.md`). Each dungeon has at most one play session in progress.
- `perfect` status: the dungeon has been completed at least once with its three shards.

## Statistics and results

- HUD: "Oil" / "Huile" (from 0 to 100) and "Shards" / "Éclats" (`1/3`). Game actions: "Lantern" / "Lanterne" and "Room" / "Salle" (go back to the room entrance).
- End-of-level panel: time, shards, number of times the explorer was caught ("Caught" / "Captures").
- Perfect result message: "Perfect! All three shards are yours." / "Parfait ! Les trois éclats sont à toi."
- Otherwise message: "The great brazier burns again. <n> shards are still hidden in the dark." / "Le grand brasero brûle de nouveau. Il reste <n> éclats cachés dans le noir." (n ranges from 1 to 3; "1 shard is still hidden" / "Il reste 1 éclat caché" in the singular, under a separate key.)

## Game-specific screens and states

- **Layout**: the room, large; next to it (below in portrait, to the right in landscape), the map of the visited rooms, the keys in hand and the wick if it has been acquired.
- **Dungeon start**: the explorer enters the first room, lantern lit and full.
- **Darkness**: dark cells are almost black, with the drawing of the room barely visible; shadows are shown there by their eyes.
- **Veiled lantern**: the light narrows and disappears; nearby ghost walls show their runes.
- **Chasing shadow**: its eyes stretch toward the explorer.
- **Catch**: the screen is veiled in black, then the explorer reappears at the room entrance.
- **Brazier lit**: the flame bursts up and the light spreads; the HUD oil goes back up to 100.
- **Room change**: the next room slides in place of the previous one; the map updates.
- **Victory**: the great brazier blazes up and the light floods the room, then the end-of-level panel opens.

## Orientation

Both orientations are supported: the room is square and scaled, the map and the items move around (see "Layout").

## Accessibility

- Elements are distinguished by shape in addition to color and light: unlit or lit brazier (flame), doors by their lock (small, great, seal), crate, plate pressed or not, items by their silhouette, shadows by their eyes, dense shadows larger and spiky.
- The drawing of dark cells stays visible (at low brightness): the player can always read the room to choose where to go.
- Oil is shown as a number in the HUD, and the flame of the lantern held by the explorer blinks below 20.
- Announcements: entering a room ("Room <n> of <total>." / "Salle <n> sur <total>."), item picked up ("Found: <object>." / "Trouvé : <objet>."), low oil ("Oil running low." / "L'huile s'épuise."), catch ("Caught! Back to the room entrance." / "Attrapé ! Retour à l'entrée de la salle.").
- Known limitations: the game requires seeing the room and reacting in real time; the room is not described to screen readers; there is no difficulty setting.

## Texts

Tagline:
- EN: "Carry your lantern through the dark crypts, where shadows flee the light."
- FR: "Porte ta lanterne au fond des cryptes, là où les ombres fuient la lumière."

How to play / Comment jouer:
- EN: "Tap where you want to go, or hold a direction. Shadows can't stand the light, but your lantern burns oil: relight the braziers to refill it and push the shadows back for good. Veil your lantern to save oil and to reveal hidden passages, but then the shadows will come for you. Find keys, push crates onto plates, and relight the great brazier at the end of each crypt. Three light shards are hidden in every crypt."
- FR: "Touche l'endroit où tu veux aller, ou maintiens une direction. Les ombres ne supportent pas la lumière, mais ta lanterne brûle de l'huile : rallume les braseros pour la remplir et repousser les ombres pour de bon. Voile ta lanterne pour économiser l'huile et révéler des passages cachés, mais les ombres viendront te chercher. Trouve les clés, pousse les caisses sur les plaques, et rallume le grand brasero au bout de chaque crypte. Trois éclats de lumière sont cachés dans chacune."

Controls / Contrôles: the table from the "Controls" section, translated.

## Acceptance criteria

- **AC-01** [test] The explorer advances one cell at the speed given in `game-model.md` and does not pass through a wall, a brazier, an unrevealed ghost wall or a dense shadow; pushing a crate follows rule 3.
- **AC-02** [test] A cell is lit if and only if it is within range of a lit source and in sight of that source, according to `game-model.md`; a strong source lights farther.
- **AC-03** [test] The lit lantern consumes oil at the rate given in `game-model.md`, veiled it consumes nothing; without oil, it goes out and can no longer be relit; flasks and braziers refill it according to rules 8 and 9.
- **AC-04** [test] A shadow never occupies a lit cell, patrols, chases a nearby explorer through the dark cells, and flees a cell that becomes lit; a dense shadow only retreats before a strong source.
- **AC-05** [test] A shadow that reaches the explorer catches him: the state returns to the room's checkpoint and the catch counter increases by 1; going back to the room entrance restores the same state without increasing the counter.
- **AC-06** [test] Doors follow rule 10: keys consumed, great brazier's door, doors sealed by braziers or by plates.
- **AC-07** [test] A ghost wall near the explorer, with the lantern veiled or empty, is revealed and becomes passable, for the rest of the dungeon.
- **AC-08** [test] The checkpoint is recorded at the entrance of each room, with at least 30 oil, an empty lantern being relit there; resuming a dungeon restores exactly that state; lighting the great brazier ends the dungeon.
- **AC-09** [test] Two simulations of the same dungeon with the same sequence of inputs give exactly the same state at each tick.
- **AC-10** [test] Without a save, dungeon 1 is `available` and the following ones `locked`; completing dungeon n makes dungeon n+1 `available`; a dungeon completed once with its three shards is `perfect`; a started dungeon is flagged as in progress, and is no longer once completed or restarted.
- **AC-11** [test] Each dungeon of the game is valid (see "Validation constraints" in `game-model.md`): the great brazier and the three shards are reachable, no reachable checkpoint is a dead end, and the reference playthrough ends without a catch.
- **AC-12** [manual] Tapping or clicking a cell leads the explorer there; dragging then holding, or holding an arrow, makes him walk; the buttons and keys veil the lantern and bring him back to the room entrance.
- **AC-13** [manual] Leaving a dungeon in progress (selector, reload) then reopening it resumes it at the entrance of the last room reached; restarting asks for confirmation.
- **AC-14** [manual] In reduced motion, the simulation is unchanged, and the decorative effects (flame flicker, slide between rooms, catch veil, stretching eyes) are removed or replaced by an immediate change.
- **AC-15** [manual] In grayscale, each cell type, the state of braziers, doors and plates, the items and the shadows stay readable, in the light as in the dark.
- **AC-16** [manual] The room, the map and the items in hand fit together in the play area of a 360 × 640 px phone, in portrait as in landscape, with cells of at least 32 px, and the game stays smooth (60 frames per second targeted).
- **AC-17** [manual] The end-of-level panel shows time, shards and catches, and the "perfect" highlight with the three shards.

## Out of scope

- Combat, hit points, weapons.
- Free or diagonal movement.
- Randomly generated dungeons, single dungeon without levels.
- Several play sessions in progress for the same dungeon, saving in the middle of a room.
- Difficulty setting.

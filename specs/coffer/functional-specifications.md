# Functional specification: Coffer

Title: "Coffer" in English, "Coffret" in French.

## Concept

An object point & click (genre `point-and-click`). Each level is a cabinetmaker's puzzle box, which you turn in your hands face by face: hidden drawers, sliding panels, combination dials, buttons, levers, locks. What you find on one face is used on another: a key at the back of a drawer opens a lock on the back face, an inscription engraved under the box gives the code for a dial. The goal is to open the lid. Each box also hides a charm in a compartment that nothing requires you to find. No reflexes are required: you observe, you try, you connect.

## Player goal

Open the lid of the box. Secondary goal: find the hidden charm. There is no losing.

## Rules

1. A box has six faces: front, right, back, left, top, bottom. The player sees one face at a time.
2. From a lateral face (front, right, back, left), the player can rotate the box a quarter turn toward the neighboring lateral face, to the left or to the right, or toward the top or the bottom. From the top or the bottom, they return to the lateral face they came from. The top and the bottom always read in the same orientation, aligned with the front face.
3. A face carries mechanisms and inscriptions. The mechanisms are:
   - **compartment** (drawer, sliding panel or hatch): when closed, it opens when tapped if its condition is met, and stays open. An automatic compartment opens by itself as soon as its condition is met. When open, it shows its contents: objects and other mechanisms;
   - **dial**: displays one value from a sequence of digits or symbols; each tap moves to the next value, wrapping around;
   - **button**: pressed in or out; each tap toggles it;
   - **lever**: to the left or to the right; each tap toggles it;
   - **socket** (lock or slot): when empty, it awaits a specific object; once filled, it stays filled;
   - **lid**: on the top; it opens when tapped if its condition is met.
4. A condition is a list of requirements all met at the same time: a dial on a value, a button in or out, a lever on one side, a socket filled, a compartment open.
5. Tapping a closed compartment or the lid whose condition is not met has no effect other than a shake and a dull sound.
6. Inscriptions do not react: they are engravings (dots, symbols, sequences of digits) that give clues. They contain no words, so as not to depend on any language.
7. Tapping a visible object picks it up into the inventory. Tapping an object in the inventory selects it; then tapping a socket places it there if it is the awaited object (the object leaves the inventory), and does nothing otherwise. Tapping the selected object again deselects it. While an object is selected, tapping another mechanism deselects it and acts normally.
8. The charm is a separate object, in the box's secret compartment: it is found as soon as that compartment opens.
9. The level is complete when the lid opens.
10. Hints: the "Hint" / "Indice" button in the HUD guides toward the next step of a shortest path to the lid, in three increasingly precise tiers: the face to act on, then the mechanism (highlighted), then the action (for example the value to show on a dial, or the object to use). Each press moves to the next tier; the tier goes back to the first as soon as the step is done. Hints never lead to the charm.
11. There is no undo. Restarting resets the box to its initial state, after confirmation, and erases its play session in progress. No state of the box is a dead end (see "Validation constraints" in `game-model.md`).

## Controls

| Action | Keyboard | Mouse | Touch |
|---|---|---|---|
| Rotate the box | `Shift` + arrow, or arrows to an edge arrow then `Space` or `Enter` | Click an arrow at the edge of the face, or drag on the face | Swipe on the face, or tap an arrow at the edge |
| Operate a mechanism, pick up an object | Arrows to select, then `Space` or `Enter` | Click | Tap |
| Select or deselect an object in the inventory | Arrows to the object, then `Space` or `Enter`; `Backspace` deselects | Click the object | Tap the object |
| Ask for a hint | `H` | "Hint" button in the HUD | "Hint" button in the HUD |
| Restart the level | `R` (shared) | "Restart" button in the HUD (shared) | "Restart" button in the HUD (shared) |
| Pause | `Esc` or `P` (shared) | Pause button in the HUD (shared) | Pause button in the HUD (shared) |

Swiping left shows the right face, as if turning the object with your finger; swiping down shows the top. Thresholds in `technical-specifications.md`.

## Progression

- 12 boxes, in four series of three:
  - boxes 1 to 3: compartments, buttons, locks and keys;
  - boxes 4 to 6: combination dials and inscriptions;
  - boxes 7 to 9: mechanisms hidden in compartments, top and bottom of the box;
  - boxes 10 to 12: levers and automatic compartments, combination of all mechanisms.
- A box is solved in 3 to 6 minutes by a player discovering it. The first box of a series makes its mechanism obvious: it contains only one instance of it, on the front face.
- Unlocking: box 1 is available from the start; each opened box unlocks the next one.
- Resume: a box started and left (selector, reload, closing the page) is kept in progress; reopening it resumes it exactly where it was, including the displayed face, inventory, hints asked for and time (see "Level resume" in `game-page.md`). Each box has at most one play session in progress.
- `perfect` status: the box has been opened at least once after finding its charm.

## Statistics and results

- HUD: no statistic. Game action: "Hint" / "Indice".
- End-of-level panel: time, hints asked for ("Hints" / "Indices"), charm ("Charm" / "Breloque": "Found" / "Trouvée" or "Not found" / "Pas trouvée").
- Perfect result message: "Perfect! You found the hidden charm." / "Parfait ! Tu as trouvé la breloque cachée."
- Message otherwise: "Box opened. It's still hiding something..." / "Coffret ouvert. Il cache encore quelque chose..."

## Game-specific screens and states

- **Layout**: the face of the box, large, with an arrow at each of its usable edges; the inventory (six slots) below the face in portrait, to its right in landscape.
- **Start of level**: the front face appears, inventory empty.
- **Rotation**: the box rotates a quarter turn in 3D toward the new face.
- **Blocked mechanism**: it shakes, with a dull sound.
- **Compartment opening**: the drawer slides out, the panel slides or the hatch swings open, and its contents appear.
- **Object picked up**: it flies to its slot in the inventory.
- **Hint**: a text bubble above the face, and, at the second tier, the mechanism circled.
- **Charm**: it shines for a moment in its compartment, then moves to a separate slot of the inventory.
- **Victory**: the lid slowly opens onto a glowing interior, then the end-of-level panel opens.

## Orientation

Both orientations are supported: the face is square and scaled, the inventory changes place (see "Layout").

## Accessibility

- Mechanisms, objects and edge arrows have an accessible name and a state, read by screen readers (for example "Dial, showing 4" / "Cadran, sur 4", "Drawer, locked" / "Tiroir, bloqué"). Inscriptions have an accessible name that describes their symbols ("Engraving: three dots, a star" / "Gravure : trois points, une étoile").
- The state of each mechanism can be read without color: position of the lever, button raised or pressed in, socket empty or filled, compartment closed or open. Objects are distinguished by their shape (keys by the shape of their bow).
- Announcements: displayed face ("Front face." / "Face avant."), object picked up ("Picked up: <object>." / "Tu as pris : <objet>."), blocked mechanism ("It won't budge." / "Ça ne bouge pas."), hint text, opening of the lid.
- No time limit and no reflexes: the game is fully playable with the keyboard, and aims to be playable with a screen reader.
- Known limitation: full screen reader playthrough is only verified with VoiceOver (see AC-15).

## Texts

Tagline:
- EN: "Turn the puzzle box in your hands and uncover every hidden drawer to open its lid."
- FR: "Tourne la boîte à secrets entre tes mains et déniche ses tiroirs cachés pour l'ouvrir."

How to play / Comment jouer:
- EN: "Swipe or use the arrows to turn the box and see its six sides. Tap a mechanism to work it: drawers, sliding panels, dials, buttons, levers. Things you find on one side are needed on another: tap an object to pick it up, then tap it in your inventory and tap where it goes. Engravings give you clues. Open the lid to finish, and look for the charm hidden in every box. Stuck? Ask for a hint."
- FR: "Glisse ou utilise les flèches pour tourner le coffret et voir ses six faces. Touche un mécanisme pour l'actionner : tiroirs, panneaux coulissants, cadrans, boutons, leviers. Ce que tu trouves sur une face sert sur une autre : touche un objet pour le ramasser, puis touche-le dans ton inventaire et touche l'endroit où il va. Les gravures te donnent des pistes. Ouvre le couvercle pour finir, et cherche la breloque cachée dans chaque coffret. Bloqué ? Demande un indice."

Controls / Contrôles: the table of the "Controls" section, translated.

## Acceptance criteria

- **AC-01** [test] Rotations follow rule 2: four quarter turns in one direction return to the same lateral face; the top and the bottom return to the lateral face you came from.
- **AC-02** [test] A closed compartment opens when tapped if and only if its condition is met, and stays open; an automatic compartment opens at the moment its condition becomes met.
- **AC-03** [test] A dial moves to the next value, wrapping around; a button and a lever toggle on each tap.
- **AC-04** [test] A socket accepts only the awaited object, which leaves the inventory; another object changes nothing.
- **AC-05** [test] A visible object can be picked up; an object or a mechanism in a closed compartment is neither visible nor operable.
- **AC-06** [test] The level is complete when the lid opens; the charm is found when the secret compartment opens.
- **AC-07** [test] The hint points to the next step of a shortest path to the lid, with the three tiers of rule 10; the tier goes back to the first when the step is done; no hint points to the secret compartment or to a mechanism that only serves it.
- **AC-08** [test] Without a save, box 1 is `available` and the following ones `locked`; opening box n makes box n+1 `available`; a box opened once with its charm is `perfect`; a started box is marked in progress, and no longer is once opened or restarted; resuming a box restores exactly the saved state.
- **AC-09** [test] Each box of the game is valid (see "Validation constraints" in `game-model.md`): the lid and the charm are reachable, no reachable state is a dead end, and each mechanism serves the lid or the charm.
- **AC-10** [manual] Tapping or clicking operates mechanisms and picks up objects; swiping and the edge arrows rotate the box; with the keyboard, the arrows move through mechanisms, objects and edge arrows, `Space` or `Enter` acts, `Shift` + arrow rotates, `H` asks for a hint.
- **AC-11** [manual] An input received during a rotation or the opening of a compartment finishes the animation, then is processed.
- **AC-12** [manual] In reduced motion, rotations are replaced by a fade, and compartments, objects and the lid change state without movement.
- **AC-13** [manual] In grayscale, the state of each mechanism, the value of dials, objects and inscriptions remain readable, on each of the woods.
- **AC-14** [manual] A face and the inventory fit together in the play area of a 360 × 640 px phone, in portrait as in landscape, with touch targets of at least 32 px for mechanisms and 44 px for objects and edge arrows.
- **AC-15** [manual] With VoiceOver, on desktop and on iPhone, box 1 can be opened with the help of the announced names and states.
- **AC-16** [manual] The end-of-level panel shows time, hints and charm, and the "perfect" highlight when the charm has been found.
- **AC-17** [manual] Leaving a box in progress (selector, reload) then reopening it resumes it in the same state; restarting asks for confirmation.

## Out of scope

- Combining objects with each other in the inventory.
- Puzzles with text, randomly generated boxes.
- Several play sessions in progress for the same box.
- Free 3D rotation, zooming in on a detail.
- Ranking by time or by number of hints.

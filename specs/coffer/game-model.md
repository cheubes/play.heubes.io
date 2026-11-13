# Game model: Coffer

Contract of `src/games/coffer/logic/`. The rules are defined in `functional-specifications.md`; this file sets their representation.

## Entities

### Faces and view

`Face`: `front`, `right`, `back`, `left`, `top`, `bottom`. Ring of lateral faces, in the direction of a rotation to the right (the box turns so as to show the right face): `front` → `right` → `back` → `left` → `front`.

View: `{ face: Face; side: LateralFace }`, where `side` is the last lateral face seen (equal to `face` when it is lateral).

| From | Rotation | To |
|---|---|---|
| Lateral face | `left` / `right` | Previous / next face of the ring |
| Lateral face | `up` | `top` |
| Lateral face | `down` | `bottom` |
| `top` | `down` | `side` |
| `bottom` | `up` | `side` |

Other rotations are not available (no edge arrow). The `up` direction corresponds to a downward swipe: the player pulls the top toward them.

### Coordinates

A face is a square of 100 × 100 units, origin at the top left. Each element has a position (`at`, center) and, for compartments, a size (`size`).

### Symbols

Value sequences of dials and inscriptions:

| Sequence | Values |
|---|---|
| `digits` | `0` to `9` |
| `shapes` | `circle`, `triangle`, `square`, `star`, `diamond`, `cross` |

A dial uses the first `n` values of a sequence (2 ≤ n ≤ 10, or 6 for `shapes`).

### Elements

Each element has an `id` unique within the box (kebab-case).

| Type | Attributes |
|---|---|
| `compartment` | `style` (`drawer`, `panel` or `hatch`), `size`, `requires` (optional), `auto` (default `false`), `secret` (default `false`), `contents`: objects (`items`) and elements (`elements`) visible once open |
| `dial` | `symbols` (`digits` or `shapes`), `count`, `initial` (index) |
| `button` | `initial` (`out` or `in`) |
| `lever` | `initial` (`left` or `right`) |
| `socket` | `style` (`lock` or `slot`), `accepts` (object kind) |
| `engraving` | `symbols`, `values` (sequence of values to engrave, or `pips`: number of dots from 1 to 9) |
| `lid` | `requires`; only on `top`, a single one per box |

A secret compartment contains only the charm, and nothing depends on it.

### Objects

Kind (`ObjectKind`): `key-round`, `key-square`, `key-triangle` (keys, by the shape of their bow), `gem-round`, `gem-square`, `coin`, `crank`. An object has an `id` and a kind; several objects can be of the same kind.

### Conditions

`requires` is a list of requirements, all necessary:

```ts
type Requirement =
  | { dial: string; is: number }              // value index
  | { button: string; is: 'in' | 'out' }
  | { lever: string; is: 'left' | 'right' }
  | { filled: string }                        // socket
  | { open: string };                         // compartment
```

### Box

`id`, `wood` (`maple`, `walnut`, `ebony` or `lacquer`), `faces` (elements of each face), objects placed directly on the faces (`items` per face).

## Game state

```ts
interface CofferState {
  view: { face: Face; side: LateralFace };
  dials: Readonly<Record<string, number>>;
  buttons: Readonly<Record<string, 'in' | 'out'>>;
  levers: Readonly<Record<string, 'left' | 'right'>>;
  open: ReadonlySet<string>;          // open compartments and lid
  filled: ReadonlySet<string>;        // filled sockets
  taken: ReadonlySet<string>;         // picked-up objects (in the inventory or placed)
  inventory: readonly string[];       // objects in hand, in the order they were picked up
  selected: string | null;            // selected object
  charm: boolean;
  hint: { step: string; tier: 1 | 2 | 3 } | null;
  hintsUsed: number;
  solved: boolean;
}
```

The state is immutable: each transition returns a new state. The mechanism state (everything except `view`, `inventory` as an order, `selected` and `hint`) is the "abstract state" used by the solver and the hints.

## Transitions

```ts
createState(level: Level): CofferState
rotate(level: Level, state: CofferState, direction: 'left' | 'right' | 'up' | 'down'): CofferState   // unchanged if the rotation is not available
activate(level: Level, state: CofferState, target: string): CofferState                           // mechanism, visible object or inventory object
hint(level: Level, state: CofferState): CofferState
isVisible(level: Level, state: CofferState, element: string): boolean
```

`activate` applies rules 3, 5, 7 and 8 of `functional-specifications.md` to the targeted element, which must be visible on the displayed face (or in the inventory). After each change of the abstract state:

1. automatic compartments whose condition is met open, until none changes (a compartment that opens can meet the condition of another);
2. `charm` becomes true if the secret compartment is open; `solved` if the lid is open;
3. if the step of the current hint is done, `hint` goes back to `null`.

An element is visible if it is placed on a face, or in the contents of an open compartment that is itself visible.

### Abstract actions

The solver and the hints reason on actions without rotation or selection: operating a compartment or the lid, turning a dial by one notch, toggling a button or a lever, picking up a visible object, filling a visible socket with an awaited object from the inventory.

### Hints

`hint` computes, by a breadth-first search over abstract states, a shortest path to `solved`, ignoring the secret compartment. The step is the first mechanism it touches; for a dial, the target value is the one it has when the path moves on to another mechanism. Then:

- if `hint` is `null` or points to another step: tier 1;
- otherwise: next tier, at most 3.

Tier texts (translation keys): 1, the face of the step ("Look at the <face>." / "Regarde <face>.", or "It's on this side." / "C'est sur cette face." if it is displayed); 2, the same sentence and the mechanism circled; 3, the action ("Turn this dial to <value>." / "Mets ce cadran sur <valeur>.", "Use the <object> here." / "Utilise <objet> ici.", "Press this button." / "Appuie sur ce bouton.", etc.). A mechanism in a compartment is designated by the face of that compartment. `hintsUsed` increases by 1 on each press.

## Content

### File and encoding

The boxes are in `src/games/coffer/levels/levels.ts`, an ordered array:

```ts
interface LevelSource {
  id: string;                                   // kebab-case, stable: save key
  wood: 'maple' | 'walnut' | 'ebony' | 'lacquer';
  objects: { id: string; kind: ObjectKind }[];
  faces: Partial<Record<Face, {
    elements: ElementSource[];                  // { type, id, at: [x, y], ...type attributes }
    items?: { object: string; at: [number, number] }[];
  }>>;
}
```

The objects of a compartment are in its `contents.items` (`{ object, at }`, in face coordinates). The displayed label of a box is its position ("Level 7" / "Niveau 7"), not its `id`. The content does not depend on the language: the names of objects, faces and values come from the game's dictionary.

## Persisted data

Key `play:coffer`, version 1:

```ts
interface CofferSave {
  levels: Record<string, { charm: boolean }>;   // box opened at least once; charm: with its charm
  inProgress: Record<string, {
    state: Omit<CofferState, 'selected' | 'hint'>;   // sets saved as arrays
    elapsedMs: number;                              // play time, excluding pause
  }>;
}
```

- The play session in progress is written after each rotation or change of the abstract state, and on each pause; it is erased when the lid opens (before the victory animation) or when the box is restarted.
- Resuming restores the saved state, with no selected object and no displayed hint.

The selector entries come from `getUnlockEntries` (`src/games/shell/unlock.ts`), with `charm` as the rule for the `perfect` status, and the "in progress" mark for the boxes present in `inProgress`. An entry whose `id` no longer exists in `levels.ts` is ignored, and a play session in progress that is unreadable or inconsistent with the box is erased.

## Validation constraints

Checked by the tests (AC-09) on each box of `levels.ts`:

- unique `id`s, in kebab-case; references (`requires`, `accepts`, objects) all defined;
- one lid, on `top`; one secret compartment, which contains only the charm;
- at most 6 elements visible at the same time on a face; elements within the face, without overlap (open compartments included); minimum size of 14 units for an operable element;
- dials: `count` and `initial` valid for their sequence; inscriptions: values from their sequence;
- at most 6 objects in hand in any reachable state;
- at most 200,000 reachable abstract states;
- the lid and the secret compartment are reachable; from each reachable state, the lid remains reachable (no dead end);
- each mechanism appears in a shortest path to the lid or to the charm;
- the initial state is not solved, and a shortest path to the lid has from 8 to 40 abstract actions.

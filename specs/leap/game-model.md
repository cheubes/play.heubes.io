# Game model: Leap

Contract of `src/games/leap/logic/`. The rules are defined in `functional-specifications.md`; this file sets their representation and their values.

## Entities

### Units and constants

Positions and speeds are integers, for an exact and replayable simulation: 1 cell = 240 units, 1 tick = 1/60 s. The vertical axis points down.

| Constant | Value | Equivalent |
|---|---|---|
| Run speed | 24 units per tick | 6 cells per second |
| Gravity | 4 units per tick, per tick | |
| Jump speed | 66 units per tick, upward | peak at 512 units (2.13 cells), back to the same level in 33 ticks (0.55 s): a 2-cell wall is cleared just barely |
| Spring speed | 93 units per tick, upward | peak at 1,035 units (4.31 cells) |
| Maximum fall speed | 60 units per tick | 15 cells per second |
| Tolerance after leaving the ground | 6 ticks | 0.1 s |
| Press buffered before landing | 6 ticks | 0.1 s |
| Automaton box | 180 × 216 units | 0.75 × 0.9 cell |
| Spike box | half of the cell they sit in (lower half for `^`, upper half for `v`), reduced by 36 units on the left and right | |

These values can be adjusted while designing the rooms; any change is recorded in "Implementation decisions" (`technical-specifications.md`).

### Cells

| Character | Cell |
|---|---|
| `.` | Empty |
| `#` | Wall |
| `^` | Floor spikes (pointing up) |
| `v` | Ceiling spikes (pointing down) |
| `-` | Pass-through platform (blade at the top of the cell) |
| `s` | Spring (pass-through surface at the bottom of the cell, at floor level) |
| `l` | Lever |
| `D` | Door closed at start |
| `d` | Door open at start |
| `E` | Entry |
| `X` | Exit |
| `c` | Cog |

Outside the grid, the sides and the top behave like walls; the bottom is the void (fall).

### Moving platform

`from` and `to` (start and end cell of its left end, on the same row or the same column), `length` (1 to 3 cells), `period` (duration of a round trip, in ticks). At room tick t, its position is the back-and-forth linear interpolation (`t mod period`), rounded to the unit.

### Room and level

Room: `grid` (12 strings of 12 characters), `facing` (`left` or `right`, starting direction), `movers` (moving platforms). Level: `id`, two rooms.

## Game state

```ts
interface LeapState {
  room: 0 | 1;
  roomTick: number;          // ticks elapsed since launch in the room (clock of the moving platforms)
  runner: {
    x: number; y: number;    // top-left corner of the box
    vy: number;
    facing: 'left' | 'right';
    launched: boolean;
    grounded: boolean;
    coyote: number;          // remaining ticks of tolerance after leaving the ground
    buffer: number;          // remaining ticks of a buffered press
    onLever: boolean;        // in contact with a lever at the previous tick
  };
  doorsSwapped: boolean;     // doors swapped relative to the initial state
  pendingSwap: boolean;      // swap waiting for the automaton to leave a door
  roomCog: boolean;          // cog of the current room collected
  cogs: number;              // cogs collected in the cleared rooms
  falls: number;
  runTicks: number;          // level time
  outcome: 'playing' | 'complete';
}
```

The state is immutable: each transition returns a new state.

## Transitions

```ts
createState(level: Level): LeapState
step(level: Level, state: LeapState, pressed: boolean): LeapState   // one tick; pressed: a press happened since the previous tick
```

### How a tick runs

If the automaton is not launched, a press launches it (`launched`) and the tick stops there. Otherwise, in this order:

1. `roomTick` and `runTicks` increase by 1. The moving platforms take their position for the tick; an automaton standing on one of them at the previous tick moves with it.
2. Jump: a press sets `buffer` to 6. If `buffer` > 0 and (`grounded` or `coyote` > 0), the automaton jumps (`vy` = -66, `grounded` false, `coyote` and `buffer` to 0). Otherwise `buffer` and `coyote` decrease by 1 (without going below 0).
3. Horizontal movement: x advances by 24 in the direction of `facing`. On overlap with a solid (wall, closed door), x is brought back to contact and `facing` is reversed.
4. Vertical movement: `vy` increases by 4, without exceeding 60; y advances by `vy`. Solids: when moving down, the automaton lands on the top (`vy` to 0, `grounded` true, `coyote` to 6); when moving up, it stops under the bottom (`vy` to 0). Pass-through platforms, springs and moving platforms: they only stop it when moving down, if the bottom of its box was above their top at the previous tick. With no support under it, `grounded` becomes false.
5. Spring: an automaton that lands on a spring, by falling or walking onto it, bounces off immediately (`vy` = -93, `grounded` false, `coyote` to 0).
6. Contacts, with the automaton's box:
   - spikes, or bottom of the box below the grid: fall;
   - lever, if `onLever` was false: doors swap; if a door that must close overlaps the automaton, the swap is put on hold (`pendingSwap`) and applied at the first tick without overlap;
   - cog: `roomCog` true;
   - exit: end of room.
   `onLever` takes the value of the contact with a lever at this tick. A fall takes precedence over the other contacts of the same tick.
7. Fall: `falls` increases by 1; the automaton goes back to the entry, stopped (`launched` false), facing according to the room's `facing`; `roomTick`, doors, pending swap and `roomCog` return to the initial state.
8. End of room: `cogs` increases by 1 if `roomCog`; the game moves on to the next room, with the automaton stopped on its entry, or `outcome` becomes `complete` after the second room.

The entry places the automaton horizontally centered on its cell, standing on the bottom of the cell.

## Content

### File and encoding

The levels are in `src/games/leap/levels/levels.ts`, an ordered array:

```ts
interface LevelSource {
  id: string;                  // kebab-case, stable: save key
  rooms: [RoomSource, RoomSource];
}

interface RoomSource {
  grid: string[];              // 12 strings of 12 characters
  facing: 'left' | 'right';
  movers?: { from: [number, number]; to: [number, number]; length: number; period: number }[];   // [col, row]
}
```

The displayed label of a level is its position ("Level 7" / "Niveau 7"), not its `id`. The content does not depend on the language.

### Solver

`logic/solver.ts` runs a breadth-first search over the ticks of a room. At each tick where a jump is possible, it tries pressing or not; at the other ticks, it does not press. States already seen are pruned (the whole state of the automaton, doors, pending swap, cog, and `roomTick` modulo the least common multiple of the moving platforms' periods). It looks for a sequence of presses that reaches the exit, then one that reaches the exit after collecting the cog, in at most 3,600 ticks (one minute). It also measures a room's jump window (see "Implementation decisions" in `technical-specifications.md`). It is only used by the tests.

## Persisted data

Key `play:leap`, version 1:

```ts
interface LeapSave {
  levels: Record<string, {
    bestTicks: number;    // shortest time, in ticks
    allCogs: boolean;     // completed at least once with both cogs
  }>;
}
```

- A level is completed if it has an entry in `levels`.
- Statuses: `available` for the first non-completed level that follows a completed level (or level 1), `completed` for a completed level, `perfect` if `allCogs`, `locked` otherwise. They are not stored.
- An entry whose `id` no longer exists in `levels.ts` is ignored.

The shared progression of `src/games/shell/progress.ts` does not apply: it relies on moves and a par. The statuses come from `src/games/shell/unlock.ts`, shared with Delta.

## Validation constraints

Checked by the tests (AC-12) on each level of `levels.ts`:

- unique `id`, in kebab-case; exactly two rooms;
- `grid`: 12 strings of 12 characters, all in the cell alphabet;
- exactly one entry, one exit and one cog per room; the cell under the entry is a wall or a door closed at start;
- levers and doors go together: a room that has one has the other;
- moving platforms: `from` and `to` on the same row or column, path inside the grid and over empty cells, `length` from 1 to 3, `period` of at least 60 ticks;
- the solver reaches the exit, and reaches the exit with the cog, in at most 3,600 ticks.

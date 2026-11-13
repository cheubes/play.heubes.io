import { offset, placeId, positionKey, roomOf, tileAt } from './level-parser';
import { litCells } from './light';
import {
  advanceMovement,
  directionBetween,
  distanceSquared,
  hasCrate,
  heroPath,
  isDoorOpen,
  isOpenGround,
  sameCell,
} from './pathing';
import { moveShadows, spawnShadows } from './shadows';
import { CHECKPOINT_MIN_OIL, HERO_STEP_TICKS, OIL_BURN_TICKS, OIL_FLASK, OIL_MAX, REVEAL_RANGE, ROOM_SIZE } from './types';
import type { Cell, Direction, DoorLink, DungeonState, Input, LanternState, Level, Order, Shadow } from './types';

function startingState(level: Level): DungeonState {
  const { room, at } = level.start;
  return {
    room,
    hero: { x: at[0], y: at[1], facing: 'down' },
    oil: OIL_MAX,
    lantern: 'lit',
    wick: false,
    keys: 0,
    greatKey: false,
    shards: [],
    taken: new Set(),
    opened: new Set(),
    lit: new Set(),
    revealed: new Set(),
    crates: Object.fromEntries([...level.rooms].map(([key, { crates }]) => [key, crates])),
    visited: new Set([positionKey(room)]),
    runTicks: 0,
    caught: 0,
  };
}

function snapshot(state: LanternState): DungeonState {
  const { room, hero, oil, lantern, wick, keys, greatKey, shards } = state;
  const { taken, opened, lit, revealed, crates, visited, runTicks, caught } = state;
  return {
    room,
    hero,
    oil,
    lantern,
    wick,
    keys,
    greatKey,
    shards,
    taken,
    opened,
    lit,
    revealed,
    crates,
    visited,
    runTicks,
    caught,
  };
}

// A checkpoint always leaves enough oil to set off again: an empty lantern could not light any brazier.
function withMinimumOil(checkpoint: DungeonState): DungeonState {
  if (checkpoint.oil >= CHECKPOINT_MIN_OIL) {
    return checkpoint;
  }
  return { ...checkpoint, oil: CHECKPOINT_MIN_OIL, lantern: checkpoint.lantern === 'out' ? 'lit' : checkpoint.lantern };
}

function enter(level: Level, checkpoint: DungeonState, tick: number): LanternState {
  return {
    ...checkpoint,
    tick,
    burn: 0,
    move: null,
    order: null,
    shadows: spawnShadows(roomOf(level, checkpoint.room)),
    checkpoint,
    outcome: 'playing',
  };
}

export function createState(level: Level, resume?: DungeonState): LanternState {
  return enter(level, resume ?? startingState(level), 0);
}

function backToCheckpoint(level: Level, state: LanternState, caught: number): LanternState {
  return { ...enter(level, state.checkpoint, state.tick), runTicks: state.runTicks, caught };
}

function withEntry(set: ReadonlySet<string>, entry: string): ReadonlySet<string> {
  return new Set([...set, entry]);
}

function applyOrders(level: Level, state: LanternState, input: Input): LanternState {
  let { order, lantern } = state;
  if (input.goTo !== undefined) {
    const path = heroPath(level, state, input.goTo);
    order = path.length > 0 ? { path } : null;
  }
  if (input.hold !== undefined && input.hold !== null) {
    order = { direction: input.hold };
  } else if (input.hold === null && order !== null && 'direction' in order) {
    order = null;
  }
  if (input.toggleLantern) {
    if (lantern === 'lit') {
      lantern = 'veiled';
    } else if (lantern === 'veiled' && state.oil > 0) {
      lantern = 'lit';
    }
  }
  return { ...state, order, lantern };
}

function followed(order: Order | null): Order | null {
  if (order === null || 'direction' in order) {
    return order;
  }
  const path = order.path.slice(1);
  return path.length > 0 ? { path } : null;
}

function stopped(order: Order | null): Order | null {
  return order !== null && 'path' in order ? null : order;
}

function pickUp(level: Level, state: LanternState, cell: Cell): LanternState {
  const id = placeId(state.room, cell);
  const item = roomOf(level, state.room).items.get(positionKey(cell));
  if (item === undefined || state.taken.has(id)) {
    return state;
  }
  const taken = withEntry(state.taken, id);
  switch (item) {
    case 'oil':
      return {
        ...state,
        taken,
        oil: Math.min(OIL_MAX, state.oil + OIL_FLASK),
        lantern: state.lantern === 'out' ? 'lit' : state.lantern,
      };
    case 'key':
      return { ...state, taken, keys: state.keys + 1 };
    case 'great-key':
      return { ...state, taken, greatKey: true };
    case 'wick':
      return { ...state, taken, wick: true };
    case 'shard':
      return { ...state, taken, shards: [...state.shards, id] };
  }
}

function walk(level: Level, state: LanternState, to: Cell): LanternState {
  const walked: LanternState = {
    ...state,
    hero: { ...state.hero, x: to[0], y: to[1] },
    move: { from: [state.hero.x, state.hero.y], to, duration: HERO_STEP_TICKS, remaining: HERO_STEP_TICKS },
    order: followed(state.order),
  };
  return pickUp(level, walked, to);
}

function canTakeCrate(level: Level, state: LanternState, cell: Cell): boolean {
  const room = roomOf(level, state.room);
  return (
    isOpenGround(room, state, cell) &&
    !hasCrate(state, room.at, cell) &&
    !state.shadows.some((shadow) => sameCell([shadow.x, shadow.y], cell)) &&
    (!room.items.has(positionKey(cell)) || state.taken.has(placeId(room.at, cell)))
  );
}

function crossDoor(level: Level, state: LanternState, door: DoorLink, direction: Direction): LanternState | undefined {
  if (hasCrate(state, door.to, door.entry)) {
    return undefined;
  }
  let { keys, opened } = state;
  if (!isDoorOpen(level, state, door)) {
    if (door.kind === 'locked' && keys > 0) {
      keys -= 1;
      opened = withEntry(opened, door.id);
    } else if (door.kind === 'great' && state.greatKey) {
      opened = withEntry(opened, door.id);
    } else {
      return undefined;
    }
  }
  const entered: LanternState = {
    ...state,
    keys,
    opened,
    room: door.to,
    hero: { x: door.entry[0], y: door.entry[1], facing: direction },
    move: { from: door.arrival, to: door.entry, duration: HERO_STEP_TICKS, remaining: HERO_STEP_TICKS },
    order: stopped(state.order),
    visited: withEntry(state.visited, positionKey(door.to)),
    shadows: spawnShadows(roomOf(level, door.to)),
  };
  const arrived = pickUp(level, entered, door.entry);
  return { ...arrived, checkpoint: withMinimumOil(snapshot(arrived)) };
}

export function tryStep(level: Level, state: LanternState, direction: Direction): LanternState {
  const room = roomOf(level, state.room);
  const turned: LanternState = { ...state, hero: { ...state.hero, facing: direction } };
  const blocked: LanternState = { ...turned, order: stopped(state.order) };
  const to = offset([state.hero.x, state.hero.y], direction);

  const door = room.doors.get(positionKey(to));
  if (door !== undefined) {
    return crossDoor(level, turned, door, direction) ?? blocked;
  }
  const tile = tileAt(room, to);
  if (tile === 'brazier' || tile === 'great-brazier') {
    const id = placeId(room.at, to);
    if (state.lit.has(id) || state.lantern !== 'lit') {
      return blocked;
    }
    return { ...turned, lit: withEntry(state.lit, id), oil: OIL_MAX, order: followed(state.order) };
  }
  const isDenseShadow = state.shadows.some((shadow) => shadow.dense && sameCell([shadow.x, shadow.y], to));
  if (!isOpenGround(room, state, to) || isDenseShadow) {
    return blocked;
  }
  if (hasCrate(state, room.at, to)) {
    const beyond = offset(to, direction);
    if (!canTakeCrate(level, state, beyond)) {
      return blocked;
    }
    const key = positionKey(room.at);
    const crates = (state.crates[key] ?? []).map((crate) => (sameCell(crate, to) ? beyond : crate));
    return walk(level, { ...turned, crates: { ...state.crates, [key]: crates } }, to);
  }
  return walk(level, turned, to);
}

function advanceHero(level: Level, state: LanternState): LanternState {
  const move = advanceMovement(state.move);
  if (move !== null) {
    return { ...state, move };
  }
  const ready = { ...state, move };
  const { order } = ready;
  if (order === null) {
    return ready;
  }
  if ('direction' in order) {
    return tryStep(level, ready, order.direction);
  }
  const [next] = order.path;
  const direction = next && directionBetween([state.hero.x, state.hero.y], next);
  return direction ? tryStep(level, ready, direction) : { ...ready, order: null };
}

function burnOil(state: LanternState): LanternState {
  if (state.lantern !== 'lit') {
    return state;
  }
  if (state.burn + 1 < OIL_BURN_TICKS) {
    return { ...state, burn: state.burn + 1 };
  }
  const oil = state.oil - 1;
  return { ...state, burn: 0, oil, lantern: oil > 0 ? 'lit' : 'out' };
}

// Caught when a shadow ends the step on the hero's cell, or when they swapped cells during the step.
function isCaught(state: LanternState, heroBefore: Cell, shadowsBefore: readonly Shadow[]): boolean {
  const hero: Cell = [state.hero.x, state.hero.y];
  return state.shadows.some((shadow) => {
    if (sameCell([shadow.x, shadow.y], hero)) {
      return true;
    }
    const before = shadowsBefore.find(({ id }) => id === shadow.id);
    return before !== undefined && sameCell([before.x, before.y], hero) && sameCell([shadow.x, shadow.y], heroBefore);
  });
}

export function revealGhostWalls(level: Level, state: LanternState): LanternState {
  if (state.lantern === 'lit') {
    return state;
  }
  const room = roomOf(level, state.room);
  const hero: Cell = [state.hero.x, state.hero.y];
  const found: string[] = [];
  for (let y = 1; y <= ROOM_SIZE - 2; y++) {
    for (let x = 1; x <= ROOM_SIZE - 2; x++) {
      const id = placeId(room.at, [x, y]);
      if (
        tileAt(room, [x, y]) === 'ghost' &&
        !state.revealed.has(id) &&
        distanceSquared(hero, [x, y]) <= REVEAL_RANGE * REVEAL_RANGE
      ) {
        found.push(id);
      }
    }
  }
  return found.length > 0 ? { ...state, revealed: new Set([...state.revealed, ...found]) } : state;
}

export function step(level: Level, state: LanternState, input: Input): LanternState {
  if (state.outcome !== 'playing') {
    return state;
  }
  const counted = { ...state, tick: state.tick + 1, runTicks: state.runTicks + 1 };
  if (input.backToEntrance) {
    return backToCheckpoint(level, counted, state.caught);
  }

  const ordered = applyOrders(level, counted, input);
  const walked = advanceHero(level, ordered);
  const burnt = burnOil(walked);
  const light = litCells(level, burnt);
  const haunted = { ...burnt, shadows: moveShadows(level, burnt, light) };

  const sameRoom = sameCell(walked.room, state.room);
  if (isCaught(haunted, [state.hero.x, state.hero.y], sameRoom ? walked.shadows : [])) {
    return backToCheckpoint(level, haunted, state.caught + 1);
  }

  const revealed = revealGhostWalls(level, haunted);
  if (level.greatBrazier !== undefined && revealed.lit.has(level.greatBrazier)) {
    return { ...revealed, order: null, outcome: 'complete' };
  }
  return revealed;
}

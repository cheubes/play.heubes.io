import { createState, revealGhostWalls, step, tryStep } from './lantern';
import { cellsWith, offset, placeId, positionKey, roomOf, tileAt } from './level-parser';
import { sameCell } from './pathing';
import { DIRECTIONS } from './types';
import type { Direction, Item, LanternState, Level } from './types';

export type Action = Direction | 'reveal';

export interface SolverResult {
  states: number;
  greatBrazier: Action[] | undefined;
  shards: ReadonlyMap<string, Action[] | undefined>;
  deadEnds: string[];
}

// Moving shadows and oil are left out: the lantern is always lit, except for an instant to reveal ghost walls. Dense
// shadows stay in place and block their cell until the hero holds the long wick, which pushes them away.
function solverState(state: LanternState): LanternState {
  return {
    ...state,
    lantern: 'lit',
    move: null,
    order: null,
    shadows: state.wick ? [] : state.shadows.filter((shadow) => shadow.dense),
  };
}

export function applyAction(level: Level, state: LanternState, action: Action): LanternState {
  if (action === 'reveal') {
    return { ...revealGhostWalls(level, { ...state, lantern: 'veiled' }), lantern: 'lit' };
  }
  return solverState(tryStep(level, { ...state, order: { direction: action } }, action));
}

// Without shadows nor oil, lighting a brazier or revealing a ghost wall only opens new ways: the hero does both
// as soon as it can, so that the search does not branch on them.
function settle(level: Level, state: LanternState, actions: Action[]): { state: LanternState; actions: Action[] } {
  let settled = state;
  for (const direction of DIRECTIONS) {
    const [x, y] = offset([settled.hero.x, settled.hero.y], direction);
    const tile = tileAt(roomOf(level, settled.room), [x, y]);
    if ((tile === 'brazier' || tile === 'great-brazier') && !settled.lit.has(placeId(settled.room, [x, y]))) {
      settled = applyAction(level, settled, direction);
      actions.push(direction);
    }
  }
  const revealed = applyAction(level, settled, 'reveal');
  if (revealed.revealed.size > settled.revealed.size) {
    settled = revealed;
    actions.push('reveal');
  }
  return { state: settled, actions };
}

interface Relevant {
  items: ReadonlySet<string>;
  braziers: ReadonlySet<string>;
}

// What changes the moves of the hero: keys, the wick, the items crates could be pushed onto, the braziers that seal
// a door and the great brazier. Shards, flasks elsewhere and the other braziers are left out of the state.
function relevantPlaces(level: Level): Relevant {
  const items = new Set<string>();
  const braziers = new Set<string>(level.greatBrazier === undefined ? [] : [level.greatBrazier]);
  for (const room of level.rooms.values()) {
    for (const [cell, item] of room.items) {
      if (item === 'key' || item === 'great-key' || item === 'wick' || room.crates.length > 0) {
        items.add(`${positionKey(room.at)}/${cell}`);
      }
    }
    for (const door of room.doors.values()) {
      if (door.kind === 'sealed-braziers') {
        for (const cell of cellsWith(roomOf(level, door.sealedRoom), 'brazier')) {
          braziers.add(placeId(door.sealedRoom, cell));
        }
      }
    }
  }
  return { items, braziers };
}

function sorted(set: ReadonlySet<string>, keep?: ReadonlySet<string>): string {
  return [...set]
    .filter((entry) => keep === undefined || keep.has(entry))
    .sort()
    .join(' ');
}

function stateKey(state: LanternState, relevant: Relevant): string {
  const crates = Object.keys(state.crates)
    .sort()
    .map((room) => `${room}:${(state.crates[room] ?? []).map(positionKey).sort().join(' ')}`)
    .join(';');
  const { room, hero, keys, greatKey, wick, taken, opened, lit, revealed } = state;
  return [positionKey(room), hero.x, hero.y, keys, greatKey, wick, sorted(taken, relevant.items), sorted(opened)]
    .concat(sorted(lit, relevant.braziers), sorted(revealed), crates)
    .join('|');
}

function isComplete(level: Level, state: LanternState): boolean {
  return level.greatBrazier !== undefined && state.lit.has(level.greatBrazier);
}

export function shardIds(level: Level): string[] {
  return [...level.rooms.values()].flatMap((room) =>
    [...room.items].filter(([, item]) => item === 'shard').map(([cell]) => `${positionKey(room.at)}/${cell}`),
  );
}

// Breadth-first search over every reachable state of the dungeon. A checkpoint, reached by entering a room, is a dead
// end when no state reachable from it lights the great brazier.
export function solve(level: Level): SolverResult {
  const relevant = relevantPlaces(level);
  const shardPlaces = new Set(shardIds(level));
  const first = settle(level, solverState(createState(level)), []);
  const indices = new Map<string, number>([[stateKey(first.state, relevant), 0]]);
  const nodes: LanternState[] = [first.state];
  const parents: number[] = [-1];
  const edges: Action[][] = [first.actions];
  const predecessors: number[][] = [[]];
  const checkpoints = new Set<number>([0]);
  const goals: number[] = [];
  const shards = new Map<string, number>();

  for (let index = 0; index < nodes.length; index++) {
    const state = nodes[index] as LanternState;
    const place = placeId(state.room, [state.hero.x, state.hero.y]);
    if (shardPlaces.has(place) && !shards.has(place)) {
      shards.set(place, index);
    }
    if (isComplete(level, state)) {
      goals.push(index);
      continue;
    }
    const current = stateKey(state, relevant);
    for (const direction of DIRECTIONS) {
      const next = settle(level, applyAction(level, state, direction), [direction]);
      const key = stateKey(next.state, relevant);
      if (key === current) {
        continue;
      }
      let target = indices.get(key);
      if (target === undefined) {
        target = nodes.length;
        indices.set(key, target);
        nodes.push(next.state);
        parents.push(index);
        edges.push(next.actions);
        predecessors.push([]);
      }
      predecessors[target]?.push(index);
      if (!sameCell(next.state.room, state.room)) {
        checkpoints.add(target);
      }
    }
  }

  const reachesGoal = new Set(goals);
  const queue = [...goals];
  for (const index of queue) {
    for (const predecessor of predecessors[index] ?? []) {
      if (!reachesGoal.has(predecessor)) {
        reachesGoal.add(predecessor);
        queue.push(predecessor);
      }
    }
  }

  const path = (index: number | undefined): Action[] | undefined => {
    if (index === undefined) {
      return undefined;
    }
    const result: Action[] = [];
    for (let node = index; node >= 0; node = parents[node] ?? -1) {
      result.unshift(...(edges[node] ?? []));
    }
    return result;
  };
  const describe = (index: number) => {
    const { room, hero } = nodes[index] as LanternState;
    return `room ${positionKey(room)}, cell ${hero.x},${hero.y}`;
  };

  return {
    states: nodes.length,
    greatBrazier: path(goals[0]),
    shards: new Map([...shardPlaces].map((id) => [id, path(shards.get(id))])),
    deadEnds: [...new Set([...checkpoints].filter((index) => !reachesGoal.has(index)).map(describe))],
  };
}

function itemAt(level: Level, id: string): Item | undefined {
  const [room, cell] = id.split('/');
  return level.rooms.get(room ?? '')?.items.get(cell ?? '');
}

export interface PathMeasures {
  steps: number;
  longestTripWithoutRefill: number;
  reveals: number;
  rooms: string[];
  cells: ReadonlySet<string>;
  shadows: number;
  denseShadows: number;
}

// Hero steps along a solution, the longest stretch between two refills (a brazier lit, a flask taken), the cells it
// goes through, and the shadows of the rooms it goes through, each room counted once.
export function measurePath(level: Level, solution: readonly Action[]): PathMeasures {
  let state = solverState(createState(level));
  const rooms = new Set([positionKey(state.room)]);
  const cells = new Set([placeId(state.room, [state.hero.x, state.hero.y])]);
  let steps = 0;
  let trip = 0;
  let longest = 0;
  for (const action of solution) {
    const next = applyAction(level, state, action);
    if (!sameCell(next.room, state.room) || next.hero.x !== state.hero.x || next.hero.y !== state.hero.y) {
      steps += 1;
      trip += 1;
    }
    const flask = [...next.taken].some((id) => !state.taken.has(id) && itemAt(level, id) === 'oil');
    if (next.lit.size > state.lit.size || flask) {
      longest = Math.max(longest, trip);
      trip = 0;
    }
    rooms.add(positionKey(next.room));
    cells.add(placeId(next.room, [next.hero.x, next.hero.y]));
    state = next;
  }
  const count = (dense: boolean) =>
    [...rooms].reduce(
      (total, key) => total + (level.rooms.get(key)?.shadows.filter((shadow) => shadow.dense === dense).length ?? 0),
      0,
    );
  return {
    steps,
    longestTripWithoutRefill: Math.max(longest, trip),
    reveals: solution.filter((action) => action === 'reveal').length,
    rooms: [...rooms],
    cells,
    shadows: count(false),
    denseShadows: count(true),
  };
}

export interface ReferenceResult {
  state: LanternState;
  failure: string | undefined;
}

const MAX_WAIT_TICKS = 120;

// Plays a solution in real time: each step is held until the hero makes it, with no waiting for the shadows; the
// lantern is veiled for a single step to reveal ghost walls.
export function playReference(level: Level, solution: readonly Action[]): ReferenceResult {
  let state = createState(level);
  const progress = (current: LanternState) =>
    `${positionKey(current.room)}|${current.hero.x},${current.hero.y}|${current.lit.size}`;
  for (const [index, action] of solution.entries()) {
    const inputs = action === 'reveal' ? [{ toggleLantern: true }, { toggleLantern: true }] : [];
    for (const input of inputs) {
      state = step(level, state, input);
    }
    const before = progress(state);
    for (let waited = 0; action !== 'reveal' && progress(state) === before; waited++) {
      if (waited === MAX_WAIT_TICKS || state.caught > 0) {
        break;
      }
      state = step(level, state, { hold: action });
    }
    if (state.caught > 0) {
      return { state, failure: `caught at action ${index}` };
    }
    if (action !== 'reveal' && progress(state) === before) {
      return { state, failure: `blocked at action ${index} (${action})` };
    }
  }
  state = step(level, state, { hold: null });
  return { state, failure: state.outcome === 'complete' ? undefined : 'the great brazier is not lit' };
}

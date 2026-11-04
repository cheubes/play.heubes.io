import { cellsWith, isInterior, offset, placeId, positionKey, roomOf, tileAt } from './level-parser';
import { DIRECTIONS, OFFSETS, ROOM_SIZE } from './types';
import type { Cell, Direction, DoorLink, DungeonState, Level, Movement, Room } from './types';

function cellIndex([x, y]: readonly [number, number]): number {
  return y * ROOM_SIZE + x;
}

function cellAt(index: number): Cell {
  return [index % ROOM_SIZE, Math.floor(index / ROOM_SIZE)];
}

function isInGrid([x, y]: readonly [number, number]): boolean {
  return x >= 0 && x < ROOM_SIZE && y >= 0 && y < ROOM_SIZE;
}

export function sameCell(first: readonly [number, number], second: readonly [number, number]): boolean {
  return first[0] === second[0] && first[1] === second[1];
}

export function distanceSquared(first: readonly [number, number], second: readonly [number, number]): number {
  return (first[0] - second[0]) ** 2 + (first[1] - second[1]) ** 2;
}

export function directionBetween(
  from: readonly [number, number],
  to: readonly [number, number],
): Direction | undefined {
  return DIRECTIONS.find((direction) => {
    const [dx, dy] = OFFSETS[direction];
    return from[0] + dx === to[0] && from[1] + dy === to[1];
  });
}

export function advanceMovement(move: Movement | null): Movement | null {
  return move !== null && move.remaining > 1 ? { ...move, remaining: move.remaining - 1 } : null;
}

export function hasCrate(
  state: DungeonState,
  room: readonly [number, number],
  cell: readonly [number, number],
): boolean {
  return (state.crates[positionKey(room)] ?? []).some((crate) => sameCell(crate, cell));
}

// Ground anyone can stand on, crates aside: floor, plates and revealed ghost walls, inside the room.
export function isOpenGround(room: Room, state: DungeonState, cell: readonly [number, number]): boolean {
  if (!isInterior(cell)) {
    return false;
  }
  const tile = tileAt(room, cell);
  return tile === 'floor' || tile === 'plate' || (tile === 'ghost' && state.revealed.has(placeId(room.at, cell)));
}

export function isDoorOpen(level: Level, state: DungeonState, door: DoorLink): boolean {
  switch (door.kind) {
    case 'open':
      return true;
    case 'locked':
    case 'great':
      return state.opened.has(door.id);
    case 'sealed-braziers': {
      const room = roomOf(level, door.sealedRoom);
      return cellsWith(room, 'brazier').every((cell) => state.lit.has(placeId(room.at, cell)));
    }
    case 'sealed-plates': {
      const room = roomOf(level, door.sealedRoom);
      const heroIsHere = sameCell(state.room, door.sealedRoom);
      return cellsWith(room, 'plate').every(
        (cell) => hasCrate(state, room.at, cell) || (heroIsHere && sameCell(cell, [state.hero.x, state.hero.y])),
      );
    }
  }
}

// Shortest path of the hero to `target`, without the hero's cell, through the cells known to be passable. A crate, a
// door, open or not, or an unlit brazier can only be the last step. An unreachable target is replaced by the closest
// reachable cell, then the closest by path; between equals, the first found exploring up, right, down, left.
export function heroPath(level: Level, state: DungeonState, target: readonly [number, number]): Cell[] {
  const room = roomOf(level, state.room);
  const isWalkable = (cell: Cell) => isOpenGround(room, state, cell) && !hasCrate(state, room.at, cell);
  const isUnlitBrazier = (cell: Cell) => {
    const tile = tileAt(room, cell);
    return (tile === 'brazier' || tile === 'great-brazier') && !state.lit.has(placeId(room.at, cell));
  };
  const isLastStep = (cell: Cell) =>
    room.doors.has(positionKey(cell)) ||
    (isOpenGround(room, state, cell) && hasCrate(state, room.at, cell)) ||
    isUnlitBrazier(cell);

  const start: Cell = [state.hero.x, state.hero.y];
  const parents = new Map<number, number>([[cellIndex(start), -1]]);
  const queue: Cell[] = [start];
  let closest = { cell: start, distance: distanceSquared(start, target) };
  for (const cell of queue) {
    if (sameCell(cell, target)) {
      closest = { cell, distance: 0 };
      break;
    }
    if (cell !== start && isLastStep(cell)) {
      continue;
    }
    const distance = distanceSquared(cell, target);
    if (distance < closest.distance) {
      closest = { cell, distance };
    }
    for (const direction of DIRECTIONS) {
      const neighbor = offset(cell, direction);
      if (isInGrid(neighbor) && !parents.has(cellIndex(neighbor)) && (isWalkable(neighbor) || isLastStep(neighbor))) {
        parents.set(cellIndex(neighbor), cellIndex(cell));
        queue.push(neighbor);
      }
    }
  }

  const path: Cell[] = [];
  for (let index = cellIndex(closest.cell); index !== cellIndex(start); index = parents.get(index) ?? -1) {
    path.unshift(cellAt(index));
  }
  return path;
}

// Steps from each cell to `target` through the cells for which `isWalkable` holds; Infinity elsewhere.
export function distanceField(isWalkable: (cell: Cell) => boolean, target: Cell): readonly number[] {
  const field = new Array<number>(ROOM_SIZE * ROOM_SIZE).fill(Infinity);
  if (!isWalkable(target)) {
    return field;
  }
  field[cellIndex(target)] = 0;
  const queue: Cell[] = [target];
  for (const cell of queue) {
    const distance = field[cellIndex(cell)] as number;
    for (const direction of DIRECTIONS) {
      const neighbor = offset(cell, direction);
      if (isInterior(neighbor) && field[cellIndex(neighbor)] === Infinity && isWalkable(neighbor)) {
        field[cellIndex(neighbor)] = distance + 1;
        queue.push(neighbor);
      }
    }
  }
  return field;
}

export function fieldAt(field: readonly number[], cell: readonly [number, number]): number {
  return field[cellIndex(cell)] ?? Infinity;
}

// The first neighbor, in the order up, right, down, left, one step closer to the target of the field.
export function stepCloser(
  field: readonly number[],
  from: readonly [number, number],
  isFree: (cell: Cell) => boolean,
): Cell | undefined {
  const distance = fieldAt(field, from);
  if (distance === 0 || distance === Infinity) {
    return undefined;
  }
  return DIRECTIONS.map((direction) => offset(from, direction)).find(
    (neighbor) => fieldAt(field, neighbor) === distance - 1 && isFree(neighbor),
  );
}

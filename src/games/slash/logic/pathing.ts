import { cellCenter, distanceSquared } from './geometry';
import { ARENA_SIZE } from './types';
import type { Level, Position, Vector } from './types';

const NEIGHBORS: readonly Position[] = [
  { row: -1, col: 0 },
  { row: 0, col: 1 },
  { row: 1, col: 0 },
  { row: 0, col: -1 },
];

const fields = new WeakMap<Level, Map<number, readonly number[]>>();

function cellIndex(position: Position): number {
  return position.row * ARENA_SIZE + position.col;
}

function isFloor(level: Level, position: Position): boolean {
  return level.tiles[position.row]?.[position.col] === 'floor';
}

// Steps from each floor cell to the target cell, through floor cells joined by their sides; Infinity elsewhere.
// Fields are cached per level and target, since the hero stays in the same cell for many steps.
export function distanceField(level: Level, target: Position): readonly number[] {
  let cache = fields.get(level);
  if (cache === undefined) {
    cache = new Map();
    fields.set(level, cache);
  }
  const cached = cache.get(cellIndex(target));
  if (cached !== undefined) {
    return cached;
  }
  const field: number[] = new Array<number>(ARENA_SIZE * ARENA_SIZE).fill(Infinity);
  const queue: Position[] = [];
  if (isFloor(level, target)) {
    field[cellIndex(target)] = 0;
    queue.push(target);
  }
  for (let index = 0; index < queue.length; index++) {
    const cell = queue[index] as Position;
    const distance = field[cellIndex(cell)] as number;
    for (const offset of NEIGHBORS) {
      const neighbor = { row: cell.row + offset.row, col: cell.col + offset.col };
      if (isFloor(level, neighbor) && field[cellIndex(neighbor)] === Infinity) {
        field[cellIndex(neighbor)] = distance + 1;
        queue.push(neighbor);
      }
    }
  }
  cache.set(cellIndex(target), field);
  return field;
}

export function fieldAt(field: readonly number[], position: Position): number {
  return field[cellIndex(position)] ?? Infinity;
}

// The neighboring cell a puppet walks to: a free cell closer to the target in the field, or else a free cell as close,
// so that it walks around a puppet in its way; between equals, the closest to the target in the field, then the one
// whose center is closest to `goal`, then the first in the order up, right, down, left.
export function nextCell(
  field: readonly number[],
  from: Position,
  goal: Vector,
  isOccupied: (position: Position) => boolean,
): Position | undefined {
  let best: { cell: Position; key: [number, number, number] } | undefined;
  const current = fieldAt(field, from);
  for (const offset of NEIGHBORS) {
    const neighbor = { row: from.row + offset.row, col: from.col + offset.col };
    if (neighbor.row < 0 || neighbor.row >= ARENA_SIZE || neighbor.col < 0 || neighbor.col >= ARENA_SIZE) {
      continue;
    }
    const distance = fieldAt(field, neighbor);
    if (distance > current || distance === Infinity || isOccupied(neighbor)) {
      continue;
    }
    const key: [number, number, number] = [
      distance === current ? 1 : 0,
      distance,
      distanceSquared(cellCenter(neighbor), goal),
    ];
    if (best === undefined || isBefore(key, best.key)) {
      best = { cell: neighbor, key };
    }
  }
  return best?.cell;
}

export function isBefore(first: readonly number[], second: readonly number[]): boolean {
  for (const [index, value] of first.entries()) {
    const other = second[index] as number;
    if (value !== other) {
      return value < other;
    }
  }
  return false;
}

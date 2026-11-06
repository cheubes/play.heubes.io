import { describe, expect, it } from 'vitest';
import { LEVELS } from '../levels/levels';
import { offset, parseLevel, positionKey, roomOf, tileAt } from './level-parser';
import { measurePath, solve } from './solver';
import type { PathMeasures } from './solver';
import { DIRECTIONS } from './types';
import type { Cell, Level } from './types';

// Difficulty criteria of "Points tranchés à l'implémentation" (technical-specifications.md).
interface Target {
  steps: [number, number];
  trip: [number, number];
  shadows: [number, number];
  dense: [number, number];
}

const TARGETS: Target[] = [
  { steps: [80, 140], trip: [0, 60], shadows: [4, 8], dense: [0, 0] },
  { steps: [120, 200], trip: [0, 100], shadows: [6, 10], dense: [0, 0] },
  { steps: [140, 240], trip: [0, 120], shadows: [6, 12], dense: [0, 0] },
  { steps: [160, 260], trip: [120, 180], shadows: [8, 14], dense: [0, 0] },
  { steps: [180, 280], trip: [0, 160], shadows: [8, 14], dense: [3, 6] },
  { steps: [250, 400], trip: [120, 190], shadows: [14, 20], dense: [2, 5] },
];
const MIN_SHARD_DETOUR = 3;
const MAX_STATES = 80000;

// Steps inside its room from a shard to the nearest cell of the path, through every cell but walls, braziers and
// doors; Infinity when the path does not go through its room.
function shardDetour(level: Level, shard: string, path: PathMeasures): number {
  const [roomKey, cellKey] = shard.split('/') as [string, string];
  const room = roomOf(level, roomKey.split(',').map(Number) as [number, number]);
  const start = cellKey.split(',').map(Number) as Cell;
  const distances = new Map([[positionKey(start), 0]]);
  const queue = [start];
  for (const cell of queue) {
    const distance = distances.get(positionKey(cell)) as number;
    if (path.cells.has(`${roomKey}/${positionKey(cell)}`)) {
      return distance;
    }
    for (const direction of DIRECTIONS) {
      const next = offset(cell, direction);
      const tile = tileAt(room, next);
      const isOpen = tile === 'floor' || tile === 'plate' || tile === 'ghost';
      if (isOpen && !distances.has(positionKey(next))) {
        distances.set(positionKey(next), distance + 1);
        queue.push(next);
      }
    }
  }
  return Infinity;
}

const measured = LEVELS.map((source, index) => {
  const level = parseLevel(source);
  const result = solve(level);
  return { source, number: index + 1, level, result, path: measurePath(level, result.greatBrazier ?? []) };
});

describe('difficulty', () => {
  it.each(measured)('dungeon $number ($source.id) stays within its targets', ({ number, level, result, path }) => {
    const target = TARGETS[number - 1] as Target;
    const within = (value: number, [low, high]: [number, number]) => value >= low && value <= high;
    expect(result.states).toBeLessThanOrEqual(MAX_STATES);
    expect(within(path.steps, target.steps), `steps ${path.steps}`).toBe(true);
    expect(within(path.longestTripWithoutRefill, target.trip), `trip ${path.longestTripWithoutRefill}`).toBe(true);
    expect(within(path.shadows, target.shadows), `shadows ${path.shadows}`).toBe(true);
    expect(within(path.denseShadows, target.dense), `dense shadows ${path.denseShadows}`).toBe(true);
    for (const shard of result.shards.keys()) {
      expect(shardDetour(level, shard, path), shard).toBeGreaterThanOrEqual(MIN_SHARD_DETOUR);
    }
  });

  it('the shortest path and the shadows on it do not decrease from a dungeon to the next', () => {
    for (const [index, { path }] of measured.entries()) {
      const previous = measured[index - 1]?.path;
      if (previous !== undefined) {
        expect(path.steps).toBeGreaterThanOrEqual(previous.steps);
        expect(path.shadows).toBeGreaterThanOrEqual(previous.shadows);
      }
    }
  });
});

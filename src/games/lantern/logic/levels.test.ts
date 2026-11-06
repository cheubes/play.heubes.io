import { describe, expect, it } from 'vitest';
import { LEVELS } from '../levels/levels';
import { parseLevel, positionKey } from './level-parser';
import { measurePath, playReference, solve } from './solver';
import type { SolverResult } from './solver';
import type { Level, LevelSource } from './types';

const ALPHABET = '.#gbBcpokKw*DsS';
const MAX_TRIP_STEPS = 200;

type RoomSource = LevelSource['rooms'][number];

function charAt(room: RoomSource, [x, y]: readonly [number, number]): string | undefined {
  return room.grid[y]?.[x];
}

function isConnected(source: LevelSource): boolean {
  const [first] = source.rooms;
  if (first === undefined) {
    return false;
  }
  const reached = new Set([positionKey(first.at)]);
  const queue = [first.at];
  for (const at of queue) {
    for (const { between } of source.doors) {
      const [one, other] = between.map(positionKey);
      const next = one === positionKey(at) ? between[1] : other === positionKey(at) ? between[0] : undefined;
      if (next !== undefined && !reached.has(positionKey(next))) {
        reached.add(positionKey(next));
        queue.push(next);
      }
    }
  }
  return reached.size === source.rooms.length;
}

function isNeighbor(first: readonly [number, number], second: readonly [number, number]): boolean {
  return Math.abs(first[0] - second[0]) + Math.abs(first[1] - second[1]) === 1;
}

function count(source: LevelSource, char: string): number {
  return source.rooms.reduce((total, room) => total + room.grid.join('').split(char).length - 1, 0);
}

describe('levels', () => {
  it('AC-11: dungeon ids are unique and in kebab-case', () => {
    const ids = LEVELS.map((source) => source.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    }
  });

  describe.each(LEVELS.map((source, index) => ({ source, number: index + 1 })))(
    'dungeon $number ($source.id)',
    ({ source }) => {
      let parsed: { level: Level; result: SolverResult } | undefined;
      const solved = () => {
        if (parsed === undefined) {
          const level = parseLevel(source);
          parsed = { level, result: solve(level) };
        }
        return parsed;
      };

      it('AC-11: 6 to 10 rooms, at distinct positions, all joined by doors', () => {
        expect(source.rooms.length).toBeGreaterThanOrEqual(6);
        expect(source.rooms.length).toBeLessThanOrEqual(10);
        expect(new Set(source.rooms.map((room) => positionKey(room.at))).size).toBe(source.rooms.length);
        expect(isConnected(source)).toBe(true);
      });

      it('AC-11: grids of 10 by 10 characters, with a border of walls and doors', () => {
        for (const room of source.rooms) {
          expect(room.grid).toHaveLength(10);
          for (const [y, line] of room.grid.entries()) {
            expect(line).toHaveLength(10);
            for (const [x, char] of [...line].entries()) {
              expect(ALPHABET).toContain(char);
              const isBorder = x === 0 || x === 9 || y === 0 || y === 9;
              const isCorner = (x === 0 || x === 9) && (y === 0 || y === 9);
              if (char === 'D') {
                expect(isBorder && !isCorner, `${positionKey(room.at)} ${x},${y}`).toBe(true);
              } else if (isBorder) {
                expect(char, `${positionKey(room.at)} ${x},${y}`).toBe('#');
              }
            }
          }
        }
      });

      it('AC-11: every door has its matching door in the next room and an entry in the doors', () => {
        expect(() => parseLevel(source)).not.toThrow();
        const pairs = source.doors.map(({ between }) => between.map(positionKey).sort().join(' '));
        expect(new Set(pairs).size).toBe(pairs.length);
        for (const { between } of source.doors) {
          expect(isNeighbor(between[0], between[1])).toBe(true);
        }
        expect(count(source, 'D')).toBe(source.doors.length * 2);
      });

      it('AC-11: one great brazier, three shards, at most 3 crates and 4 shadows per room', () => {
        expect(count(source, 'B')).toBe(1);
        expect(count(source, '*')).toBe(3);
        for (const room of source.rooms) {
          const cells = room.grid.join('');
          expect(cells.split('c').length - 1).toBeLessThanOrEqual(3);
          expect(cells.split(/[sS]/).length - 1).toBeLessThanOrEqual(4);
        }
      });

      it('AC-11: patrols are loops of neighboring floor cells, through the start of their shadow', () => {
        for (const room of source.rooms) {
          const starts: [number, number][] = [];
          for (const [y, line] of room.grid.entries()) {
            for (const [x, char] of [...line].entries()) {
              if (char === 's') {
                starts.push([x, y]);
              }
            }
          }
          const patrols = room.patrols ?? [];
          expect(patrols.length).toBeLessThanOrEqual(starts.length);
          for (const [index, patrol] of patrols.entries()) {
            expect(patrol.length).toBeGreaterThanOrEqual(2);
            for (const [step, cell] of patrol.entries()) {
              const next = patrol[(step + 1) % patrol.length] as [number, number];
              expect(isNeighbor(cell, next), `${positionKey(room.at)} ${positionKey(cell)}`).toBe(true);
              expect('.okKw*s').toContain(charAt(room, cell));
            }
            const start = starts[index] as [number, number];
            expect(patrol.some((cell) => positionKey(cell) === positionKey(start))).toBe(true);
          }
        }
      });

      it('AC-11: the start is a floor cell inside a room', () => {
        const room = source.rooms.find((candidate) => positionKey(candidate.at) === positionKey(source.start.room));
        expect(room).toBeDefined();
        const [x, y] = source.start.at;
        expect(x >= 1 && x <= 8 && y >= 1 && y <= 8).toBe(true);
        expect(charAt(room as RoomSource, source.start.at)).toBe('.');
      });

      it('AC-11: the great brazier and the three shards can be reached, and no checkpoint is a dead end', () => {
        const { result } = solved();
        expect(result.greatBrazier).toBeDefined();
        expect(result.shards.size).toBe(3);
        for (const [id, path] of result.shards) {
          expect(path, id).toBeDefined();
        }
        expect(result.deadEnds).toEqual([]);
      });

      it(`AC-11: along the shortest path, no stretch between two refills exceeds ${MAX_TRIP_STEPS} steps`, () => {
        const { level, result } = solved();
        const measures = measurePath(level, result.greatBrazier ?? []);
        expect(measures.longestTripWithoutRefill).toBeLessThanOrEqual(MAX_TRIP_STEPS);
      });

      it('AC-11: the reference game lights the great brazier without being caught', () => {
        const { level, result } = solved();
        const { state, failure } = playReference(level, result.greatBrazier ?? []);
        expect(failure).toBeUndefined();
        expect(state).toMatchObject({ outcome: 'complete', caught: 0 });
      });
    },
  );
});

import { describe, expect, it } from 'vitest';
import { LEVELS } from '../levels/levels';
import { parseLevel } from './level-parser';
import { playReference } from './reference';
import { createState, step } from './slash';
import type { LevelSource } from './types';

const ARENA_ALPHABET = '.#H';
const REFERENCE_TICKS = 10800;
const IDLE_TICKS = 3600;

function floorCells(source: LevelSource): Set<string> {
  const cells = new Set<string>();
  for (const [row, line] of source.arena.entries()) {
    for (const [col, char] of [...line].entries()) {
      if (char !== '#') {
        cells.add(`${col},${row}`);
      }
    }
  }
  return cells;
}

function isConnected(cells: Set<string>): boolean {
  const [first] = cells;
  if (first === undefined) {
    return false;
  }
  const reached = new Set([first]);
  const queue = [first];
  while (queue.length > 0) {
    const [col, row] = (queue.pop() as string).split(',').map(Number) as [number, number];
    for (const neighbor of [`${col + 1},${row}`, `${col - 1},${row}`, `${col},${row + 1}`, `${col},${row - 1}`]) {
      if (cells.has(neighbor) && !reached.has(neighbor)) {
        reached.add(neighbor);
        queue.push(neighbor);
      }
    }
  }
  return reached.size === cells.size;
}

describe('levels', () => {
  it('AC-12: level ids are unique and in kebab-case', () => {
    const ids = LEVELS.map((source) => source.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    }
  });

  describe.each(LEVELS.map((source, index) => ({ source, number: index + 1 })))(
    'level $number ($source.id)',
    ({ source }) => {
      it('AC-12: the arena has 12 rows of 12 characters, exactly one hero start, and connected floor cells', () => {
        expect(source.arena).toHaveLength(12);
        for (const line of source.arena) {
          expect(line).toHaveLength(12);
          expect([...line].every((char) => ARENA_ALPHABET.includes(char))).toBe(true);
        }
        expect(source.arena.join('').split('H')).toHaveLength(2);
        expect(isConnected(floorCells(source))).toBe(true);
      });

      it('AC-12: two to five waves of one to eight puppets, on distinct floor cells away from the hero start', () => {
        const floor = floorCells(source);
        const row = source.arena.findIndex((line) => line.includes('H'));
        const col = source.arena[row]?.indexOf('H') ?? -1;
        expect(source.waves.length).toBeGreaterThanOrEqual(2);
        expect(source.waves.length).toBeLessThanOrEqual(5);
        for (const wave of source.waves) {
          expect(wave.length).toBeGreaterThanOrEqual(1);
          expect(wave.length).toBeLessThanOrEqual(8);
          expect(new Set(wave.map(({ at }) => at.join(','))).size).toBe(wave.length);
          for (const { at } of wave) {
            expect(floor.has(at.join(','))).toBe(true);
            expect(Math.abs(at[0] - col) + Math.abs(at[1] - row)).toBeGreaterThanOrEqual(3);
          }
        }
      });

      it(`AC-12: the reference strategy wins within ${REFERENCE_TICKS} steps`, () => {
        const { state } = playReference(parseLevel(source), REFERENCE_TICKS);
        expect(state.outcome).toBe('won');
        expect(state.tick).toBeLessThan(REFERENCE_TICKS);
      });

      it(`AC-12: a hero who never dashes loses within ${IDLE_TICKS} steps`, () => {
        const level = parseLevel(source);
        let state = step(level, createState(level), { aiming: true, dash: null });
        while (state.outcome === 'playing' && state.tick < IDLE_TICKS) {
          state = step(level, state, { aiming: false, dash: null });
        }
        expect(state.outcome).toBe('lost');
        expect(state.tick).toBeLessThan(IDLE_TICKS);
      });
    },
  );
});

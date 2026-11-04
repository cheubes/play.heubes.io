import { describe, expect, it } from 'vitest';
import { LEVELS } from '../levels/levels';
import { parseLevel } from './level-parser';
import { referenceInput } from './reference';
import { createState, step } from './slash';
import { THROW_RECOVER_TICKS } from './types';
import type { EnemyType, Level, LevelSource, SlashState } from './types';

// Difficulty and interest criteria of "Points tranchés à l'implémentation" (technical-specifications.md).
const LIMIT_TICKS = 10800;
const REACTIONS = [5, 10, 15, 20, 30, 40];
const PHASES = 4;
const SERIES_MARGINS = [30, 15, 10, 5];
const INTRODUCTIONS: { index: number; type: EnemyType; most: number }[] = [
  { index: 0, type: 'puppet', most: 3 },
  { index: 5, type: 'shield', most: 3 },
  { index: 10, type: 'thrower', most: 3 },
  { index: 15, type: 'colossus', most: 2 },
];
const INTRODUCTION_TICKS = 3600;
const MIN_TICKS = 1200;
const MAX_TICKS = 9000;
const MIN_HEARTS = 2;
const SHIELD_SLOWDOWN = 1.2;
const MIN_PROJECTILES = 3;

interface Game {
  state: SlashState;
  dashes: number;
  bestCut: number;
  projectiles: number;
}

function play(level: Level, reaction: number, phase = 0): Game {
  let state = createState(level);
  let dashes = 0;
  let bestCut = 0;
  let cut = 0;
  let projectiles = 0;
  while (state.outcome === 'playing' && state.tick < LIMIT_TICKS) {
    const decides = !state.started || (state.tick + phase) % reaction === 0;
    const input = decides ? referenceInput(level, state) : { aiming: false, dash: null };
    const next = step(level, state, input);
    if (next.hero.dash !== null && state.hero.dash === null) {
      dashes += 1;
      cut = 0;
    }
    for (const enemy of state.enemies) {
      const after = next.enemies.find((other) => other.id === enemy.id);
      if (after === undefined || after.health < enemy.health) {
        cut += 1;
      }
    }
    bestCut = Math.max(bestCut, cut);
    projectiles += next.enemies.filter(
      (enemy) => enemy.recover === THROW_RECOVER_TICKS && enemy.type === 'thrower',
    ).length;
    state = next;
  }
  return { state, dashes, bestCut, projectiles };
}

// Decisions every R steps, shifted by a quarter of R per phase: one phase alone depends too much on luck.
function wins(level: Level, reaction: number): number {
  let count = 0;
  for (let index = 0; index < PHASES; index += 1) {
    if (play(level, reaction, Math.floor((index * reaction) / PHASES)).state.outcome === 'won') {
      count += 1;
    }
  }
  return count;
}

function margin(level: Level): number {
  let best = 0;
  for (const reaction of REACTIONS) {
    if (wins(level, reaction) < PHASES) {
      break;
    }
    best = reaction;
  }
  return best;
}

function withoutShields(source: LevelSource): Level {
  return parseLevel({
    ...source,
    waves: source.waves.map((wave) =>
      wave.map((spawn) => (spawn.type === 'shield' ? { ...spawn, type: 'puppet' as const } : spawn)),
    ),
  });
}

function count(source: LevelSource): number {
  return source.waves.reduce((total, wave) => total + wave.length, 0);
}

const MEASURES = LEVELS.map((source) => {
  const level = parseLevel(source);
  const reference = play(level, 1);
  return {
    source,
    reference,
    margin: margin(level),
    slowest: wins(level, REACTIONS[REACTIONS.length - 1] as number),
    withoutShields: source.waves.some((wave) => wave.some((spawn) => spawn.type === 'shield'))
      ? play(withoutShields(source), 1).state
      : undefined,
  };
});

function series(index: number): number {
  return Math.floor(index / 5);
}

describe('difficulty', () => {
  it('there are four series of five levels', () => {
    expect(LEVELS).toHaveLength(20);
  });

  describe.each(MEASURES.map((measure, index) => ({ ...measure, index, number: index + 1 })))(
    'level $number ($source.id)',
    ({ source, reference, margin: levelMargin, slowest, withoutShields: plain, index }) => {
      it('the reference strategy wins in time, keeping enough hearts', () => {
        expect(reference.state.outcome).toBe('won');
        const introduction = INTRODUCTIONS.some((entry) => entry.index === index);
        expect(reference.state.tick).toBeLessThan(introduction ? INTRODUCTION_TICKS : MAX_TICKS);
        expect(reference.state.tick).toBeGreaterThanOrEqual(introduction ? 0 : MIN_TICKS);
        expect(reference.state.hero.hearts).toBeGreaterThanOrEqual(MIN_HEARTS);
      });

      it('the reaction margin suits the series, and a distracted player does not win', () => {
        expect(levelMargin).toBeGreaterThanOrEqual(SERIES_MARGINS[series(index)] as number);
        if (series(index) > 0) {
          expect(slowest).toBe(0);
        }
        if (index % 5 > 0) {
          expect(levelMargin).toBeLessThanOrEqual(MEASURES[index - 1]?.margin as number);
          expect(count(source)).toBeGreaterThanOrEqual(count(LEVELS[index - 1] as LevelSource));
        }
      });

      it('the puppets of the series matter', () => {
        const introduction = INTRODUCTIONS.find((entry) => entry.index === index);
        if (introduction !== undefined) {
          const [first] = source.waves;
          expect(first?.every((spawn) => spawn.type === introduction.type)).toBe(true);
          expect(first?.length).toBeLessThanOrEqual(introduction.most);
        }
        const types = new Set(source.waves.flat().map((spawn) => spawn.type));
        if (series(index) === 0) {
          expect([...types]).toEqual(['puppet']);
          if (index >= 1) {
            expect(reference.bestCut).toBeGreaterThanOrEqual(2);
          }
          if (index >= 2) {
            expect(source.arena.join('')).toContain('#');
          }
        }
        if (series(index) === 1) {
          expect(plain?.outcome).toBe('won');
          expect(reference.state.tick).toBeGreaterThanOrEqual(SHIELD_SLOWDOWN * (plain?.tick ?? Infinity));
        }
        if (series(index) === 2) {
          expect(reference.projectiles).toBeGreaterThanOrEqual(MIN_PROJECTILES);
        }
        if (index >= 16) {
          expect(types.size).toBe(4);
        }
        if (index === 19) {
          expect(new Set(source.waves[source.waves.length - 1]?.map((spawn) => spawn.type)).size).toBe(4);
        }
      });
    },
  );
});

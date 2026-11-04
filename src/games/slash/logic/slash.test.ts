import { describe, expect, it } from 'vitest';
import { direction } from './geometry';
import { parseLevel } from './level-parser';
import { createState, step } from './slash';
import { ENEMY_HEALTH } from './types';
import type { Enemy, EnemyType, Level, Projectile, SlashState, StepInput, Vector } from './types';

const OPEN = '............';
const HERO_Y = 5 * 240 + 120;
const IDLE: StepInput = { aiming: false, dash: null };
const AIM: StepInput = { aiming: true, dash: null };
const RIGHT: Vector = { x: 1000, y: 0 };
const LEFT: Vector = { x: -1000, y: 0 };

function arena(rows: Record<number, string>): Level {
  const lines = Array.from({ length: 12 }, (_, row) => rows[row] ?? OPEN);
  if (lines.some((line) => line.length !== 12)) {
    throw new Error('Test arenas are 12 by 12');
  }
  return parseLevel({ id: 'test', arena: lines, waves: [] });
}

let nextId = 0;

function enemy(type: EnemyType, x: number, y: number, overrides: Partial<Enemy> = {}): Enemy {
  nextId += 1;
  return { id: nextId, type, x, y, facing: 0, health: ENEMY_HEALTH[type], windup: null, recover: 0, ...overrides };
}

function playing(level: Level, overrides: Partial<SlashState> = {}): SlashState {
  return { ...createState(level), started: true, ...overrides };
}

function dashAt(...entries: [index: number, dir: Vector][]): (index: number) => StepInput {
  return (index) => {
    const entry = entries.find(([at]) => at === index);
    return entry === undefined ? IDLE : { aiming: false, dash: entry[1] };
  };
}

function run(level: Level, start: SlashState, steps: number, input: (index: number) => StepInput): SlashState[] {
  const states = [start];
  for (let index = 1; index <= steps; index++) {
    states.push(step(level, at(states, index - 1), input(index)));
  }
  return states;
}

function at(states: SlashState[], index: number): SlashState {
  const state = states[index];
  if (state === undefined) {
    throw new Error(`No state at step ${index}`);
  }
  return state;
}

function last(states: SlashState[]): SlashState {
  return at(states, states.length - 1);
}

const OPEN_ARENA = arena({ 5: '..H.........' });
const LEFT_ARENA = arena({ 5: '.H..........' });
const PILLAR = arena({ 5: '..H..#......' });
const EDGE = arena({ 5: '.........H..' });
const CORNER = arena({ 5: '...H........', 8: '......#.....' });
const PILLAR_BEHIND = arena({ 5: '..#H........' });

describe('dashing', () => {
  it('AC-01: before the first gesture, nothing moves', () => {
    const start = {
      ...createState(OPEN_ARENA),
      enemies: [enemy('puppet', 1800, HERO_Y, { windup: { remaining: 1, facing: 180 } })],
    };
    const states = run(OPEN_ARENA, start, 30, () => IDLE);
    expect(last(states)).toBe(start);
  });

  it('AC-01: the first gesture starts the level and nothing else', () => {
    const start = createState(OPEN_ARENA);
    const started = step(OPEN_ARENA, start, AIM);
    expect(started).toEqual({ ...start, started: true });
  });

  it('AC-01: a dash moves the hero in a straight line, 120 units per step, over 960 units', () => {
    const states = run(OPEN_ARENA, playing(OPEN_ARENA), 10, dashAt([1, RIGHT]));
    for (let index = 1; index <= 8; index++) {
      expect(at(states, index).hero).toMatchObject({ x: 600 + 120 * index, y: HERO_Y });
    }
    expect(at(states, 7).hero.dash).not.toBeNull();
    expect(at(states, 8).hero).toMatchObject({ x: 1560, dash: null, cooldown: 15 });
    expect(at(states, 10).hero).toMatchObject({ x: 1560, y: HERO_Y });
  });

  it('AC-01: a diagonal dash covers the same distance', () => {
    const states = run(OPEN_ARENA, playing(OPEN_ARENA), 8, dashAt([1, direction(1, 1)]));
    const { x, y } = at(states, 8).hero;
    expect(x - 600).toBe(y - HERO_Y);
    expect(Math.abs(Math.hypot(x - 600, y - HERO_Y) - 960)).toBeLessThan(5);
  });

  it('AC-01: a dash stops against a pillar', () => {
    const states = run(PILLAR, playing(PILLAR), 8, dashAt([1, RIGHT]));
    expect(at(states, 4).hero.x).toBe(1080);
    expect(at(states, 5).hero).toMatchObject({ x: 5 * 240 - 84, y: HERO_Y, dash: null, cooldown: 15 });
    expect(at(states, 8).hero.x).toBe(5 * 240 - 84);
  });

  it('AC-01: a dash stops against the edge of the arena', () => {
    const states = run(EDGE, playing(EDGE), 8, dashAt([1, RIGHT]));
    expect(at(states, 5).hero).toMatchObject({ x: 12 * 240 - 84, dash: null, cooldown: 15 });
  });

  it('AC-01: a diagonal dash stops against the corner of a pillar, touching it', () => {
    const states = run(CORNER, playing(CORNER), 8, dashAt([1, direction(1, 1)]));
    const { hero } = at(states, 8);
    expect(hero.dash).toBeNull();
    expect(Math.hypot(6 * 240 - hero.x, 8 * 240 - hero.y)).toBeGreaterThanOrEqual(84);
    expect(Math.hypot(6 * 240 - hero.x, 8 * 240 - hero.y)).toBeLessThan(86);
  });

  it('AC-01: a dash only starts once the cooldown is over, from a request retained for 6 steps', () => {
    const retained = run(OPEN_ARENA, playing(OPEN_ARENA), 24, dashAt([1, RIGHT], [18, LEFT]));
    expect(at(retained, 22).hero).toMatchObject({ x: 1560, dash: null, cooldown: 1 });
    expect(at(retained, 23).hero.x).toBe(1440);
    const forgotten = run(OPEN_ARENA, playing(OPEN_ARENA), 24, dashAt([1, RIGHT], [17, LEFT]));
    expect(at(forgotten, 24).hero).toMatchObject({ x: 1560, dash: null, request: null });
  });

  it('AC-01: a dash requested before the first step is retained', () => {
    const states = run(OPEN_ARENA, createState(OPEN_ARENA), 2, (index) =>
      index === 1 ? { aiming: false, dash: RIGHT } : IDLE,
    );
    expect(at(states, 1).hero.x).toBe(600);
    expect(at(states, 2).hero.x).toBe(720);
  });
});

describe('slow motion gauge', () => {
  it('AC-02: aiming slows time and drains 5 per step', () => {
    const states = run(OPEN_ARENA, playing(OPEN_ARENA), 10, () => AIM);
    expect(at(states, 1)).toMatchObject({ slowed: true, gauge: 115 });
    expect(at(states, 10)).toMatchObject({ slowed: true, gauge: 70 });
  });

  it('AC-02: with an empty gauge, slow motion stops while aiming goes on', () => {
    const states = run(OPEN_ARENA, playing(OPEN_ARENA), 30, () => AIM);
    expect(at(states, 24)).toMatchObject({ slowed: true, gauge: 0 });
    expect(at(states, 25)).toMatchObject({ slowed: false, gauge: 0 });
    expect(at(states, 30)).toMatchObject({ slowed: false, gauge: 0 });
  });

  it('AC-02: the gauge refills by 1 per step without aiming, up to 120', () => {
    const states = run(OPEN_ARENA, playing(OPEN_ARENA, { gauge: 0 }), 121, () => IDLE);
    expect(at(states, 1)).toMatchObject({ slowed: false, gauge: 1 });
    expect(at(states, 60).gauge).toBe(60);
    expect(at(states, 120).gauge).toBe(120);
    expect(at(states, 121).gauge).toBe(120);
  });

  it('AC-02: a gauge below the cost of a step neither slows time nor refills while aiming', () => {
    const states = run(OPEN_ARENA, playing(OPEN_ARENA, { gauge: 3 }), 5, () => AIM);
    expect(at(states, 5)).toMatchObject({ slowed: false, gauge: 3 });
  });
});

describe('cutting', () => {
  it('AC-03: a dash cuts every puppet whose body it crosses', () => {
    const onPath = enemy('puppet', 720, HERO_Y);
    const further = enemy('puppet', 1080, HERO_Y);
    const grazed = enemy('puppet', 900, HERO_Y + 170);
    const missed = enemy('puppet', 900, HERO_Y + 190);
    const start = playing(LEFT_ARENA, { enemies: [onPath, further, grazed, missed] });
    const states = run(LEFT_ARENA, start, 8, dashAt([1, RIGHT]));
    expect(at(states, 8).enemies).toEqual([missed]);
  });

  it('AC-03: a dash cuts every projectile it crosses', () => {
    const crossed: Projectile = { x: 900, y: HERO_Y + 100, dir: { x: 0, y: -1000 } };
    const missed: Projectile = { x: 900, y: HERO_Y + 130, dir: { x: 0, y: -1000 } };
    const start = playing(LEFT_ARENA, { projectiles: [crossed, missed] });
    const states = run(LEFT_ARENA, start, 8, dashAt([1, RIGHT]));
    expect(at(states, 8).projectiles).toEqual([missed]);
    expect(at(states, 8).hero.hearts).toBe(3);
  });

  it('AC-03: a colossus takes two dashes, and staggers after the first', () => {
    const colossus = enemy('colossus', 1080, HERO_Y, { windup: { remaining: 30, facing: 180 } });
    const start = playing(LEFT_ARENA, { enemies: [colossus] });
    const states = run(LEFT_ARENA, start, 40, dashAt([1, RIGHT], [23, LEFT]));
    const cut = states.findIndex((state) => state.enemies[0]?.health === 1);
    expect(at(states, cut).enemies).toEqual([{ ...colossus, health: 1, windup: null, recover: 60 }]);
    expect(at(states, 8).hero.x).toBe(1320);
    expect(at(states, 8).enemies).toHaveLength(1);
    expect(at(states, 30).enemies).toEqual([]);
  });
});

describe('shields', () => {
  it('AC-04: a dash on the front of a shield stops at contact, after cutting the puppets before it', () => {
    const puppet = enemy('puppet', 720, HERO_Y);
    const shield = enemy('shield', 1080, HERO_Y, { facing: 180 });
    const start = playing(LEFT_ARENA, { enemies: [puppet, shield] });
    const states = run(LEFT_ARENA, start, 6, dashAt([1, RIGHT]));
    expect(at(states, 4).hero.x).toBe(840);
    expect(at(states, 5).hero).toMatchObject({ x: 900 - 120, y: HERO_Y, dash: null, stun: 30 });
    expect(at(states, 5).enemies).toEqual([shield]);
  });

  it('AC-04: a stunned hero cannot dash', () => {
    const shield = enemy('shield', 1080, HERO_Y, { facing: 180 });
    const start = playing(LEFT_ARENA, { enemies: [shield] });
    const states = run(LEFT_ARENA, start, 40, dashAt([1, RIGHT], [20, LEFT], [30, LEFT]));
    expect(at(states, 34).hero).toMatchObject({ x: 780, dash: null });
    expect(at(states, 35).hero.x).toBe(660);
  });

  it('AC-04: the bounce stops against a pillar', () => {
    const shield = enemy('shield', 1100, HERO_Y, { facing: 180 });
    const start = playing(PILLAR_BEHIND, { enemies: [shield] });
    const states = run(PILLAR_BEHIND, start, 1, dashAt([1, RIGHT]));
    expect(at(states, 1).hero).toMatchObject({ x: 3 * 240 + 84, stun: 30 });
  });

  it('AC-04: a dash on the edge of the front arc is stopped', () => {
    const shield = enemy('shield', 1080, HERO_Y, { facing: 240 });
    const states = run(LEFT_ARENA, playing(LEFT_ARENA, { enemies: [shield] }), 8, dashAt([1, RIGHT]));
    expect(at(states, 8).enemies).toEqual([shield]);
  });

  it.each([
    ['from the side', 90],
    ['from the other side', 270],
    ['from behind', 0],
    ['just outside the front arc', 241],
  ])('AC-04: the same dash %s cuts the shield bearer', (_, facing) => {
    const puppet = enemy('puppet', 720, HERO_Y);
    const shield = enemy('shield', 1080, HERO_Y, { facing });
    const states = run(LEFT_ARENA, playing(LEFT_ARENA, { enemies: [puppet, shield] }), 8, dashAt([1, RIGHT]));
    expect(at(states, 8).enemies).toEqual([]);
    expect(at(states, 8).hero).toMatchObject({ x: 1320, stun: 0 });
  });
});

describe('hits', () => {
  it('AC-08: a strike that reaches the hero takes a heart and makes him invulnerable for 60 steps', () => {
    const puppet = enemy('puppet', 600 + 250, HERO_Y, { facing: 180, windup: { remaining: 1, facing: 180 } });
    const states = run(OPEN_ARENA, playing(OPEN_ARENA, { enemies: [puppet] }), 1, () => IDLE);
    expect(at(states, 1).hero).toMatchObject({ hearts: 2, invulnerable: 60 });
    expect(at(states, 1).hitsTaken).toBe(1);
    expect(at(states, 1).enemies).toEqual([{ ...puppet, windup: null, recover: 30 }]);
  });

  it('AC-08: a strike that misses the hero does nothing', () => {
    const away = enemy('puppet', 600 + 250, HERO_Y, { windup: { remaining: 1, facing: 0 } });
    const short = enemy('puppet', 600 + 300, HERO_Y, { windup: { remaining: 1, facing: 180 } });
    const states = run(OPEN_ARENA, playing(OPEN_ARENA, { enemies: [away, short] }), 1, () => IDLE);
    expect(at(states, 1).hero).toMatchObject({ hearts: 3, invulnerable: 0 });
  });

  it('AC-08: strikes during the invulnerability do nothing, the next one takes a heart', () => {
    const strike = (remaining: number): Enemy =>
      enemy('puppet', 600 + 250, HERO_Y, { windup: { remaining, facing: 180 } });
    const start = playing(OPEN_ARENA, { enemies: [strike(1), strike(60), strike(61)] });
    const states = run(OPEN_ARENA, start, 61, () => IDLE);
    expect(at(states, 60).hero).toMatchObject({ hearts: 2, invulnerable: 1 });
    expect(at(states, 60).hitsTaken).toBe(1);
    expect(at(states, 61).hero).toMatchObject({ hearts: 1, invulnerable: 60 });
    expect(at(states, 61).hitsTaken).toBe(2);
  });

  it('AC-08: a projectile that touches the hero takes a heart and is removed', () => {
    const touching: Projectile = { x: 600 + 100, y: HERO_Y, dir: LEFT };
    const close: Projectile = { x: 600, y: HERO_Y + 130, dir: LEFT };
    const states = run(OPEN_ARENA, playing(OPEN_ARENA, { projectiles: [touching, close] }), 1, () => IDLE);
    expect(at(states, 1).hero).toMatchObject({ hearts: 2, invulnerable: 60 });
    expect(at(states, 1).projectiles).toEqual([close]);
  });

  it('AC-08: a strike during a dash does nothing', () => {
    const puppet = enemy('puppet', 900, HERO_Y + 250, { windup: { remaining: 4, facing: 270 } });
    const states = run(LEFT_ARENA, playing(LEFT_ARENA, { enemies: [puppet] }), 4, dashAt([1, RIGHT]));
    expect(at(states, 4).hero).toMatchObject({ x: 840, hearts: 3, invulnerable: 0 });
    expect(at(states, 4).hero.dash).not.toBeNull();
    expect(at(states, 4).enemies).toEqual([{ ...puppet, windup: null, recover: 30 }]);
  });

  it('AC-08: a strike on a hero stunned by a shield takes a heart', () => {
    const shield = enemy('shield', 1080, HERO_Y, { facing: 180 });
    const puppet = enemy('puppet', 780, HERO_Y + 250, { windup: { remaining: 8, facing: 270 } });
    const states = run(LEFT_ARENA, playing(LEFT_ARENA, { enemies: [shield, puppet] }), 8, dashAt([1, RIGHT]));
    expect(at(states, 8).hero).toMatchObject({ x: 780, hearts: 2, stun: 27 });
  });
});

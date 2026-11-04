import { describe, expect, it } from 'vitest';
import { direction } from './geometry';
import { parseLevel } from './level-parser';
import { distanceField, fieldAt } from './pathing';
import { createState, step } from './slash';
import { ENEMY_HEALTH } from './types';
import type { Enemy, EnemyType, Level, Position, Projectile, SlashState, StepInput, Vector } from './types';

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

const FROZEN = 1000;

let nextId = 0;

function enemy(type: EnemyType, x: number, y: number, overrides: Partial<Enemy> = {}): Enemy {
  nextId += 1;
  return { id: nextId, type, x, y, facing: 0, health: ENEMY_HEALTH[type], windup: null, recover: 0, ...overrides };
}

function bodies(state: SlashState): Pick<Enemy, 'id' | 'x' | 'y' | 'health'>[] {
  return state.enemies.map(({ id, x, y, health }) => ({ id, x, y, health }));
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
    const onPath = enemy('puppet', 720, HERO_Y, { recover: FROZEN });
    const further = enemy('puppet', 1080, HERO_Y, { recover: FROZEN });
    const grazed = enemy('puppet', 900, HERO_Y + 170, { recover: FROZEN });
    const missed = enemy('puppet', 900, HERO_Y + 190, { recover: FROZEN });
    const start = playing(LEFT_ARENA, { enemies: [onPath, further, grazed, missed] });
    const states = run(LEFT_ARENA, start, 8, dashAt([1, RIGHT]));
    expect(bodies(at(states, 8))).toEqual([{ id: missed.id, x: 900, y: HERO_Y + 190, health: 1 }]);
  });

  it('AC-03: a dash cuts every projectile it crosses', () => {
    const crossed: Projectile = { x: 900, y: HERO_Y + 100, dir: RIGHT };
    const missed: Projectile = { x: 900, y: HERO_Y + 130, dir: RIGHT };
    const start = playing(LEFT_ARENA, { projectiles: [crossed, missed] });
    const states = run(LEFT_ARENA, start, 8, dashAt([1, RIGHT]));
    expect(at(states, 8).projectiles).toEqual([{ ...missed, x: 900 + 8 * 24 }]);
    expect(at(states, 8).hero.hearts).toBe(3);
  });

  it('AC-03: a colossus takes two dashes, and staggers after the first', () => {
    const colossus = enemy('colossus', 1080, HERO_Y, { facing: 180, windup: { remaining: 30, facing: 180 } });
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
    const puppet = enemy('puppet', 720, HERO_Y, { recover: FROZEN });
    const shield = enemy('shield', 1080, HERO_Y, { facing: 180, recover: FROZEN });
    const start = playing(LEFT_ARENA, { enemies: [puppet, shield] });
    const states = run(LEFT_ARENA, start, 6, dashAt([1, RIGHT]));
    expect(at(states, 4).hero.x).toBe(840);
    expect(at(states, 5).hero).toMatchObject({ x: 900 - 120, y: HERO_Y, dash: null, stun: 30 });
    expect(bodies(at(states, 5))).toEqual([{ id: shield.id, x: 1080, y: HERO_Y, health: 1 }]);
  });

  it('AC-04: a stunned hero cannot dash', () => {
    const shield = enemy('shield', 1080, HERO_Y, { facing: 180, recover: FROZEN });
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
    const shield = enemy('shield', 600, HERO_Y, { facing: 240, recover: FROZEN });
    const states = run(LEFT_ARENA, playing(LEFT_ARENA, { enemies: [shield] }), 1, dashAt([1, RIGHT]));
    expect(at(states, 1).hero).toMatchObject({ x: 420 - 120, stun: 30 });
    expect(bodies(at(states, 1))).toEqual([{ id: shield.id, x: 600, y: HERO_Y, health: 1 }]);
  });

  it.each([
    ['from the side', 90],
    ['from the other side', 270],
    ['from behind', 0],
    ['just outside the front arc', 241],
  ])('AC-04: the same dash %s cuts the shield bearer', (_, facing) => {
    const shield = enemy('shield', 600, HERO_Y, { facing, recover: FROZEN });
    const puppet = enemy('puppet', 900, HERO_Y, { recover: FROZEN });
    const states = run(LEFT_ARENA, playing(LEFT_ARENA, { enemies: [shield, puppet] }), 8, dashAt([1, RIGHT]));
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
    expect(at(states, 1).projectiles).toEqual([{ ...close, x: 600 - 24 }]);
  });

  it('AC-08: a strike during a dash does nothing', () => {
    const puppet = enemy('puppet', 900, HERO_Y + 250, { windup: { remaining: 4, facing: 270 } });
    const states = run(LEFT_ARENA, playing(LEFT_ARENA, { enemies: [puppet] }), 4, dashAt([1, RIGHT]));
    expect(at(states, 4).hero).toMatchObject({ x: 840, hearts: 3, invulnerable: 0 });
    expect(at(states, 4).hero.dash).not.toBeNull();
    expect(at(states, 4).enemies[0]).toMatchObject({ x: 900, y: HERO_Y + 250, windup: null, recover: 30 });
  });

  it('AC-08: a strike on a hero stunned by a shield takes a heart', () => {
    const shield = enemy('shield', 1080, HERO_Y, { facing: 180, recover: FROZEN });
    const puppet = enemy('puppet', 780, HERO_Y + 250, { windup: { remaining: 8, facing: 270 } });
    const states = run(LEFT_ARENA, playing(LEFT_ARENA, { enemies: [shield, puppet] }), 8, dashAt([1, RIGHT]));
    expect(at(states, 8).hero).toMatchObject({ x: 780, hearts: 2, stun: 27 });
  });
});

const HERO_ROW_6_Y = 6 * 240 + 120;
const WALL = arena({
  2: '.....#......',
  3: '.....#......',
  4: '.....#......',
  5: '.....#......',
  6: '.....#...H..',
  7: '.....#......',
  8: '.....#......',
  9: '.....#......',
});
const BLOCKED_SIGHT = arena({ 5: '..H...#.....' });
const STOPPING_PILLAR = arena({ 5: '..H...#.....' });

function cellsVisited(states: SlashState[]): { row: number; col: number }[] {
  const cells: { row: number; col: number }[] = [];
  for (const state of states) {
    const puppet = state.enemies[0];
    if (puppet === undefined) {
      continue;
    }
    const cell = { row: Math.floor(puppet.y / 240), col: Math.floor(puppet.x / 240) };
    const previous = cells[cells.length - 1];
    if (previous === undefined || previous.row !== cell.row || previous.col !== cell.col) {
      cells.push(cell);
    }
  }
  return cells;
}

describe('shield turning', () => {
  it.each([
    ['clockwise', 90, 2],
    ['counterclockwise', 270, -2],
  ])('AC-05: a shield turns %s towards the hero, 2 degrees per step at most', (_, facing, turn) => {
    const shield = enemy('shield', 2760, HERO_Y, { facing });
    const states = run(OPEN_ARENA, playing(OPEN_ARENA, { enemies: [shield] }), 60, () => IDLE);
    for (let index = 1; index <= 45; index++) {
      expect(at(states, index).enemies[0]?.facing).toBe(facing + turn * index);
    }
    expect(at(states, 60).enemies[0]?.facing).toBe(180);
  });

  it('AC-05: a shield caught from behind turns too slowly to block the next dash', () => {
    const shield = enemy('shield', 1080, HERO_Y, { facing: 0 });
    const states = run(LEFT_ARENA, playing(LEFT_ARENA, { enemies: [shield] }), 8, dashAt([1, RIGHT]));
    expect(at(states, 4).enemies[0]?.facing).toBe(352);
    expect(at(states, 8).enemies).toEqual([]);
  });
});

describe('walking and attacking', () => {
  it('AC-06: a puppet walks to the hero along the shortest path around the pillars', () => {
    const puppet = enemy('puppet', 2 * 240 + 120, HERO_ROW_6_Y);
    const states = run(WALL, playing(WALL, { enemies: [puppet] }), 700, () => IDLE);
    const windup = states.findIndex((state) => state.enemies[0]?.windup !== null && state.enemies[0] !== undefined);
    const cells = cellsVisited(states.slice(0, windup + 1));
    expect(cells.some((cell) => cell.row === 10)).toBe(true);
    const field = distanceField(WALL, { row: 6, col: 9 });
    for (let index = 1; index < cells.length; index++) {
      expect(fieldAt(field, cells[index] as Position)).toBe(fieldAt(field, cells[index - 1] as Position) - 1);
    }
    for (const state of states.slice(0, windup + 1)) {
      const { x, y } = state.enemies[0] as Enemy;
      expect(x < 5 * 240 - 96 || x > 6 * 240 + 96 || y > 10 * 240 + 96 || y < 2 * 240 - 96).toBe(true);
    }
  });

  it('AC-06: a puppet in reach prepares its attack, then strikes', () => {
    const puppet = enemy('puppet', 900, HERO_Y);
    const states = run(OPEN_ARENA, playing(OPEN_ARENA, { enemies: [puppet] }), 69, () => IDLE);
    expect(at(states, 2).enemies[0]).toMatchObject({ x: 888, windup: null });
    expect(at(states, 3).enemies[0]).toMatchObject({ x: 888, windup: { remaining: 36, facing: 180 } });
    expect(at(states, 38).hero.hearts).toBe(3);
    expect(at(states, 39).hero.hearts).toBe(2);
    expect(at(states, 39).enemies[0]).toMatchObject({ x: 888, windup: null, recover: 30 });
    expect(at(states, 68).enemies[0]).toMatchObject({ x: 888, windup: null, recover: 1 });
    expect(at(states, 69).enemies[0]?.windup).toEqual({ remaining: 36, facing: 180 });
  });

  it('AC-06: the strike lands on the zone fixed when the preparation started', () => {
    const puppet = enemy('puppet', 888, HERO_Y);
    const states = run(OPEN_ARENA, playing(OPEN_ARENA, { enemies: [puppet] }), 37, dashAt([10, { x: 0, y: -1000 }]));
    expect(at(states, 1).enemies[0]?.windup).toEqual({ remaining: 36, facing: 180 });
    expect(at(states, 36).enemies[0]?.windup).toEqual({ remaining: 1, facing: 180 });
    expect(at(states, 36).enemies[0]?.facing).not.toBe(180);
    expect(at(states, 37).enemies[0]).toMatchObject({ windup: null, recover: 30 });
    expect(at(states, 37).hero.hearts).toBe(3);
  });

  it('AC-06: puppets do not walk into each other or into the hero', () => {
    const first = enemy('puppet', 1560, HERO_Y);
    const second = enemy('puppet', 1800, HERO_Y);
    const states = run(OPEN_ARENA, playing(OPEN_ARENA, { enemies: [first, second] }), 200, () => IDLE);
    for (const state of states) {
      const [front, back] = state.enemies as [Enemy, Enemy];
      expect(Math.hypot(back.x - front.x, back.y - front.y)).toBeGreaterThanOrEqual(192);
      expect(Math.hypot(front.x - state.hero.x, front.y - state.hero.y)).toBeGreaterThanOrEqual(180);
      expect(Math.hypot(back.x - state.hero.x, back.y - state.hero.y)).toBeGreaterThanOrEqual(180);
    }
  });

  it('AC-06: a puppet held up by another one waits behind it, then walks on', () => {
    const front = enemy('puppet', 888, HERO_Y, { recover: FROZEN });
    const back = enemy('puppet', 1080, HERO_Y);
    const states = run(OPEN_ARENA, playing(OPEN_ARENA, { enemies: [front, back] }), 30, () => IDLE);
    expect(at(states, 30).enemies[1]).toMatchObject({ x: 1080, y: HERO_Y });
    const freed = run(OPEN_ARENA, { ...at(states, 30), enemies: [at(states, 30).enemies[1] as Enemy] }, 1, () => IDLE);
    expect(at(freed, 1).enemies[0]?.x).toBe(1074);
  });
});

describe('projectiles', () => {
  it('AC-07: a thrower in sight fires a projectile that flies in a straight line and takes a heart', () => {
    const thrower = enemy('thrower', 2520, HERO_Y);
    const states = run(OPEN_ARENA, playing(OPEN_ARENA, { enemies: [thrower] }), 199, () => IDLE);
    expect(at(states, 1).enemies[0]?.windup).toEqual({ remaining: 48, facing: 180 });
    expect(at(states, 48).projectiles).toEqual([]);
    expect(at(states, 49).projectiles).toEqual([{ x: 2496, y: HERO_Y, dir: LEFT }]);
    expect(at(states, 49).enemies[0]).toMatchObject({ x: 2520, windup: null, recover: 150 });
    expect(at(states, 50).projectiles).toEqual([{ x: 2472, y: HERO_Y, dir: LEFT }]);
    expect(at(states, 122)).toMatchObject({ projectiles: [{ x: 744, y: HERO_Y }], hero: { hearts: 3 } });
    expect(at(states, 123)).toMatchObject({ projectiles: [], hero: { hearts: 2 } });
    expect(at(states, 198).enemies[0]?.windup).toBeNull();
    expect(at(states, 199).enemies[0]?.windup).toEqual({ remaining: 48, facing: 180 });
  });

  it('AC-07: a thrower without line of sight neither fires nor moves', () => {
    const thrower = enemy('thrower', 2520, HERO_Y);
    const states = run(BLOCKED_SIGHT, playing(BLOCKED_SIGHT, { enemies: [thrower] }), 100, () => IDLE);
    expect(at(states, 100).enemies[0]).toMatchObject({ x: 2520, y: HERO_Y, windup: null });
    expect(at(states, 100).projectiles).toEqual([]);
  });

  it('AC-07: a projectile stops on a pillar', () => {
    const projectile: Projectile = { x: 2000, y: HERO_Y, dir: LEFT };
    const states = run(STOPPING_PILLAR, playing(STOPPING_PILLAR, { projectiles: [projectile] }), 12, () => IDLE);
    expect(at(states, 11).projectiles).toEqual([{ x: 1736, y: HERO_Y, dir: LEFT }]);
    expect(at(states, 12).projectiles).toEqual([]);
  });

  it('AC-07: a projectile stops on the edge of the arena', () => {
    const projectile: Projectile = { x: 2400, y: 200, dir: { x: 0, y: -1000 } };
    const states = run(OPEN_ARENA, playing(OPEN_ARENA, { projectiles: [projectile] }), 7, () => IDLE);
    expect(at(states, 6).projectiles).toEqual([{ x: 2400, y: 56, dir: { x: 0, y: -1000 } }]);
    expect(at(states, 7).projectiles).toEqual([]);
  });

  it('AC-07: a projectile that reaches the hero during a dash takes no heart', () => {
    const projectile: Projectile = { x: 960, y: 1090, dir: { x: 0, y: 1000 } };
    const states = run(LEFT_ARENA, playing(LEFT_ARENA, { projectiles: [projectile] }), 5, dashAt([1, RIGHT]));
    expect(at(states, 4).projectiles).toEqual([{ x: 960, y: 1186, dir: { x: 0, y: 1000 } }]);
    expect(at(states, 5).hero).toMatchObject({ x: 960, hearts: 3, invulnerable: 0 });
    expect(at(states, 5).hero.dash).not.toBeNull();
    expect(at(states, 5).projectiles).toEqual([]);
  });
});

const TWO_WAVES = parseLevel({
  id: 'two-waves',
  arena: Array.from({ length: 12 }, (_, row) => (row === 5 ? '.H..........' : OPEN)),
  waves: [
    [{ type: 'puppet', at: [5, 5] }],
    [
      { type: 'puppet', at: [7, 5] },
      { type: 'puppet', at: [9, 5] },
    ],
  ],
});

describe('waves', () => {
  it('AC-09: the first wave is announced from the start and arrives 60 steps after the first gesture', () => {
    const states = run(TWO_WAVES, createState(TWO_WAVES), 61, (index) => (index === 1 ? AIM : IDLE));
    expect(at(states, 0)).toMatchObject({ wave: 0, waveTimer: 60, enemies: [] });
    expect(at(states, 60)).toMatchObject({ wave: 0, waveTimer: 1, enemies: [] });
    expect(at(states, 61).enemies).toEqual([
      { id: 1, type: 'puppet', x: 1320, y: HERO_Y, facing: 180, health: 1, windup: null, recover: 0 },
    ]);
  });

  it('AC-09: a defeated wave announces the next one, and defeating the last one wins the level', () => {
    const first = run(TWO_WAVES, playing(TWO_WAVES), 80, dashAt([61, RIGHT]));
    const cleared = first.findIndex((state, index) => index > 60 && state.enemies.length === 0);
    expect(at(first, cleared)).toMatchObject({ wave: 1, waveTimer: 120, outcome: 'playing' });
    const second = run(TWO_WAVES, at(first, cleared), 160, dashAt([121, RIGHT]));
    expect(at(second, 119).enemies).toEqual([]);
    expect(at(second, 120).enemies.map((spawned) => spawned.id)).toEqual([2, 3]);
    const won = second.findIndex((state) => state.outcome === 'won');
    expect(at(second, won)).toMatchObject({ wave: 1, enemies: [] });
    expect(at(second, won - 1).outcome).toBe('playing');
    expect(step(TWO_WAVES, at(second, won), { aiming: true, dash: RIGHT })).toBe(at(second, won));
  });

  it('AC-09: losing the last heart loses the level', () => {
    const puppet = enemy('puppet', 850, HERO_Y, { windup: { remaining: 1, facing: 180 } });
    const start = playing(OPEN_ARENA, { enemies: [puppet], hero: { ...createState(OPEN_ARENA).hero, hearts: 1 } });
    const lost = step(OPEN_ARENA, start, IDLE);
    expect(lost).toMatchObject({ outcome: 'lost', hero: { hearts: 0 } });
    expect(step(OPEN_ARENA, lost, IDLE)).toBe(lost);
  });
});

describe('determinism', () => {
  it('AC-10: two simulations with the same inputs give the same state at every step', () => {
    const level = parseLevel({
      id: 'mixed',
      arena: Array.from({ length: 12 }, (_, row) => (row === 3 ? '..#.....#...' : row === 6 ? '.....H......' : OPEN)),
      waves: [
        [
          { type: 'puppet', at: [1, 1] },
          { type: 'shield', at: [10, 1] },
          { type: 'thrower', at: [10, 10] },
          { type: 'colossus', at: [1, 10] },
        ],
        [
          { type: 'shield', at: [5, 1] },
          { type: 'puppet', at: [5, 10] },
        ],
      ],
    });
    const input = (index: number): StepInput => {
      if (index % 50 === 0) {
        return { aiming: false, dash: direction(Math.cos(index), Math.sin(index)) };
      }
      return { aiming: index % 50 > 40, dash: null };
    };
    const first = run(level, createState(level), 1200, input);
    const second = run(level, createState(level), 1200, input);
    expect(second).toEqual(first);
    expect(new Set(first.map((state) => state.enemies.length)).size).toBeGreaterThan(1);
  });
});

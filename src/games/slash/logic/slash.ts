import {
  angleDifference,
  angleOf,
  distanceSquared,
  isInSector,
  pointOnSegment,
  segmentBoxContact,
  segmentCircleContact,
  segmentEdgeContact,
} from './geometry';
import type { Box } from './geometry';
import {
  ARENA_SIZE,
  CELL_SIZE,
  DASH_COOLDOWN_TICKS,
  DASH_LENGTH,
  DASH_REQUEST_TICKS,
  DASH_SPEED,
  ENEMY_RADIUS,
  GAUGE_COST,
  GAUGE_MAX,
  GAUGE_RECHARGE,
  HEARTS,
  HERO_RADIUS,
  INVULNERABLE_TICKS,
  PROJECTILE_RADIUS,
  SHIELD_BOUNCE,
  SHIELD_FRONT_ANGLE,
  STAGGER_TICKS,
  STRIKE_REACH,
  STRIKE_RECOVER_TICKS,
  STRIKE_SECTOR,
  STUN_TICKS,
  WAVE_MARKS_TICKS,
} from './types';
import type {
  Enemy,
  EnemyType,
  Hero,
  Level,
  MeleeType,
  Position,
  Projectile,
  SlashState,
  StepInput,
  Vector,
} from './types';

interface Strike {
  type: MeleeType;
  x: number;
  y: number;
  facing: number;
}

type Contact = { fraction: number; enemy: Enemy } | { fraction: number; projectile: Projectile };

const ARENA: Box = { left: 0, top: 0, right: ARENA_SIZE * CELL_SIZE, bottom: ARENA_SIZE * CELL_SIZE };

function cellCenter(position: Position): Vector {
  return { x: position.col * CELL_SIZE + CELL_SIZE / 2, y: position.row * CELL_SIZE + CELL_SIZE / 2 };
}

function isMelee(type: EnemyType): type is MeleeType {
  return type !== 'thrower';
}

export function createState(level: Level): SlashState {
  return {
    tick: 0,
    started: false,
    hero: {
      ...cellCenter(level.start),
      hearts: HEARTS,
      dash: null,
      request: null,
      cooldown: 0,
      stun: 0,
      invulnerable: 0,
    },
    gauge: GAUGE_MAX,
    slowed: false,
    enemies: [],
    projectiles: [],
    wave: 0,
    waveTimer: WAVE_MARKS_TICKS,
    hitsTaken: 0,
    outcome: 'playing',
  };
}

function solidContact(level: Level, origin: Vector, end: Vector, radius: number): number | undefined {
  let contact = segmentEdgeContact(origin, end, ARENA, radius);
  const cellRange = (from: number, to: number): [number, number] => [
    Math.max(0, Math.floor((Math.min(from, to) - radius) / CELL_SIZE)),
    Math.min(ARENA_SIZE - 1, Math.floor((Math.max(from, to) + radius) / CELL_SIZE)),
  ];
  const [firstCol, lastCol] = cellRange(origin.x, end.x);
  const [firstRow, lastRow] = cellRange(origin.y, end.y);
  for (let row = firstRow; row <= lastRow; row++) {
    for (let col = firstCol; col <= lastCol; col++) {
      if (level.tiles[row]?.[col] !== 'pillar') {
        continue;
      }
      const box = {
        left: col * CELL_SIZE,
        top: row * CELL_SIZE,
        right: (col + 1) * CELL_SIZE,
        bottom: (row + 1) * CELL_SIZE,
      };
      const fraction = segmentBoxContact(origin, end, box, radius);
      if (fraction !== undefined && (contact === undefined || fraction < contact)) {
        contact = fraction;
      }
    }
  }
  return contact;
}

function offset(origin: Vector, dir: Vector, distance: number): Vector {
  const length = Math.hypot(dir.x, dir.y);
  return {
    x: origin.x + Math.round((dir.x * distance) / length),
    y: origin.y + Math.round((dir.y * distance) / length),
  };
}

function moveUntilSolid(level: Level, origin: Vector, end: Vector): Vector {
  return pointOnSegment(origin, end, solidContact(level, origin, end, HERO_RADIUS) ?? 1);
}

function isShieldFront(enemy: Enemy, dir: Vector): boolean {
  return enemy.type === 'shield' && angleDifference(angleOf(dir), enemy.facing + 180) <= SHIELD_FRONT_ANGLE;
}

function countDown(value: number): number {
  return Math.max(0, value - 1);
}

function countDownTimers(state: SlashState): SlashState {
  const { hero } = state;
  return {
    ...state,
    tick: state.tick + 1,
    hero: {
      ...hero,
      cooldown: countDown(hero.cooldown),
      stun: countDown(hero.stun),
      invulnerable: countDown(hero.invulnerable),
    },
    enemies: state.enemies.map((enemy) => ({
      ...enemy,
      recover: countDown(enemy.recover),
      windup: enemy.windup && { ...enemy.windup, remaining: countDown(enemy.windup.remaining) },
    })),
    waveTimer: countDown(state.waveTimer),
  };
}

function updateGauge(state: SlashState, aiming: boolean): SlashState {
  if (aiming && state.gauge >= GAUGE_COST) {
    return { ...state, slowed: true, gauge: state.gauge - GAUGE_COST };
  }
  return { ...state, slowed: false, gauge: aiming ? state.gauge : Math.min(GAUGE_MAX, state.gauge + GAUGE_RECHARGE) };
}

function startDash(hero: Hero, requested: Vector | null): Hero {
  const request = requested === null ? hero.request : { dir: requested, remaining: DASH_REQUEST_TICKS };
  if (request === null) {
    return hero;
  }
  if (hero.dash === null && hero.cooldown === 0 && hero.stun === 0) {
    return { ...hero, dash: { dir: request.dir, travelled: 0 }, request: null };
  }
  return { ...hero, request: request.remaining > 1 ? { ...request, remaining: request.remaining - 1 } : null };
}

function advanceDash(level: Level, state: SlashState): { state: SlashState; cut: Set<number> } {
  const { hero } = state;
  const cut = new Set<number>();
  if (hero.dash === null) {
    return { state, cut };
  }
  const { dir, travelled } = hero.dash;
  const length = Math.min(DASH_SPEED, DASH_LENGTH - travelled);
  const origin = { x: hero.x, y: hero.y };
  const end = offset(origin, dir, length);
  let stop = solidContact(level, origin, end, HERO_RADIUS);
  let shielded = false;

  const contacts: Contact[] = [];
  for (const enemy of state.enemies) {
    const fraction = segmentCircleContact(origin, end, enemy, HERO_RADIUS + ENEMY_RADIUS[enemy.type], travelled === 0);
    if (fraction !== undefined) {
      contacts.push({ fraction, enemy });
    }
  }
  for (const projectile of state.projectiles) {
    const fraction = segmentCircleContact(origin, end, projectile, HERO_RADIUS + PROJECTILE_RADIUS, travelled === 0);
    if (fraction !== undefined) {
      contacts.push({ fraction, projectile });
    }
  }
  contacts.sort((first, second) => first.fraction - second.fraction);

  const removed = new Set<Projectile>();
  for (const contact of contacts) {
    if (stop !== undefined && contact.fraction > stop) {
      break;
    }
    if ('projectile' in contact) {
      removed.add(contact.projectile);
    } else if (isShieldFront(contact.enemy, dir)) {
      stop = contact.fraction;
      shielded = true;
      break;
    } else {
      cut.add(contact.enemy.id);
    }
  }

  let nextHero: Hero;
  if (stop === undefined) {
    const finished = travelled + length >= DASH_LENGTH;
    nextHero = {
      ...hero,
      ...end,
      dash: finished ? null : { dir, travelled: travelled + length },
      cooldown: finished ? DASH_COOLDOWN_TICKS : hero.cooldown,
    };
  } else {
    const contactPoint = pointOnSegment(origin, end, stop);
    nextHero = {
      ...hero,
      ...(shielded ? moveUntilSolid(level, contactPoint, offset(contactPoint, dir, -SHIELD_BOUNCE)) : contactPoint),
      dash: null,
      cooldown: DASH_COOLDOWN_TICKS,
      stun: shielded ? STUN_TICKS : hero.stun,
    };
  }
  return {
    state: {
      ...state,
      hero: nextHero,
      enemies: state.enemies.map((enemy) => (cut.has(enemy.id) ? { ...enemy, health: enemy.health - 1 } : enemy)),
      projectiles: state.projectiles.filter((projectile) => !removed.has(projectile)),
    },
    cut,
  };
}

function removeDefeated(enemies: readonly Enemy[], cut: Set<number>): Enemy[] {
  return enemies
    .filter((enemy) => enemy.health > 0)
    .map((enemy) =>
      cut.has(enemy.id) && enemy.type === 'colossus' ? { ...enemy, recover: STAGGER_TICKS, windup: null } : enemy,
    );
}

function landStrikes(enemies: readonly Enemy[]): { enemies: Enemy[]; strikes: Strike[] } {
  const strikes: Strike[] = [];
  const landed = enemies.map((enemy) => {
    if (enemy.windup?.remaining !== 0 || !isMelee(enemy.type)) {
      return enemy;
    }
    strikes.push({ type: enemy.type, x: enemy.x, y: enemy.y, facing: enemy.windup.facing });
    return { ...enemy, windup: null, recover: STRIKE_RECOVER_TICKS };
  });
  return { enemies: landed, strikes };
}

function takeHits(state: SlashState, strikes: Strike[]): SlashState {
  const { hero } = state;
  const reach = HERO_RADIUS + PROJECTILE_RADIUS;
  const projectiles = state.projectiles.filter((projectile) => distanceSquared(projectile, hero) > reach * reach);
  const struck = strikes.some((strike) =>
    isInSector(strike, strike.facing, STRIKE_REACH[strike.type], STRIKE_SECTOR[strike.type], hero),
  );
  const shot = projectiles.length < state.projectiles.length;
  if (!(struck || shot) || hero.dash !== null || hero.invulnerable > 0) {
    return { ...state, projectiles };
  }
  return {
    ...state,
    projectiles,
    hero: { ...hero, hearts: hero.hearts - 1, invulnerable: INVULNERABLE_TICKS },
    hitsTaken: state.hitsTaken + 1,
  };
}

export function step(level: Level, state: SlashState, input: StepInput): SlashState {
  if (state.outcome !== 'playing') {
    return state;
  }
  if (!state.started) {
    if (!input.aiming && input.dash === null) {
      return state;
    }
    const request = input.dash && { dir: input.dash, remaining: DASH_REQUEST_TICKS };
    return { ...state, started: true, hero: { ...state.hero, request } };
  }
  const gauged = updateGauge(countDownTimers(state), input.aiming);
  const dashed = advanceDash(level, { ...gauged, hero: startDash(gauged.hero, input.dash) });
  const landed = landStrikes(removeDefeated(dashed.state.enemies, dashed.cut));
  return takeHits({ ...dashed.state, enemies: landed.enemies }, landed.strikes);
}

import { moveEnemies, moveProjectiles, spawnWave } from './enemies';
import type { Strike } from './enemies';
import {
  angleDifference,
  angleOf,
  cellCenter,
  distanceSquared,
  isInSector,
  moveAlong,
  pointOnSegment,
  segmentCircleContact,
  solidContact,
} from './geometry';
import {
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
  STRIKE_SECTOR,
  STUN_TICKS,
  WAVE_DELAY_TICKS,
  WAVE_MARKS_TICKS,
} from './types';
import type { DashPreview, Enemy, Hero, Level, Projectile, SlashState, StepInput, Vector } from './types';

type Contact = { fraction: number; enemy: Enemy } | { fraction: number; projectile: Projectile };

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

interface DashTrace {
  end: Vector;
  stop: number | undefined;
  shielded: boolean;
  cut: Set<number>;
  removed: Set<Projectile>;
}

function traceDash(
  level: Level,
  origin: Vector,
  dir: Vector,
  length: number,
  enemies: readonly Enemy[],
  projectiles: readonly Projectile[],
  includeOrigin: boolean,
): DashTrace {
  const end = moveAlong(origin, dir, length);
  let stop = solidContact(level, origin, end, HERO_RADIUS);
  let shielded = false;

  const contacts: Contact[] = [];
  for (const enemy of enemies) {
    const fraction = segmentCircleContact(origin, end, enemy, HERO_RADIUS + ENEMY_RADIUS[enemy.type], includeOrigin);
    if (fraction !== undefined) {
      contacts.push({ fraction, enemy });
    }
  }
  for (const projectile of projectiles) {
    const fraction = segmentCircleContact(origin, end, projectile, HERO_RADIUS + PROJECTILE_RADIUS, includeOrigin);
    if (fraction !== undefined) {
      contacts.push({ fraction, projectile });
    }
  }
  contacts.sort((first, second) => first.fraction - second.fraction);

  const cut = new Set<number>();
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
  return { end, stop, shielded, cut, removed };
}

function bounce(level: Level, contactPoint: Vector, dir: Vector): Vector {
  return moveUntilSolid(level, contactPoint, moveAlong(contactPoint, dir, -SHIELD_BOUNCE));
}

// The whole dash traced at once against the current enemies, for the aiming line and the reference strategy.
export function previewDash(level: Level, state: SlashState, dir: Vector): DashPreview {
  const origin = { x: state.hero.x, y: state.hero.y };
  const { end, stop, shielded, cut } = traceDash(level, origin, dir, DASH_LENGTH, state.enemies, [], true);
  if (stop === undefined) {
    return { end, shield: null, cut: [...cut] };
  }
  const contactPoint = pointOnSegment(origin, end, stop);
  return shielded
    ? { end: bounce(level, contactPoint, dir), shield: contactPoint, cut: [...cut] }
    : { end: contactPoint, shield: null, cut: [...cut] };
}

function advanceDash(level: Level, state: SlashState): { state: SlashState; cut: Set<number> } {
  const { hero } = state;
  if (hero.dash === null) {
    return { state, cut: new Set() };
  }
  const { dir, travelled } = hero.dash;
  const length = Math.min(DASH_SPEED, DASH_LENGTH - travelled);
  const origin = { x: hero.x, y: hero.y };
  const { end, stop, shielded, cut, removed } = traceDash(
    level,
    origin,
    dir,
    length,
    state.enemies,
    state.projectiles,
    travelled === 0,
  );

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
      ...(shielded ? bounce(level, contactPoint, dir) : contactPoint),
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

function advanceWaves(level: Level, state: SlashState, arrived: boolean): SlashState {
  if (arrived) {
    return { ...state, enemies: [...state.enemies, ...spawnWave(level, state.wave, state.hero)] };
  }
  if (state.waveTimer > 0 || state.enemies.length > 0 || state.wave >= level.waves.length - 1) {
    return state;
  }
  return { ...state, wave: state.wave + 1, waveTimer: WAVE_DELAY_TICKS + WAVE_MARKS_TICKS };
}

function settle(level: Level, state: SlashState): SlashState {
  if (state.hero.hearts === 0) {
    return { ...state, outcome: 'lost' };
  }
  const cleared = state.waveTimer === 0 && state.enemies.length === 0 && state.wave === level.waves.length - 1;
  return cleared ? { ...state, outcome: 'won' } : state;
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
  const remaining = removeDefeated(dashed.state.enemies, dashed.cut);
  const acted = moveEnemies(level, remaining, dashed.state.hero);
  const projectiles = moveProjectiles(level, [...dashed.state.projectiles, ...acted.projectiles]);
  const hit = takeHits({ ...dashed.state, enemies: acted.enemies, projectiles }, acted.strikes);
  return settle(level, advanceWaves(level, hit, state.waveTimer === 1));
}

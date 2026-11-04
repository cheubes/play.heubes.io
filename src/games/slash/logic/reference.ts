import {
  angleDifference,
  angleOf,
  cellOf,
  direction,
  distanceSquared,
  isInSector,
  moveAlong,
  pointOnSegment,
  segmentDistanceSquared,
  solidContact,
  vectorFromAngle,
} from './geometry';
import { distanceField, fieldAt } from './pathing';
import { createState, previewDash, step } from './slash';
import {
  ARENA_SIZE,
  CELL_SIZE,
  DASH_COOLDOWN_TICKS,
  DASH_LENGTH,
  DASH_SPEED,
  ENEMY_RADIUS,
  HERO_RADIUS,
  PROJECTILE_RADIUS,
  PROJECTILE_SPEED,
  SHIELD_FRONT_ANGLE,
  SHIELD_TURN_SPEED,
  STRIKE_REACH,
  STRIKE_SECTOR,
} from './types';
import type { DashPreview, Enemy, Level, SlashState, StepInput, Vector } from './types';

const DIRECTIONS = 32;
const THREAT_TICKS = 20;
const CROWD_DISTANCE = 1.5 * CELL_SIZE;
const CUT_SCORE = 10;
const FLANK_SCORE = 5;
const SHIELD_SCORE = -100;
const DANGER_SCORE = -50;
const CROWD_SCORE = -5;
const ARENA_DIAGONAL = Math.ceil(Math.SQRT2 * ARENA_SIZE * CELL_SIZE);
const IDLE: StepInput = { aiming: false, dash: null };

const REGULAR_DIRECTIONS = Array.from({ length: DIRECTIONS }, (_, index) =>
  vectorFromAngle((index * 360) / DIRECTIONS),
);

function candidateDirections(state: SlashState): Vector[] {
  const { hero } = state;
  const directions = [...REGULAR_DIRECTIONS];
  for (const enemy of state.enemies) {
    for (const side of [180, 90, -90]) {
      const point = moveAlong(enemy, vectorFromAngle(enemy.facing + side), ENEMY_RADIUS[enemy.type]);
      if (point.x !== hero.x || point.y !== hero.y) {
        directions.push(direction(point.x - hero.x, point.y - hero.y));
      }
    }
  }
  return directions;
}

// The path a projectile follows from `origin` until a pillar or the edge of the arena, at most `length` long.
function flightPath(level: Level, origin: Vector, dir: Vector, length: number): [Vector, Vector] {
  const end = moveAlong(origin, dir, length);
  return [origin, pointOnSegment(origin, end, solidContact(level, origin, end, PROJECTILE_RADIUS) ?? 1)];
}

function onPath(point: Vector, [origin, end]: [Vector, Vector]): boolean {
  return segmentDistanceSquared(point, origin, end) <= (HERO_RADIUS + PROJECTILE_RADIUS) ** 2;
}

function strikeReaches(enemy: Enemy, point: Vector): boolean {
  return (
    enemy.windup !== null &&
    enemy.type !== 'thrower' &&
    isInSector(enemy, enemy.windup.facing, STRIKE_REACH[enemy.type], STRIKE_SECTOR[enemy.type], point)
  );
}

// An attack being prepared, or a projectile in flight, would land on `point`.
function isDangerous(level: Level, state: SlashState, point: Vector): boolean {
  return (
    state.enemies.some(
      (enemy) =>
        strikeReaches(enemy, point) ||
        (enemy.type === 'thrower' &&
          enemy.windup !== null &&
          onPath(point, flightPath(level, enemy, vectorFromAngle(enemy.windup.facing), ARENA_DIAGONAL))),
    ) ||
    state.projectiles.some((projectile) => onPath(point, flightPath(level, projectile, projectile.dir, ARENA_DIAGONAL)))
  );
}

// A strike or a projectile would reach the hero within the next 20 steps.
function isThreatened(level: Level, state: SlashState): boolean {
  const { hero } = state;
  return (
    state.enemies.some((enemy) => {
      if (enemy.windup === null || enemy.windup.remaining > THREAT_TICKS) {
        return false;
      }
      if (enemy.type !== 'thrower') {
        return strikeReaches(enemy, hero);
      }
      const flight = (THREAT_TICKS - enemy.windup.remaining) * PROJECTILE_SPEED;
      return onPath(hero, flightPath(level, enemy, vectorFromAngle(enemy.windup.facing), flight));
    }) ||
    state.projectiles.some((projectile) =>
      onPath(hero, flightPath(level, projectile, projectile.dir, THREAT_TICKS * PROJECTILE_SPEED)),
    )
  );
}

function safetyScore(level: Level, state: SlashState, preview: DashPreview): number {
  const crowd = state.enemies.filter(
    (enemy) => !preview.cut.includes(enemy.id) && distanceSquared(enemy, preview.end) < CROWD_DISTANCE ** 2,
  ).length;
  return (
    (preview.shield === null ? 0 : SHIELD_SCORE) +
    (isDangerous(level, state, preview.end) ? DANGER_SCORE : 0) +
    crowd * CROWD_SCORE
  );
}

// A shield whose back the next dash could still reach from the end point, although the shield keeps turning towards
// the hero during this dash, the cooldown and the next dash, and that this next dash would cut.
function exposedShields(level: Level, state: SlashState, preview: DashPreview): number {
  const moved = { ...state, hero: { ...state.hero, x: preview.end.x, y: preview.end.y } };
  return state.enemies.filter((enemy) => {
    if (enemy.type !== 'shield' || preview.cut.includes(enemy.id)) {
      return false;
    }
    const distance = Math.sqrt(distanceSquared(enemy, preview.end));
    if (distance === 0 || distance > DASH_LENGTH + HERO_RADIUS + ENEMY_RADIUS.shield) {
      return false;
    }
    const ticks = DASH_LENGTH / DASH_SPEED + DASH_COOLDOWN_TICKS + Math.ceil(distance / DASH_SPEED);
    const approach = { x: enemy.x - preview.end.x, y: enemy.y - preview.end.y };
    return (
      angleDifference(angleOf(approach), enemy.facing + 180) > SHIELD_FRONT_ANGLE + SHIELD_TURN_SPEED * ticks &&
      previewDash(level, moved, direction(approach.x, approach.y)).cut.includes(enemy.id)
    );
  }).length;
}

function throwerGap(level: Level, throwers: readonly Enemy[], point: Vector): [path: number, line: number] {
  let gap: [number, number] = [Infinity, Infinity];
  for (const thrower of throwers) {
    const path = fieldAt(distanceField(level, cellOf(thrower)), cellOf(point));
    const line = distanceSquared(thrower, point);
    if (path < gap[0] || (path === gap[0] && line < gap[1])) {
      gap = [path, line];
    }
  }
  return gap;
}

function isCloser(first: readonly [number, number], second: readonly [number, number]): boolean {
  return first[0] < second[0] || (first[0] === second[0] && first[1] < second[1]);
}

// Throwers do not walk to the hero: once only throwers are left, and no dash cuts one, the hero goes to them. It
// prefers a safe dash after which a dash would cut a thrower, then the one after which it can get closest to a thrower
// within two dashes, along the floor then in a straight line, so that it gets out of the corners of the pillars.
function approachThrowers(
  level: Level,
  state: SlashState,
  previews: readonly { dir: Vector; preview: DashPreview; safety: number }[],
): Vector | undefined {
  const throwers = state.enemies.filter((enemy) => enemy.type === 'thrower');
  if (throwers.length === 0 || throwers.length < state.enemies.length) {
    return undefined;
  }
  const safety = Math.max(...previews.map((candidate) => candidate.safety));
  let best: { dir: Vector; opening: boolean; gap: [number, number] } | undefined;
  for (const { dir, preview } of previews.filter((candidate) => candidate.safety === safety)) {
    const moved = { ...state, hero: { ...state.hero, x: preview.end.x, y: preview.end.y } };
    const opening = throwers.some(
      (thrower) =>
        previewDash(level, moved, direction(thrower.x - preview.end.x, thrower.y - preview.end.y)).cut.length > 0,
    );
    let gap = throwerGap(level, throwers, preview.end);
    for (const next of REGULAR_DIRECTIONS) {
      const after = throwerGap(level, throwers, previewDash(level, moved, next).end);
      gap = isCloser(after, gap) ? after : gap;
    }
    if (best === undefined || (opening && !best.opening) || (opening === best.opening && isCloser(gap, best.gap))) {
      best = { dir, opening, gap };
    }
  }
  if (best === undefined) {
    return undefined;
  }
  return best.opening || isCloser(best.gap, throwerGap(level, throwers, state.hero)) ? best.dir : undefined;
}

export function referenceInput(level: Level, state: SlashState): StepInput {
  const { hero } = state;
  if (!state.started) {
    return { aiming: true, dash: null };
  }
  if (hero.dash !== null || hero.cooldown > 0 || hero.stun > 0) {
    return IDLE;
  }
  let best: { dir: Vector; score: number } | undefined;
  let safest: { dir: Vector; score: number } | undefined;
  const previews: { dir: Vector; preview: DashPreview; safety: number }[] = [];
  for (const dir of candidateDirections(state)) {
    const preview = previewDash(level, state, dir);
    const safety = safetyScore(level, state, preview);
    const score = safety + preview.cut.length * CUT_SCORE + exposedShields(level, state, preview) * FLANK_SCORE;
    previews.push({ dir, preview, safety });
    if (best === undefined || score > best.score) {
      best = { dir, score };
    }
    if (safest === undefined || safety > safest.score) {
      safest = { dir, score: safety };
    }
  }
  if (best !== undefined && best.score > 0) {
    return { aiming: false, dash: best.dir };
  }
  if (safest !== undefined && isThreatened(level, state)) {
    return { aiming: false, dash: safest.dir };
  }
  const approach = approachThrowers(level, state, previews);
  if (approach !== undefined) {
    return { aiming: false, dash: approach };
  }
  return IDLE;
}

export interface ReferenceGame {
  state: SlashState;
  dashes: number;
}

export function playReference(level: Level, limit: number): ReferenceGame {
  let state = createState(level);
  let dashes = 0;
  while (state.outcome === 'playing' && state.tick < limit) {
    const input = referenceInput(level, state);
    if (input.dash !== null) {
      dashes += 1;
    }
    state = step(level, state, input);
  }
  return { state, dashes };
}

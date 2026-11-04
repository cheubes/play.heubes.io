import {
  cellCenter,
  cellOf,
  distanceSquared,
  facingTowards,
  moveAlong,
  normalizeAngle,
  pointOnSegment,
  segmentCircleContact,
  solidContact,
  vectorFromAngle,
} from './geometry';
import { distanceField, fieldAt, isBefore, nextCell } from './pathing';
import {
  CELL_SIZE,
  ENEMY_HEALTH,
  ENEMY_RADIUS,
  ENEMY_SPEED,
  HERO_RADIUS,
  PROJECTILE_RADIUS,
  PROJECTILE_SPEED,
  SHIELD_TURN_SPEED,
  STRIKE_REACH,
  STRIKE_RECOVER_TICKS,
  THROW_RECOVER_TICKS,
  WINDUP_TICKS,
} from './types';
import type { Enemy, EnemyType, Hero, Level, MeleeType, Position, Projectile, Vector } from './types';

export interface Strike {
  type: MeleeType;
  x: number;
  y: number;
  facing: number;
}

function isMelee(type: EnemyType): type is MeleeType {
  return type !== 'thrower';
}

export function spawnWave(level: Level, wave: number, hero: Hero): Enemy[] {
  const firstId = level.waves.slice(0, wave).reduce((count, spawns) => count + spawns.length, 1);
  return (level.waves[wave] ?? []).map(({ type, at }, index) => {
    const center = cellCenter(at);
    return {
      id: firstId + index,
      type,
      ...center,
      facing: facingTowards(center, hero),
      health: ENEMY_HEALTH[type],
      windup: null,
      recover: 0,
    };
  });
}

function turnShield(enemy: Enemy, hero: Hero): number {
  const difference = normalizeAngle(facingTowards(enemy, hero) - enemy.facing + 180) - 180;
  return normalizeAngle(enemy.facing + Math.max(-SHIELD_TURN_SPEED, Math.min(SHIELD_TURN_SPEED, difference)));
}

function inReach(level: Level, enemy: Enemy, hero: Hero): boolean {
  if (!isMelee(enemy.type)) {
    return solidContact(level, enemy, hero, PROJECTILE_RADIUS) === undefined;
  }
  return distanceSquared(enemy, hero) <= STRIKE_REACH[enemy.type] ** 2;
}

// Puppets walk from cell center to cell center, so that they turn around pillars without cutting their corners:
// before moving towards the next cell, they line up with the center of their own cell, unless they are close enough
// to it to pass between the pillars on either side.
function walkTarget(
  level: Level,
  enemy: Enemy,
  others: readonly Enemy[],
  hero: Hero,
  aligned: boolean,
): Vector | undefined {
  const cell = cellOf(enemy);
  const heroCell = cellOf(hero);
  if (cell.row === heroCell.row && cell.col === heroCell.col) {
    return hero;
  }
  const isOccupied = (position: Position): boolean =>
    others.some((other) => {
      const occupied = cellOf(other);
      return other.id !== enemy.id && occupied.row === position.row && occupied.col === position.col;
    });
  const next = nextCell(distanceField(level, heroCell), cell, hero, isOccupied);
  if (next === undefined) {
    return undefined;
  }
  const center = cellCenter(cell);
  const slack = Math.max(0, CELL_SIZE / 2 - ENEMY_RADIUS[enemy.type]);
  if (aligned && next.row !== cell.row && Math.abs(enemy.x - center.x) > slack) {
    return { x: center.x, y: enemy.y };
  }
  if (aligned && next.col !== cell.col && Math.abs(enemy.y - center.y) > slack) {
    return { x: enemy.x, y: center.y };
  }
  return cellCenter(next);
}

function blockingContact(
  enemy: Enemy,
  end: Vector,
  others: readonly Enemy[],
  hero: Hero,
): { stop: number; obstacle: Enemy | undefined } {
  let stop = segmentCircleContact(enemy, end, hero, ENEMY_RADIUS[enemy.type] + HERO_RADIUS, true) ?? 1;
  let obstacle: Enemy | undefined;
  for (const other of others) {
    if (other.id === enemy.id) {
      continue;
    }
    const contact = segmentCircleContact(enemy, end, other, ENEMY_RADIUS[enemy.type] + ENEMY_RADIUS[other.type], true);
    if (contact !== undefined && contact < stop) {
      stop = contact;
      obstacle = other;
    }
  }
  return { stop, obstacle };
}

function isFree(level: Level, enemy: Enemy, point: Vector, others: readonly Enemy[], hero: Hero): boolean {
  const radius = ENEMY_RADIUS[enemy.type];
  return (
    distanceSquared(point, hero) >= (radius + HERO_RADIUS) ** 2 &&
    others.every(
      (other) => other.id === enemy.id || distanceSquared(point, other) >= (radius + ENEMY_RADIUS[other.type]) ** 2,
    ) &&
    solidContact(level, enemy, point, radius) === undefined
  );
}

// A puppet that would brush against another one is pushed onto its contact circle, as long as it still gets closer to
// its target: puppets slip past each other instead of sticking together.
function walkTowards(level: Level, enemy: Enemy, target: Vector, others: readonly Enemy[], hero: Hero): Vector {
  const gap = Math.sqrt(distanceSquared(enemy, target));
  if (gap === 0) {
    return enemy;
  }
  const end = moveAlong(
    enemy,
    { x: target.x - enemy.x, y: target.y - enemy.y },
    Math.min(ENEMY_SPEED[enemy.type], gap),
  );
  const { stop, obstacle } = blockingContact(enemy, end, others, hero);
  const moved = pointOnSegment(enemy, end, stop);
  if (obstacle === undefined || moved.x !== enemy.x || moved.y !== enemy.y) {
    return moved;
  }
  const offset = { x: end.x - obstacle.x, y: end.y - obstacle.y };
  const length = Math.hypot(offset.x, offset.y);
  const radius = ENEMY_RADIUS[enemy.type] + ENEMY_RADIUS[obstacle.type];
  const outward = (value: number): number => Math.sign(value) * Math.ceil(Math.abs((value * radius) / length));
  const pushed = { x: obstacle.x + outward(offset.x), y: obstacle.y + outward(offset.y) };
  const closer = distanceSquared(pushed, target) < distanceSquared(enemy, target);
  return length > 0 && closer && isFree(level, enemy, pushed, others, hero) ? pushed : enemy;
}

// A puppet only gives way to the hero and to the puppets closer to the hero (along the floor, then by id): the front
// puppet is never held up by another one, so that a crowd of puppets always moves on. When lining up with the center
// of its cell is blocked, a puppet heads straight for the next cell.
function walk(level: Level, enemy: Enemy, others: readonly Enemy[], hero: Hero): Vector {
  const target = walkTarget(level, enemy, others, hero, true);
  if (target === undefined) {
    return enemy;
  }
  const field = distanceField(level, cellOf(hero));
  const rank = (puppet: Enemy): [number, number] => [fieldAt(field, cellOf(puppet)), puppet.id];
  const ahead = others.filter((other) => other.id !== enemy.id && isBefore(rank(other), rank(enemy)));
  const moved = walkTowards(level, enemy, target, ahead, hero);
  if (moved.x !== enemy.x || moved.y !== enemy.y) {
    return moved;
  }
  const direct = walkTarget(level, enemy, others, hero, false);
  return direct === undefined || (direct.x === target.x && direct.y === target.y)
    ? enemy
    : walkTowards(level, enemy, direct, ahead, hero);
}

function act(level: Level, enemy: Enemy, others: readonly Enemy[], hero: Hero): Enemy {
  const facing = enemy.type === 'shield' ? turnShield(enemy, hero) : facingTowards(enemy, hero);
  if (enemy.windup !== null || enemy.recover > 0) {
    return { ...enemy, facing };
  }
  if (inReach(level, enemy, hero)) {
    return { ...enemy, facing, windup: { remaining: WINDUP_TICKS[enemy.type], facing: facingTowards(enemy, hero) } };
  }
  return { ...enemy, ...walk(level, enemy, others, hero), facing };
}

// Enemies act in the order of their ids, each one seeing the positions the previous ones moved to.
export function moveEnemies(
  level: Level,
  enemies: readonly Enemy[],
  hero: Hero,
): { enemies: Enemy[]; strikes: Strike[]; projectiles: Projectile[] } {
  const moved = [...enemies].sort((first, second) => first.id - second.id);
  const strikes: Strike[] = [];
  const projectiles: Projectile[] = [];
  for (const [index, enemy] of moved.entries()) {
    const acted = act(level, enemy, moved, hero);
    if (acted.windup?.remaining !== 0) {
      moved[index] = acted;
      continue;
    }
    if (isMelee(acted.type)) {
      strikes.push({ type: acted.type, x: acted.x, y: acted.y, facing: acted.windup.facing });
    } else {
      projectiles.push({ x: acted.x, y: acted.y, dir: vectorFromAngle(acted.windup.facing) });
    }
    moved[index] = {
      ...acted,
      windup: null,
      recover: isMelee(acted.type) ? STRIKE_RECOVER_TICKS : THROW_RECOVER_TICKS,
    };
  }
  return { enemies: moved, strikes, projectiles };
}

export function moveProjectiles(level: Level, projectiles: readonly Projectile[]): Projectile[] {
  return projectiles.flatMap((projectile) => {
    const end = moveAlong(projectile, projectile.dir, PROJECTILE_SPEED);
    return solidContact(level, projectile, end, PROJECTILE_RADIUS) === undefined ? [{ ...projectile, ...end }] : [];
  });
}

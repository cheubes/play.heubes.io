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
import { distanceField, nextCell } from './pathing';
import {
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
import type { Enemy, EnemyType, Hero, Level, MeleeType, Projectile, Vector } from './types';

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
// before moving towards the next cell, they line up with the center of their own cell.
function walkTarget(level: Level, enemy: Enemy, hero: Hero): Vector | undefined {
  const cell = cellOf(enemy);
  const heroCell = cellOf(hero);
  if (cell.row === heroCell.row && cell.col === heroCell.col) {
    return hero;
  }
  const next = nextCell(distanceField(level, heroCell), cell, hero);
  if (next === undefined) {
    return undefined;
  }
  const center = cellCenter(cell);
  if (next.row !== cell.row && enemy.x !== center.x) {
    return { x: center.x, y: enemy.y };
  }
  if (next.col !== cell.col && enemy.y !== center.y) {
    return { x: enemy.x, y: center.y };
  }
  return cellCenter(next);
}

function walk(level: Level, enemy: Enemy, others: readonly Enemy[], hero: Hero): Vector {
  const target = walkTarget(level, enemy, hero);
  const gap = target === undefined ? 0 : Math.sqrt(distanceSquared(enemy, target));
  if (target === undefined || gap === 0) {
    return enemy;
  }
  const end = moveAlong(
    enemy,
    { x: target.x - enemy.x, y: target.y - enemy.y },
    Math.min(ENEMY_SPEED[enemy.type], gap),
  );
  let stop = segmentCircleContact(enemy, end, hero, ENEMY_RADIUS[enemy.type] + HERO_RADIUS, true) ?? 1;
  for (const other of others) {
    if (other.id !== enemy.id) {
      const radius = ENEMY_RADIUS[enemy.type] + ENEMY_RADIUS[other.type];
      stop = Math.min(stop, segmentCircleContact(enemy, end, other, radius, true) ?? 1);
    }
  }
  return pointOnSegment(enemy, end, stop);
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

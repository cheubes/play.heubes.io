import { ARENA_SIZE, CELL_SIZE, DIRECTION_LENGTH } from './types';
import type { Level, Position, Vector } from './types';

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const ARENA: Box = { left: 0, top: 0, right: ARENA_SIZE * CELL_SIZE, bottom: ARENA_SIZE * CELL_SIZE };

export function direction(x: number, y: number): Vector {
  const length = Math.hypot(x, y);
  return { x: Math.round((x * DIRECTION_LENGTH) / length), y: Math.round((y * DIRECTION_LENGTH) / length) };
}

export function moveAlong(origin: Vector, dir: Vector, distance: number): Vector {
  const length = Math.hypot(dir.x, dir.y);
  return {
    x: origin.x + Math.round((dir.x * distance) / length),
    y: origin.y + Math.round((dir.y * distance) / length),
  };
}

export function cellCenter(position: Position): Vector {
  return { x: position.col * CELL_SIZE + CELL_SIZE / 2, y: position.row * CELL_SIZE + CELL_SIZE / 2 };
}

export function cellOf(point: Vector): Position {
  return { row: Math.floor(point.y / CELL_SIZE), col: Math.floor(point.x / CELL_SIZE) };
}

// Angles are in degrees, measured from the x axis towards the y axis (y points down).
export function angleOf(vector: Vector): number {
  return (Math.atan2(vector.y, vector.x) * 180) / Math.PI;
}

export function normalizeAngle(degrees: number): number {
  return ((degrees % 360) + 360) % 360;
}

export function angleDifference(first: number, second: number): number {
  const difference = normalizeAngle(first - second);
  return Math.min(difference, 360 - difference);
}

export function vectorFromAngle(degrees: number): Vector {
  const radians = (degrees * Math.PI) / 180;
  return direction(Math.cos(radians), Math.sin(radians));
}

export function facingTowards(from: Vector, to: Vector): number {
  return normalizeAngle(Math.round(angleOf({ x: to.x - from.x, y: to.y - from.y })));
}

export function distanceSquared(first: Vector, second: Vector): number {
  return (first.x - second.x) ** 2 + (first.y - second.y) ** 2;
}

export function isInSector(origin: Vector, facing: number, reach: number, sector: number, point: Vector): boolean {
  const offset = { x: point.x - origin.x, y: point.y - origin.y };
  return distanceSquared(origin, point) <= reach * reach && angleDifference(angleOf(offset), facing) <= sector / 2;
}

// Positions are rounded towards the origin, so that a stop at a contact never ends inside the obstacle.
export function pointOnSegment(origin: Vector, end: Vector, fraction: number): Vector {
  return {
    x: origin.x + Math.trunc((end.x - origin.x) * fraction),
    y: origin.y + Math.trunc((end.y - origin.y) * fraction),
  };
}

function enteringFraction(origin: Vector, motion: Vector, center: Vector, radius: number): number | undefined {
  const a = motion.x * motion.x + motion.y * motion.y;
  const b = 2 * ((origin.x - center.x) * motion.x + (origin.y - center.y) * motion.y);
  const c = distanceSquared(origin, center) - radius * radius;
  const discriminant = b * b - 4 * a * c;
  if (a === 0 || discriminant < 0) {
    return undefined;
  }
  return (-b - Math.sqrt(discriminant)) / (2 * a);
}

// Fraction of the segment at which a circle moving along it first touches a circle at rest. The end point is
// tested exactly, so that a contact at the boundary between two consecutive segments counts in the first one only:
// a circle already touched at the origin counts only when `includeOrigin` is set.
export function segmentCircleContact(
  origin: Vector,
  end: Vector,
  center: Vector,
  radius: number,
  includeOrigin: boolean,
): number | undefined {
  const motion = { x: end.x - origin.x, y: end.y - origin.y };
  const originDistance = distanceSquared(origin, center);
  if (originDistance <= radius * radius) {
    const approaching = (center.x - origin.x) * motion.x + (center.y - origin.y) * motion.y > 0;
    return includeOrigin && (approaching || originDistance < radius * radius) ? 0 : undefined;
  }
  const fraction = enteringFraction(origin, motion, center, radius);
  if (distanceSquared(end, center) <= radius * radius) {
    return Math.min(1, Math.max(0, fraction ?? 1));
  }
  return fraction !== undefined && fraction >= 0 && fraction <= 1 ? fraction : undefined;
}

// Fraction of the segment at which a circle moving along it first touches a box: the earliest hit on the box
// grown by the radius, with rounded corners. A circle already touching the box stops at once if it moves into it.
export function segmentBoxContact(origin: Vector, end: Vector, box: Box, radius: number): number | undefined {
  const motion = { x: end.x - origin.x, y: end.y - origin.y };
  const closest = {
    x: Math.min(Math.max(origin.x, box.left), box.right),
    y: Math.min(Math.max(origin.y, box.top), box.bottom),
  };
  if (distanceSquared(origin, closest) <= radius * radius) {
    return (origin.x - closest.x) * motion.x + (origin.y - closest.y) * motion.y < 0 ? 0 : undefined;
  }
  const fractions: number[] = [];
  const faceHit = (fraction: number, along: number, from: number, to: number): void => {
    if (fraction >= 0 && fraction <= 1 && along >= from && along <= to) {
      fractions.push(fraction);
    }
  };
  if (motion.x !== 0) {
    const fraction = ((motion.x > 0 ? box.left - radius : box.right + radius) - origin.x) / motion.x;
    faceHit(fraction, origin.y + fraction * motion.y, box.top, box.bottom);
  }
  if (motion.y !== 0) {
    const fraction = ((motion.y > 0 ? box.top - radius : box.bottom + radius) - origin.y) / motion.y;
    faceHit(fraction, origin.x + fraction * motion.x, box.left, box.right);
  }
  for (const corner of [
    { x: box.left, y: box.top },
    { x: box.right, y: box.top },
    { x: box.left, y: box.bottom },
    { x: box.right, y: box.bottom },
  ]) {
    const fraction = enteringFraction(origin, motion, corner, radius);
    if (fraction !== undefined && fraction >= 0 && fraction <= 1) {
      fractions.push(fraction);
    }
  }
  return fractions.length === 0 ? undefined : Math.min(...fractions);
}

// Fraction of the segment at which a circle moving along it touches the inside of a box (the arena's edges).
export function segmentEdgeContact(origin: Vector, end: Vector, box: Box, radius: number): number | undefined {
  const fractions: number[] = [];
  const edgeHit = (position: number, motion: number, limit: number): void => {
    const fraction = Math.max(0, (limit - position) / motion);
    if (fraction <= 1) {
      fractions.push(fraction);
    }
  };
  if (end.x !== origin.x) {
    edgeHit(origin.x, end.x - origin.x, end.x > origin.x ? box.right - radius : box.left + radius);
  }
  if (end.y !== origin.y) {
    edgeHit(origin.y, end.y - origin.y, end.y > origin.y ? box.bottom - radius : box.top + radius);
  }
  return fractions.length === 0 ? undefined : Math.min(...fractions);
}

// Fraction of the segment at which a circle moving along it first touches a pillar or the edge of the arena.
export function solidContact(level: Level, origin: Vector, end: Vector, radius: number): number | undefined {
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

export function segmentDistanceSquared(point: Vector, origin: Vector, end: Vector): number {
  const motion = { x: end.x - origin.x, y: end.y - origin.y };
  const length = motion.x * motion.x + motion.y * motion.y;
  const fraction =
    length === 0
      ? 0
      : Math.min(1, Math.max(0, ((point.x - origin.x) * motion.x + (point.y - origin.y) * motion.y) / length));
  return distanceSquared(point, { x: origin.x + fraction * motion.x, y: origin.y + fraction * motion.y });
}

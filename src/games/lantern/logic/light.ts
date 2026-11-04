import { cellsWith, placeId, positionKey, roomOf, tileAt } from './level-parser';
import { distanceSquared, hasCrate } from './pathing';
import { NORMAL_RANGE, ROOM_SIZE, STRONG_RANGE } from './types';
import type { Cell, DungeonState, Level, LightLevel, Room } from './types';

function isOpaque(room: Room, state: DungeonState, cell: Cell): boolean {
  switch (tileAt(room, cell)) {
    case 'wall':
    case 'brazier':
    case 'great-brazier':
      return true;
    case 'ghost':
      return !state.revealed.has(placeId(room.at, cell));
    default:
      return hasCrate(state, room.at, cell);
  }
}

// Bresenham's line from the center of `from` to the center of `to`, both ends excepted.
export function isInSight(from: Cell, to: Cell, isBlocking: (cell: Cell) => boolean): boolean {
  const [toX, toY] = to;
  const dx = Math.abs(toX - from[0]);
  const dy = -Math.abs(toY - from[1]);
  const stepX = from[0] < toX ? 1 : -1;
  const stepY = from[1] < toY ? 1 : -1;
  let error = dx + dy;
  let [x, y] = from;
  while (x !== toX || y !== toY) {
    const doubled = 2 * error;
    if (doubled >= dy) {
      error += dy;
      x += stepX;
    }
    if (doubled <= dx) {
      error += dx;
      y += stepY;
    }
    if ((x !== toX || y !== toY) && isBlocking([x, y])) {
      return false;
    }
  }
  return true;
}

export function litCells(level: Level, state: DungeonState): ReadonlyMap<string, LightLevel> {
  const room = roomOf(level, state.room);
  const sources: { cell: Cell; strong: boolean }[] = [];
  if (state.lantern === 'lit') {
    sources.push({ cell: [state.hero.x, state.hero.y], strong: state.wick });
  }
  for (const cell of cellsWith(room, 'brazier', 'great-brazier')) {
    if (state.lit.has(placeId(room.at, cell))) {
      sources.push({ cell, strong: false });
    }
  }

  const light = new Map<string, LightLevel>();
  const isBlocking = (cell: Cell) => isOpaque(room, state, cell);
  for (const { cell: source, strong } of sources) {
    const range = strong ? STRONG_RANGE : NORMAL_RANGE;
    for (let y = 1; y <= ROOM_SIZE - 2; y++) {
      for (let x = 1; x <= ROOM_SIZE - 2; x++) {
        const key = positionKey([x, y]);
        if (light.get(key) === 'strong' || (!strong && light.has(key))) {
          continue;
        }
        if (distanceSquared(source, [x, y]) <= range * range && isInSight(source, [x, y], isBlocking)) {
          light.set(key, strong ? 'strong' : 'normal');
        }
      }
    }
  }
  return light;
}

import { DIRECTIONS, OFFSETS, ROOM_SIZE } from './types';
import type { Cell, Direction, DoorLink, Item, Level, LevelSource, Room, ShadowSpawn, Tile } from './types';

const TILES: Record<string, Tile> = {
  '.': 'floor',
  '#': 'wall',
  g: 'ghost',
  b: 'brazier',
  B: 'great-brazier',
  c: 'floor',
  p: 'plate',
  o: 'floor',
  k: 'floor',
  K: 'floor',
  w: 'floor',
  '*': 'floor',
  D: 'door',
  s: 'floor',
  S: 'floor',
};

const ITEMS: Record<string, Item> = {
  o: 'oil',
  k: 'key',
  K: 'great-key',
  w: 'wick',
  '*': 'shard',
};

const OPPOSITE: Record<Direction, Direction> = { up: 'down', right: 'left', down: 'up', left: 'right' };

export function positionKey([x, y]: readonly [number, number]): string {
  return `${x},${y}`;
}

// Taken items, opened doors, lit braziers and revealed ghost walls are identified by their room and cell.
export function placeId(room: readonly [number, number], cell: readonly [number, number]): string {
  return `${positionKey(room)}/${positionKey(cell)}`;
}

export function offset([x, y]: readonly [number, number], direction: Direction): Cell {
  const [dx, dy] = OFFSETS[direction];
  return [x + dx, y + dy];
}

export function isInterior([x, y]: readonly [number, number]): boolean {
  return x >= 1 && x <= ROOM_SIZE - 2 && y >= 1 && y <= ROOM_SIZE - 2;
}

export function tileAt(room: Room, [x, y]: readonly [number, number]): Tile | undefined {
  return room.tiles[y]?.[x];
}

export function cellsWith(room: Room, ...tiles: Tile[]): Cell[] {
  const cells: Cell[] = [];
  for (const [y, row] of room.tiles.entries()) {
    for (const [x, tile] of row.entries()) {
      if (tiles.includes(tile)) {
        cells.push([x, y]);
      }
    }
  }
  return cells;
}

export function roomOf(level: Level, at: readonly [number, number]): Room {
  const room = level.rooms.get(positionKey(at));
  if (room === undefined) {
    throw new Error(`Level ${level.id}: no room at ${positionKey(at)}`);
  }
  return room;
}

function parseRoom(levelId: string, source: LevelSource['rooms'][number]): Room {
  const tiles: Tile[][] = [];
  const items = new Map<string, Item>();
  const crates: Cell[] = [];
  const shadows: ShadowSpawn[] = [];
  const patrols = source.patrols ?? [];
  let patrolled = 0;
  for (const [y, line] of source.grid.entries()) {
    const row: Tile[] = [];
    for (const [x, char] of [...line].entries()) {
      const tile = TILES[char];
      if (tile === undefined) {
        throw new Error(`Level ${levelId}, room ${positionKey(source.at)}: unknown character "${char}" at ${x},${y}`);
      }
      row.push(tile);
      const item = ITEMS[char];
      if (item !== undefined) {
        items.set(positionKey([x, y]), item);
      } else if (char === 'c') {
        crates.push([x, y]);
      } else if (char === 's') {
        shadows.push({ at: [x, y], dense: false, patrol: patrols[patrolled] ?? [] });
        patrolled += 1;
      } else if (char === 'S') {
        shadows.push({ at: [x, y], dense: true, patrol: [] });
      }
    }
    tiles.push(row);
  }
  return { at: source.at, tiles, items, crates, shadows, doors: new Map() };
}

function edgeDoors(room: Room, direction: Direction): Cell[] {
  const last = ROOM_SIZE - 1;
  return cellsWith(room, 'door').filter(([x, y]) => {
    switch (direction) {
      case 'up':
        return y === 0;
      case 'right':
        return x === last;
      case 'down':
        return y === last;
      case 'left':
        return x === 0;
    }
  });
}

export function parseLevel(source: LevelSource): Level {
  const rooms = new Map<string, Room>();
  const doors = new Map<string, Map<string, DoorLink>>();
  for (const roomSource of source.rooms) {
    const key = positionKey(roomSource.at);
    rooms.set(key, parseRoom(source.id, roomSource));
    doors.set(key, new Map());
  }

  for (const { between, kind } of source.doors) {
    const [from, to] = between;
    const name = `Level ${source.id}, door ${positionKey(from)} - ${positionKey(to)}`;
    const direction = DIRECTIONS.find((candidate) => {
      const [dx, dy] = OFFSETS[candidate];
      return from[0] + dx === to[0] && from[1] + dy === to[1];
    });
    const fromRoom = rooms.get(positionKey(from));
    const toRoom = rooms.get(positionKey(to));
    if (direction === undefined || fromRoom === undefined || toRoom === undefined) {
      throw new Error(`${name}: rooms missing or not side by side`);
    }
    const [fromCell, ...extraFrom] = edgeDoors(fromRoom, direction);
    const [toCell, ...extraTo] = edgeDoors(toRoom, OPPOSITE[direction]);
    if (fromCell === undefined || toCell === undefined || extraFrom.length > 0 || extraTo.length > 0) {
      throw new Error(`${name}: expected one door on each side`);
    }
    const along = direction === 'left' || direction === 'right' ? 1 : 0;
    if (fromCell[along] !== toCell[along]) {
      throw new Error(`${name}: the two sides are not at the same position`);
    }
    const id = placeId(from, fromCell);
    doors.get(positionKey(from))?.set(positionKey(fromCell), {
      id,
      kind,
      sealedRoom: from,
      to,
      arrival: toCell,
      entry: offset(toCell, direction),
    });
    doors.get(positionKey(to))?.set(positionKey(toCell), {
      id,
      kind,
      sealedRoom: from,
      to: from,
      arrival: fromCell,
      entry: offset(fromCell, OPPOSITE[direction]),
    });
  }

  let greatBrazier: string | undefined;
  for (const [key, room] of rooms) {
    const links = doors.get(key) ?? new Map<string, DoorLink>();
    const unlinked = cellsWith(room, 'door').find((cell) => !links.has(positionKey(cell)));
    if (unlinked !== undefined) {
      throw new Error(`Level ${source.id}, room ${key}: door at ${positionKey(unlinked)} leads nowhere`);
    }
    rooms.set(key, { ...room, doors: links });
    for (const cell of cellsWith(room, 'great-brazier')) {
      if (greatBrazier !== undefined) {
        throw new Error(`Level ${source.id}: more than one great brazier`);
      }
      greatBrazier = placeId(room.at, cell);
    }
  }

  if (!rooms.has(positionKey(source.start.room))) {
    throw new Error(`Level ${source.id}: no start room`);
  }
  return { id: source.id, start: source.start, rooms, greatBrazier };
}

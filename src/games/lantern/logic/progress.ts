import type { Translate } from '../../shell/i18n';
import type { GameStorage, LevelEntry, LevelResult } from '../../shell/types';
import { getUnlockEntries } from '../../shell/unlock';
import { cellsWith, placeId, positionKey } from './level-parser';
import { hasCrate, isOpenGround } from './pathing';
import { DIRECTIONS, OIL_MAX, SHARD_COUNT } from './types';
import type { DungeonState, LanternSave, Level, LevelRecord, Room } from './types';

const TICKS_PER_SECOND = 60;
const LANTERNS: readonly unknown[] = ['lit', 'veiled', 'out'];

export interface RunResult {
  runTicks: number;
  shards: number;
  caught: number;
}

export function formatTime(ticks: number): string {
  const seconds = Math.floor(ticks / TICKS_PER_SECOND);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

function isPosition(value: unknown): value is [number, number] {
  return Array.isArray(value) && value.length === 2 && value.every((part) => Number.isInteger(part));
}

// The ids a checkpoint may name, from the dungeon as it is now.
function placesOf(level: Level) {
  const rooms = [...level.rooms.values()];
  const inRooms = (select: (room: Room) => string[]) => new Set(rooms.flatMap(select));
  const itemIds = (room: Room, keep: (item: string) => boolean) =>
    [...room.items].filter(([, item]) => keep(item)).map(([cell]) => `${positionKey(room.at)}/${cell}`);
  return {
    items: inRooms((room) => itemIds(room, () => true)),
    shards: inRooms((room) => itemIds(room, (item) => item === 'shard')),
    doors: inRooms((room) => [...room.doors.values()].map((door) => door.id)),
    braziers: inRooms((room) => cellsWith(room, 'brazier', 'great-brazier').map((cell) => placeId(room.at, cell))),
    ghosts: inRooms((room) => cellsWith(room, 'ghost').map((cell) => placeId(room.at, cell))),
    rooms: new Set(rooms.map((room) => positionKey(room.at))),
  };
}

function idSet(value: unknown, allowed: ReadonlySet<string>): ReadonlySet<string> | undefined {
  if (!Array.isArray(value) || !value.every((id) => typeof id === 'string' && allowed.has(id))) {
    return undefined;
  }
  return new Set(value as string[]);
}

function parseCrates(value: unknown, level: Level): DungeonState['crates'] | undefined {
  if (!isRecord(value) || Object.keys(value).length !== level.rooms.size) {
    return undefined;
  }
  const crates: Record<string, [number, number][]> = {};
  for (const [key, room] of level.rooms) {
    const cells = value[key];
    if (!Array.isArray(cells) || cells.length !== room.crates.length || !cells.every(isPosition)) {
      return undefined;
    }
    crates[key] = cells;
  }
  return crates;
}

// A checkpoint that cannot be read, or that no longer fits the dungeon, gives undefined.
function parseCheckpoint(value: unknown, level: Level): DungeonState | undefined {
  if (!isRecord(value) || !isPosition(value.room) || !isRecord(value.hero)) {
    return undefined;
  }
  const places = placesOf(level);
  const { room: at, oil, lantern, wick, keys, greatKey, shards, runTicks, caught } = value;
  const { x, y, facing } = value.hero;
  const room = level.rooms.get(positionKey(at));
  const taken = idSet(value.taken, places.items);
  const opened = idSet(value.opened, places.doors);
  const lit = idSet(value.lit, places.braziers);
  const revealed = idSet(value.revealed, places.ghosts);
  const visited = idSet(value.visited, places.rooms);
  const foundShards = idSet(shards, places.shards);
  const crates = parseCrates(value.crates, level);
  if (
    !room ||
    !taken ||
    !opened ||
    !lit ||
    !revealed ||
    !visited ||
    !foundShards ||
    !crates ||
    !isCount(x) ||
    !isCount(y) ||
    !DIRECTIONS.some((direction) => direction === facing) ||
    !isCount(oil) ||
    oil > OIL_MAX ||
    !LANTERNS.includes(lantern) ||
    (lantern === 'out') !== (oil === 0) ||
    typeof wick !== 'boolean' ||
    !isCount(keys) ||
    typeof greatKey !== 'boolean' ||
    !isCount(runTicks) ||
    !isCount(caught) ||
    !visited.has(positionKey(at))
  ) {
    return undefined;
  }
  const state: DungeonState = {
    room: at,
    hero: { x, y, facing: facing as DungeonState['hero']['facing'] },
    oil,
    lantern: lantern as DungeonState['lantern'],
    wick,
    keys,
    greatKey,
    shards: [...foundShards],
    taken,
    opened,
    lit,
    revealed,
    crates,
    visited,
    runTicks,
    caught,
  };
  const isStandable = isOpenGround(room, state, [x, y]) && !hasCrate(state, at, [x, y]);
  const cratesFit = [...level.rooms].every(([key, crateRoom]) => (crates[key] ?? []).every((cell) => isOpenGround(crateRoom, state, cell)));
  return isStandable && cratesFit ? state : undefined;
}

function parseRecord(value: unknown): LevelRecord | undefined {
  return isRecord(value) && typeof value.allShards === 'boolean' ? { allShards: value.allShards } : undefined;
}

// Entries of dungeons that no longer exist are dropped, and so are unreadable checkpoints.
export function parseSave(value: unknown, levels: readonly Level[]): LanternSave {
  const save: LanternSave = { levels: {}, inProgress: {} };
  if (!isRecord(value)) {
    return save;
  }
  const records = isRecord(value.levels) ? value.levels : {};
  const checkpoints = isRecord(value.inProgress) ? value.inProgress : {};
  for (const level of levels) {
    const record = parseRecord(records[level.id]);
    if (record) {
      save.levels[level.id] = record;
    }
    const checkpoint = parseCheckpoint(checkpoints[level.id], level);
    if (checkpoint) {
      save.inProgress[level.id] = checkpoint;
    }
  }
  return save;
}

// Sets do not survive JSON: a checkpoint is stored with arrays.
function encodeCheckpoint(checkpoint: DungeonState): unknown {
  return {
    ...checkpoint,
    taken: [...checkpoint.taken],
    opened: [...checkpoint.opened],
    lit: [...checkpoint.lit],
    revealed: [...checkpoint.revealed],
    visited: [...checkpoint.visited],
  };
}

function writeSave(storage: GameStorage, save: LanternSave): void {
  storage.write({
    levels: save.levels,
    inProgress: Object.fromEntries(Object.entries(save.inProgress).map(([id, checkpoint]) => [id, encodeCheckpoint(checkpoint)])),
  });
}

export function saveCheckpoint(storage: GameStorage, levels: readonly Level[], levelId: string, checkpoint: DungeonState): void {
  const save = parseSave(storage.read(), levels);
  writeSave(storage, { ...save, inProgress: { ...save.inProgress, [levelId]: checkpoint } });
}

function withoutCheckpoint(save: LanternSave, levelId: string): LanternSave {
  return { ...save, inProgress: Object.fromEntries(Object.entries(save.inProgress).filter(([id]) => id !== levelId)) };
}

export function clearCheckpoint(storage: GameStorage, levels: readonly Level[], levelId: string): void {
  const save = parseSave(storage.read(), levels);
  if (save.inProgress[levelId] !== undefined) {
    writeSave(storage, withoutCheckpoint(save, levelId));
  }
}

export function saveCompletion(storage: GameStorage, levels: readonly Level[], levelId: string, shards: number): void {
  const save = withoutCheckpoint(parseSave(storage.read(), levels), levelId);
  const allShards = (save.levels[levelId]?.allShards ?? false) || shards === SHARD_COUNT;
  writeSave(storage, { ...save, levels: { ...save.levels, [levelId]: { allShards } } });
}

export function getLevelEntries(levels: readonly { id: string }[], save: LanternSave): LevelEntry[] {
  return getUnlockEntries(levels, save.levels, (record) => record.allShards).map((entry) => ({
    ...entry,
    inProgress: save.inProgress[entry.id] !== undefined,
  }));
}

export function getLevelResult(t: Translate, run: RunResult): LevelResult {
  const isPerfect = run.shards === SHARD_COUNT;
  const hidden = SHARD_COUNT - run.shards;
  return {
    status: isPerfect ? 'perfect' : 'completed',
    stats: [
      { label: t('stats.time'), value: formatTime(run.runTicks) },
      { label: t('stats.shards'), value: `${run.shards}/${SHARD_COUNT}` },
      { label: t('stats.caught'), value: String(run.caught) },
    ],
    message: isPerfect ? t('result.perfect') : hidden === 1 ? t('result.hidden.one') : t('result.hidden.other', { hidden }),
  };
}

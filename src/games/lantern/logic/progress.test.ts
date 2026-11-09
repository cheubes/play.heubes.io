import { describe, expect, it } from 'vitest';
import { createGameTranslator } from '../../shell/i18n';
import type { GameStorage } from '../../shell/types';
import { createState, step } from './lantern';
import { parseLevel } from './level-parser';
import { clearCheckpoint, formatTime, getLevelEntries, getLevelResult, parseSave, saveCheckpoint, saveCompletion } from './progress';
import type { DungeonState, Level } from './types';

const ROOM_A = [
  '##########',
  '#.k......#',
  '#.c......#',
  '#........#',
  '#.......HD',
  '#........#',
  '#........#',
  '#........#',
  '#.*......#',
  '##########',
];
const ROOM_B = [
  '##########',
  '#........#',
  '#........#',
  '#........#',
  'D.......B#',
  '#........#',
  '#........#',
  '#........#',
  '#........#',
  '##########',
];

function dungeon(id: string): Level {
  return parseLevel({
    id,
    start: { room: [0, 0], at: [8, 4] },
    rooms: [
      { at: [0, 0], grid: ROOM_A.map((row) => row.replace('H', '.')) },
      { at: [1, 0], grid: ROOM_B },
    ],
    doors: [
      {
        between: [
          [0, 0],
          [1, 0],
        ],
        kind: 'open',
      },
    ],
  });
}

const LEVELS = [dungeon('first'), dungeon('second'), dungeon('third')];
const [FIRST] = LEVELS as [Level, Level, Level];

const t = createGameTranslator(
  {
    stats: { time: 'Time', shards: 'Shards', caught: 'Caught' },
    result: {
      perfect: 'Perfect! All three shards are yours.',
      hidden: {
        one: 'The great brazier burns again. 1 shard is still hidden in the dark.',
        other: 'The great brazier burns again. {hidden} shards are still hidden in the dark.',
      },
    },
  },
  'en',
);

// Goes through JSON, as the real storage does.
function createMemoryStorage(initial?: unknown): GameStorage & { writes: number; raw(): unknown } {
  let data = initial === undefined ? undefined : JSON.stringify(initial);
  return {
    writes: 0,
    read: <T>() => (data === undefined ? undefined : (JSON.parse(data) as T)),
    write(next) {
      data = JSON.stringify(next);
      this.writes++;
    },
    raw: () => (data === undefined ? undefined : JSON.parse(data)),
  };
}

function entries(storage: GameStorage) {
  return getLevelEntries(LEVELS, parseSave(storage.read(), LEVELS));
}

function statuses(storage: GameStorage) {
  return entries(storage).map((entry) => entry.status);
}

// The checkpoint recorded on entering the second room, after a few changes in the first one.
function checkpointInSecondRoom(): DungeonState {
  const start = { ...createState(FIRST), oil: 64, keys: 2, lit: new Set(['1,0/8,4']), taken: new Set(['0,0/2,1']) };
  return step(FIRST, start, { hold: 'right' }).checkpoint;
}

describe('dungeon statuses', () => {
  it('AC-10: without a save, dungeon 1 is available and the next ones are locked', () => {
    expect(statuses(createMemoryStorage())).toEqual(['available', 'locked', 'locked']);
  });

  it('AC-10: finishing dungeon n makes dungeon n + 1 available', () => {
    const storage = createMemoryStorage();
    saveCompletion(storage, LEVELS, 'first', 1);
    expect(statuses(storage)).toEqual(['completed', 'available', 'locked']);
    saveCompletion(storage, LEVELS, 'second', 0);
    expect(statuses(storage)).toEqual(['completed', 'completed', 'available']);
  });

  it('AC-10: a dungeon finished once with its three shards is perfect, and stays so', () => {
    const storage = createMemoryStorage();
    saveCompletion(storage, LEVELS, 'first', 2);
    expect(statuses(storage)[0]).toBe('completed');
    saveCompletion(storage, LEVELS, 'first', 3);
    expect(statuses(storage)[0]).toBe('perfect');
    saveCompletion(storage, LEVELS, 'first', 0);
    expect(statuses(storage)[0]).toBe('perfect');
  });

  it('AC-10: a started dungeon is marked in progress, whatever its status', () => {
    const storage = createMemoryStorage();
    expect(entries(storage).map((entry) => entry.inProgress)).toEqual([false, false, false]);
    saveCheckpoint(storage, LEVELS, 'first', createState(FIRST).checkpoint);
    expect(entries(storage)[0]).toMatchObject({ status: 'available', inProgress: true });
    saveCompletion(storage, LEVELS, 'first', 1);
    saveCheckpoint(storage, LEVELS, 'first', createState(FIRST).checkpoint);
    expect(entries(storage)[0]).toMatchObject({ status: 'completed', inProgress: true });
  });

  it('AC-10: a dungeon is no longer in progress once finished', () => {
    const storage = createMemoryStorage();
    saveCheckpoint(storage, LEVELS, 'first', createState(FIRST).checkpoint);
    saveCompletion(storage, LEVELS, 'first', 1);
    expect(entries(storage)[0]?.inProgress).toBe(false);
  });

  it('AC-10: a dungeon is no longer in progress once restarted, the others staying as they are', () => {
    const storage = createMemoryStorage();
    saveCheckpoint(storage, LEVELS, 'first', createState(FIRST).checkpoint);
    saveCheckpoint(storage, LEVELS, 'second', createState(FIRST).checkpoint);
    clearCheckpoint(storage, LEVELS, 'first');
    expect(entries(storage).map((entry) => entry.inProgress)).toEqual([false, true, false]);
  });

  it('AC-10: restarting a dungeon that is not in progress writes nothing', () => {
    const storage = createMemoryStorage();
    clearCheckpoint(storage, LEVELS, 'first');
    expect(storage.writes).toBe(0);
  });
});

describe('checkpoints in the save', () => {
  it('AC-10: a checkpoint comes back from the save exactly as it was', () => {
    const checkpoint = checkpointInSecondRoom();
    expect(checkpoint.room).toEqual([1, 0]);
    const storage = createMemoryStorage();
    saveCheckpoint(storage, LEVELS, 'first', checkpoint);
    expect(parseSave(storage.read(), LEVELS).inProgress.first).toEqual(checkpoint);
  });

  it('AC-10: resuming from the save gives the state of the room entrance', () => {
    const checkpoint = checkpointInSecondRoom();
    const storage = createMemoryStorage();
    saveCheckpoint(storage, LEVELS, 'first', checkpoint);
    const resumed = createState(FIRST, parseSave(storage.read(), LEVELS).inProgress.first);
    expect(resumed).toMatchObject({ room: [1, 0], oil: checkpoint.oil, keys: 2, move: null, order: null, outcome: 'playing' });
  });

  it('AC-10: entries of dungeons that no longer exist are ignored', () => {
    const storage = createMemoryStorage({
      levels: { gone: { allShards: true }, first: { allShards: false } },
      inProgress: { gone: {} },
    });
    expect(parseSave(storage.read(), LEVELS)).toEqual({ levels: { first: { allShards: false } }, inProgress: {} });
  });

  it('AC-10: an unreadable save counts as no save', () => {
    for (const value of [undefined, null, 3, 'text', [], { levels: 1, inProgress: 2 }]) {
      expect(parseSave(value, LEVELS), JSON.stringify(value)).toEqual({ levels: {}, inProgress: {} });
    }
  });

  it('AC-10: a checkpoint that is unreadable or no longer fits the dungeon is dropped', () => {
    const storage = createMemoryStorage();
    saveCheckpoint(storage, LEVELS, 'first', checkpointInSecondRoom());
    const stored = (storage.raw() as { inProgress: { first: Record<string, unknown> } }).inProgress.first;
    const broken: Record<string, unknown>[] = [
      { room: [5, 5] },
      { hero: { x: 0, y: 4, facing: 'right' } },
      { hero: { x: 8, y: 4, facing: 'north' } },
      { oil: 101 },
      { oil: 0 },
      { lantern: 'bright' },
      { keys: -1 },
      { taken: ['0,0/5,5'] },
      { opened: ['nowhere'] },
      { lit: ['0,0/2,1'] },
      { revealed: ['1,0/4,4'] },
      { shards: ['0,0/2,1'] },
      { visited: ['0,0'] },
      { crates: { '0,0': [], '1,0': [] } },
      { crates: { '0,0': [[0, 0]], '1,0': [] } },
      { runTicks: 'soon' },
      { caught: 1.5 },
    ];
    for (const change of broken) {
      const value = { levels: {}, inProgress: { first: { ...stored, ...change } } };
      expect(parseSave(value, LEVELS).inProgress, JSON.stringify(change)).toEqual({});
    }
  });
});

describe('results', () => {
  it('AC-10: a run with its three shards is perfect', () => {
    const result = getLevelResult(t, { runTicks: 3725, shards: 3, caught: 2 });
    expect(result.status).toBe('perfect');
    expect(result.message).toBe('Perfect! All three shards are yours.');
    expect(result.stats).toEqual([
      { label: 'Time', value: '1:02' },
      { label: 'Shards', value: '3/3' },
      { label: 'Caught', value: '2' },
    ]);
  });

  it('AC-10: a run without all its shards says how many are still hidden', () => {
    expect(getLevelResult(t, { runTicks: 60, shards: 2, caught: 0 })).toMatchObject({
      status: 'completed',
      message: 'The great brazier burns again. 1 shard is still hidden in the dark.',
    });
    expect(getLevelResult(t, { runTicks: 60, shards: 1, caught: 0 }).message).toContain('2 shards are still hidden');
    expect(getLevelResult(t, { runTicks: 60, shards: 0, caught: 0 }).message).toContain('3 shards are still hidden');
  });

  it('formats the time as m:ss, in steps of 1/60 s', () => {
    expect(formatTime(0)).toBe('0:00');
    expect(formatTime(59)).toBe('0:00');
    expect(formatTime(3725)).toBe('1:02');
    expect(formatTime(36000)).toBe('10:00');
  });
});

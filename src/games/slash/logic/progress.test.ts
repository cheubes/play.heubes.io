import { describe, expect, it } from 'vitest';
import { createGameTranslator } from '../../shell/i18n';
import type { GameStorage } from '../../shell/types';
import { formatTime, getLevelEntries, getLevelResult, parseSave, recordResult, saveResult, type RunResult } from './progress';
import type { SlashSave } from './types';

const LEVELS = [{ id: 'first' }, { id: 'second' }, { id: 'third' }];

const t = createGameTranslator(
  {
    stats: { time: 'Time', 'hits-taken': 'Hits taken', best: 'Best', wave: 'Wave' },
    result: {
      perfect: "Flawless! You didn't take a single hit.",
      won: 'Cleared in {time}. Can you do it without taking a hit?',
      failed: 'The puppets got the better of you.',
    },
  },
  'en',
);

function win(ticks: number, hitsTaken: number): RunResult {
  return { outcome: 'won', ticks, hitsTaken, wave: 4, waveCount: 4 };
}

function loss(ticks: number): RunResult {
  return { outcome: 'lost', ticks, hitsTaken: 3, wave: 3, waveCount: 4 };
}

function statuses(save: SlashSave) {
  return getLevelEntries(LEVELS, save).map((entry) => entry.status);
}

function createMemoryStorage(initial?: unknown): GameStorage & { writes: number } {
  let data = initial;
  return {
    writes: 0,
    read: <T>() => data as T | undefined,
    write(next) {
      data = next;
      this.writes++;
    },
  };
}

describe('level statuses', () => {
  it('AC-11: without a save, level 1 is available and the next ones are locked', () => {
    expect(statuses(parseSave(undefined))).toEqual(['available', 'locked', 'locked']);
  });

  it('AC-11: winning level n makes level n + 1 available', () => {
    const save = recordResult(parseSave(undefined), 'first', win(1200, 2));
    expect(statuses(save)).toEqual(['completed', 'available', 'locked']);
  });

  it('AC-11: a defeat changes nothing', () => {
    const save = recordResult(parseSave(undefined), 'first', win(1200, 2));
    expect(recordResult(save, 'second', loss(900))).toBe(save);
    expect(recordResult(save, 'first', loss(900))).toBe(save);

    const storage = createMemoryStorage(save);
    saveResult(storage, 'second', loss(900));
    expect(storage.writes).toBe(0);
    expect(statuses(parseSave(storage.read()))).toEqual(['completed', 'available', 'locked']);
  });

  it('AC-11: a level won once without losing a heart is perfect, even after a later win with hits', () => {
    let save = recordResult(parseSave(undefined), 'first', win(1500, 0));
    save = recordResult(save, 'first', win(900, 2));
    expect(statuses(save)[0]).toBe('perfect');
  });
});

describe('record', () => {
  it('AC-11: the record is the shortest winning time, with or without hits', () => {
    const storage = createMemoryStorage();
    expect(saveResult(storage, 'first', win(1500, 0))).toBe(1500);
    expect(saveResult(storage, 'first', win(1100, 2))).toBe(1100);
    expect(saveResult(storage, 'first', win(1300, 0))).toBe(1100);
    expect(saveResult(storage, 'first', loss(400))).toBe(1100);
    expect(parseSave(storage.read()).levels.first).toEqual({ bestTicks: 1100, flawless: true });
  });

  it('has no record for a level never won', () => {
    expect(saveResult(createMemoryStorage(), 'first', loss(400))).toBeUndefined();
  });
});

describe('parseSave', () => {
  it('drops invalid entries and keeps valid ones', () => {
    const save = parseSave({
      levels: { first: { bestTicks: 600, flawless: false }, second: { bestTicks: 1.5, flawless: true }, third: 'won' },
    });
    expect(save).toEqual({ levels: { first: { bestTicks: 600, flawless: false } } });
  });

  it('returns an empty save for data of another shape', () => {
    expect(parseSave({ best: { first: 3 } })).toEqual({ levels: {} });
    expect(parseSave(null)).toEqual({ levels: {} });
  });

  it('ignores entries of levels that no longer exist', () => {
    expect(statuses(parseSave({ levels: { removed: { bestTicks: 600, flawless: true } } }))).toEqual(['available', 'locked', 'locked']);
  });
});

describe('level result', () => {
  it('formats the time as m:ss.t, in steps of 1/60 s', () => {
    expect(formatTime(0)).toBe('0:00.0');
    expect(formatTime(5)).toBe('0:00.0');
    expect(formatTime(3726)).toBe('1:02.1');
  });

  it('shows time, hits taken and record after a win, perfect without a hit', () => {
    expect(getLevelResult(t, win(2400, 0), 2400)).toEqual({
      status: 'perfect',
      stats: [
        { label: 'Time', value: '0:40.0' },
        { label: 'Hits taken', value: '0' },
        { label: 'Best', value: '0:40.0' },
      ],
      message: "Flawless! You didn't take a single hit.",
    });
    const result = getLevelResult(t, win(2730, 1), 2400);
    expect(result.status).toBe('completed');
    expect(result.stats.map((stat) => stat.value)).toEqual(['0:45.5', '1', '0:40.0']);
    expect(result.message).toBe('Cleared in 0:45.5. Can you do it without taking a hit?');
  });

  it('shows time and wave reached after a defeat', () => {
    expect(getLevelResult(t, loss(1830), undefined)).toEqual({
      status: 'failed',
      stats: [
        { label: 'Time', value: '0:30.5' },
        { label: 'Wave', value: '3/4' },
      ],
      message: 'The puppets got the better of you.',
    });
  });
});

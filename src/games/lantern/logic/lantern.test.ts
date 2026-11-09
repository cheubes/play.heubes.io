import { describe, expect, it } from 'vitest';
import { createState, step } from './lantern';
import { parseLevel, placeId } from './level-parser';
import { litCells } from './light';
import { isDoorOpen } from './pathing';
import type { Direction, DoorKind, DoorLink, DungeonState, Input, LanternState, Level } from './types';

const EMPTY = '........';

interface TestRoom {
  at?: [number, number];
  rows: Record<number, string>;
  doors?: Partial<Record<Direction, number>>;
  patrols?: [number, number][][];
}

function edge(door: number | undefined): string {
  return Array.from({ length: 10 }, (_, index) => (index === door ? 'D' : '#')).join('');
}

// Rooms are written as their 8 by 8 inside, by row number (1 to 8); the hero starts on the H.
function dungeon(rooms: TestRoom[], doors: { between: [[number, number], [number, number]]; kind: DoorKind }[] = []) {
  let start: { room: [number, number]; at: [number, number] } | undefined;
  const sources = rooms.map(({ at = [0, 0], rows, doors: sides = {}, patrols }) => {
    const inside = Array.from({ length: 8 }, (_, index) => rows[index + 1] ?? EMPTY);
    if (inside.some((row) => row.length !== 8)) {
      throw new Error('Test rooms are 8 by 8 inside');
    }
    for (const [index, row] of inside.entries()) {
      if (row.includes('H')) {
        start = { room: at, at: [row.indexOf('H') + 1, index + 1] };
      }
    }
    const grid = [
      edge(sides.up),
      ...inside.map(
        (row, index) =>
          `${sides.left === index + 1 ? 'D' : '#'}${row.replace('H', '.')}${sides.right === index + 1 ? 'D' : '#'}`,
      ),
      edge(sides.down),
    ];
    return { at, grid, patrols };
  });
  if (start === undefined) {
    throw new Error('Test dungeons have a hero start');
  }
  return parseLevel({ id: 'test', start, rooms: sources, doors });
}

function single(rows: Record<number, string>, patrols?: [number, number][][]): Level {
  return dungeon([{ rows, patrols }]);
}

// Room A at (0, 0) and room B at (1, 0), with a door on row 4 between them.
function corridor(kind: DoorKind, rowsA: Record<number, string>, rowsB: Record<number, string> = {}): Level {
  return dungeon(
    [
      { at: [0, 0], rows: rowsA, doors: { right: 4 } },
      { at: [1, 0], rows: rowsB, doors: { left: 4 } },
    ],
    [{ between: [[0, 0], [1, 0]], kind }],
  );
}

const DOOR_ID = placeId([0, 0], [9, 4]);

function doorOf(level: Level): DoorLink {
  const door = level.rooms.get('0,0')?.doors.get('9,4');
  if (door === undefined) {
    throw new Error('No door in room A');
  }
  return door;
}

function run(level: Level, start: LanternState, steps: number, input: (index: number) => Input = () => ({})) {
  const states = [start];
  for (let index = 1; index <= steps; index++) {
    states.push(step(level, at(states, index - 1), input(index)));
  }
  return states;
}

function at(states: LanternState[], index: number): LanternState {
  const state = states[index];
  if (state === undefined) {
    throw new Error(`No state at step ${index}`);
  }
  return state;
}

function last(states: LanternState[]): LanternState {
  return at(states, states.length - 1);
}

function hold(direction: Direction): () => Input {
  return () => ({ hold: direction });
}

function heroCell(state: LanternState): [number, number] {
  return [state.hero.x, state.hero.y];
}

function shadowCells(state: LanternState): [number, number][] {
  return state.shadows.map(({ x, y }) => [x, y]);
}

function dungeonPart(state: LanternState, checkpoint: DungeonState): Record<string, unknown> {
  return Object.fromEntries(Object.keys(checkpoint).map((key) => [key, state[key as keyof DungeonState]]));
}

function cellsAround([x, y]: [number, number], range: number): string[] {
  const cells: string[] = [];
  for (let row = 1; row <= 8; row++) {
    for (let col = 1; col <= 8; col++) {
      if ((col - x) ** 2 + (row - y) ** 2 <= range * range) {
        cells.push(`${col},${row}`);
      }
    }
  }
  return cells.sort();
}

const OPEN = single({ 4: '...H....' });

describe('moving', () => {
  it('AC-01: the hero moves one cell every 12 steps, in the held direction', () => {
    const states = run(OPEN, createState(OPEN), 25, hold('right'));
    expect(at(states, 1).hero).toEqual({ x: 5, y: 4, facing: 'right' });
    expect(at(states, 1).move).toEqual({ from: [4, 4], to: [5, 4], duration: 12, remaining: 12 });
    expect(at(states, 12).hero.x).toBe(5);
    expect(at(states, 13).hero.x).toBe(6);
    expect(at(states, 24).hero.x).toBe(6);
    expect(at(states, 25).hero.x).toBe(7);
  });

  it('AC-01: the hero stops against a wall, a brazier, a hidden ghost wall and a dense shadow', () => {
    for (const blocker of ['#', 'b', 'g', 'S']) {
      const level = single({ 4: `...H${blocker}...` });
      const final = last(run(level, createState(level), 30, hold('right')));
      expect(heroCell(final), blocker).toEqual([4, 4]);
      expect(final.order, blocker).toEqual({ direction: 'right' });
    }
  });

  it('AC-01: walking into a crate pushes it one cell when the next cell is free floor', () => {
    const level = single({ 4: '...Hc...' });
    const states = run(level, createState(level), 1, hold('right'));
    expect(heroCell(at(states, 1))).toEqual([5, 4]);
    expect(at(states, 1).crates['0,0']).toEqual([[6, 4]]);
  });

  it('AC-01: a crate against a wall or another crate stops the hero', () => {
    for (const row of ['...Hc#..', '...Hcc..']) {
      const level = single({ 4: row });
      const final = last(run(level, createState(level), 30, hold('right')));
      expect(heroCell(final), row).toEqual([4, 4]);
      expect(final.crates['0,0'], row).toEqual(level.rooms.get('0,0')?.crates);
    }
  });

  const MAZE = single({ 1: 'H#......', 2: '.#......' });

  it('AC-01: a tapped cell is reached by the shortest path', () => {
    const states = run(MAZE, createState(MAZE), 61, (index) => (index === 1 ? { goTo: [3, 1] } : {}));
    expect(heroCell(at(states, 1))).toEqual([1, 2]);
    expect(at(states, 1).order).toEqual({
      path: [
        [1, 3],
        [2, 3],
        [3, 3],
        [3, 2],
        [3, 1],
      ],
    });
    expect(heroCell(at(states, 60))).toEqual([3, 2]);
    expect(heroCell(at(states, 61))).toEqual([3, 1]);
    expect(at(states, 61).order).toBeNull();
  });

  it('AC-01: a tapped cell that cannot be reached leads to the closest reachable cell', () => {
    const states = run(MAZE, createState(MAZE), 30, (index) => (index === 1 ? { goTo: [2, 2] } : {}));
    expect(heroCell(at(states, 1))).toEqual([1, 2]);
    expect(at(states, 1).order).toBeNull();
    expect(heroCell(at(states, 30))).toEqual([1, 2]);
  });

  it('AC-01: a tapped crate is pushed as the last step of the path', () => {
    const level = single({ 1: 'H.c.....' });
    const states = run(level, createState(level), 13, (index) => (index === 1 ? { goTo: [3, 1] } : {}));
    expect(heroCell(at(states, 13))).toEqual([3, 1]);
    expect(at(states, 13).crates['0,0']).toEqual([[4, 1]]);
  });

  it('AC-01: a tapped unlit brazier is lit as the last step of the path, a lit one is only approached', () => {
    const level = single({ 4: 'H..b....' });
    const brazier = placeId([0, 0], [4, 4]);
    const unlit = run(level, { ...createState(level), oil: 30 }, 25, (index) => (index === 1 ? { goTo: [4, 4] } : {}));
    expect(heroCell(at(unlit, 25))).toEqual([3, 4]);
    expect(at(unlit, 25)).toMatchObject({ lit: new Set([brazier]), oil: 100, order: null });

    const start = { ...createState(level), lit: new Set([brazier]) };
    const lit = run(level, start, 13, (index) => (index === 1 ? { goTo: [4, 4] } : {}));
    expect(heroCell(at(lit, 13))).toEqual([3, 4]);
    expect(at(lit, 13).order).toBeNull();
  });

  it('AC-01: a path blocked on the way is dropped, while a held direction waits', () => {
    const level = single({ 1: 'H.S.....' });
    const tapped = run(level, createState(level), 30, (index) => (index === 1 ? { goTo: [5, 1] } : {}));
    expect(heroCell(at(tapped, 13))).toEqual([2, 1]);
    expect(at(tapped, 13).order).toBeNull();
    const held = run(level, createState(level), 30, hold('right'));
    expect(heroCell(last(held))).toEqual([2, 1]);
    expect(last(held).order).toEqual({ direction: 'right' });
  });
});

describe('light', () => {
  it('AC-02: the lit lantern lights the cells within 2.5 cells of the hero', () => {
    const light = litCells(OPEN, createState(OPEN));
    expect([...light.keys()].sort()).toEqual(cellsAround([4, 4], 2.5));
    expect(light.size).toBe(21);
    expect(light.has('6,5')).toBe(true);
    expect(light.has('6,6')).toBe(false);
    expect(light.has('7,4')).toBe(false);
    expect(new Set(light.values())).toEqual(new Set(['normal']));
  });

  it('AC-02: the veiled lantern lights nothing', () => {
    expect(litCells(OPEN, { ...createState(OPEN), lantern: 'veiled' }).size).toBe(0);
  });

  it('AC-02: walls, hidden ghost walls, crates and braziers stop the light, and are lit themselves', () => {
    for (const blocker of ['#', 'g', 'c', 'b']) {
      const level = single({ 4: `.H${blocker}.....` });
      const light = litCells(level, createState(level));
      expect(light.has('1,4'), blocker).toBe(true);
      expect(light.has('3,4'), blocker).toBe(true);
      expect(light.has('4,4'), blocker).toBe(false);
    }
  });

  it('AC-02: a revealed ghost wall lets the light through', () => {
    const level = single({ 4: '.Hg.....' });
    const state = { ...createState(level), revealed: new Set([placeId([0, 0], [3, 4])]) };
    expect(litCells(level, state).has('4,4')).toBe(true);
  });

  it('AC-02: a lit brazier lights around itself, an unlit one does not', () => {
    const level = single({ 2: '.b......', 8: '.......H' });
    const veiled = { ...createState(level), lantern: 'veiled' as const };
    expect(litCells(level, veiled).size).toBe(0);
    const light = litCells(level, { ...veiled, lit: new Set([placeId([0, 0], [2, 2])]) });
    expect([...light.keys()].sort()).toEqual(cellsAround([2, 2], 2.5));
    expect(light.has('4,3')).toBe(true);
    expect(light.has('4,4')).toBe(false);
  });

  it('AC-02: the lantern with the long wick is a strong source that reaches 3.5 cells', () => {
    const light = litCells(OPEN, { ...createState(OPEN), wick: true });
    expect([...light.keys()].sort()).toEqual(cellsAround([4, 4], 3.5));
    expect(light.size).toBe(37);
    expect(light.get('7,5')).toBe('strong');
    expect(light.has('7,6')).toBe(false);
  });

  it('AC-02: a cell lit by a strong source and a normal one is lit strong', () => {
    const level = single({ 2: '.b......', 4: '...H....' });
    const state = { ...createState(level), wick: true, lit: new Set([placeId([0, 0], [2, 2])]) };
    const light = litCells(level, state);
    expect(light.get('3,3')).toBe('strong');
    expect(light.get('1,1')).toBe('normal');
  });
});

describe('oil', () => {
  it('AC-03: the lit lantern burns 1 oil every 30 steps', () => {
    const states = run(OPEN, createState(OPEN), 60);
    expect(at(states, 29).oil).toBe(100);
    expect(at(states, 30).oil).toBe(99);
    expect(at(states, 60).oil).toBe(98);
  });

  it('AC-03: the veiled lantern burns nothing', () => {
    const final = last(run(OPEN, { ...createState(OPEN), lantern: 'veiled' }, 100));
    expect(final.oil).toBe(100);
  });

  it('AC-03: without oil the lantern goes out and cannot be relit', () => {
    const states = run(OPEN, { ...createState(OPEN), oil: 1 }, 31, (index) =>
      index === 31 ? { toggleLantern: true } : {},
    );
    expect(at(states, 29).lantern).toBe('lit');
    expect(at(states, 30)).toMatchObject({ oil: 0, lantern: 'out' });
    expect(at(states, 31).lantern).toBe('out');
    expect(litCells(OPEN, at(states, 31)).size).toBe(0);
  });

  it('AC-03: a flask of oil adds 40, up to 100', () => {
    const level = single({ 4: '...Ho...' });
    const half = step(level, { ...createState(level), oil: 50 }, { hold: 'right' });
    expect(half.oil).toBe(90);
    expect(half.taken).toEqual(new Set([placeId([0, 0], [5, 4])]));
    expect(step(level, { ...createState(level), oil: 80 }, { hold: 'right' }).oil).toBe(100);
  });

  it('AC-03: a flask relights a lantern that went out', () => {
    const level = single({ 4: '...Ho...' });
    const relit = step(level, { ...createState(level), oil: 0, lantern: 'out' }, { hold: 'right' });
    expect(relit).toMatchObject({ oil: 40, lantern: 'lit' });
  });

  it('AC-03: walking against an unlit brazier with the lantern lit lights it and fills the lantern', () => {
    const level = single({ 4: '...Hb...' });
    const brazier = placeId([0, 0], [5, 4]);
    const lit = step(level, { ...createState(level), oil: 30 }, { hold: 'right' });
    expect(lit).toMatchObject({ oil: 100, lit: new Set([brazier]) });
    expect(heroCell(lit)).toEqual([4, 4]);

    const veiled = step(level, { ...createState(level), oil: 30, lantern: 'veiled' }, { hold: 'right' });
    expect(veiled).toMatchObject({ oil: 30, lit: new Set() });

    const again = step(level, { ...createState(level), oil: 30, lit: new Set([brazier]) }, { hold: 'right' });
    expect(again.oil).toBe(30);
  });
});

describe('shadows', () => {
  it('AC-04: a shadow follows its patrol, one cell every 30 steps', () => {
    const level = single({ 1: 'H.......', 6: '.....s..' }, [
      [
        [6, 6],
        [7, 6],
        [7, 7],
        [6, 7],
      ],
    ]);
    const states = run(level, createState(level), 91);
    expect(shadowCells(at(states, 1))).toEqual([[7, 6]]);
    expect(shadowCells(at(states, 30))).toEqual([[7, 6]]);
    expect(shadowCells(at(states, 31))).toEqual([[7, 7]]);
    expect(shadowCells(at(states, 61))).toEqual([[6, 7]]);
    expect(shadowCells(at(states, 91))).toEqual([[6, 6]]);
    expect(at(states, 91).shadows[0]?.chasing).toBe(false);
  });

  it('AC-04: a shadow waits when the next cell of its patrol is lit', () => {
    const patrol: [number, number][] = [
      [2, 2],
      [3, 2],
      [4, 2],
      [5, 2],
      [4, 2],
      [3, 2],
    ];
    const level = single({ 2: '.s......', 4: '....b...', 8: '.......H' }, [patrol]);
    const dark = run(level, createState(level), 31);
    expect(shadowCells(at(dark, 31))).toEqual([[4, 2]]);
    const lit = run(level, { ...createState(level), lit: new Set([placeId([0, 0], [5, 4])]) }, 100);
    expect(shadowCells(at(lit, 1))).toEqual([[3, 2]]);
    expect(shadowCells(last(lit))).toEqual([[3, 2]]);
  });

  it('AC-04: a shadow within 6 dark cells chases the hero, one cell every 18 steps', () => {
    const level = single({ 4: 'H...s...' });
    const states = run(level, { ...createState(level), lantern: 'veiled' }, 19);
    expect(shadowCells(at(states, 1))).toEqual([[4, 4]]);
    expect(at(states, 1).shadows[0]?.chasing).toBe(true);
    expect(shadowCells(at(states, 18))).toEqual([[4, 4]]);
    expect(shadowCells(at(states, 19))).toEqual([[3, 4]]);
  });

  it('AC-04: a shadow farther than 6 dark cells does not chase', () => {
    const level = single({ 4: 'H......s' });
    const final = last(run(level, { ...createState(level), lantern: 'veiled' }, 40));
    expect(shadowCells(final)).toEqual([[8, 4]]);
    expect(final.shadows[0]?.chasing).toBe(false);
  });

  it('AC-04: the chase distance is counted along dark cells', () => {
    const wall = '..#.....';
    const level = single({ 1: wall, 2: wall, 3: wall, 4: 'H.#s....', 5: wall, 6: wall, 7: wall });
    const final = last(run(level, { ...createState(level), lantern: 'veiled' }, 40));
    expect(shadowCells(final)).toEqual([[4, 4]]);
  });

  it('AC-04: a shadow whose cell becomes lit flees to the dark neighbor farthest from the hero', () => {
    const level = single({ 4: '...H.s..' });
    const lit = step(level, { ...createState(level), lantern: 'veiled' }, { toggleLantern: true });
    expect(shadowCells(lit)).toEqual([[7, 4]]);
    expect(lit.shadows[0]?.chasing).toBe(false);
  });

  it('AC-04: a shadow with no dark cell to flee to fades away', () => {
    const level = single({ 1: 's.......', 3: 'H.......' });
    expect(step(level, createState(level), {}).shadows).toEqual([]);
  });

  it('AC-04: a shadow never stands on a lit cell', () => {
    const level = single({ 2: '....s...', 4: 'H.......', 6: '......s.' }, [
      [
        [5, 2],
        [6, 2],
        [6, 3],
        [5, 3],
      ],
      [
        [7, 6],
        [8, 6],
        [8, 7],
        [7, 7],
      ],
    ]);
    const states = run(level, createState(level), 200, (index) =>
      index === 60 || index === 75 ? { hold: 'right', toggleLantern: true } : index < 120 ? { hold: 'right' } : {},
    );
    for (const state of states.slice(1)) {
      const light = litCells(level, state);
      for (const [x, y] of shadowCells(state)) {
        expect(light.has(`${x},${y}`), `step ${state.tick}`).toBe(false);
      }
    }
  });

  it('AC-04: a dense shadow stays in normal light and flees a strong source', () => {
    const level = single({ 2: '......b.', 4: '...H..S.' });
    const start = { ...createState(level), lit: new Set([placeId([0, 0], [7, 2])]) };
    expect(litCells(level, start).get('7,4')).toBe('normal');
    expect(shadowCells(last(run(level, start, 30)))).toEqual([[7, 4]]);
    expect(shadowCells(step(level, { ...start, wick: true }, {}))).toEqual([[8, 4]]);
  });

  it('AC-04: a dense shadow does not chase', () => {
    const level = single({ 4: '...H.S..' });
    const final = last(run(level, { ...createState(level), lantern: 'veiled' }, 40));
    expect(shadowCells(final)).toEqual([[6, 4]]);
  });
});

describe('capture', () => {
  const level = single({ 4: 'Hk...s..' });
  const veilAndStep = (index: number): Input =>
    index === 1 ? { hold: 'right', toggleLantern: true } : index === 2 ? { hold: null } : {};

  it('AC-05: a shadow reaching the hero brings the dungeon back to the room checkpoint and counts a capture', () => {
    const start = createState(level);
    const states = run(level, start, 55, veilAndStep);
    expect(at(states, 54)).toMatchObject({ keys: 1, lantern: 'veiled', caught: 0 });
    expect(shadowCells(at(states, 54))).toEqual([[3, 4]]);
    const caught = at(states, 55);
    expect(dungeonPart(caught, start.checkpoint)).toEqual({ ...start.checkpoint, caught: 1, runTicks: 55 });
    expect(caught).toMatchObject({ move: null, order: null, outcome: 'playing' });
    expect(shadowCells(caught)).toEqual([[6, 4]]);
  });

  it('AC-05: going back to the room entrance restores the same state without counting a capture', () => {
    const start = createState(level);
    const states = run(level, start, 10, (index) => (index === 10 ? { backToEntrance: true } : veilAndStep(index)));
    expect(at(states, 9).keys).toBe(1);
    expect(dungeonPart(at(states, 10), start.checkpoint)).toEqual({ ...start.checkpoint, runTicks: 10 });
    expect(shadowCells(at(states, 10))).toEqual([[6, 4]]);
  });
});

describe('doors', () => {
  it('AC-06: a locked door opens with a small key, which is used up, and stays open', () => {
    const level = corridor('locked', { 4: '.......H' });
    expect(last(run(level, createState(level), 20, hold('right'))).room).toEqual([0, 0]);

    const states = run(level, { ...createState(level), keys: 1 }, 13, (index) =>
      index < 13 ? { hold: 'right' } : { hold: 'left' },
    );
    expect(at(states, 1)).toMatchObject({ room: [1, 0], keys: 0, opened: new Set([DOOR_ID]) });
    expect(heroCell(at(states, 1))).toEqual([1, 4]);
    expect(at(states, 13)).toMatchObject({ room: [0, 0], keys: 0 });
    expect(heroCell(at(states, 13))).toEqual([8, 4]);
  });

  it('AC-06: the door of the great brazier opens with the great key only', () => {
    const level = corridor('great', { 4: '.......H' });
    const smallKey = last(run(level, { ...createState(level), keys: 1 }, 20, hold('right')));
    expect(smallKey).toMatchObject({ room: [0, 0], keys: 1 });
    const greatKey = step(level, { ...createState(level), greatKey: true }, { hold: 'right' });
    expect(greatKey).toMatchObject({ room: [1, 0], opened: new Set([DOOR_ID]) });
  });

  it('AC-06: a door sealed by braziers opens once all the braziers of its room are lit, from both sides', () => {
    const brazier = new Set([placeId([0, 0], [2, 2])]);
    const fromA = corridor('sealed-braziers', { 2: '.b......', 4: '.......H' });
    expect(last(run(fromA, createState(fromA), 20, hold('right'))).room).toEqual([0, 0]);
    expect(step(fromA, { ...createState(fromA), lit: brazier }, { hold: 'right' }).room).toEqual([1, 0]);

    const fromB = corridor('sealed-braziers', { 2: '.b......' }, { 4: 'H.......' });
    expect(last(run(fromB, createState(fromB), 20, hold('left'))).room).toEqual([1, 0]);
    expect(step(fromB, { ...createState(fromB), lit: brazier }, { hold: 'left' }).room).toEqual([0, 0]);
  });

  it('AC-06: a door sealed by plates is open while all the plates of its room are pressed', () => {
    const level = corridor('sealed-plates', { 2: '..Hcp...' });
    const states = run(level, createState(level), 25, hold('right'));
    expect(isDoorOpen(level, at(states, 0), doorOf(level))).toBe(false);
    expect(at(states, 1).crates['0,0']).toEqual([[5, 2]]);
    expect(isDoorOpen(level, at(states, 1), doorOf(level))).toBe(true);
    expect(heroCell(at(states, 13))).toEqual([5, 2]);
    expect(isDoorOpen(level, at(states, 13), doorOf(level))).toBe(true);
    expect(isDoorOpen(level, at(states, 25), doorOf(level))).toBe(false);
  });

  it('AC-06: the hero standing on the plate can go through the door it opens', () => {
    const pressed = corridor('sealed-plates', { 4: '......Hp' });
    expect(at(run(pressed, createState(pressed), 13, hold('right')), 13).room).toEqual([1, 0]);
    const released = corridor('sealed-plates', { 2: 'p.......', 4: '.......H' });
    expect(last(run(released, createState(released), 20, hold('right'))).room).toEqual([0, 0]);
  });
});

describe('ghost walls', () => {
  it('AC-07: a ghost wall near the hero is revealed while the lantern is veiled, and can then be crossed', () => {
    const level = single({ 4: '.H.g....' });
    const ghost = placeId([0, 0], [4, 4]);
    const lit = last(run(level, createState(level), 30, hold('right')));
    expect(heroCell(lit)).toEqual([3, 4]);
    expect(lit.revealed.size).toBe(0);

    const states = run(level, createState(level), 25, (index) =>
      index === 1 || index === 14 ? { hold: 'right', toggleLantern: true } : { hold: 'right' },
    );
    expect(at(states, 1).revealed).toEqual(new Set([ghost]));
    expect(heroCell(at(states, 13))).toEqual([4, 4]);
    expect(at(states, 14).lantern).toBe('lit');
    expect(heroCell(at(states, 25))).toEqual([5, 4]);
    expect(at(states, 25).revealed).toEqual(new Set([ghost]));
  });

  it('AC-07: a ghost wall farther than 2.5 cells stays hidden', () => {
    const level = single({ 4: '.H..g...' });
    expect(last(run(level, { ...createState(level), lantern: 'veiled' }, 30)).revealed.size).toBe(0);
  });

  it('AC-07: a revealed ghost wall stays revealed for the rest of the dungeon', () => {
    const level = corridor('open', { 3: '.....g..', 4: '......H.' });
    const ghost = placeId([0, 0], [6, 3]);
    const states = run(level, { ...createState(level), lantern: 'veiled' }, 25, (index) =>
      index < 25 ? { hold: 'right' } : { hold: 'left' },
    );
    expect(at(states, 1).revealed).toEqual(new Set([ghost]));
    expect(at(states, 13).room).toEqual([1, 0]);
    expect(at(states, 13).checkpoint.revealed).toEqual(new Set([ghost]));
    expect(at(states, 25).room).toEqual([0, 0]);
    expect(at(states, 25).revealed).toEqual(new Set([ghost]));
  });
});

describe('checkpoints', () => {
  const level = corridor('open', { 4: '.......H' }, { 4: '.*......' });

  it('AC-08: entering a room records its checkpoint', () => {
    const entered = step(level, createState(level), { hold: 'right' });
    expect(entered.checkpoint).toEqual(dungeonPart(entered, entered.checkpoint));
    expect(entered.checkpoint).toMatchObject({
      room: [1, 0],
      hero: { x: 1, y: 4, facing: 'right' },
      visited: new Set(['0,0', '1,0']),
    });
  });

  it('AC-08: the checkpoint keeps the state of the room entrance', () => {
    const states = run(level, createState(level), 13, hold('right'));
    expect(at(states, 13).shards).toEqual([placeId([1, 0], [2, 4])]);
    expect(at(states, 13).checkpoint).toBe(at(states, 1).checkpoint);
    expect(at(states, 13).checkpoint.shards).toEqual([]);
  });

  it('AC-08: resuming a dungeon restores its checkpoint exactly', () => {
    const { checkpoint } = step(level, createState(level), { hold: 'right' });
    const resumed = createState(level, checkpoint);
    expect(dungeonPart(resumed, checkpoint)).toEqual(checkpoint);
    expect(resumed).toMatchObject({ room: [1, 0], move: null, order: null, outcome: 'playing' });
    expect(resumed.checkpoint).toBe(checkpoint);
  });

  it('AC-08: a checkpoint guarantees 30 oil, and relights a lantern that was out', () => {
    const enter = (changes: Partial<LanternState>) => step(level, { ...createState(level), ...changes }, { hold: 'right' });
    const low = enter({ oil: 5 });
    expect(low.oil).toBe(5);
    expect(low.checkpoint).toMatchObject({ oil: 30, lantern: 'lit' });
    const veiled = enter({ oil: 5, lantern: 'veiled' });
    expect(veiled.checkpoint).toMatchObject({ oil: 30, lantern: 'veiled' });
    expect(enter({ oil: 64 }).checkpoint.oil).toBe(64);

    const empty = enter({ oil: 0, lantern: 'out' });
    expect(empty).toMatchObject({ oil: 0, lantern: 'out' });
    expect(empty.checkpoint).toMatchObject({ oil: 30, lantern: 'lit' });
    expect(step(level, empty, { backToEntrance: true })).toMatchObject({ oil: 30, lantern: 'lit' });
  });

  it('AC-08: lighting the great brazier completes the dungeon', () => {
    const great = single({ 4: '...HB...' });
    const complete = step(great, createState(great), { hold: 'right' });
    expect(complete).toMatchObject({ outcome: 'complete', order: null });
    expect(step(great, complete, { hold: 'left' })).toBe(complete);
    expect(step(great, { ...createState(great), lantern: 'veiled' }, { hold: 'right' }).outcome).toBe('playing');
  });
});

describe('determinism', () => {
  it('AC-09: two runs of the same dungeon with the same inputs give the same state at every step', () => {
    const level = dungeon(
      [
        {
          at: [0, 0],
          rows: {
            1: 'H.......',
            2: '..c.....',
            3: '....s...',
            4: '.o......',
            5: '......k.',
            6: '..#.....',
            7: '...s....',
          },
          doors: { right: 4 },
          patrols: [
            [
              [5, 3],
              [6, 3],
              [6, 4],
              [5, 4],
            ],
            [
              [4, 7],
              [5, 7],
            ],
          ],
        },
        { at: [1, 0], rows: { 6: '.S..*...' }, doors: { left: 4 } },
      ],
      [{ between: [[0, 0], [1, 0]], kind: 'locked' }],
    );
    const script = (index: number): Input => {
      switch (index) {
        case 1:
          return { goTo: [7, 5] };
        case 80:
          return { toggleLantern: true };
        case 120:
          return { hold: 'down' };
        case 150:
          return { hold: null, goTo: [8, 4] };
        case 200:
          return { toggleLantern: true, hold: 'right' };
        case 260:
          return { hold: null, goTo: [5, 6] };
        default:
          return {};
      }
    };
    const start = createState(level);
    const copy = structuredClone(start);
    const first = run(level, start, 400, script);
    const second = run(level, createState(level), 400, script);
    expect(second).toEqual(first);
    expect(start).toEqual(copy);
    expect(last(first)).not.toEqual(start);
  });
});

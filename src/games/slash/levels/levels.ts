import type { EnemyType, LevelSource } from '../logic/types';

type Spawn = [type: EnemyType, col: number, row: number];

function waves(...list: Spawn[][]): LevelSource['waves'] {
  return list.map((wave) => wave.map(([type, col, row]) => ({ type, at: [col, row] })));
}

const OPEN = [
  '............',
  '............',
  '............',
  '............',
  '............',
  '............',
  '.....H......',
  '............',
  '............',
  '............',
  '............',
  '............',
];

const FOUR_PILLARS = [
  '............',
  '............',
  '..#......#..',
  '............',
  '............',
  '............',
  '.....H......',
  '............',
  '............',
  '..#......#..',
  '............',
  '............',
];

const CROSS = [
  '............',
  '............',
  '............',
  '.....##.....',
  '............',
  '..#..H...#..',
  '..#......#..',
  '............',
  '.....##.....',
  '............',
  '............',
  '............',
];

const COLONNADE = [
  '............',
  '.#..#..#..#.',
  '............',
  '............',
  '.#..#..#..#.',
  '............',
  '.....H......',
  '.#..#..#..#.',
  '............',
  '............',
  '.#..#..#..#.',
  '............',
];

const WINGS = [
  '............',
  '............',
  '...##..##...',
  '............',
  '..#......#..',
  '..#......#..',
  '..#..H...#..',
  '..#......#..',
  '............',
  '...##..##...',
  '............',
  '............',
];

const CORNERS = [
  '............',
  '............',
  '..##....##..',
  '..#......#..',
  '............',
  '.....H......',
  '............',
  '............',
  '..#......#..',
  '..##....##..',
  '............',
  '............',
];

export const LEVELS: readonly LevelSource[] = [
  {
    id: 'first-strings',
    arena: OPEN,
    waves: waves(
      [['puppet', 5, 1]],
      [['puppet', 1, 6], ['puppet', 10, 6]],
      [['puppet', 2, 1], ['puppet', 9, 1], ['puppet', 5, 11]],
    ),
  },
  {
    id: 'in-a-row',
    arena: OPEN,
    waves: waves(
      [['puppet', 4, 0], ['puppet', 5, 0], ['puppet', 6, 0]],
      [['puppet', 0, 5], ['puppet', 0, 6], ['puppet', 0, 7]],
      [['puppet', 11, 4], ['puppet', 11, 5], ['puppet', 11, 6], ['puppet', 11, 7]],
      [['puppet', 3, 11], ['puppet', 4, 11], ['puppet', 5, 11], ['puppet', 6, 11], ['puppet', 7, 11]],
      [['puppet', 0, 0], ['puppet', 1, 0], ['puppet', 2, 0], ['puppet', 9, 11], ['puppet', 10, 11], ['puppet', 11, 11]],
    ),
  },
  {
    id: 'four-pillars',
    arena: FOUR_PILLARS,
    waves: waves(
      [['puppet', 4, 0], ['puppet', 5, 0], ['puppet', 6, 0]],
      [['puppet', 0, 5], ['puppet', 0, 6], ['puppet', 0, 7], ['puppet', 11, 6]],
      [['puppet', 4, 11], ['puppet', 5, 11], ['puppet', 6, 11], ['puppet', 11, 0], ['puppet', 0, 0]],
      [['puppet', 10, 4], ['puppet', 11, 5], ['puppet', 10, 6], ['puppet', 11, 7], ['puppet', 1, 1], ['puppet', 1, 10]],
      [['puppet', 4, 0], ['puppet', 5, 0], ['puppet', 6, 0], ['puppet', 7, 0], ['puppet', 0, 11]],
    ),
  },
  {
    id: 'crossroads',
    arena: CROSS,
    waves: waves(
      [['puppet', 0, 0], ['puppet', 1, 0], ['puppet', 10, 11], ['puppet', 11, 11]],
      [['puppet', 5, 0], ['puppet', 6, 0], ['puppet', 5, 11], ['puppet', 6, 11]],
      [['puppet', 0, 5], ['puppet', 0, 6], ['puppet', 11, 5], ['puppet', 11, 6], ['puppet', 4, 0], ['puppet', 7, 11]],
      [['puppet', 0, 0], ['puppet', 0, 1], ['puppet', 1, 0], ['puppet', 11, 11], ['puppet', 11, 10], ['puppet', 10, 11]],
      [['puppet', 5, 0], ['puppet', 6, 0], ['puppet', 0, 5], ['puppet', 11, 6]],
    ),
  },
  {
    id: 'colonnade',
    arena: COLONNADE,
    waves: waves(
      [['puppet', 2, 0], ['puppet', 3, 0], ['puppet', 8, 11], ['puppet', 9, 11]],
      [['puppet', 0, 2], ['puppet', 0, 3], ['puppet', 11, 8], ['puppet', 11, 9], ['puppet', 5, 0]],
      [['puppet', 5, 2], ['puppet', 6, 2], ['puppet', 5, 9], ['puppet', 6, 9], ['puppet', 0, 6], ['puppet', 11, 6]],
      [['puppet', 0, 0], ['puppet', 1, 0], ['puppet', 0, 1], ['puppet', 11, 11], ['puppet', 10, 11], ['puppet', 11, 10]],
      [['puppet', 2, 11], ['puppet', 3, 11], ['puppet', 8, 0], ['puppet', 9, 0]],
    ),
  },
  {
    id: 'raised-shields',
    arena: OPEN,
    waves: waves(
      [['shield', 5, 1], ['shield', 5, 11]],
      [['shield', 1, 6], ['shield', 10, 6], ['puppet', 5, 0], ['puppet', 6, 0], ['shield', 9, 8]],
      [['shield', 1, 1], ['shield', 0, 1], ['shield', 10, 1], ['puppet', 1, 10], ['puppet', 0, 11], ['puppet', 11, 0]],
      [['shield', 0, 5], ['shield', 11, 5], ['puppet', 0, 0], ['puppet', 11, 11], ['shield', 11, 0]],
    ),
  },
  {
    id: 'shield-wall',
    arena: FOUR_PILLARS,
    waves: waves(
      [['shield', 4, 1], ['shield', 3, 3], ['shield', 6, 1], ['puppet', 5, 0]],
      [['shield', 1, 6], ['shield', 10, 6], ['puppet', 0, 0], ['puppet', 11, 11], ['puppet', 0, 11]],
      [['shield', 4, 11], ['shield', 5, 11], ['shield', 0, 3], ['shield', 11, 3], ['puppet', 0, 10], ['puppet', 11, 0]],
      [['shield', 0, 0], ['shield', 11, 0], ['shield', 0, 11], ['puppet', 5, 0], ['puppet', 6, 11]],
    ),
  },
  {
    id: 'escort',
    arena: CROSS,
    waves: waves(
      [['shield', 1, 1], ['puppet', 9, 2], ['shield', 10, 10], ['puppet', 11, 11]],
      [['shield', 5, 0], ['shield', 6, 11], ['puppet', 0, 5], ['puppet', 11, 6], ['puppet', 6, 0]],
      [['shield', 0, 0], ['shield', 11, 0], ['shield', 0, 11], ['puppet', 1, 0], ['puppet', 10, 11], ['puppet', 11, 8]],
      [['shield', 5, 0], ['shield', 6, 11], ['shield', 0, 11], ['shield', 11, 0], ['puppet', 0, 5], ['puppet', 11, 6], ['shield', 0, 6]],
    ),
  },
  {
    id: 'turning-guard',
    arena: WINGS,
    waves: waves(
      [['shield', 5, 1], ['shield', 5, 10], ['puppet', 0, 6], ['puppet', 11, 6]],
      [['shield', 0, 0], ['shield', 11, 11], ['shield', 11, 6], ['puppet', 11, 0], ['puppet', 0, 11], ['puppet', 5, 0]],
      [['shield', 3, 0], ['shield', 8, 0], ['shield', 3, 11], ['shield', 8, 11], ['puppet', 0, 3], ['puppet', 11, 8]],
      [['shield', 0, 0], ['shield', 11, 11], ['shield', 0, 11], ['shield', 11, 0], ['puppet', 0, 6], ['puppet', 11, 5], ['puppet', 5, 0]],
    ),
  },
  {
    id: 'phalanx',
    arena: COLONNADE,
    waves: waves(
      [['shield', 3, 2], ['shield', 8, 2], ['puppet', 5, 0], ['puppet', 6, 0]],
      [['shield', 0, 0], ['shield', 4, 11], ['puppet', 5, 11]],
      [['shield', 3, 9], ['shield', 8, 9], ['puppet', 5, 0], ['puppet', 6, 11], ['shield', 8, 4]],
      [['shield', 2, 0], ['shield', 11, 1], ['shield', 9, 11], ['puppet', 0, 3], ['puppet', 11, 3], ['puppet', 0, 8], ['puppet', 11, 8], ['shield', 8, 8]],
      [['shield', 5, 0], ['shield', 6, 11], ['puppet', 11, 5], ['puppet', 0, 4]],
    ),
  },
  {
    id: 'first-throw',
    arena: OPEN,
    waves: waves(
      [['thrower', 5, 1], ['thrower', 5, 11]],
      [['thrower', 1, 6], ['puppet', 10, 6], ['puppet', 5, 0]],
      [['thrower', 0, 0], ['thrower', 11, 11], ['puppet', 11, 0], ['puppet', 0, 11]],
      [['thrower', 0, 6], ['thrower', 11, 5], ['puppet', 5, 0], ['puppet', 6, 11], ['puppet', 0, 0]],
      [['thrower', 0, 0], ['thrower', 11, 11], ['puppet', 11, 0], ['puppet', 0, 11], ['puppet', 5, 11]],
    ),
  },
  {
    id: 'crossfire',
    arena: FOUR_PILLARS,
    waves: waves(
      [['thrower', 0, 6], ['thrower', 11, 6], ['puppet', 5, 0], ['thrower', 0, 5]],
      [['thrower', 5, 0], ['thrower', 6, 11], ['puppet', 0, 0], ['puppet', 11, 11]],
      [['thrower', 0, 0], ['thrower', 11, 0], ['thrower', 0, 11], ['shield', 5, 11], ['puppet', 11, 11], ['puppet', 6, 0]],
      [['thrower', 0, 11], ['thrower', 11, 0], ['thrower', 0, 0], ['puppet', 5, 0], ['puppet', 6, 11], ['puppet', 11, 11], ['shield', 5, 1]],
    ),
  },
  {
    id: 'behind-cover',
    arena: CROSS,
    waves: waves(
      [['thrower', 5, 0], ['thrower', 6, 11], ['puppet', 0, 5], ['puppet', 11, 6]],
      [['thrower', 0, 0], ['thrower', 11, 11], ['shield', 11, 0], ['puppet', 0, 11], ['puppet', 5, 1]],
      [['thrower', 0, 6], ['thrower', 11, 5], ['shield', 5, 0], ['shield', 6, 11], ['puppet', 0, 0], ['puppet', 11, 11], ['puppet', 0, 11], ['puppet', 11, 0]],
      [['thrower', 5, 0], ['thrower', 6, 11], ['thrower', 0, 0], ['puppet', 11, 0], ['puppet', 0, 11]],
    ),
  },
  {
    id: 'gallery',
    arena: COLONNADE,
    waves: waves(
      [['thrower', 0, 0], ['thrower', 11, 11], ['puppet', 0, 11], ['puppet', 11, 0]],
      [['thrower', 5, 0], ['thrower', 6, 11], ['shield', 0, 6], ['puppet', 11, 6], ['puppet', 3, 2]],
      [['thrower', 0, 3], ['thrower', 11, 8], ['shield', 3, 9], ['shield', 8, 2], ['puppet', 0, 11], ['puppet', 11, 0]],
      [['thrower', 0, 6], ['thrower', 11, 5], ['puppet', 5, 0], ['puppet', 6, 11], ['puppet', 0, 0], ['puppet', 11, 11], ['shield', 5, 11]],
    ),
  },
  {
    id: 'barrage',
    arena: WINGS,
    waves: waves(
      [['thrower', 0, 0], ['thrower', 11, 0], ['puppet', 5, 11], ['puppet', 6, 11]],
      [['thrower', 0, 11], ['thrower', 11, 11], ['shield', 5, 0], ['puppet', 11, 6], ['shield', 3, 5]],
      [['thrower', 0, 3], ['thrower', 11, 8], ['thrower', 5, 0], ['shield', 0, 0], ['shield', 11, 4], ['puppet', 0, 11]],
      [['thrower', 3, 0], ['thrower', 8, 11], ['shield', 11, 3], ['shield', 0, 8], ['puppet', 8, 0], ['puppet', 3, 11], ['puppet', 0, 0], ['puppet', 11, 11]],
    ),
  },
  {
    id: 'colossus',
    arena: OPEN,
    waves: waves(
      [['colossus', 5, 1]],
      [['colossus', 1, 6], ['colossus', 10, 6]],
      [['colossus', 0, 0], ['colossus', 4, 10], ['shield', 11, 0], ['shield', 0, 11]],
      [['colossus', 5, 0], ['colossus', 5, 11], ['colossus', 0, 6], ['puppet', 11, 6]],
    ),
  },
  {
    id: 'full-cast',
    arena: FOUR_PILLARS,
    waves: waves(
      [['puppet', 0, 6], ['puppet', 11, 6]],
      [['colossus', 0, 0], ['shield', 11, 11], ['thrower', 11, 0], ['puppet', 0, 11]],
      [['colossus', 11, 6], ['shield', 0, 6], ['thrower', 5, 0], ['colossus', 5, 11], ['puppet', 0, 0], ['puppet', 11, 0]],
    ),
  },
  {
    id: 'giants-walk',
    arena: CORNERS,
    waves: waves(
      [['colossus', 5, 0], ['shield', 0, 5], ['shield', 11, 5], ['thrower', 3, 10]],
      [['colossus', 0, 0], ['colossus', 11, 11], ['thrower', 11, 0], ['puppet', 0, 11], ['puppet', 11, 6], ['colossus', 10, 9]],
      [['colossus', 5, 11], ['shield', 0, 0], ['thrower', 0, 11], ['puppet', 11, 0], ['puppet', 5, 0], ['puppet', 5, 10]],
    ),
  },
  {
    id: 'grand-guignol',
    arena: CROSS,
    waves: waves(
      [['colossus', 1, 1], ['colossus', 10, 10], ['puppet', 10, 1], ['puppet', 1, 10]],
      [['colossus', 5, 0], ['shield', 0, 5], ['shield', 11, 6], ['thrower', 6, 11], ['puppet', 0, 0]],
      [['colossus', 0, 0], ['colossus', 11, 11], ['shield', 11, 0], ['thrower', 0, 11], ['thrower', 5, 11], ['puppet', 6, 0]],
      [['colossus', 5, 11], ['colossus', 6, 0], ['shield', 0, 0], ['shield', 11, 11], ['thrower', 11, 0], ['thrower', 0, 11], ['puppet', 0, 6], ['puppet', 11, 5]],
      [['colossus', 0, 0], ['colossus', 11, 11], ['thrower', 11, 0], ['thrower', 0, 11], ['shield', 5, 0], ['shield', 6, 11]],
    ),
  },
  {
    id: 'final-curtain',
    arena: WINGS,
    waves: waves(
      [['colossus', 5, 0], ['shield', 0, 0], ['shield', 11, 0], ['puppet', 5, 11]],
      [['colossus', 0, 11], ['colossus', 11, 11], ['thrower', 0, 3], ['thrower', 11, 3], ['puppet', 5, 0]],
      [['colossus', 5, 11], ['shield', 0, 6], ['shield', 11, 6], ['thrower', 0, 0], ['thrower', 11, 0], ['puppet', 3, 11]],
      [['colossus', 0, 0], ['colossus', 11, 11], ['shield', 11, 0], ['thrower', 0, 11], ['puppet', 5, 0], ['puppet', 6, 11]],
      [['colossus', 0, 0], ['colossus', 11, 0], ['shield', 0, 11], ['shield', 11, 11], ['thrower', 5, 0], ['thrower', 6, 11], ['puppet', 0, 6], ['puppet', 11, 5]],
    ),
  },
];

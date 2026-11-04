import type { Level, LevelSource, Position, Tile } from './types';

const TILES: Record<string, Tile> = {
  '.': 'floor',
  '#': 'pillar',
  H: 'floor',
};

export function parseLevel(source: LevelSource): Level {
  const tiles: Tile[][] = [];
  let start: Position | undefined;
  for (const [row, line] of source.arena.entries()) {
    const tileRow: Tile[] = [];
    for (const [col, char] of [...line].entries()) {
      const tile = TILES[char];
      if (tile === undefined) {
        throw new Error(`Level ${source.id}: unknown character "${char}" at ${row},${col}`);
      }
      if (char === 'H') {
        start = { row, col };
      }
      tileRow.push(tile);
    }
    tiles.push(tileRow);
  }
  if (start === undefined) {
    throw new Error(`Level ${source.id}: no hero start`);
  }
  return {
    id: source.id,
    tiles,
    start,
    waves: source.waves.map((wave) => wave.map(({ type, at }) => ({ type, at: { col: at[0], row: at[1] } }))),
  };
}

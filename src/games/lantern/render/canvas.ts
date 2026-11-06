import { ROOM_SIZE } from '../logic/types';
import type { Cell } from '../logic/types';

const MAX_CELL_SIZE = 64;
// Band of the map and of the items in hand: under the room in portrait, at its right in landscape.
export const STRIP_SIZE = 72;
// The border of the room is drawn on a quarter of a cell.
export const BORDER = 0.25;
export const BOARD_CELLS = ROOM_SIZE - 2 + 2 * BORDER;

export interface LanternLayers {
  element: HTMLElement;
  board: HTMLElement;
  room: CanvasRenderingContext2D;
  scene: CanvasRenderingContext2D;
  darkness: CanvasRenderingContext2D;
  strip: CanvasRenderingContext2D;
  // CSS pixels of one cell.
  cellSize: number;
  landscape: boolean;
}

function createCanvas(parent: HTMLElement, className: string): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas');
  canvas.className = className;
  parent.append(canvas);
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('Lantern needs a 2D canvas.');
  }
  return context;
}

export function createLanternLayers(): LanternLayers {
  const element = document.createElement('div');
  element.className = 'lantern-stage';
  const board = document.createElement('div');
  board.className = 'lantern-board';
  element.append(board);
  const room = createCanvas(board, 'lantern-layer');
  const scene = createCanvas(board, 'lantern-layer');
  const darkness = createCanvas(board, 'lantern-layer');
  const strip = createCanvas(element, 'lantern-strip');
  return { element, board, room, scene, darkness, strip, cellSize: 0, landscape: false };
}

function sizeCanvas(context: CanvasRenderingContext2D, width: number, height: number): void {
  context.canvas.width = Math.round(width * window.devicePixelRatio);
  context.canvas.height = Math.round(height * window.devicePixelRatio);
  context.canvas.style.width = `${width}px`;
  context.canvas.style.height = `${height}px`;
}

// The room layers draw in cells of the room grid: cell (x, y) covers [x, x + 1] × [y, y + 1], and the board shows the
// inside of the room and a quarter of its border cells. The strip draws in CSS pixels.
export function fitLanternLayers(container: HTMLElement, layers: LanternLayers): void {
  const margin = parseFloat(getComputedStyle(container).getPropertyValue('--space-4'));
  const landscape = container.clientWidth > container.clientHeight;
  const width = container.clientWidth - 2 * margin - (landscape ? STRIP_SIZE : 0);
  const height = container.clientHeight - 2 * margin - (landscape ? 0 : STRIP_SIZE);
  const cellSize = Math.max(0, Math.min(MAX_CELL_SIZE, Math.floor(width / BOARD_CELLS), Math.floor(height / BOARD_CELLS)));
  const boardSize = cellSize * BOARD_CELLS;
  layers.cellSize = cellSize;
  layers.landscape = landscape;
  layers.element.classList.toggle('lantern-landscape', landscape);
  layers.board.style.width = `${boardSize}px`;
  layers.board.style.height = `${boardSize}px`;
  const scale = cellSize * window.devicePixelRatio;
  const offset = (BORDER - 1) * scale;
  for (const context of [layers.room, layers.scene, layers.darkness]) {
    sizeCanvas(context, boardSize, boardSize);
    context.setTransform(scale, 0, 0, scale, offset, offset);
  }
  sizeCanvas(layers.strip, landscape ? STRIP_SIZE : boardSize, landscape ? boardSize : STRIP_SIZE);
  layers.strip.setTransform(window.devicePixelRatio, 0, 0, window.devicePixelRatio, 0, 0);
}

// The cell of the room grid under a point given in client coordinates, kept inside the grid.
export function toCell(layers: LanternLayers, clientX: number, clientY: number): Cell | undefined {
  if (layers.cellSize === 0) {
    return undefined;
  }
  const box = layers.board.getBoundingClientRect();
  const clamp = (value: number) => Math.min(Math.max(Math.floor(value), 0), ROOM_SIZE - 1);
  return [clamp((clientX - box.left) / layers.cellSize + 1 - BORDER), clamp((clientY - box.top) / layers.cellSize + 1 - BORDER)];
}

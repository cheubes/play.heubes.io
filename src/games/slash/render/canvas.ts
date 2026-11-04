import { fitCellSize } from '../../shell/dom';
import { ARENA_SIZE, CELL_SIZE } from '../logic/types';

const MAX_CELL_SIZE = 48;

export interface ArenaLayers {
  element: HTMLElement;
  decor: CanvasRenderingContext2D;
  scene: CanvasRenderingContext2D;
  // Width of the curtains around the arena, in simulation units.
  curtain: number;
}

function createLayer(parent: HTMLElement): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas');
  canvas.className = 'slash-layer';
  parent.append(canvas);
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('Slash needs a 2D canvas.');
  }
  return context;
}

export function createArenaLayers(): ArenaLayers {
  const element = document.createElement('div');
  element.className = 'slash-stage';
  const decor = createLayer(element);
  const scene = createLayer(element);
  return { element, decor, scene, curtain: 0 };
}

// Every layer draws in simulation units, the arena starting at (0, 0): one cell is CELL_SIZE units, whatever its size
// on screen. The curtains lie in the margin that fitCellSize keeps around the arena, so that they never shrink it.
export function fitArenaLayers(container: HTMLElement, layers: ArenaLayers): void {
  const cellSize = fitCellSize(container, ARENA_SIZE, ARENA_SIZE, MAX_CELL_SIZE);
  const curtain = parseFloat(getComputedStyle(container).getPropertyValue('--space-3'));
  const size = cellSize * ARENA_SIZE + 2 * curtain;
  const pixelsPerUnit = (cellSize * window.devicePixelRatio) / CELL_SIZE;
  layers.curtain = cellSize > 0 ? (curtain * CELL_SIZE) / cellSize : 0;
  layers.element.style.width = `${size}px`;
  layers.element.style.height = `${size}px`;
  for (const context of [layers.decor, layers.scene]) {
    context.canvas.width = Math.round(size * window.devicePixelRatio);
    context.canvas.height = Math.round(size * window.devicePixelRatio);
    const offset = curtain * window.devicePixelRatio;
    context.setTransform(pixelsPerUnit, 0, 0, pixelsPerUnit, offset, offset);
  }
}

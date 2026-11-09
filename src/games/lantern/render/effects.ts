import { OFFSETS } from '../logic/types';
import type { Cell, Direction } from '../logic/types';
import { drawFlame, type Palette } from './draw';

const FLICKER = 0.04;
const LANTERN_DURATION = 200;
const BRAZIER_DURATION = 400;
const BRAZIER_WAVE = 2.5;
const CAPTURE_DURATION = 400;
const CAPTURE_DURATION_REDUCED = 300;
const SLIDE_DURATION = 300;
const BLINK_PERIOD = 500;
const VICTORY_DURATION = 800;

interface Timed {
  elapsed: number;
  duration: number;
}

interface LanternChange extends Timed {
  opening: boolean;
  // Cells the lantern lit before it was veiled, which close around the explorer.
  cells: readonly string[];
}

interface Burst extends Timed {
  cell: Cell;
}

interface Capture extends Timed {
  at: { x: number; y: number };
}

interface Victory extends Timed {
  cell: Cell;
}

export interface Effects {
  advance(elapsed: number): void;
  // Ends every effect in progress at once, when an input arrives.
  finish(): void;
  lantern(opening: boolean, cells: readonly string[]): void;
  brazier(cell: Cell): void;
  capture(at: { x: number; y: number }): void;
  slide(element: HTMLElement, direction: Direction): void;
  victory(cell: Cell): void;
  // How far the victory animation is, from 0 to 1, once it has started.
  ending(): number | undefined;
  // Share of the usual light reach, as the flame flickers.
  reach(): number;
  // The lantern being veiled or relit, and how open its light is, from 0 to 1.
  lanternLight(): { opening: boolean; cells: readonly string[]; openness: number } | undefined;
  blink(): boolean;
  // Bursts of flame and the capture veil, over the dark.
  drawOver(context: CanvasRenderingContext2D, palette: Palette): void;
}

function share(effect: Timed): number {
  return Math.min(1, effect.elapsed / effect.duration);
}

function easeOut(t: number): number {
  return 1 - (1 - t) ** 3;
}

export function createEffects(reducedMotion: boolean): Effects {
  let clock = 0;
  let lantern: LanternChange | undefined;
  let bursts: Burst[] = [];
  let capture: Capture | undefined;
  let slide: Animation | undefined;
  let victory: Victory | undefined;

  return {
    advance(elapsed) {
      clock += elapsed;
      if (lantern) {
        lantern.elapsed += elapsed;
        lantern = lantern.elapsed < lantern.duration ? lantern : undefined;
      }
      for (const burst of bursts) {
        burst.elapsed += elapsed;
      }
      bursts = bursts.filter((burst) => burst.elapsed < burst.duration);
      if (capture) {
        capture.elapsed += elapsed;
        capture = capture.elapsed < capture.duration ? capture : undefined;
      }
      if (victory) {
        victory.elapsed = Math.min(victory.duration, victory.elapsed + elapsed);
      }
    },
    finish() {
      lantern = undefined;
      bursts = [];
      capture = undefined;
      slide?.finish();
      slide = undefined;
      if (victory) {
        victory.elapsed = victory.duration;
      }
    },
    lantern(opening, cells) {
      if (!reducedMotion) {
        lantern = { opening, cells, elapsed: 0, duration: LANTERN_DURATION };
      }
    },
    brazier(cell) {
      if (!reducedMotion) {
        bursts.push({ cell, elapsed: 0, duration: BRAZIER_DURATION });
      }
    },
    capture(at) {
      capture = { at, elapsed: 0, duration: reducedMotion ? CAPTURE_DURATION_REDUCED : CAPTURE_DURATION };
    },
    slide(element, direction) {
      if (reducedMotion) {
        return;
      }
      slide?.finish();
      const [dx, dy] = OFFSETS[direction];
      const easing = getComputedStyle(element).getPropertyValue('--ease-in-out').trim() || 'ease-in-out';
      slide = element.animate([{ transform: `translate(${dx * 100}%, ${dy * 100}%)` }, { transform: 'none' }], {
        duration: SLIDE_DURATION,
        easing,
      });
    },
    victory(cell) {
      victory = { cell, elapsed: 0, duration: VICTORY_DURATION };
    },
    ending() {
      return victory && share(victory);
    },
    reach() {
      return reducedMotion ? 1 : 1 + FLICKER * (0.6 * Math.sin(clock / 90) + 0.4 * Math.sin(clock / 37 + 1.3));
    },
    lanternLight() {
      if (!lantern) {
        return undefined;
      }
      const t = easeOut(share(lantern));
      return { opening: lantern.opening, cells: lantern.cells, openness: lantern.opening ? t : 1 - t };
    },
    blink() {
      return Math.floor(clock / BLINK_PERIOD) % 2 === 1;
    },
    drawOver(context, palette) {
      for (const burst of bursts) {
        const t = share(burst);
        const cx = burst.cell[0] + 0.5;
        const cy = burst.cell[1] + 0.5;
        context.save();
        context.globalAlpha = 1 - t;
        context.strokeStyle = palette.flame;
        context.lineWidth = 0.12;
        context.beginPath();
        context.arc(cx, cy, 0.4 + easeOut(t) * BRAZIER_WAVE, 0, 2 * Math.PI);
        context.stroke();
        drawFlame(context, cx, cy - 0.05, 0.26 * (1 + 0.8 * (1 - t)), palette.flame);
        context.restore();
      }
      if (victory) {
        const t = easeOut(share(victory));
        drawFlame(context, victory.cell[0] + 0.5, victory.cell[1] + 0.45, 0.4 * (1 + 1.2 * t), palette.flame);
      }
      if (capture) {
        // The dark closes on the place of the capture; in reduced motion, it covers everything at once.
        const radius = reducedMotion ? 0 : 12 * (1 - easeOut(share(capture)));
        context.save();
        context.fillStyle = palette.dark;
        context.beginPath();
        context.rect(0, 0, 10, 10);
        if (radius > 0) {
          context.arc(capture.at.x + 0.5, capture.at.y + 0.5, radius, 0, 2 * Math.PI, true);
        }
        context.fill('evenodd');
        context.restore();
      }
    },
  };
}

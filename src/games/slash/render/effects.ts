import { CELL_SIZE, ENEMY_RADIUS, HERO_RADIUS } from '../logic/types';
import type { Enemy, Vector } from '../logic/types';
import { drawPuppet, type Palette } from './draw';

const TRAIL_DURATION = 200;
const CUT_DURATION = 250;
const COLLAPSE_DURATION = 300;
const BLOCK_DURATION = 200;
const ARRIVAL_DURATION = 300;
const VICTORY_DURATION = 500;
const DEFEAT_DURATION = 400;
const ARRIVAL_HEIGHT = 2 * CELL_SIZE;
const SPARK_RAYS = 8;

interface Timed {
  elapsed: number;
  duration: number;
}

interface Segment extends Timed {
  from: Vector;
  to: Vector;
}

interface Spark extends Timed {
  at: Vector;
}

interface Collapse extends Timed {
  enemy: Enemy;
}

interface Block extends Timed {
  at: Vector;
  shieldId: number;
}

interface Arrival extends Timed {
  ids: readonly number[];
}

interface Ending extends Timed {
  outcome: 'won' | 'lost';
}

export interface Effects {
  trail(from: Vector, to: Vector): void;
  cut(at: Vector): void;
  collapse(enemy: Enemy): void;
  block(at: Vector, shieldId: number): void;
  arrive(ids: readonly number[]): void;
  end(outcome: 'won' | 'lost'): void;
  advance(elapsed: number): void;
  finish(): void;
  // Height above its position at which a puppet of a new wave is drawn, in simulation units.
  lift(id: number): number;
  // In reduced motion, a shield that stops a dash is outlined more thickly instead of throwing sparks.
  glowing(id: number): boolean;
  // The end animation of the level and its progress, from 0 to 1, until then undefined.
  ending(): { outcome: 'won' | 'lost'; progress: number } | undefined;
  // The trail and the collapsing puppets lie under the puppets; the sparks fly over everything.
  drawUnder(context: CanvasRenderingContext2D, palette: Palette): void;
  drawOver(context: CanvasRenderingContext2D, palette: Palette): void;
}

function progress(effect: Timed): number {
  return Math.min(1, effect.elapsed / effect.duration);
}

function easeOut(t: number): number {
  return 1 - (1 - t) ** 3;
}

function drawRays(context: CanvasRenderingContext2D, at: Vector, t: number, angles: readonly number[], length: number): void {
  context.beginPath();
  for (const angle of angles) {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const inner = length * 0.3 + length * 0.5 * t;
    const outer = length * 0.6 + length * 0.6 * t;
    context.moveTo(at.x + cos * inner, at.y + sin * inner);
    context.lineTo(at.x + cos * outer, at.y + sin * outer);
  }
  context.stroke();
}

export function createEffects(reducedMotion: boolean): Effects {
  let segments: Segment[] = [];
  let cuts: Spark[] = [];
  let collapses: Collapse[] = [];
  let blocks: Block[] = [];
  let arrivals: Arrival[] = [];
  let ending: Ending | undefined;

  return {
    trail(from, to) {
      if (!reducedMotion) {
        segments.push({ elapsed: 0, duration: TRAIL_DURATION, from, to });
      }
    },
    cut(at) {
      if (!reducedMotion) {
        cuts.push({ elapsed: 0, duration: CUT_DURATION, at });
      }
    },
    collapse(enemy) {
      if (!reducedMotion) {
        collapses.push({ elapsed: 0, duration: COLLAPSE_DURATION, enemy });
      }
    },
    block(at, shieldId) {
      blocks.push({ elapsed: 0, duration: BLOCK_DURATION, at, shieldId });
    },
    arrive(ids) {
      if (!reducedMotion) {
        arrivals.push({ elapsed: 0, duration: ARRIVAL_DURATION, ids });
      }
    },
    end(outcome) {
      ending = { elapsed: 0, duration: outcome === 'won' ? VICTORY_DURATION : DEFEAT_DURATION, outcome };
    },
    advance(elapsed) {
      const live = <T extends Timed>(effects: T[]): T[] => {
        for (const effect of effects) {
          effect.elapsed += elapsed;
        }
        return effects.filter((effect) => effect.elapsed < effect.duration);
      };
      segments = live(segments);
      cuts = live(cuts);
      collapses = live(collapses);
      blocks = live(blocks);
      arrivals = live(arrivals);
      if (ending) {
        ending.elapsed += elapsed;
      }
    },
    finish() {
      segments = [];
      cuts = [];
      collapses = [];
      blocks = [];
      arrivals = [];
      if (ending) {
        ending.elapsed = ending.duration;
      }
    },
    lift(id) {
      const arrival = arrivals.find((candidate) => candidate.ids.includes(id));
      return arrival ? (1 - easeOut(progress(arrival))) * ARRIVAL_HEIGHT : 0;
    },
    glowing(id) {
      return reducedMotion && blocks.some((block) => block.shieldId === id);
    },
    ending() {
      return ending && { outcome: ending.outcome, progress: progress(ending) };
    },
    drawUnder(context, palette) {
      context.strokeStyle = palette.hero;
      for (const segment of segments) {
        const t = progress(segment);
        context.globalAlpha = 0.6 * (1 - t);
        context.lineWidth = HERO_RADIUS * (1.1 - 0.6 * t);
        context.beginPath();
        context.moveTo(segment.from.x, segment.from.y);
        context.lineTo(segment.to.x, segment.to.y);
        context.stroke();
      }
      for (const { enemy, ...timed } of collapses) {
        const t = progress(timed);
        const radius = ENEMY_RADIUS[enemy.type];
        context.save();
        context.globalAlpha = 1 - t;
        context.translate(enemy.x, enemy.y + radius * 0.8);
        context.scale(1 + 0.3 * t, 1 - 0.7 * easeOut(t));
        context.translate(-enemy.x, -enemy.y - radius * 0.8);
        drawPuppet(context, palette, enemy, false);
        context.restore();
      }
      context.globalAlpha = 1;
    },
    drawOver(context, palette) {
      context.lineCap = 'round';
      const angles = Array.from({ length: SPARK_RAYS }, (_, index) => (index * Math.PI * 2) / SPARK_RAYS);
      for (const cut of cuts) {
        const t = progress(cut);
        context.globalAlpha = 1 - t;
        context.strokeStyle = palette.hero;
        context.lineWidth = 12;
        drawRays(context, cut.at, t, angles, 90);
        // The cut string falls from the cut point.
        context.strokeStyle = palette.string;
        context.lineWidth = 5;
        context.beginPath();
        context.moveTo(cut.at.x + 20 * t, cut.at.y - 140 + 160 * t * t);
        context.lineTo(cut.at.x + 30 * t, cut.at.y - 20 + 160 * t * t);
        context.stroke();
      }
      if (!reducedMotion) {
        for (const block of blocks) {
          const t = progress(block);
          context.globalAlpha = 1 - t;
          context.strokeStyle = palette.string;
          context.lineWidth = 10;
          drawRays(context, block.at, t, angles, 70);
          context.strokeStyle = palette.shield;
          drawRays(context, block.at, t, angles.map((angle) => angle + Math.PI / SPARK_RAYS), 110);
        }
      }
      context.globalAlpha = 1;
      context.lineCap = 'butt';
    },
  };
}

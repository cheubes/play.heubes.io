import { cellCenter, moveAlong, pointOnSegment, solidContact, vectorFromAngle } from '../logic/geometry';
import {
  ARENA_SIZE,
  CELL_SIZE,
  ENEMY_RADIUS,
  HERO_RADIUS,
  PROJECTILE_RADIUS,
  STRIKE_REACH,
  STRIKE_SECTOR,
  WINDUP_TICKS,
} from '../logic/types';
import type { Enemy, Level, Position, Vector } from '../logic/types';
import type { Effects } from './effects';

const PALETTE_PROPERTIES = {
  floor: '--slash-floor',
  plank: '--slash-plank',
  pillar: '--slash-pillar',
  curtain: '--slash-curtain',
  hero: '--slash-hero',
  string: '--slash-string',
  puppet: '--slash-puppet',
  shield: '--slash-shield',
  thrower: '--slash-thrower',
  colossus: '--slash-colossus',
  danger: '--slash-danger',
  gauge: '--slash-gauge',
} as const;

export type Palette = Record<keyof typeof PALETTE_PROPERTIES, string>;

export interface SceneEnemy extends Enemy {
  // Height above its position while it comes down on its strings, in simulation units.
  lift: number;
  glowing: boolean;
}

export interface SceneFrame {
  hero: { x: number; y: number; facing: number; opacity: number };
  enemies: SceneEnemy[];
  projectiles: Vector[];
  // Cells of the wave about to arrive, and how far its marks are in their pulse, from 0 to 1.
  marks: Position[];
  pulse: number;
  // Light added over the whole stage at the victory, from 0 to 1.
  light: number;
  // Where the dash being aimed would end, and the shield that would stop it.
  aim: { end: Vector; shield: Vector | null } | null;
  // Share of the slow motion gauge left, while it shows.
  gauge: number | null;
  // Simulation units of one CSS pixel.
  pixel: number;
}

const ARENA_EXTENT = CELL_SIZE * ARENA_SIZE;
const PLANK_HEIGHT = CELL_SIZE / 3;
const OUTLINE = 10;
const SHIELD_ARC = 120;
const HATCH_SPACING = 36;
const ARENA_DIAGONAL = Math.ceil(Math.SQRT2 * ARENA_EXTENT);

export function readPalette(element: HTMLElement): Palette {
  const style = getComputedStyle(element);
  const entries = Object.entries(PALETTE_PROPERTIES).map(([name, property]) => [name, style.getPropertyValue(property).trim()]);
  return Object.fromEntries(entries) as Palette;
}

function radians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

function clear(context: CanvasRenderingContext2D): void {
  context.save();
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, context.canvas.width, context.canvas.height);
  context.restore();
}

// Side drapes shaded towards their outer edge, and a pleated valance along the top. As they open, they draw back
// towards the outside and uncover the stage floor under them.
function drawCurtains(context: CanvasRenderingContext2D, palette: Palette, curtain: number, opening: number): void {
  const outer = ARENA_EXTENT + curtain;
  const open = curtain * 0.7 * opening;
  context.fillStyle = palette.floor;
  context.fillRect(-curtain, -curtain, ARENA_EXTENT + 2 * curtain, ARENA_EXTENT + 2 * curtain);
  context.save();
  context.beginPath();
  context.rect(-curtain, -curtain, ARENA_EXTENT + 2 * curtain, ARENA_EXTENT + 2 * curtain);
  context.rect(-open, -open, ARENA_EXTENT + 2 * open, ARENA_EXTENT + 2 * open);
  context.clip('evenodd');
  context.fillStyle = palette.curtain;
  context.fillRect(-curtain, -curtain, ARENA_EXTENT + 2 * curtain, ARENA_EXTENT + 2 * curtain);
  for (const [from, to] of [
    [-curtain, 0],
    [outer, ARENA_EXTENT],
  ] as const) {
    const shade = context.createLinearGradient(from, 0, to, 0);
    shade.addColorStop(0, 'rgba(0, 0, 0, 0.5)');
    shade.addColorStop(1, 'rgba(0, 0, 0, 0)');
    context.fillStyle = shade;
    context.fillRect(Math.min(from, to), -curtain, curtain, ARENA_EXTENT + 2 * curtain);
  }
  context.fillStyle = 'rgba(0, 0, 0, 0.3)';
  for (let x = 0; x < ARENA_EXTENT; x += CELL_SIZE / 2) {
    context.fillRect(x, -curtain, CELL_SIZE / 8, curtain);
  }
  context.restore();
}

function drawFloor(context: CanvasRenderingContext2D, palette: Palette): void {
  context.fillStyle = palette.floor;
  context.fillRect(0, 0, ARENA_EXTENT, ARENA_EXTENT);
  context.fillStyle = palette.plank;
  for (let row = 0; row * PLANK_HEIGHT < ARENA_EXTENT; row++) {
    const y = row * PLANK_HEIGHT;
    context.fillRect(0, y + PLANK_HEIGHT - 8, ARENA_EXTENT, 8);
    for (let x = (row % 3) * CELL_SIZE * 0.6; x < ARENA_EXTENT; x += CELL_SIZE * 1.8) {
      context.fillRect(x, y, 8, PLANK_HEIGHT);
    }
  }
}

// A painted flat: a lit top edge when nothing stands above it, and a faint diamond painted on its face.
function drawPillar(context: CanvasRenderingContext2D, palette: Palette, level: Level, row: number, col: number): void {
  const x = col * CELL_SIZE;
  const y = row * CELL_SIZE;
  const half = CELL_SIZE / 2;
  context.fillStyle = palette.pillar;
  context.fillRect(x, y, CELL_SIZE, CELL_SIZE);
  if (level.tiles[row - 1]?.[col] !== 'pillar') {
    context.fillStyle = 'rgba(255, 255, 255, 0.35)';
    context.fillRect(x, y, CELL_SIZE, 20);
  }
  context.strokeStyle = palette.floor;
  context.globalAlpha = 0.25;
  context.lineWidth = 10;
  context.beginPath();
  context.moveTo(x + half, y + 50);
  context.lineTo(x + CELL_SIZE - 50, y + half + 10);
  context.lineTo(x + half, y + CELL_SIZE - 30);
  context.lineTo(x + 50, y + half + 10);
  context.closePath();
  context.stroke();
  context.globalAlpha = 1;
}

export function drawDecor(context: CanvasRenderingContext2D, level: Level, palette: Palette, curtain: number, opening = 0): void {
  clear(context);
  drawCurtains(context, palette, curtain, opening);
  drawFloor(context, palette);
  for (const [row, line] of level.tiles.entries()) {
    for (const [col, tile] of line.entries()) {
      if (tile === 'pillar') {
        drawPillar(context, palette, level, row, col);
      }
    }
  }
  context.strokeStyle = palette.pillar;
  context.lineWidth = 12;
  context.strokeRect(-6, -6, ARENA_EXTENT + 12, ARENA_EXTENT + 12);
}

function drawMarks(context: CanvasRenderingContext2D, palette: Palette, marks: readonly Position[], pulse: number): void {
  const arm = CELL_SIZE / 5;
  context.strokeStyle = palette.string;
  context.lineWidth = 14;
  context.lineCap = 'round';
  context.globalAlpha = 0.45 + 0.55 * (0.5 + 0.5 * Math.cos(pulse * Math.PI * 2));
  for (const mark of marks) {
    const { x, y } = cellCenter(mark);
    context.beginPath();
    context.moveTo(x - arm, y - arm);
    context.lineTo(x + arm, y + arm);
    context.moveTo(x + arm, y - arm);
    context.lineTo(x - arm, y + arm);
    context.stroke();
  }
  context.globalAlpha = 1;
  context.lineCap = 'butt';
}

function traceSector(context: CanvasRenderingContext2D, enemy: Enemy, facing: number, reach: number, sector: number): void {
  context.beginPath();
  context.moveTo(enemy.x, enemy.y);
  context.arc(enemy.x, enemy.y, reach, radians(facing - sector / 2), radians(facing + sector / 2));
  context.closePath();
}

// The strike zone fills from its base outwards until the strike, over hatches that show its whole extent.
function drawStrikeZone(context: CanvasRenderingContext2D, palette: Palette, enemy: Enemy): void {
  if (enemy.windup === null || enemy.type === 'thrower') {
    return;
  }
  const reach = STRIKE_REACH[enemy.type];
  const sector = STRIKE_SECTOR[enemy.type];
  const { facing, remaining } = enemy.windup;
  const progress = 1 - remaining / WINDUP_TICKS[enemy.type];
  context.save();
  traceSector(context, enemy, facing, reach, sector);
  context.clip();
  context.strokeStyle = palette.danger;
  context.globalAlpha = 0.6;
  context.lineWidth = 8;
  context.beginPath();
  for (let offset = -2 * reach; offset < 2 * reach; offset += HATCH_SPACING) {
    context.moveTo(enemy.x + offset - reach, enemy.y - reach);
    context.lineTo(enemy.x + offset + reach, enemy.y + reach);
  }
  context.stroke();
  context.globalAlpha = 0.45;
  context.fillStyle = palette.danger;
  traceSector(context, enemy, facing, reach * progress, sector);
  context.fill();
  context.restore();
  context.strokeStyle = palette.danger;
  context.lineWidth = 24;
  context.lineJoin = 'round';
  traceSector(context, enemy, facing, reach, sector);
  context.stroke();
}

function drawThrowLine(context: CanvasRenderingContext2D, palette: Palette, level: Level, enemy: Enemy): void {
  if (enemy.windup === null || enemy.type !== 'thrower') {
    return;
  }
  const end = moveAlong(enemy, vectorFromAngle(enemy.windup.facing), ARENA_DIAGONAL);
  const stop = pointOnSegment(enemy, end, solidContact(level, enemy, end, PROJECTILE_RADIUS) ?? 1);
  context.strokeStyle = palette.danger;
  context.lineWidth = 20;
  context.setLineDash([48, 32]);
  context.beginPath();
  context.moveTo(enemy.x, enemy.y);
  context.lineTo(stop.x, stop.y);
  context.stroke();
  context.setLineDash([]);
}

function fillCircle(context: CanvasRenderingContext2D, x: number, y: number, radius: number): void {
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fill();
  context.stroke();
}

// Seen from the flies: a round body, a smaller head towards the top of the screen, and strings going up from the head.
export function drawPuppet(context: CanvasRenderingContext2D, palette: Palette, enemy: Enemy, strung = true, glowing = false): void {
  const radius = ENEMY_RADIUS[enemy.type];
  const color = palette[enemy.type];
  const headRadius = radius * 0.45;
  const headY = enemy.y - radius * 0.7;
  const aim = enemy.windup?.facing ?? enemy.facing;
  context.lineWidth = OUTLINE;
  context.strokeStyle = palette.floor;
  if (enemy.type === 'thrower') {
    const hand = moveAlong(enemy, vectorFromAngle(aim), radius * 1.9);
    context.lineCap = 'round';
    context.lineWidth = 54;
    context.beginPath();
    context.moveTo(enemy.x, enemy.y);
    context.lineTo(hand.x, hand.y);
    context.stroke();
    context.strokeStyle = color;
    context.lineWidth = 34;
    context.stroke();
    context.lineCap = 'butt';
    context.lineWidth = OUTLINE;
    context.strokeStyle = palette.floor;
  }
  context.fillStyle = color;
  fillCircle(context, enemy.x, enemy.y, radius * 0.8);
  fillCircle(context, enemy.x, headY, headRadius);
  if (enemy.type === 'shield') {
    const from = radians(enemy.facing - SHIELD_ARC / 2);
    const to = radians(enemy.facing + SHIELD_ARC / 2);
    context.lineCap = 'round';
    context.strokeStyle = palette.string;
    context.lineWidth = glowing ? 84 : 54;
    context.beginPath();
    context.arc(enemy.x, enemy.y, radius * 0.95, from, to);
    context.stroke();
    context.strokeStyle = palette.shield;
    context.lineWidth = 34;
    context.stroke();
    context.lineCap = 'butt';
  }
  if (!strung) {
    return;
  }
  const strings = enemy.type === 'colossus' ? [-headRadius * 0.5, headRadius * 0.5].slice(0, enemy.health) : [0];
  context.strokeStyle = palette.string;
  context.fillStyle = palette.string;
  context.lineWidth = 5;
  for (const offset of strings) {
    const top = headY - headRadius;
    context.beginPath();
    context.moveTo(enemy.x + offset, top);
    context.lineTo(enemy.x + offset, top - radius * 0.8);
    context.stroke();
    context.beginPath();
    context.arc(enemy.x + offset, top, 12, 0, Math.PI * 2);
    context.fill();
  }
}

function drawProjectile(context: CanvasRenderingContext2D, palette: Palette, projectile: Vector): void {
  context.fillStyle = palette.danger;
  context.strokeStyle = palette.string;
  context.lineWidth = 10;
  fillCircle(context, projectile.x, projectile.y, PROJECTILE_RADIUS);
}

// An elongated diamond pointing in the direction of the last dash, in a halo.
function drawHero(context: CanvasRenderingContext2D, palette: Palette, hero: SceneFrame['hero']): void {
  const halo = context.createRadialGradient(hero.x, hero.y, 0, hero.x, hero.y, HERO_RADIUS * 2.5);
  halo.addColorStop(0, palette.hero);
  halo.addColorStop(1, 'transparent');
  context.globalAlpha = 0.35 * hero.opacity;
  context.fillStyle = halo;
  context.fillRect(hero.x - HERO_RADIUS * 2.5, hero.y - HERO_RADIUS * 2.5, HERO_RADIUS * 5, HERO_RADIUS * 5);
  context.globalAlpha = hero.opacity;
  context.save();
  context.translate(hero.x, hero.y);
  context.rotate(radians(hero.facing));
  context.beginPath();
  context.moveTo(HERO_RADIUS * 1.3, 0);
  context.lineTo(0, HERO_RADIUS * 0.55);
  context.lineTo(-HERO_RADIUS * 1.1, 0);
  context.lineTo(0, -HERO_RADIUS * 0.55);
  context.closePath();
  context.fillStyle = palette.hero;
  context.strokeStyle = palette.floor;
  context.lineWidth = OUTLINE;
  context.stroke();
  context.fill();
  context.restore();
  context.globalAlpha = 1;
}

// A dotted line to the end of the dash, ended by a small circle, or by a cross on the shield that would stop it.
function drawAim(context: CanvasRenderingContext2D, palette: Palette, hero: Vector, aim: NonNullable<SceneFrame['aim']>): void {
  const end = aim.shield ?? aim.end;
  context.strokeStyle = palette.hero;
  context.lineWidth = 14;
  context.lineCap = 'round';
  context.setLineDash([2, 40]);
  context.beginPath();
  context.moveTo(hero.x, hero.y);
  context.lineTo(end.x, end.y);
  context.stroke();
  context.setLineDash([]);
  context.lineWidth = 16;
  context.beginPath();
  if (aim.shield) {
    const arm = 44;
    context.moveTo(end.x - arm, end.y - arm);
    context.lineTo(end.x + arm, end.y + arm);
    context.moveTo(end.x + arm, end.y - arm);
    context.lineTo(end.x - arm, end.y + arm);
  } else {
    context.arc(end.x, end.y, 30, 0, Math.PI * 2);
  }
  context.stroke();
  context.lineCap = 'butt';
}

// An arc around the hero that empties clockwise from the top.
function drawGauge(context: CanvasRenderingContext2D, palette: Palette, hero: Vector, share: number, pixel: number): void {
  const top = -Math.PI / 2;
  context.strokeStyle = palette.gauge;
  context.lineWidth = 3 * pixel;
  context.beginPath();
  context.arc(hero.x, hero.y, HERO_RADIUS * 1.8, top + (1 - share) * Math.PI * 2, top + Math.PI * 2);
  context.stroke();
}

export function drawScene(
  context: CanvasRenderingContext2D,
  level: Level,
  frame: SceneFrame,
  palette: Palette,
  effects: Pick<Effects, 'drawUnder' | 'drawOver'>,
): void {
  clear(context);
  drawMarks(context, palette, frame.marks, frame.pulse);
  for (const enemy of frame.enemies) {
    drawStrikeZone(context, palette, enemy);
    drawThrowLine(context, palette, level, enemy);
  }
  effects.drawUnder(context, palette);
  for (const enemy of [...frame.enemies].sort((first, second) => first.y - second.y)) {
    drawPuppet(context, palette, { ...enemy, y: enemy.y - enemy.lift }, true, enemy.glowing);
  }
  for (const projectile of frame.projectiles) {
    drawProjectile(context, palette, projectile);
  }
  if (frame.aim) {
    drawAim(context, palette, frame.hero, frame.aim);
  }
  drawHero(context, palette, frame.hero);
  if (frame.gauge !== null) {
    drawGauge(context, palette, frame.hero, frame.gauge, frame.pixel);
  }
  effects.drawOver(context, palette);
  if (frame.light > 0) {
    context.globalCompositeOperation = 'lighter';
    context.globalAlpha = 0.18 * frame.light;
    context.fillStyle = palette.hero;
    context.fillRect(0, 0, ARENA_EXTENT, ARENA_EXTENT);
    context.globalAlpha = 1;
    context.globalCompositeOperation = 'source-over';
  }
}

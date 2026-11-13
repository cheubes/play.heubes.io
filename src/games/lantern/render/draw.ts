import { placeId, positionKey, roomOf, tileAt } from '../logic/level-parser';
import { hasCrate, isDoorOpen, sameCell } from '../logic/pathing';
import { ROOM_SIZE } from '../logic/types';
import type { Cell, Direction, DoorLink, Item, LanternState, Level, LightLevel } from '../logic/types';

const PALETTE_PROPERTIES = {
  floor: '--lantern-floor',
  dark: '--lantern-dark',
  wall: '--lantern-wall',
  memory: '--lantern-memory',
  flame: '--lantern-flame',
  brass: '--lantern-brass',
  crate: '--lantern-crate',
  plate: '--lantern-plate',
  hero: '--lantern-hero',
  eyes: '--lantern-eyes',
  shard: '--lantern-shard',
  rune: '--lantern-rune',
} as const;

export type Palette = Record<keyof typeof PALETTE_PROPERTIES, string>;

// Positions in cells of the room grid, interpolated between two cells while moving.
export interface SceneShadow {
  x: number;
  y: number;
  dense: boolean;
  chasing: boolean;
}

export interface SceneFrame {
  hero: { x: number; y: number; facing: Direction };
  shadows: SceneShadow[];
  light: ReadonlyMap<string, LightLevel>;
  // How open the dark is around each cell, from 0 to 1: the lit cells, and those of a lantern being veiled.
  openings: ReadonlyMap<string, number>;
  // Share of the usual light reach, as the flame flickers.
  reach: number;
  // Where the path being followed ends.
  target: Cell | null;
  // The lantern low on oil blinks: true while its flame is hidden.
  blink: boolean;
  reducedMotion: boolean;
}

// In the light, things are painted; in the dark, only their outline is remembered.
type Look = 'lit' | 'memory';

const LAST = ROOM_SIZE - 1;
const LINE = 0.04;
const LIGHT_REACH = 0.8;
const FACING: Record<Direction, readonly [number, number]> = { up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] };

export function readPalette(element: HTMLElement): Palette {
  const style = getComputedStyle(element);
  const entries = Object.entries(PALETTE_PROPERTIES).map(([name, property]) => [name, style.getPropertyValue(property).trim()]);
  return Object.fromEntries(entries) as Palette;
}

function clear(context: CanvasRenderingContext2D): void {
  context.save();
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, context.canvas.width, context.canvas.height);
  context.restore();
}

function isBorder([x, y]: Cell): boolean {
  return x === 0 || y === 0 || x === LAST || y === LAST;
}

function circle(context: CanvasRenderingContext2D, x: number, y: number, radius: number): void {
  context.beginPath();
  context.arc(x, y, radius, 0, 2 * Math.PI);
}

function polygon(context: CanvasRenderingContext2D, points: readonly (readonly [number, number])[]): void {
  context.beginPath();
  for (const [index, [x, y]] of points.entries()) {
    if (index === 0) {
      context.moveTo(x, y);
    } else {
      context.lineTo(x, y);
    }
  }
  context.closePath();
}

export function drawFlame(context: CanvasRenderingContext2D, x: number, y: number, size: number, color: string): void {
  flame(context, x, y, size);
  context.fillStyle = color;
  context.fill();
}

function flame(context: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  context.beginPath();
  context.moveTo(x, y - size);
  context.bezierCurveTo(x + size * 0.7, y - size * 0.2, x + size * 0.6, y + size * 0.6, x, y + size * 0.6);
  context.bezierCurveTo(x - size * 0.6, y + size * 0.6, x - size * 0.7, y - size * 0.2, x, y - size);
}

function outline(context: CanvasRenderingContext2D, color: string, alpha = 1): void {
  context.save();
  context.globalAlpha = alpha;
  context.strokeStyle = color;
  context.lineWidth = LINE;
  context.stroke();
  context.restore();
}

function drawFloor(context: CanvasRenderingContext2D, [x, y]: Cell, palette: Palette, look: Look): void {
  if (look === 'memory') {
    context.beginPath();
    context.rect(x + 0.08, y + 0.08, 0.84, 0.84);
    outline(context, palette.memory, 0.2);
    return;
  }
  context.fillStyle = palette.floor;
  context.fillRect(x, y, 1, 1);
  context.beginPath();
  context.rect(x + LINE / 2, y + LINE / 2, 1 - LINE, 1 - LINE);
  context.moveTo(x, y + 0.5);
  context.lineTo(x + 1, y + 0.5);
  outline(context, palette.dark, 0.6);
}

function drawWall(context: CanvasRenderingContext2D, [x, y]: Cell, palette: Palette, look: Look): void {
  if (look === 'memory') {
    context.save();
    context.globalAlpha = 0.3;
    context.fillStyle = palette.memory;
    context.fillRect(x + 0.06, y + 0.06, 0.88, 0.88);
    context.restore();
    context.beginPath();
    context.rect(x + 0.06, y + 0.06, 0.88, 0.88);
    outline(context, palette.memory);
    return;
  }
  context.fillStyle = palette.wall;
  context.fillRect(x, y, 1, 1);
  context.beginPath();
  context.moveTo(x + 0.04, y + 0.96);
  context.lineTo(x + 0.04, y + 0.04);
  context.lineTo(x + 0.96, y + 0.04);
  outline(context, palette.eyes, 0.45);
  context.beginPath();
  context.moveTo(x + 0.96, y + 0.04);
  context.lineTo(x + 0.96, y + 0.96);
  context.lineTo(x + 0.04, y + 0.96);
  outline(context, palette.dark, 0.5);
}

function drawRunes(context: CanvasRenderingContext2D, [x, y]: Cell, palette: Palette): void {
  context.save();
  context.strokeStyle = palette.rune;
  context.lineWidth = 0.05;
  context.lineCap = 'round';
  context.beginPath();
  context.moveTo(x + 0.3, y + 0.25);
  context.lineTo(x + 0.3, y + 0.75);
  context.lineTo(x + 0.45, y + 0.6);
  context.moveTo(x + 0.55, y + 0.3);
  context.lineTo(x + 0.7, y + 0.45);
  context.lineTo(x + 0.55, y + 0.6);
  context.lineTo(x + 0.7, y + 0.75);
  context.stroke();
  context.restore();
}

function drawRubble(context: CanvasRenderingContext2D, [x, y]: Cell, palette: Palette, look: Look): void {
  drawFloor(context, [x, y], palette, look);
  for (const [dx, dy, radius] of [
    [0.2, 0.22, 0.08],
    [0.78, 0.3, 0.06],
    [0.3, 0.8, 0.07],
    [0.75, 0.75, 0.09],
  ] as const) {
    circle(context, x + dx, y + dy, radius);
    if (look === 'lit') {
      context.fillStyle = palette.wall;
      context.fill();
    } else {
      outline(context, palette.memory);
    }
  }
}

function drawBrazier(
  context: CanvasRenderingContext2D,
  [x, y]: Cell,
  great: boolean,
  burning: boolean,
  palette: Palette,
  look: Look,
): void {
  const cx = x + 0.5;
  const cy = y + 0.5;
  const scale = great ? 1.5 : 1;
  if (great) {
    for (const [size, alpha] of [
      [1.6, 0.6],
      [1.3, 0.85],
    ] as const) {
      context.beginPath();
      context.rect(cx - size / 2, cy - size / 2, size, size);
      if (look === 'lit') {
        context.save();
        context.globalAlpha = alpha;
        context.fillStyle = palette.wall;
        context.fill();
        context.restore();
        outline(context, palette.dark, 0.6);
      } else {
        outline(context, palette.memory);
      }
    }
  }
  circle(context, cx, cy, 0.34 * scale);
  if (look === 'lit') {
    context.fillStyle = palette.wall;
    context.fill();
    outline(context, palette.dark, 0.6);
    circle(context, cx, cy, 0.24 * scale);
    context.fillStyle = palette.dark;
    context.fill();
  } else {
    outline(context, palette.memory);
    circle(context, cx, cy, 0.24 * scale);
    outline(context, palette.memory);
  }
  if (burning) {
    flame(context, cx, cy - 0.04 * scale, 0.26 * scale);
    context.fillStyle = palette.flame;
    context.fill();
  } else {
    for (const [dx, dy] of [
      [-0.08, 0.03],
      [0.07, -0.05],
      [0.04, 0.08],
    ] as const) {
      circle(context, cx + dx * scale, cy + dy * scale, 0.035 * scale);
      context.fillStyle = palette.memory;
      context.fill();
    }
  }
}

function drawPlate(context: CanvasRenderingContext2D, [x, y]: Cell, pressed: boolean, palette: Palette, look: Look): void {
  const inset = pressed ? 0.2 : 0.14;
  context.beginPath();
  context.rect(x + inset, y + inset, 1 - 2 * inset, 1 - 2 * inset);
  if (look === 'lit') {
    context.save();
    context.globalAlpha = pressed ? 0.6 : 1;
    context.fillStyle = palette.plate;
    context.fill();
    context.restore();
    outline(context, palette.dark, 0.6);
  } else {
    outline(context, palette.memory);
  }
  if (pressed) {
    context.beginPath();
    context.rect(x + 0.3, y + 0.3, 0.4, 0.4);
    outline(context, look === 'lit' ? palette.dark : palette.memory);
  }
}

// The quarter of a border cell that the board shows, and the direction from the room towards the outside.
function borderStrip([x, y]: Cell): { x: number; y: number; width: number; height: number; outward: Direction } {
  if (x === 0) {
    return { x: 1 - 0.25, y, width: 0.25, height: 1, outward: 'left' };
  }
  if (x === LAST) {
    return { x: LAST, y, width: 0.25, height: 1, outward: 'right' };
  }
  if (y === 0) {
    return { x, y: 1 - 0.25, width: 1, height: 0.25, outward: 'up' };
  }
  return { x, y: LAST, width: 1, height: 0.25, outward: 'down' };
}

function drawDoor(context: CanvasRenderingContext2D, cell: Cell, door: DoorLink, open: boolean, palette: Palette, look: Look): void {
  const strip = borderStrip(cell);
  const cx = strip.x + strip.width / 2;
  const cy = strip.y + strip.height / 2;
  const across = strip.width < strip.height;
  if (look === 'lit') {
    context.fillStyle = door.kind === 'great' && !open ? palette.crate : palette.floor;
    context.fillRect(strip.x, strip.y, strip.width, strip.height);
  }
  if (open) {
    if (look === 'memory') {
      context.beginPath();
      context.rect(strip.x, strip.y, strip.width, strip.height);
      outline(context, palette.memory, 0.5);
    }
    return;
  }
  const color = look === 'lit' ? palette.wall : palette.memory;
  context.beginPath();
  if (door.kind === 'great') {
    context.rect(strip.x + 0.02, strip.y + 0.02, strip.width - 0.04, strip.height - 0.04);
    context.moveTo(across ? strip.x : cx, across ? cy : strip.y);
    context.lineTo(across ? strip.x + strip.width : cx, across ? cy : strip.y + strip.height);
  } else {
    for (const offset of [0.2, 0.4, 0.6, 0.8]) {
      context.moveTo(across ? strip.x : strip.x + offset, across ? strip.y + offset : strip.y);
      context.lineTo(across ? strip.x + strip.width : strip.x + offset, across ? strip.y + offset : strip.y + strip.height);
    }
  }
  outline(context, look === 'lit' && door.kind === 'great' ? palette.dark : color);

  if (door.kind === 'locked' || door.kind === 'great') {
    const radius = door.kind === 'great' ? 0.2 : 0.14;
    circle(context, cx, cy, radius);
    if (look === 'lit') {
      context.fillStyle = palette.brass;
      context.fill();
    } else {
      outline(context, palette.memory);
    }
    if (door.kind === 'great') {
      circle(context, cx, cy, radius * 0.7);
      outline(context, look === 'lit' ? palette.dark : palette.memory);
    }
    context.beginPath();
    context.moveTo(cx, cy - radius * 0.35);
    context.lineTo(cx, cy + radius * 0.45);
    outline(context, look === 'lit' ? palette.dark : palette.memory);
  } else if (door.kind === 'sealed-braziers' || door.kind === 'sealed-plates') {
    circle(context, cx, cy, 0.18);
    if (look === 'lit') {
      context.fillStyle = palette.plate;
      context.fill();
    } else {
      outline(context, palette.memory);
    }
    if (door.kind === 'sealed-braziers') {
      flame(context, cx, cy + 0.015, 0.1);
    } else {
      context.beginPath();
      context.rect(cx - 0.06, cy - 0.06, 0.12, 0.12);
    }
    outline(context, look === 'lit' ? palette.dark : palette.memory);
  }
}

function drawCrate(context: CanvasRenderingContext2D, [x, y]: Cell, palette: Palette, look: Look): void {
  context.beginPath();
  context.rect(x + 0.1, y + 0.1, 0.8, 0.8);
  if (look === 'lit') {
    context.fillStyle = palette.crate;
    context.fill();
  }
  context.save();
  context.lineWidth = 0.06;
  context.strokeStyle = look === 'lit' ? palette.dark : palette.memory;
  context.stroke();
  context.beginPath();
  context.moveTo(x + 0.1, y + 0.37);
  context.lineTo(x + 0.9, y + 0.37);
  context.moveTo(x + 0.1, y + 0.63);
  context.lineTo(x + 0.9, y + 0.63);
  context.moveTo(x + 0.1, y + 0.1);
  context.lineTo(x + 0.9, y + 0.9);
  context.lineWidth = LINE;
  context.globalAlpha = look === 'lit' ? 0.5 : 1;
  context.stroke();
  context.restore();
}

// Items are drawn around (cx, cy), in cells.
export function drawItem(context: CanvasRenderingContext2D, item: Item, cx: number, cy: number, palette: Palette, look: Look): void {
  const fillOrOutline = (color: string) => {
    if (look === 'lit') {
      context.fillStyle = color;
      context.fill();
    } else {
      outline(context, palette.memory);
    }
  };
  const stroke = (color: string, width: number) => {
    context.save();
    context.strokeStyle = look === 'lit' ? color : palette.memory;
    context.lineWidth = width;
    context.lineCap = 'round';
    context.stroke();
    context.restore();
  };
  switch (item) {
    case 'oil':
      context.beginPath();
      context.rect(cx - 0.05, cy - 0.24, 0.1, 0.12);
      fillOrOutline(palette.plate);
      circle(context, cx, cy + 0.06, 0.18);
      fillOrOutline(palette.plate);
      if (look === 'lit') {
        context.beginPath();
        context.arc(cx, cy + 0.06, 0.12, Math.PI * 1.1, Math.PI * 1.6);
        stroke(palette.flame, 0.05);
      }
      return;
    case 'key':
    case 'great-key': {
      const great = item === 'great-key';
      const ring = great ? 0.12 : 0.09;
      const left = cx - (great ? 0.18 : 0.14);
      circle(context, left, cy, ring);
      stroke(palette.brass, 0.05);
      if (great) {
        circle(context, left, cy, ring * 0.45);
        stroke(palette.brass, 0.04);
      }
      context.beginPath();
      context.moveTo(left + ring, cy);
      context.lineTo(cx + (great ? 0.26 : 0.2), cy);
      context.moveTo(cx + (great ? 0.2 : 0.14), cy);
      context.lineTo(cx + (great ? 0.2 : 0.14), cy + 0.09);
      if (great) {
        context.moveTo(cx + 0.1, cy);
        context.lineTo(cx + 0.1, cy + 0.09);
      }
      stroke(palette.brass, 0.05);
      return;
    }
    case 'wick':
      context.beginPath();
      for (let step = 0; step <= 40; step++) {
        const angle = (step / 40) * 4 * Math.PI;
        const radius = 0.03 + (step / 40) * 0.18;
        const px = cx + Math.cos(angle) * radius;
        const py = cy + Math.sin(angle) * radius;
        if (step === 0) {
          context.moveTo(px, py);
        } else {
          context.lineTo(px, py);
        }
      }
      stroke(palette.brass, 0.045);
      return;
    case 'shard':
      polygon(context, [
        [cx, cy - 0.24],
        [cx + 0.15, cy],
        [cx, cy + 0.24],
        [cx - 0.15, cy],
      ]);
      fillOrOutline(palette.shard);
      return;
  }
}

function drawHero(
  context: CanvasRenderingContext2D,
  frame: SceneFrame,
  lantern: LanternState['lantern'],
  palette: Palette,
  look: Look,
): void {
  const cx = frame.hero.x + 0.5;
  const cy = frame.hero.y + 0.5;
  const [fx, fy] = FACING[frame.hero.facing];
  // A round cloak whose hood points backwards, and the face towards where the explorer looks.
  const back = Math.atan2(-fy, -fx);
  context.beginPath();
  context.moveTo(cx - fx * 0.44, cy - fy * 0.44);
  context.arc(cx, cy, 0.26, back + 0.95, back - 0.95 + 2 * Math.PI);
  context.closePath();
  if (look === 'lit') {
    context.fillStyle = palette.hero;
    context.fill();
    context.beginPath();
    context.ellipse(cx + fx * 0.11, cy + fy * 0.11, fx === 0 ? 0.1 : 0.07, fx === 0 ? 0.07 : 0.1, 0, 0, 2 * Math.PI);
    context.fillStyle = palette.dark;
    context.fill();
  } else {
    outline(context, palette.hero);
  }
  // The lantern is held on the right hand side of the explorer.
  const lanternX = cx + fx * 0.26 - fy * 0.2;
  const lanternY = cy + fy * 0.26 + fx * 0.2;
  circle(context, lanternX, lanternY, 0.09);
  context.fillStyle = lantern === 'lit' && !frame.blink ? palette.flame : palette.memory;
  context.fill();
  outline(context, palette.dark, 0.8);
}

function drawShadowBody(context: CanvasRenderingContext2D, shadow: SceneShadow, palette: Palette): void {
  const cx = shadow.x + 0.5;
  const cy = shadow.y + 0.5;
  const radius = shadow.dense ? 0.58 : 0.46;
  context.save();
  if (shadow.dense) {
    const spikes = 11;
    const points: [number, number][] = [];
    for (let index = 0; index < spikes * 2; index++) {
      const angle = (index / (spikes * 2)) * 2 * Math.PI;
      const reach = index % 2 === 0 ? radius : radius * 0.72;
      points.push([cx + Math.cos(angle) * reach, cy + Math.sin(angle) * reach]);
    }
    polygon(context, points);
    context.fillStyle = palette.dark;
    context.globalAlpha = 0.9;
    context.fill();
  }
  const gradient = context.createRadialGradient(cx, cy, 0, cx, cy, radius);
  gradient.addColorStop(0, palette.dark);
  gradient.addColorStop(0.6, palette.dark);
  gradient.addColorStop(1, 'transparent');
  context.globalAlpha = 0.95;
  context.fillStyle = gradient;
  circle(context, cx, cy, radius);
  context.fill();
  context.restore();
}

// A chasing shadow stretches its eyes towards the explorer; in reduced motion, its eyes only grow bigger.
function drawEyes(context: CanvasRenderingContext2D, shadow: SceneShadow, frame: SceneFrame, palette: Palette): void {
  const towards = Math.atan2(frame.hero.y - shadow.y, frame.hero.x - shadow.x);
  const stretched = shadow.chasing && !frame.reducedMotion;
  const grown = shadow.chasing && frame.reducedMotion ? 1.4 : 1;
  const cx = shadow.x + 0.5 + (stretched ? Math.cos(towards) * 0.06 : 0);
  const cy = shadow.y + 0.5 + (stretched ? Math.sin(towards) * 0.06 : 0);
  const offsets: readonly (readonly [number, number])[] = shadow.dense
    ? [
        [-0.15, -0.02],
        [0.15, -0.02],
        [0, -0.16],
      ]
    : [
        [-0.1, -0.03],
        [0.1, -0.03],
      ];
  context.fillStyle = palette.eyes;
  for (const [dx, dy] of offsets) {
    context.beginPath();
    context.ellipse(cx + dx, cy + dy, (stretched ? 0.1 : 0.055) * grown, 0.035 * grown, stretched ? towards : 0, 0, 2 * Math.PI);
    context.fill();
  }
}

function pressedPlates(state: LanternState): (cell: Cell) => boolean {
  const hero: Cell = [state.hero.x, state.hero.y];
  return (cell) => hasCrate(state, state.room, cell) || sameCell(cell, hero);
}

// What the fixed layer shows: a new key means it has to be drawn again.
export function roomKey(level: Level, state: LanternState): string {
  const room = roomOf(level, state.room);
  const isPressed = pressedPlates(state);
  const plates: string[] = [];
  const doors: string[] = [];
  for (const [y, row] of room.tiles.entries()) {
    for (const [x, tile] of row.entries()) {
      if (tile === 'plate' && isPressed([x, y])) {
        plates.push(positionKey([x, y]));
      }
    }
  }
  for (const [key, door] of room.doors) {
    if (isDoorOpen(level, state, door)) {
      doors.push(key);
    }
  }
  return [positionKey(state.room), [...state.lit].join(' '), [...state.revealed].join(' '), plates.join(' '), doors.join(' ')].join('|');
}

function drawTile(context: CanvasRenderingContext2D, level: Level, state: LanternState, cell: Cell, palette: Palette, look: Look): void {
  const room = roomOf(level, state.room);
  const tile = tileAt(room, cell);
  const id = placeId(room.at, cell);
  switch (tile) {
    case 'door': {
      const door = room.doors.get(positionKey(cell));
      if (door) {
        drawDoor(context, cell, door, isDoorOpen(level, state, door), palette, look);
      }
      return;
    }
    case 'wall':
      if (look === 'lit' || !isBorder(cell)) {
        drawWall(context, cell, palette, look);
      }
      return;
    case 'ghost':
      if (state.revealed.has(id)) {
        drawRubble(context, cell, palette, look);
      } else {
        drawWall(context, cell, palette, look);
        if (look === 'memory') {
          drawRunes(context, cell, palette);
        }
      }
      return;
    case 'plate':
      drawFloor(context, cell, palette, look);
      drawPlate(context, cell, pressedPlates(state)(cell), palette, look);
      return;
    case 'brazier':
    case 'great-brazier':
    case 'floor':
      drawFloor(context, cell, palette, look);
      return;
    case undefined:
      return;
  }
}

function drawBraziers(
  context: CanvasRenderingContext2D,
  level: Level,
  state: LanternState,
  palette: Palette,
  show: (cell: Cell) => boolean,
  look: Look,
): void {
  const room = roomOf(level, state.room);
  for (const [y, row] of room.tiles.entries()) {
    for (const [x, tile] of row.entries()) {
      if ((tile === 'brazier' || tile === 'great-brazier') && show([x, y])) {
        drawBrazier(context, [x, y], tile === 'great-brazier', state.lit.has(placeId(room.at, [x, y])), palette, look);
      }
    }
  }
}

// Floor, walls, braziers, plates and doors, in full light.
export function drawRoom(context: CanvasRenderingContext2D, level: Level, state: LanternState, palette: Palette): void {
  clear(context);
  for (let y = 0; y < ROOM_SIZE; y++) {
    for (let x = 0; x < ROOM_SIZE; x++) {
      drawTile(context, level, state, [x, y], palette, 'lit');
    }
  }
  drawBraziers(context, level, state, palette, () => true, 'lit');
}

// Items, crates, shadows and the explorer.
export function drawScene(context: CanvasRenderingContext2D, level: Level, state: LanternState, frame: SceneFrame, palette: Palette): void {
  clear(context);
  const room = roomOf(level, state.room);
  for (const [key, item] of room.items) {
    const [x, y] = key.split(',').map(Number) as Cell;
    if (!state.taken.has(placeId(room.at, [x, y]))) {
      drawItem(context, item, x + 0.5, y + 0.5, palette, 'lit');
    }
  }
  for (const crate of state.crates[positionKey(room.at)] ?? []) {
    drawCrate(context, [crate[0], crate[1]], palette, 'lit');
  }
  for (const shadow of frame.shadows) {
    drawShadowBody(context, shadow, palette);
  }
  drawHero(context, frame, state.lantern, palette, 'lit');
}

// The dark over the whole board, opened around each lit cell; then what the explorer remembers of the dark cells, and
// the eyes of the shadows.
export function drawDarkness(
  context: CanvasRenderingContext2D,
  level: Level,
  state: LanternState,
  frame: SceneFrame,
  palette: Palette,
): void {
  clear(context);
  context.fillStyle = palette.dark;
  context.fillRect(0, 0, ROOM_SIZE, ROOM_SIZE);
  context.save();
  context.globalCompositeOperation = 'destination-out';
  for (const [key, opening] of frame.openings) {
    const reach = LIGHT_REACH * frame.reach * opening;
    if (reach <= 0) {
      continue;
    }
    const [x, y] = key.split(',').map(Number) as Cell;
    const cx = x + 0.5;
    const cy = y + 0.5;
    const gradient = context.createRadialGradient(cx, cy, 0, cx, cy, reach);
    gradient.addColorStop(0, 'black');
    gradient.addColorStop(0.6, 'black');
    gradient.addColorStop(1, 'transparent');
    context.fillStyle = gradient;
    context.fillRect(cx - reach, cy - reach, 2 * reach, 2 * reach);
  }
  context.restore();

  const isDark = ([x, y]: Cell) => !frame.light.has(positionKey([x, y]));
  // A border cell is remembered when the cell inside the room next to it is dark.
  const isRemembered = (cell: Cell) => {
    const [x, y] = cell;
    if (!isBorder(cell)) {
      return isDark(cell);
    }
    const inner: Cell = [Math.min(Math.max(x, 1), LAST - 1), Math.min(Math.max(y, 1), LAST - 1)];
    return isDark(inner);
  };
  for (let y = 0; y < ROOM_SIZE; y++) {
    for (let x = 0; x < ROOM_SIZE; x++) {
      if (isRemembered([x, y])) {
        drawTile(context, level, state, [x, y], palette, 'memory');
      }
    }
  }
  drawBraziers(context, level, state, palette, isDark, 'memory');
  const room = roomOf(level, state.room);
  for (const [key, item] of room.items) {
    const [x, y] = key.split(',').map(Number) as Cell;
    if (isDark([x, y]) && !state.taken.has(placeId(room.at, [x, y]))) {
      drawItem(context, item, x + 0.5, y + 0.5, palette, 'memory');
    }
  }
  for (const crate of state.crates[positionKey(room.at)] ?? []) {
    if (isDark([crate[0], crate[1]])) {
      drawCrate(context, [crate[0], crate[1]], palette, 'memory');
    }
  }
  if (isDark([state.hero.x, state.hero.y])) {
    drawHero(context, frame, state.lantern, palette, 'memory');
  }
  for (const shadow of frame.shadows) {
    drawEyes(context, shadow, frame, palette);
  }
  if (frame.target) {
    circle(context, frame.target[0] + 0.5, frame.target[1] + 0.5, 0.12);
    context.save();
    context.globalAlpha = 0.5;
    context.fillStyle = palette.hero;
    context.fill();
    context.restore();
  }
}

// The map of the visited rooms, then the keys and the wick in hand.
export function drawStrip(
  context: CanvasRenderingContext2D,
  level: Level,
  state: LanternState,
  palette: Palette,
  landscape: boolean,
): void {
  clear(context);
  const width = context.canvas.width / window.devicePixelRatio;
  const height = context.canvas.height / window.devicePixelRatio;
  const mapSize = Math.min(width, height) - 8;
  const rooms = [...level.rooms.values()];
  const cols = rooms.map((room) => room.at[0]);
  const rows = rooms.map((room) => room.at[1]);
  const minCol = Math.min(...cols);
  const minRow = Math.min(...rows);
  const span = Math.max(Math.max(...cols) - minCol, Math.max(...rows) - minRow) + 1;
  const unit = mapSize / span;
  const center = ([col, row]: readonly [number, number]): [number, number] => [
    4 + (col - minCol + 0.5) * unit,
    4 + (row - minRow + 0.5) * unit,
  ];

  context.save();
  context.lineWidth = 2;
  context.strokeStyle = palette.memory;
  for (const room of rooms) {
    if (!state.visited.has(positionKey(room.at))) {
      continue;
    }
    for (const door of room.doors.values()) {
      const [fromX, fromY] = center(room.at);
      const [toX, toY] = center(door.to);
      context.beginPath();
      context.moveTo(fromX, fromY);
      context.lineTo((fromX + toX) / 2, (fromY + toY) / 2);
      context.stroke();
    }
  }
  for (const room of rooms) {
    const key = positionKey(room.at);
    if (!state.visited.has(key)) {
      continue;
    }
    const [x, y] = center(room.at);
    const size = unit * 0.62;
    context.fillStyle = sameCell(room.at, state.room) ? palette.flame : palette.memory;
    context.fillRect(x - size / 2, y - size / 2, size, size);
  }
  context.restore();

  const items: Item[] = [
    ...Array.from({ length: state.keys }, () => 'key' as const),
    ...(state.greatKey ? ['great-key' as const] : []),
    ...(state.wick ? ['wick' as const] : []),
  ];
  // In a row beside the map in portrait, in two columns under it in landscape.
  const itemSize = 24;
  const pitch = itemSize + 8;
  for (const [index, item] of items.entries()) {
    const x = landscape ? width / 2 + ((index % 2) - 0.5) * pitch : mapSize + 16 + (index + 0.5) * pitch;
    const y = landscape ? mapSize + 16 + (Math.floor(index / 2) + 0.5) * pitch : height / 2;
    context.save();
    context.translate(x, y);
    context.scale(itemSize * 1.6, itemSize * 1.6);
    drawItem(context, item, 0, 0, palette, 'lit');
    context.restore();
  }
}

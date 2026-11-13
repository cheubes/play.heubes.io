export const ROOM_SIZE = 10;
export const HERO_STEP_TICKS = 12;
export const PATROL_STEP_TICKS = 30;
export const CHASE_STEP_TICKS = 18;
export const CHASE_DISTANCE = 6;
export const NORMAL_RANGE = 2.5;
export const STRONG_RANGE = 3.5;
export const OIL_MAX = 100;
export const OIL_BURN_TICKS = 30;
export const OIL_FLASK = 40;
export const CHECKPOINT_MIN_OIL = 30;
export const REVEAL_RANGE = 2.5;
export const SHARD_COUNT = 3;

export type Direction = 'up' | 'right' | 'down' | 'left';

export const DIRECTIONS: readonly Direction[] = ['up', 'right', 'down', 'left'];

export const OFFSETS: Record<Direction, readonly [number, number]> = {
  up: [0, -1],
  right: [1, 0],
  down: [0, 1],
  left: [-1, 0],
};

export type Cell = [x: number, y: number];

export type Tile = 'floor' | 'wall' | 'ghost' | 'brazier' | 'great-brazier' | 'plate' | 'door';

export type Item = 'oil' | 'key' | 'great-key' | 'wick' | 'shard';

export type DoorKind = 'open' | 'locked' | 'great' | 'sealed-braziers' | 'sealed-plates';

export type LightLevel = 'normal' | 'strong';

// One side of a door, as seen from the room it is in.
export interface DoorLink {
  id: string;
  kind: DoorKind;
  sealedRoom: [number, number];
  to: [number, number];
  arrival: Cell;
  entry: Cell;
}

export interface ShadowSpawn {
  at: Cell;
  dense: boolean;
  patrol: Cell[];
}

export interface Room {
  at: [number, number];
  tiles: Tile[][];
  items: ReadonlyMap<string, Item>;
  crates: Cell[];
  shadows: ShadowSpawn[];
  doors: ReadonlyMap<string, DoorLink>;
}

export interface Level {
  id: string;
  start: { room: [number, number]; at: Cell };
  rooms: ReadonlyMap<string, Room>;
  greatBrazier: string | undefined;
}

export interface LevelSource {
  id: string;
  start: { room: [number, number]; at: [number, number] };
  rooms: {
    at: [number, number];
    grid: string[];
    patrols?: [number, number][][];
  }[];
  doors: { between: [[number, number], [number, number]]; kind: DoorKind }[];
}

export interface Movement {
  from: Cell;
  to: Cell;
  duration: number;
  remaining: number;
}

export interface Shadow {
  id: number;
  x: number;
  y: number;
  dense: boolean;
  move: Movement | null;
  chasing: boolean;
  patrolIndex: number;
}

export type Order = { path: Cell[] } | { direction: Direction };

export interface DungeonState {
  room: [number, number];
  hero: { x: number; y: number; facing: Direction };
  oil: number;
  lantern: 'lit' | 'veiled' | 'out';
  wick: boolean;
  keys: number;
  greatKey: boolean;
  shards: readonly string[];
  taken: ReadonlySet<string>;
  opened: ReadonlySet<string>;
  lit: ReadonlySet<string>;
  revealed: ReadonlySet<string>;
  crates: Readonly<Record<string, readonly [number, number][]>>;
  visited: ReadonlySet<string>;
  runTicks: number;
  caught: number;
}

export interface LanternState extends DungeonState {
  tick: number;
  burn: number;
  move: Movement | null;
  order: Order | null;
  shadows: readonly Shadow[];
  checkpoint: DungeonState;
  outcome: 'playing' | 'complete';
}

export interface Input {
  goTo?: [number, number];
  hold?: Direction | null;
  toggleLantern?: boolean;
  backToEntrance?: boolean;
}

export interface LevelRecord {
  allShards: boolean;
}

export interface LanternSave {
  levels: Record<string, LevelRecord>;
  inProgress: Record<string, DungeonState>;
}

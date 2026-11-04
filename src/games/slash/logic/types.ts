export const CELL_SIZE = 240;
export const ARENA_SIZE = 12;
export const DIRECTION_LENGTH = 1000;
export const HERO_RADIUS = 84;
export const DASH_LENGTH = 960;
export const DASH_SPEED = 120;
export const DASH_COOLDOWN_TICKS = 15;
export const DASH_REQUEST_TICKS = 6;
export const SHIELD_BOUNCE = 120;
export const SHIELD_FRONT_ANGLE = 60;
export const STUN_TICKS = 30;
export const INVULNERABLE_TICKS = 60;
export const HEARTS = 3;
export const GAUGE_MAX = 120;
export const GAUGE_COST = 5;
export const GAUGE_RECHARGE = 1;
export const STAGGER_TICKS = 60;
export const STRIKE_RECOVER_TICKS = 30;
export const THROW_RECOVER_TICKS = 150;
export const SHIELD_TURN_SPEED = 2;
export const PROJECTILE_RADIUS = 36;
export const PROJECTILE_SPEED = 24;
export const WAVE_DELAY_TICKS = 60;
export const WAVE_MARKS_TICKS = 60;

export type EnemyType = 'puppet' | 'shield' | 'thrower' | 'colossus';
export type MeleeType = Exclude<EnemyType, 'thrower'>;

export const ENEMY_RADIUS: Record<EnemyType, number> = { puppet: 96, shield: 96, thrower: 96, colossus: 144 };
export const ENEMY_HEALTH: Record<EnemyType, number> = { puppet: 1, shield: 1, thrower: 1, colossus: 2 };
export const ENEMY_SPEED: Record<EnemyType, number> = { puppet: 6, shield: 5, thrower: 0, colossus: 3 };
export const WINDUP_TICKS: Record<EnemyType, number> = { puppet: 36, shield: 36, thrower: 48, colossus: 60 };
export const STRIKE_REACH: Record<MeleeType, number> = { puppet: 288, shield: 288, colossus: 432 };
export const STRIKE_SECTOR: Record<MeleeType, number> = { puppet: 90, shield: 90, colossus: 120 };

export type Tile = 'floor' | 'pillar';

export interface Position {
  row: number;
  col: number;
}

export interface Vector {
  x: number;
  y: number;
}

export interface Spawn {
  type: EnemyType;
  at: Position;
}

export interface Level {
  id: string;
  tiles: Tile[][];
  start: Position;
  waves: Spawn[][];
}

export interface LevelSource {
  id: string;
  arena: string[];
  waves: { type: EnemyType; at: [col: number, row: number] }[][];
}

export interface Hero {
  x: number;
  y: number;
  hearts: number;
  dash: { dir: Vector; travelled: number } | null;
  request: { dir: Vector; remaining: number } | null;
  cooldown: number;
  stun: number;
  invulnerable: number;
}

export interface Enemy {
  id: number;
  type: EnemyType;
  x: number;
  y: number;
  facing: number;
  health: number;
  windup: { remaining: number; facing: number } | null;
  recover: number;
}

export interface Projectile {
  x: number;
  y: number;
  dir: Vector;
}

export interface SlashState {
  tick: number;
  started: boolean;
  hero: Hero;
  gauge: number;
  slowed: boolean;
  enemies: readonly Enemy[];
  projectiles: readonly Projectile[];
  wave: number;
  waveTimer: number;
  hitsTaken: number;
  outcome: 'playing' | 'won' | 'lost';
}

export interface DashPreview {
  end: Vector;
  shield: Vector | null;
  cut: number[];
}

export interface StepInput {
  aiming: boolean;
  dash: Vector | null;
}

export interface LevelRecord {
  bestTicks: number;
  flawless: boolean;
}

export interface SlashSave {
  levels: Record<string, LevelRecord>;
}

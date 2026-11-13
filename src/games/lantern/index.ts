import { startFixedStepLoop, type FixedStepLoop } from '../shell/loop';
import type { GameDefinition, HudStat, LevelResult } from '../shell/types';
import { LEVELS } from './levels/levels';
import { createState, step } from './logic/lantern';
import { parseLevel, placeId, positionKey, roomOf } from './logic/level-parser';
import { litCells } from './logic/light';
import { isDoorOpen, sameCell } from './logic/pathing';
import { clearCheckpoint, getLevelEntries, getLevelResult, parseSave, saveCheckpoint, saveCompletion } from './logic/progress';
import { CHASE_DISTANCE, NORMAL_RANGE, ROOM_SIZE, SHARD_COUNT, STRONG_RANGE } from './logic/types';
import type { Cell, DungeonState, Input, LanternState, Level, LightLevel, Movement } from './logic/types';
import { createLanternLayers, fitLanternLayers, toCell } from './render/canvas';
import { drawDarkness, drawRoom, drawScene, drawStrip, readPalette, roomKey, type Palette, type SceneFrame } from './render/draw';
import { createEffects, type Effects } from './render/effects';
import { bindControls } from './render/input';
import { createSounds } from './render/sounds';

const STEP_DURATION = 1000 / 60;
const MAX_STEPS_PER_FRAME = 4;
const LOW_OIL = 20;
// Cells the light of the victory crosses during its animation: the diagonal of a room.
const VICTORY_REACH = 12;
const DUNGEONS: readonly Level[] = LEVELS.map(parseLevel);

// Where something moving between two cells is drawn: alpha is the share of the next step already elapsed.
function along(move: Movement | null, x: number, y: number, alpha: number): { x: number; y: number } {
  if (move === null) {
    return { x, y };
  }
  const share = Math.min(1, (move.duration - move.remaining + alpha) / move.duration);
  return {
    x: move.from[0] + (move.to[0] - move.from[0]) * share,
    y: move.from[1] + (move.to[1] - move.from[1]) * share,
  };
}

function cellOf(key: string): Cell {
  return key.split(',').map(Number) as Cell;
}

const lantern: GameDefinition = {
  getLevels(storage) {
    return getLevelEntries(DUNGEONS, parseSave(storage.read(), DUNGEONS));
  },

  actions: [
    { id: 'lantern', icon: 'flame', labelKey: 'actions.lantern', shortcut: ' ' },
    { id: 'room', icon: 'door-open', labelKey: 'actions.room', shortcut: 'Backspace' },
  ],

  create(context) {
    const { container, t, hud, signal } = context;
    const layers = createLanternLayers();
    let level: Level | undefined;
    let loop: FixedStepLoop | undefined;
    let palette: Palette | undefined;
    let current: LanternState | undefined;
    let light: ReadonlyMap<string, LightLevel> = new Map();
    // Light of the braziers alone, while the lantern is being veiled or relit.
    let brazierLight: ReadonlyMap<string, LightLevel> | undefined;
    let actions: Input = {};
    // Result of the finished dungeon, until the victory animation hands it to the host.
    let pendingResult: LevelResult | undefined;
    let reducedMotion = false;
    let effects: Effects = createEffects(false);
    const sounds = createSounds(context.audio);
    let lastAlpha = 0;
    let shownStats = '';
    let drawnRoom = '';
    let drawnStrip = '';

    container.replaceChildren(layers.element);

    const controls = bindControls(container, signal, {
      toCell: (clientX, clientY) => toCell(layers, clientX, clientY),
      onInput: finishEffects,
    });

    function finishEffects(): void {
      effects.finish();
      handOver();
    }

    function showStats(state: LanternState): void {
      const stats: HudStat[] = [
        { id: 'oil', label: t('stats.oil'), value: String(state.oil) },
        { id: 'shards', label: t('stats.shards'), value: `${state.shards.length}/${SHARD_COUNT}` },
      ];
      const key = stats.map((stat) => stat.value).join('|');
      if (key !== shownStats) {
        shownStats = key;
        hud.setStats(stats);
      }
    }

    // Rooms are numbered in the order of the dungeon's source.
    function announceRoom(state: LanternState): void {
      if (level) {
        const number = [...level.rooms.keys()].indexOf(positionKey(state.room)) + 1;
        context.announce(t('announce.room', { number, total: level.rooms.size }));
      }
    }

    // How open the dark is around each cell. While the lantern is veiled or relit, its light closes on the explorer
    // or opens from it, the braziers' light staying as it is.
    function openings(state: LanternState, shown: ReadonlyMap<string, LightLevel>): ReadonlyMap<string, number> {
      const result = new Map([...shown.keys()].map((key) => [key, 1]));
      const change = effects.lanternLight();
      if (!level || !change) {
        return result;
      }
      brazierLight ??= litCells(level, { ...state, lantern: 'veiled' });
      const range = state.wick ? STRONG_RANGE : NORMAL_RANGE;
      for (const key of change.opening ? [...light.keys()] : change.cells) {
        if (!brazierLight.has(key)) {
          const [x, y] = cellOf(key);
          const distance = Math.hypot(x - state.hero.x, y - state.hero.y);
          result.set(key, Math.min(1, Math.max(0, change.openness * (range + 1) - distance)));
        }
      }
      return result;
    }

    // At the victory, the light spreads from the great brazier until the whole room is lit.
    function shownLight(): ReadonlyMap<string, LightLevel> {
      const progress = effects.ending();
      if (progress === undefined) {
        return light;
      }
      const [x, y] = cellOf(level?.greatBrazier?.split('/')[1] ?? '');
      const shown = new Map(light);
      for (let row = 1; row <= ROOM_SIZE - 2; row++) {
        for (let col = 1; col <= ROOM_SIZE - 2; col++) {
          if (Math.hypot(col - x, row - y) <= progress * VICTORY_REACH) {
            shown.set(positionKey([col, row]), 'normal');
          }
        }
      }
      return shown;
    }

    function sceneFrame(state: LanternState, alpha: number): SceneFrame {
      const shown = shownLight();
      const path = state.order && 'path' in state.order ? state.order.path : undefined;
      return {
        hero: { ...along(state.move, state.hero.x, state.hero.y, alpha), facing: state.hero.facing },
        shadows: state.shadows.map((shadow) => ({
          ...along(shadow.move, shadow.x, shadow.y, alpha),
          dense: shadow.dense,
          chasing: shadow.chasing,
        })),
        light: shown,
        openings: openings(state, shown),
        reach: effects.reach(),
        target: path?.at(-1) ?? null,
        blink: state.lantern === 'lit' && state.oil < LOW_OIL && effects.blink(),
        reducedMotion,
      };
    }

    function draw(alpha: number): void {
      if (!level || !palette || !current || layers.cellSize === 0) {
        return;
      }
      lastAlpha = alpha;
      const room = roomKey(level, current);
      if (room !== drawnRoom) {
        drawnRoom = room;
        drawRoom(layers.room, level, current, palette);
      }
      const strip = [positionKey(current.room), current.visited.size, current.keys, current.greatKey, current.wick].join('|');
      if (strip !== drawnStrip) {
        drawnStrip = strip;
        drawStrip(layers.strip, level, current, palette, layers.landscape);
      }
      const frame = sceneFrame(current, alpha);
      drawScene(layers.scene, level, current, frame, palette);
      drawDarkness(layers.darkness, level, current, frame, palette);
      effects.drawOver(layers.darkness, palette);
    }

    function fit(): void {
      fitLanternLayers(container, layers);
      drawnRoom = '';
      drawnStrip = '';
      draw(lastAlpha);
    }

    function newlyLitBraziers(next: Level, before: LanternState, state: LanternState): Cell[] {
      const room = roomOf(next, state.room);
      const cells: Cell[] = [];
      for (const [y, row] of room.tiles.entries()) {
        for (const [x, tile] of row.entries()) {
          const id = placeId(room.at, [x, y]);
          if ((tile === 'brazier' || tile === 'great-brazier') && state.lit.has(id) && !before.lit.has(id)) {
            cells.push([x, y]);
          }
        }
      }
      return cells;
    }

    // Whether a door has just opened, by a key or by its seal, and whether it is the great one.
    function openedDoor(next: Level, before: LanternState, state: LanternState): { heavy: boolean } | undefined {
      const doors = [...roomOf(next, before.room).doors.values()];
      const unlocked = doors.find((door) => state.opened.has(door.id) && !before.opened.has(door.id));
      if (unlocked) {
        return { heavy: unlocked.kind === 'great' };
      }
      const unsealed = doors.some(
        (door) =>
          door.kind.startsWith('sealed') &&
          sameCell(before.room, state.room) &&
          isDoorOpen(next, state, door) &&
          !isDoorOpen(next, before, door),
      );
      return unsealed ? { heavy: false } : undefined;
    }

    // From 0, when no shadow is chasing, up to 1 when the nearest one in chase is on the explorer.
    function chaseCloseness(state: LanternState): number {
      const distances = state.shadows
        .filter((shadow) => shadow.chasing)
        .map((shadow) => Math.hypot(shadow.x - state.hero.x, shadow.y - state.hero.y));
      return distances.length === 0 ? 0 : Math.max(0.1, 1 - Math.min(...distances) / (CHASE_DISTANCE + 1));
    }

    function playSounds(next: Level, before: LanternState, state: LanternState, braziers: readonly Cell[]): void {
      if (state.move !== null && state.move !== before.move && state.move.remaining === state.move.duration) {
        sounds.step();
      }
      if (state.move !== null && state.crates !== before.crates) {
        sounds.crate();
      }
      if (before.lantern !== state.lantern && state.lantern !== 'out') {
        sounds.shutter();
      }
      if (braziers.some((cell) => placeId(state.room, cell) !== next.greatBrazier)) {
        sounds.brazier();
      }
      const door = openedDoor(next, before, state);
      if (door) {
        sounds.door(door.heavy);
      }
    }

    function react(next: Level, before: LanternState, state: LanternState): void {
      if (state.caught > before.caught) {
        sounds.capture();
        brazierLight = undefined;
        effects.capture(along(before.move, before.hero.x, before.hero.y, 1));
        context.announce(t('announce.caught'));
        return;
      }
      const sameRoom = sameCell(before.room, state.room);
      if (!sameRoom) {
        saveCheckpoint(context.storage, DUNGEONS, next.id, state.checkpoint);
        effects.slide(layers.board, state.hero.facing);
        announceRoom(state);
      }
      if (before.lantern === 'lit' && state.lantern !== 'lit') {
        effects.lantern(
          false,
          [...litCells(next, before).keys()].filter((key) => !light.has(key)),
        );
      } else if (before.lantern !== 'lit' && state.lantern === 'lit') {
        effects.lantern(true, []);
      }
      const braziers = sameRoom ? newlyLitBraziers(next, before, state) : [];
      for (const cell of braziers) {
        effects.brazier(cell);
      }
      if (before.lantern !== state.lantern || !sameRoom || braziers.length > 0) {
        brazierLight = undefined;
      }
      playSounds(next, before, state, braziers);
      for (const id of state.taken) {
        if (!before.taken.has(id)) {
          const [roomPosition = '', cell = ''] = id.split('/');
          const item = next.rooms.get(roomPosition)?.items.get(cell);
          if (item) {
            sounds.item(item);
            context.announce(t('announce.found', { item: t(`items.${item}`) }));
          }
        }
      }
      if (before.oil >= LOW_OIL && state.oil < LOW_OIL) {
        sounds.lowOil();
        context.announce(t('announce.oil-low'));
      }
    }

    function handOver(): void {
      if (pendingResult && effects.ending() === 1) {
        const result = pendingResult;
        pendingResult = undefined;
        loop?.stop();
        controls.setEnabled(false);
        context.complete(result);
      }
    }

    // Saved as soon as the dungeon ends, so that leaving during the victory animation keeps the progress.
    function end(next: Level, state: LanternState): void {
      saveCompletion(context.storage, DUNGEONS, next.id, state.shards.length);
      sounds.stop();
      sounds.victory();
      pendingResult = getLevelResult(t, { runTicks: state.runTicks, shards: state.shards.length, caught: state.caught });
      effects.victory(cellOf(next.greatBrazier?.split('/')[1] ?? ''));
      if (reducedMotion) {
        effects.finish();
      }
      handOver();
    }

    function begin(next: Level, resume?: DungeonState): void {
      loop?.stop();
      sounds.stop();
      level = next;
      actions = {};
      pendingResult = undefined;
      shownStats = '';
      brazierLight = undefined;
      palette = readPalette(container);
      reducedMotion = context.reducedMotion();
      effects = createEffects(reducedMotion);
      controls.setEnabled(true);
      hud.setLevelLabel(t('level', { number: DUNGEONS.indexOf(next) + 1 }));
      current = createState(next, resume);
      light = litCells(next, current);
      showStats(current);
      announceRoom(current);
      fit();
      loop = startFixedStepLoop({
        stepDuration: STEP_DURATION,
        maxStepsPerFrame: MAX_STEPS_PER_FRAME,
        speed: () => (current?.outcome === 'playing' ? 1 : 0),
        step() {
          if (!current) {
            return true;
          }
          const before = current;
          current = step(next, current, { ...controls.take(), ...actions });
          actions = {};
          light = litCells(next, current);
          react(next, before, current);
          showStats(current);
          if (current.outcome === 'playing') {
            sounds.flame(current.lantern === 'lit');
            sounds.whisper(chaseCloseness(current));
            return false;
          }
          end(next, current);
          return true;
        },
        frame(alpha, elapsed) {
          effects.advance(elapsed);
          draw(alpha);
          handOver();
        },
      });
    }

    return {
      start(levelId) {
        const next = DUNGEONS.find((candidate) => candidate.id === levelId) ?? DUNGEONS[0];
        if (!next) {
          return;
        }
        const resume = parseSave(context.storage.read(), DUNGEONS).inProgress[next.id];
        begin(next, resume);
        if (!resume && current) {
          saveCheckpoint(context.storage, DUNGEONS, next.id, current.checkpoint);
        }
      },
      pause() {
        controls.setEnabled(false);
        loop?.pause();
        for (const animation of layers.element.getAnimations({ subtree: true })) {
          animation.pause();
        }
      },
      resume() {
        controls.setEnabled(pendingResult !== undefined || current?.outcome === 'playing');
        loop?.resume();
        for (const animation of layers.element.getAnimations({ subtree: true })) {
          animation.play();
        }
      },
      restart() {
        if (level) {
          clearCheckpoint(context.storage, DUNGEONS, level.id);
          begin(level);
        }
      },
      action(actionId) {
        finishEffects();
        if (actionId === 'lantern') {
          actions = { ...actions, toggleLantern: true };
        } else if (actionId === 'room') {
          actions = { ...actions, backToEntrance: true };
        }
      },
      resize() {
        if (level) {
          fit();
        }
      },
      destroy() {
        loop?.stop();
        sounds.stop();
        container.replaceChildren();
      },
    };
  },
};

export default lantern;

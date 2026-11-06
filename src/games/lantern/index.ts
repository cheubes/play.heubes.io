import { startFixedStepLoop, type FixedStepLoop } from '../shell/loop';
import type { GameDefinition, HudStat } from '../shell/types';
import { LEVELS } from './levels/levels';
import { createState, step } from './logic/lantern';
import { parseLevel, placeId, positionKey, roomOf } from './logic/level-parser';
import { litCells } from './logic/light';
import { sameCell } from './logic/pathing';
import { NORMAL_RANGE, STRONG_RANGE } from './logic/types';
import type { Cell, Input, LanternState, Level, LightLevel, Movement } from './logic/types';
import { createLanternLayers, fitLanternLayers, toCell } from './render/canvas';
import { drawDarkness, drawRoom, drawScene, drawStrip, readPalette, roomKey, type Palette, type SceneFrame } from './render/draw';
import { createEffects, type Effects } from './render/effects';
import { bindControls } from './render/input';

const STEP_DURATION = 1000 / 60;
const MAX_STEPS_PER_FRAME = 4;
const SHARDS = 3;
const LOW_OIL = 20;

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
  actions: [
    { id: 'lantern', icon: 'flame', labelKey: 'actions.lantern', shortcut: ' ' },
    { id: 'room', icon: 'door-open', labelKey: 'actions.room', shortcut: 'Backspace' },
  ],

  create(context) {
    const { container, t, hud, signal } = context;
    const levels: Level[] = LEVELS.map(parseLevel);
    const layers = createLanternLayers();
    let level: Level | undefined;
    let loop: FixedStepLoop | undefined;
    let palette: Palette | undefined;
    let current: LanternState | undefined;
    let light: ReadonlyMap<string, LightLevel> = new Map();
    // Light of the braziers alone, while the lantern is being veiled or relit.
    let brazierLight: ReadonlyMap<string, LightLevel> | undefined;
    let actions: Input = {};
    let reducedMotion = false;
    let effects: Effects = createEffects(false);
    let lastAlpha = 0;
    let shownStats = '';
    let drawnRoom = '';
    let drawnStrip = '';

    container.replaceChildren(layers.element);

    const controls = bindControls(container, signal, {
      toCell: (clientX, clientY) => toCell(layers, clientX, clientY),
      onInput: () => effects.finish(),
    });

    function showStats(state: LanternState): void {
      const stats: HudStat[] = [
        { id: 'oil', label: t('stats.oil'), value: String(state.oil) },
        { id: 'shards', label: t('stats.shards'), value: `${state.shards.length}/${SHARDS}` },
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
    function openings(state: LanternState): ReadonlyMap<string, number> {
      const result = new Map([...light.keys()].map((key) => [key, 1]));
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

    function sceneFrame(state: LanternState, alpha: number): SceneFrame {
      const path = state.order && 'path' in state.order ? state.order.path : undefined;
      return {
        hero: { ...along(state.move, state.hero.x, state.hero.y, alpha), facing: state.hero.facing },
        shadows: state.shadows.map((shadow) => ({
          ...along(shadow.move, shadow.x, shadow.y, alpha),
          dense: shadow.dense,
          chasing: shadow.chasing,
        })),
        light,
        openings: openings(state),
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

    function react(next: Level, before: LanternState, state: LanternState): void {
      if (state.caught > before.caught) {
        brazierLight = undefined;
        effects.capture(along(before.move, before.hero.x, before.hero.y, 1));
        context.announce(t('announce.caught'));
        return;
      }
      const sameRoom = sameCell(before.room, state.room);
      if (!sameRoom) {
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
      for (const id of state.taken) {
        if (!before.taken.has(id)) {
          const [roomPosition = '', cell = ''] = id.split('/');
          const item = next.rooms.get(roomPosition)?.items.get(cell);
          if (item) {
            context.announce(t('announce.found', { item: t(`items.${item}`) }));
          }
        }
      }
      if (before.oil >= LOW_OIL && state.oil < LOW_OIL) {
        context.announce(t('announce.oil-low'));
      }
    }

    function begin(next: Level): void {
      loop?.stop();
      level = next;
      actions = {};
      shownStats = '';
      brazierLight = undefined;
      palette = readPalette(container);
      reducedMotion = context.reducedMotion();
      effects = createEffects(reducedMotion);
      controls.setEnabled(true);
      hud.setLevelLabel(t('level', { number: levels.indexOf(next) + 1 }));
      current = createState(next);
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
          return current.outcome !== 'playing';
        },
        frame(alpha, elapsed) {
          effects.advance(elapsed);
          draw(alpha);
        },
      });
    }

    return {
      start(levelId) {
        const next = levels.find((candidate) => candidate.id === levelId) ?? levels[0];
        if (next) {
          begin(next);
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
        controls.setEnabled(current?.outcome === 'playing');
        loop?.resume();
        for (const animation of layers.element.getAnimations({ subtree: true })) {
          animation.play();
        }
      },
      restart() {
        if (level) {
          begin(level);
        }
      },
      action(actionId) {
        effects.finish();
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
        container.replaceChildren();
      },
    };
  },
};

export default lantern;

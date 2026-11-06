import { startFixedStepLoop, type FixedStepLoop } from '../shell/loop';
import type { GameDefinition, HudStat } from '../shell/types';
import { LEVELS } from './levels/levels';
import { createState, step } from './logic/lantern';
import { parseLevel, positionKey } from './logic/level-parser';
import { litCells } from './logic/light';
import type { Input, LanternState, Level, LightLevel, Movement } from './logic/types';
import { createLanternLayers, fitLanternLayers } from './render/canvas';
import { drawDarkness, drawRoom, drawScene, drawStrip, readPalette, roomKey, type Palette, type SceneFrame } from './render/draw';

const STEP_DURATION = 1000 / 60;
const MAX_STEPS_PER_FRAME = 4;
const SHARDS = 3;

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

const lantern: GameDefinition = {
  actions: [
    { id: 'lantern', icon: 'flame', labelKey: 'actions.lantern' },
    { id: 'room', icon: 'door-open', labelKey: 'actions.room' },
  ],

  create(context) {
    const { container, t, hud } = context;
    const levels: Level[] = LEVELS.map(parseLevel);
    const layers = createLanternLayers();
    let level: Level | undefined;
    let loop: FixedStepLoop | undefined;
    let palette: Palette | undefined;
    let current: LanternState | undefined;
    let light: ReadonlyMap<string, LightLevel> = new Map();
    let pending: Input = {};
    let lastAlpha = 0;
    let shownStats = '';
    let drawnRoom = '';
    let drawnStrip = '';

    container.replaceChildren(layers.element);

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

    function sceneFrame(state: LanternState, alpha: number): SceneFrame {
      return {
        hero: { ...along(state.move, state.hero.x, state.hero.y, alpha), facing: state.hero.facing },
        shadows: state.shadows.map((shadow) => ({ ...along(shadow.move, shadow.x, shadow.y, alpha), dense: shadow.dense })),
        light,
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
    }

    function fit(): void {
      fitLanternLayers(container, layers);
      drawnRoom = '';
      drawnStrip = '';
      draw(lastAlpha);
    }

    function begin(next: Level): void {
      loop?.stop();
      level = next;
      pending = {};
      shownStats = '';
      palette = readPalette(container);
      hud.setLevelLabel(t('level', { number: levels.indexOf(next) + 1 }));
      current = createState(next);
      light = litCells(next, current);
      showStats(current);
      fit();
      loop = startFixedStepLoop({
        stepDuration: STEP_DURATION,
        maxStepsPerFrame: MAX_STEPS_PER_FRAME,
        speed: () => (current?.outcome === 'playing' ? 1 : 0),
        step() {
          if (!current) {
            return true;
          }
          current = step(next, current, pending);
          pending = {};
          light = litCells(next, current);
          showStats(current);
          return current.outcome !== 'playing';
        },
        frame(alpha) {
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
        loop?.pause();
      },
      resume() {
        loop?.resume();
      },
      restart() {
        if (level) {
          begin(level);
        }
      },
      action(actionId) {
        if (actionId === 'lantern') {
          pending = { ...pending, toggleLantern: true };
        } else if (actionId === 'room') {
          pending = { ...pending, backToEntrance: true };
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

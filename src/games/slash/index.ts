import { startFixedStepLoop, type FixedStepLoop } from '../shell/loop';
import type { GameDefinition, HudStat } from '../shell/types';
import { LEVELS } from './levels/levels';
import { angleOf } from './logic/geometry';
import { parseLevel } from './logic/level-parser';
import { referenceInput } from './logic/reference';
import { createState, step } from './logic/slash';
import { DIRECTION_LENGTH, HEARTS, PROJECTILE_SPEED, WAVE_MARKS_TICKS } from './logic/types';
import type { Level, SlashState, StepInput } from './logic/types';
import { createArenaLayers, fitArenaLayers } from './render/canvas';
import { drawDecor, drawScene, readPalette, type Palette, type SceneFrame } from './render/draw';

const STEP_DURATION = 1000 / 60;
const MAX_STEPS_PER_FRAME = 4;
const SLOW_MOTION = 0.2;
const MARK_PULSE_TICKS = 30;
const IDLE: StepInput = { aiming: false, dash: null };


function lerp(from: number, to: number, alpha: number): number {
  return from + (to - from) * alpha;
}

function sceneFrame(level: Level, previous: SlashState, current: SlashState, alpha: number, facing: number): SceneFrame {
  const before = new Map(previous.enemies.map((enemy) => [enemy.id, enemy]));
  const announced = current.waveTimer > 0 && current.waveTimer <= WAVE_MARKS_TICKS;
  return {
    hero: {
      x: lerp(previous.hero.x, current.hero.x, alpha),
      y: lerp(previous.hero.y, current.hero.y, alpha),
      facing,
    },
    enemies: current.enemies.map((enemy) => {
      const from = before.get(enemy.id) ?? enemy;
      return { ...enemy, x: lerp(from.x, enemy.x, alpha), y: lerp(from.y, enemy.y, alpha) };
    }),
    // Projectiles keep no identity from one step to the next: each one is drawn back along its own path.
    projectiles: current.projectiles.map(({ x, y, dir }) => {
      const back = ((1 - alpha) * (current.tick - previous.tick) * PROJECTILE_SPEED) / DIRECTION_LENGTH;
      return { x: x - dir.x * back, y: y - dir.y * back };
    }),
    marks: announced ? (level.waves[current.wave] ?? []).map((spawn) => spawn.at) : [],
    pulse: (current.tick % MARK_PULSE_TICKS) / MARK_PULSE_TICKS,
  };
}

const slash: GameDefinition = {
  create(context) {
    const { container, t, hud } = context;
    const levels: Level[] = LEVELS.map(parseLevel);
    const layers = createArenaLayers();
    // Provisional, until the controls (step 6 of BUILD-PLAN.md): /slash/?reference plays the reference strategy, and
    // /slash/?reference=17 does so on level 17. Development builds only.
    const reference = import.meta.env.DEV ? new URLSearchParams(window.location.search).get('reference') : null;
    const autoplay = reference !== null;
    let level: Level | undefined;
    let loop: FixedStepLoop | undefined;
    let palette: Palette | undefined;
    let lastFrame: { previous: SlashState; current: SlashState; alpha: number } | undefined;
    let heroFacing = -90;
    let shownStats = '';

    container.replaceChildren(layers.element);

    function showStats(state: SlashState): void {
      if (!level) {
        return;
      }
      const stats: HudStat[] = [
        { id: 'hearts', label: t('stats.hearts'), value: `${state.hero.hearts}/${HEARTS}` },
        { id: 'wave', label: t('stats.wave'), value: `${state.wave + 1}/${level.waves.length}` },
      ];
      const key = stats.map((stat) => stat.value).join('|');
      if (key !== shownStats) {
        shownStats = key;
        hud.setStats(stats);
      }
    }

    function draw(previous: SlashState, current: SlashState, alpha: number): void {
      if (!level || !palette) {
        return;
      }
      lastFrame = { previous, current, alpha };
      if (current.hero.dash) {
        heroFacing = angleOf(current.hero.dash.dir);
      }
      layers.element.classList.toggle('slash-slowed', current.slowed);
      drawScene(layers.scene, level, sceneFrame(level, previous, current, alpha, heroFacing), palette);
    }

    function fit(): void {
      fitArenaLayers(container, layers);
      if (level && palette) {
        drawDecor(layers.decor, level, palette, layers.curtain);
      }
      if (lastFrame) {
        draw(lastFrame.previous, lastFrame.current, lastFrame.alpha);
      }
    }

    function complete(state: SlashState): void {
      if (!level) {
        return;
      }
      context.complete(
        state.outcome === 'won'
          ? {
              status: state.hitsTaken === 0 ? 'perfect' : 'completed',
              stats: [{ label: t('stats.hitsTaken'), value: String(state.hitsTaken) }],
            }
          : { status: 'failed', stats: [{ label: t('stats.wave'), value: `${state.wave + 1}/${level.waves.length}` }] },
      );
    }

    function begin(next: Level): void {
      loop?.stop();
      level = next;
      shownStats = '';
      lastFrame = undefined;
      heroFacing = -90;
      palette = readPalette(container);
      hud.setLevelLabel(t('level', { number: levels.indexOf(next) + 1 }));
      let previous = createState(next);
      let current = previous;
      showStats(current);
      fit();
      draw(current, current, 0);
      loop = startFixedStepLoop({
        stepDuration: STEP_DURATION,
        maxStepsPerFrame: MAX_STEPS_PER_FRAME,
        speed: () => (current.outcome !== 'playing' ? 0 : current.slowed ? SLOW_MOTION : 1),
        step() {
          previous = current;
          current = step(next, current, autoplay ? referenceInput(next, current) : IDLE);
          showStats(current);
          if (current.outcome === 'playing') {
            return false;
          }
          complete(current);
          return true;
        },
        frame(alpha) {
          draw(previous, current, alpha);
        },
      });
    }

    return {
      start(levelId) {
        const requested = autoplay ? levels[Number(reference) - 1] : undefined;
        const next = requested ?? levels.find((candidate) => candidate.id === levelId) ?? levels[0];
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

export default slash;

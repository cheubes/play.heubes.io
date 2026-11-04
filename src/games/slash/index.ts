import { startFixedStepLoop, type FixedStepLoop } from '../shell/loop';
import type { GameDefinition, HudStat, LevelResult } from '../shell/types';
import { LEVELS } from './levels/levels';
import { angleOf, direction, distanceSquared, moveAlong } from './logic/geometry';
import { parseLevel } from './logic/level-parser';
import { getLevelEntries, getLevelResult, parseSave, saveResult } from './logic/progress';
import { createState, previewDash, step } from './logic/slash';
import {
  ARENA_SIZE,
  CELL_SIZE,
  DIRECTION_LENGTH,
  ENEMY_RADIUS,
  GAUGE_MAX,
  HEARTS,
  HERO_RADIUS,
  PROJECTILE_SPEED,
  WAVE_MARKS_TICKS,
} from './logic/types';
import type { Enemy, Level, SlashState } from './logic/types';
import { createArenaLayers, fitArenaLayers, toArena } from './render/canvas';
import { drawDecor, drawScene, readPalette, type Palette, type SceneFrame } from './render/draw';
import { createEffects, type Effects } from './render/effects';
import { bindControls, defaultInputSource, type InputSource } from './render/input';
import { createSounds } from './render/sounds';

const STEP_DURATION = 1000 / 60;
const MAX_STEPS_PER_FRAME = 4;
const SLOW_MOTION = 0.2;
const MARK_PULSE_TICKS = 30;
const BLINK_TICKS = 5;
const SHAKE_DURATION = 150;
const SHAKE = ['0, 0', '3px, -2px', '-3px, 2px', '2px, 1px', '0, 0'];
const INDICATOR_INSET = 4;

function lerp(from: number, to: number, alpha: number): number {
  return from + (to - from) * alpha;
}

// Where the strings of a puppet are cut: above its head.
function stringPoint(enemy: Enemy): { x: number; y: number } {
  return { x: enemy.x, y: enemy.y - ENEMY_RADIUS[enemy.type] * 1.15 };
}

const slash: GameDefinition = {
  getLevels(storage) {
    return getLevelEntries(LEVELS, parseSave(storage.read()));
  },

  create(context) {
    const { container, t, hud, signal } = context;
    const levels: Level[] = LEVELS.map(parseLevel);
    const layers = createArenaLayers();
    const pluralRules = new Intl.PluralRules(context.locale);
    const sounds = createSounds(context.audio);
    let level: Level | undefined;
    let loop: FixedStepLoop | undefined;
    let palette: Palette | undefined;
    let previous: SlashState | undefined;
    let current: SlashState | undefined;
    let lastAlpha = 0;
    let heroFacing = -90;
    let shownStats = '';
    let reducedMotion = false;
    let effects: Effects = createEffects(false);
    let inputSource: InputSource = defaultInputSource();
    let indicatorPlacement = '';
    // Strings cut since the start of the current dash: each one is plucked a little higher.
    let cutsInDash = 0;
    // Result of the finished level, until the end animation hands it to the host.
    let pendingResult: LevelResult | undefined;

    container.replaceChildren(layers.element);

    const controls = bindControls(container, signal, {
      hero: () => current?.hero ?? { x: 0, y: 0 },
      toArena: (clientX, clientY) => toArena(layers, clientX, clientY),
      onGesture(source) {
        inputSource = source;
        effects.finish();
        for (const animation of layers.element.getAnimations()) {
          animation.finish();
        }
        handOver();
      },
    });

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

    function announceWave(state: SlashState): void {
      if (level) {
        sounds.wave();
        context.announce(t('announce.wave', { number: state.wave + 1, total: level.waves.length }));
      }
    }

    function sceneFrame(state: SlashState, before: SlashState, alpha: number): SceneFrame {
      if (!level) {
        throw new Error('Slash draws a scene without a level.');
      }
      const earlier = new Map(before.enemies.map((enemy) => [enemy.id, enemy]));
      const announced = state.waveTimer > 0 && state.waveTimer <= WAVE_MARKS_TICKS;
      const { invulnerable } = state.hero;
      const blink = Math.floor(invulnerable / BLINK_TICKS) % 2 === 1;
      const aim = controls.aiming() ? controls.direction() : null;
      const preview = aim && previewDash(level, state, aim);
      const ending = effects.ending();
      const fading = ending?.outcome === 'lost' ? 1 - ending.progress : 1;
      return {
        hero: {
          x: lerp(before.hero.x, state.hero.x, alpha),
          y: lerp(before.hero.y, state.hero.y, alpha),
          facing: heroFacing,
          opacity: fading * (invulnerable === 0 ? 1 : reducedMotion ? 0.5 : blink ? 0.25 : 1),
        },
        enemies: state.enemies.map((enemy) => {
          const from = earlier.get(enemy.id) ?? enemy;
          return {
            ...enemy,
            x: lerp(from.x, enemy.x, alpha),
            y: lerp(from.y, enemy.y, alpha),
            lift: effects.lift(enemy.id),
            glowing: effects.glowing(enemy.id),
          };
        }),
        // Projectiles keep no identity from one step to the next: each one is drawn back along its own path.
        projectiles: state.projectiles.map(({ x, y, dir }) => {
          const back = ((1 - alpha) * (state.tick - before.tick) * PROJECTILE_SPEED) / DIRECTION_LENGTH;
          return { x: x - dir.x * back, y: y - dir.y * back };
        }),
        marks: announced ? (level.waves[state.wave] ?? []).map((spawn) => spawn.at) : [],
        pulse: (state.tick % MARK_PULSE_TICKS) / MARK_PULSE_TICKS,
        light: ending?.outcome === 'won' ? ending.progress : 0,
        aim: preview ? { end: preview.end, shield: preview.shield } : null,
        gauge: controls.aiming() || state.gauge < GAUGE_MAX ? state.gauge / GAUGE_MAX : null,
        pixel: layers.cellSize > 0 ? CELL_SIZE / layers.cellSize : 0,
      };
    }

    // Under the hero, kept inside the arena, until the first gesture.
    function showIndicator(state: SlashState): void {
      layers.indicator.hidden = state.started;
      if (state.started || layers.cellSize === 0) {
        return;
      }
      const text = t(`indicator.${inputSource}`);
      const pixelsPerUnit = layers.cellSize / CELL_SIZE;
      const curtain = layers.curtain * pixelsPerUnit;
      const arena = layers.cellSize * ARENA_SIZE;
      const placement = `${text}|${arena}`;
      if (placement === indicatorPlacement) {
        return;
      }
      indicatorPlacement = placement;
      layers.indicator.textContent = text;
      const halfWidth = layers.indicator.offsetWidth / 2 + INDICATOR_INSET;
      const center = Math.min(Math.max(state.hero.x * pixelsPerUnit, halfWidth), arena - halfWidth);
      layers.indicator.style.left = `${curtain + center}px`;
      layers.indicator.style.top = `${curtain + (state.hero.y + HERO_RADIUS * 1.5) * pixelsPerUnit}px`;
    }

    function draw(alpha: number): void {
      if (!level || !palette || !current || !previous) {
        return;
      }
      lastAlpha = alpha;
      if (current.hero.dash) {
        heroFacing = angleOf(current.hero.dash.dir);
      }
      layers.element.classList.toggle('slash-slowed', current.slowed);
      const ending = effects.ending();
      if (ending?.outcome === 'won') {
        drawDecor(layers.decor, level, palette, layers.curtain, ending.progress);
      }
      drawScene(layers.scene, level, sceneFrame(current, previous, alpha), palette, effects);
      showIndicator(current);
    }

    function fit(): void {
      fitArenaLayers(container, layers);
      indicatorPlacement = '';
      if (level && palette) {
        drawDecor(layers.decor, level, palette, layers.curtain);
      }
      draw(lastAlpha);
    }

    function react(before: SlashState, state: SlashState): void {
      sounds.aim(state.slowed);
      if (state.hero.dash && !before.hero.dash) {
        cutsInDash = 0;
        sounds.dash();
      }
      if (before.hero.dash || state.hero.dash) {
        effects.trail({ x: before.hero.x, y: before.hero.y }, { x: state.hero.x, y: state.hero.y });
      }
      const after = new Map(state.enemies.map((enemy) => [enemy.id, enemy]));
      for (const enemy of before.enemies) {
        const next = after.get(enemy.id);
        if (!next) {
          effects.cut(stringPoint(enemy));
          effects.collapse(enemy);
          sounds.cut(cutsInDash++);
        } else if (next.health < enemy.health) {
          effects.cut(stringPoint(next));
          sounds.cut(cutsInDash++);
        }
      }
      const earlier = new Map(before.enemies.map((enemy) => [enemy.id, enemy]));
      if (state.enemies.some((enemy) => enemy.windup !== null && !earlier.get(enemy.id)?.windup)) {
        sounds.windup();
      }
      if (state.hero.stun > 0 && before.hero.stun === 0) {
        sounds.shield();
        const { hero } = state;
        const shield = state.enemies
          .filter((enemy) => enemy.type === 'shield')
          .reduce<Enemy | undefined>(
            (nearest, enemy) => (nearest && distanceSquared(nearest, hero) <= distanceSquared(enemy, hero) ? nearest : enemy),
            undefined,
          );
        if (shield) {
          effects.block(moveAlong(shield, direction(hero.x - shield.x, hero.y - shield.y), ENEMY_RADIUS.shield), shield.id);
        }
      }
      const arrived = state.enemies.filter((enemy) => !before.enemies.some((other) => other.id === enemy.id));
      if (arrived.length > 0) {
        effects.arrive(arrived.map((enemy) => enemy.id));
      }
      if (state.hero.hearts < before.hero.hearts) {
        sounds.hit();
        if (!reducedMotion) {
          layers.element.animate(
            SHAKE.map((offset) => ({ transform: `translate(${offset})` })),
            { duration: SHAKE_DURATION },
          );
        }
        const form = pluralRules.select(state.hero.hearts) === 'one' ? 'one' : 'other';
        context.announce(t(`announce.hit.${form}`, { hearts: state.hero.hearts }));
      }
      if (state.wave > before.wave) {
        announceWave(state);
      }
    }

    function handOver(): void {
      if (pendingResult && effects.ending()?.progress === 1) {
        const result = pendingResult;
        pendingResult = undefined;
        loop?.stop();
        controls.setEnabled(false);
        context.complete(result);
      }
    }

    // Saved as soon as the level ends, so that leaving during the end animation keeps the progress.
    function end(state: SlashState): void {
      if (!level) {
        return;
      }
      const run = {
        outcome: state.outcome === 'won' ? ('won' as const) : ('lost' as const),
        ticks: state.tick,
        hitsTaken: state.hitsTaken,
        wave: state.wave + 1,
        waveCount: level.waves.length,
      };
      pendingResult = getLevelResult(t, run, saveResult(context.storage, level.id, run));
      sounds.aim(false);
      if (run.outcome === 'won') {
        sounds.victory();
      } else {
        sounds.defeat();
      }
      effects.end(run.outcome);
      if (reducedMotion) {
        effects.finish();
      }
      handOver();
    }

    function begin(next: Level): void {
      loop?.stop();
      level = next;
      shownStats = '';
      indicatorPlacement = '';
      pendingResult = undefined;
      cutsInDash = 0;
      sounds.aim(false);
      heroFacing = -90;
      palette = readPalette(container);
      reducedMotion = context.reducedMotion();
      effects = createEffects(reducedMotion);
      controls.setEnabled(true);
      hud.setLevelLabel(t('level', { number: levels.indexOf(next) + 1 }));
      previous = createState(next);
      current = previous;
      showStats(current);
      announceWave(current);
      fit();
      loop = startFixedStepLoop({
        stepDuration: STEP_DURATION,
        maxStepsPerFrame: MAX_STEPS_PER_FRAME,
        speed: () => (!current || current.outcome !== 'playing' ? 0 : current.slowed ? SLOW_MOTION : 1),
        step() {
          if (!current) {
            return true;
          }
          previous = current;
          current = step(next, current, { aiming: controls.aiming(), dash: controls.takeDash() });
          react(previous, current);
          showStats(current);
          if (current.outcome === 'playing') {
            return false;
          }
          end(current);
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
        const next = levels.find((candidate) => candidate.id === levelId) ?? levels[0];
        if (next) {
          begin(next);
        }
      },
      pause() {
        controls.setEnabled(false);
        sounds.aim(false);
        loop?.pause();
        for (const animation of layers.element.getAnimations()) {
          animation.pause();
        }
        draw(lastAlpha);
      },
      resume() {
        controls.setEnabled(pendingResult !== undefined || current?.outcome === 'playing');
        loop?.resume();
        for (const animation of layers.element.getAnimations()) {
          animation.play();
        }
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
        sounds.aim(false);
        container.replaceChildren();
      },
    };
  },
};

export default slash;

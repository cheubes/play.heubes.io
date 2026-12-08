import { startFixedStepLoop } from '../../shell/loop';
import { step } from '../logic/simulation';
import { TICK_MS } from '../logic/types';
import type { DeltaState, Level } from '../logic/types';

const MAX_STEPS_PER_FRAME = 5;
const START_DELAY = 3000;

export interface LoopCallbacks {
  onStep(previous: DeltaState, current: DeltaState): void;
  // alpha: share of the next step already elapsed, to interpolate the units.
  // elapsed: milliseconds since the previous frame, 0 after a pause.
  onFrame(current: DeltaState, alpha: number, elapsed: number): void;
  onEnd(state: DeltaState): void;
}

export interface GameLoop {
  state(): DeltaState;
  // An order, applied between two steps: it starts the time at once.
  apply(next: DeltaState): void;
  pause(): void;
  resume(): void;
  stop(): void;
}

export function startLoop(level: Level, initial: DeltaState, callbacks: LoopCallbacks): GameLoop {
  let current = initial;
  let waited = 0;

  // The time stands still until the first order or the start delay, and after the end of the level.
  const loop = startFixedStepLoop({
    stepDuration: TICK_MS,
    maxStepsPerFrame: MAX_STEPS_PER_FRAME,
    speed: () => (current.outcome === 'playing' && waited >= START_DELAY ? 1 : 0),
    step() {
      const previous = current;
      current = step(level, previous);
      callbacks.onStep(previous, current);
      if (current.outcome === 'playing') {
        return false;
      }
      callbacks.onEnd(current);
      return true;
    },
    frame(alpha, elapsed) {
      if (current.outcome === 'playing' && waited < START_DELAY) {
        waited += elapsed;
      }
      callbacks.onFrame(current, alpha, elapsed);
    },
  });

  return {
    state() {
      return current;
    },
    apply(next) {
      current = next;
      waited = START_DELAY;
    },
    pause: loop.pause,
    resume: loop.resume,
    stop: loop.stop,
  };
}

import { startFixedStepLoop } from '../../shell/loop';
import { step } from '../logic/leap';
import type { LeapState, Level } from '../logic/types';

const STEP_DURATION = 1000 / 60;
const MAX_STEPS_PER_FRAME = 4;

export interface LoopCallbacks {
  onStep(previous: LeapState, current: LeapState): void;
  // alpha: share of the next step already elapsed, to interpolate between the two states.
  // elapsed: milliseconds since the previous frame, 0 after a pause.
  onFrame(previous: LeapState, current: LeapState, alpha: number, elapsed: number): void;
  onComplete(state: LeapState): void;
}

export interface GameLoop {
  press(): void;
  pause(): void;
  resume(): void;
  stop(): void;
}

export function startLoop(level: Level, initial: LeapState, callbacks: LoopCallbacks): GameLoop {
  let previous = initial;
  let current = initial;
  let pressed = false;

  // Once the level is complete, frames go on without steps, for the exit animation, until stop().
  const loop = startFixedStepLoop({
    stepDuration: STEP_DURATION,
    maxStepsPerFrame: MAX_STEPS_PER_FRAME,
    speed: () => (current.outcome === 'complete' ? 0 : 1),
    step() {
      previous = current;
      current = step(level, current, pressed);
      pressed = false;
      callbacks.onStep(previous, current);
      if (current.outcome !== 'complete') {
        return false;
      }
      callbacks.onComplete(current);
      return true;
    },
    frame(alpha, elapsed) {
      callbacks.onFrame(previous, current, current.outcome === 'complete' ? 1 : alpha, elapsed);
    },
  });

  return {
    press() {
      pressed = true;
    },
    pause() {
      loop.pause();
      pressed = false;
    },
    resume: loop.resume,
    stop: loop.stop,
  };
}

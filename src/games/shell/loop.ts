export interface FixedStepOptions {
  stepDuration: number;
  // Beyond this many steps in one frame, the delay is dropped rather than caught up, so that the display does not
  // freeze after a slowdown.
  maxStepsPerFrame: number;
  // Game milliseconds per real millisecond, read at each frame: 0 holds the time, 0.2 slows it down.
  speed(): number;
  // Returns true when the step ends the level: the remaining delay is then dropped.
  step(): boolean;
  // alpha: share of the next step already elapsed, to interpolate. elapsed: real milliseconds since the previous
  // frame, 0 after a pause.
  frame(alpha: number, elapsed: number): void;
}

export interface FixedStepLoop {
  pause(): void;
  resume(): void;
  stop(): void;
}

export function startFixedStepLoop(options: FixedStepOptions): FixedStepLoop {
  const { stepDuration, maxStepsPerFrame } = options;
  let accumulated = 0;
  let lastTime: number | undefined;
  let frame: number | undefined;
  let running = true;

  function advance(elapsed: number): void {
    accumulated += elapsed * options.speed();
    let steps = 0;
    while (accumulated >= stepDuration && steps < maxStepsPerFrame) {
      accumulated -= stepDuration;
      steps++;
      if (options.step()) {
        accumulated = 0;
        return;
      }
    }
    accumulated %= stepDuration;
  }

  function tick(time: number): void {
    frame = undefined;
    const elapsed = lastTime === undefined ? 0 : time - lastTime;
    lastTime = time;
    advance(elapsed);
    options.frame(accumulated / stepDuration, elapsed);
    schedule();
  }

  function schedule(): void {
    if (running && frame === undefined) {
      frame = requestAnimationFrame(tick);
    }
  }

  function cancel(): void {
    if (frame !== undefined) {
      cancelAnimationFrame(frame);
      frame = undefined;
    }
  }

  schedule();

  return {
    pause() {
      cancel();
      accumulated = 0;
      lastTime = undefined;
    },
    resume() {
      schedule();
    },
    stop() {
      running = false;
      cancel();
    },
  };
}

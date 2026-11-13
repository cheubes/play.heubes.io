import type { Cell, Direction, Input } from '../logic/types';

const DRAG_THRESHOLD = 24;
const ARROWS: Record<string, Direction> = {
  ArrowUp: 'up',
  ArrowRight: 'right',
  ArrowDown: 'down',
  ArrowLeft: 'left',
};

export interface ControlsHost {
  toCell(clientX: number, clientY: number): Cell | undefined;
  // Every input, before it is handled: it finishes the decorative effects in progress, and may disable the controls.
  onInput(): void;
}

export interface Controls {
  // The input gathered since the previous step, read at the start of each step.
  take(): Input;
  // Disabled during a pause: what is held is released.
  setEnabled(enabled: boolean): void;
}

interface Pointer {
  id: number;
  // Where the drag direction is measured from: the start of the gesture, then each point where it was read.
  anchorX: number;
  anchorY: number;
  dragged: boolean;
  direction: Direction | null;
}

function dominantDirection(dx: number, dy: number): Direction {
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx > 0 ? 'right' : 'left';
  }
  return dy > 0 ? 'down' : 'up';
}

// A held direction is sent at every step while it lasts, and released once with hold: null.
export function bindControls(container: HTMLElement, signal: AbortSignal, host: ControlsHost): Controls {
  let enabled = true;
  let pending: Input = {};
  // Arrows held down, the last one pressed at the end: it wins.
  const arrows: Direction[] = [];
  // The last arrow pressed since the previous step, so that a press shorter than a step still counts.
  let pressed: Direction | null = null;
  let pointer: Pointer | undefined;

  function held(): Direction | null {
    return pointer?.direction ?? arrows.at(-1) ?? null;
  }

  function releaseIfIdle(): void {
    if (held() === null) {
      pending = { ...pending, hold: null };
    }
  }

  function endPointer(): void {
    if (pointer && container.hasPointerCapture(pointer.id)) {
      container.releasePointerCapture(pointer.id);
    }
    pointer = undefined;
  }

  container.addEventListener(
    'pointerdown',
    (event) => {
      if (!enabled || pointer || (event.pointerType === 'mouse' && event.button !== 0)) {
        return;
      }
      host.onInput();
      if (!enabled) {
        return;
      }
      container.setPointerCapture(event.pointerId);
      pointer = { id: event.pointerId, anchorX: event.clientX, anchorY: event.clientY, dragged: false, direction: null };
    },
    { signal },
  );
  container.addEventListener(
    'pointermove',
    (event) => {
      if (!pointer || event.pointerId !== pointer.id) {
        return;
      }
      const dx = event.clientX - pointer.anchorX;
      const dy = event.clientY - pointer.anchorY;
      if (Math.hypot(dx, dy) > DRAG_THRESHOLD) {
        pointer.dragged = true;
        pointer.direction = dominantDirection(dx, dy);
        pointer.anchorX = event.clientX;
        pointer.anchorY = event.clientY;
      }
    },
    { signal },
  );
  container.addEventListener(
    'pointerup',
    (event) => {
      if (!pointer || event.pointerId !== pointer.id) {
        return;
      }
      const tapped = !pointer.dragged;
      endPointer();
      if (tapped) {
        const cell = host.toCell(event.clientX, event.clientY);
        if (cell) {
          pending = { ...pending, goTo: cell };
        }
      } else {
        releaseIfIdle();
      }
    },
    { signal },
  );
  container.addEventListener(
    'pointercancel',
    (event) => {
      if (pointer && event.pointerId === pointer.id) {
        endPointer();
        releaseIfIdle();
      }
    },
    { signal },
  );
  container.addEventListener(
    'keydown',
    (event) => {
      const arrow = ARROWS[event.key];
      if (arrow === undefined && event.key !== ' ' && event.key !== 'Backspace') {
        return;
      }
      event.preventDefault();
      if (!enabled || event.repeat) {
        return;
      }
      host.onInput();
      if (!enabled) {
        return;
      }
      if (arrow !== undefined) {
        const index = arrows.indexOf(arrow);
        if (index >= 0) {
          arrows.splice(index, 1);
        }
        arrows.push(arrow);
        pressed = arrow;
      } else if (event.key === ' ') {
        pending = { ...pending, toggleLantern: true };
      } else {
        pending = { ...pending, backToEntrance: true };
      }
    },
    { signal },
  );
  container.addEventListener(
    'keyup',
    (event) => {
      const arrow = ARROWS[event.key];
      if (arrow === undefined || !arrows.includes(arrow)) {
        return;
      }
      event.preventDefault();
      arrows.splice(arrows.indexOf(arrow), 1);
      releaseIfIdle();
    },
    { signal },
  );

  return {
    take() {
      const direction = held() ?? pressed;
      const input = direction === null ? pending : { ...pending, hold: direction };
      pending = direction !== null && held() === null ? { hold: null } : {};
      pressed = null;
      return input;
    },
    setEnabled(value) {
      enabled = value;
      if (!value) {
        endPointer();
        arrows.length = 0;
        pressed = null;
        pending = { hold: null };
      }
    },
  };
}

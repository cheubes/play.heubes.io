import { direction, distanceSquared } from '../logic/geometry';
import { HERO_RADIUS } from '../logic/types';
import type { Vector } from '../logic/types';

export type InputSource = 'pointer' | 'keyboard';

const DRAG_THRESHOLD = 24;
const DIAGONAL_GRACE = 100;
const ARROWS: Record<string, Vector> = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
};

export interface ControlsHost {
  // The hero, and a point given in client coordinates, in simulation units.
  hero(): Vector;
  toArena(clientX: number, clientY: number): Vector;
  // Every gesture, before it is handled: it finishes the effects in progress, and may disable the controls.
  onGesture(source: InputSource): void;
}

export interface Controls {
  aiming(): boolean;
  // Direction of the aim in progress, for the aim line; null while it has none yet.
  direction(): Vector | null;
  // The dash requested since the previous step, read at the start of each step.
  takeDash(): Vector | null;
  // Disabled during a pause: the aim in progress is abandoned, without a dash.
  setEnabled(enabled: boolean): void;
}

// Before any input, the start indicator assumes the device's main input.
export function defaultInputSource(): InputSource {
  return window.matchMedia('(pointer: coarse)').matches ? 'pointer' : 'keyboard';
}

function towards(host: ControlsHost, target: Vector): Vector | null {
  const hero = host.hero();
  if (distanceSquared(hero, target) <= HERO_RADIUS ** 2) {
    return null;
  }
  return direction(target.x - hero.x, target.y - hero.y);
}

export function bindControls(container: HTMLElement, signal: AbortSignal, host: ControlsHost): Controls {
  let enabled = true;
  let dash: Vector | null = null;
  let pointer: { id: number; startX: number; startY: number; x: number; y: number; dragged: boolean } | undefined;
  const held = new Set<string>();
  let keyDirection: Vector | null = null;
  // A diagonal that loses one of its arrows is kept for a moment, in case the other one is released too.
  let diagonalReleasedAt: number | undefined;

  function heldDirection(): Vector | null {
    let x = 0;
    let y = 0;
    for (const key of held) {
      x += ARROWS[key]?.x ?? 0;
      y += ARROWS[key]?.y ?? 0;
    }
    return x === 0 && y === 0 ? keyDirection : direction(x, y);
  }

  function currentKeyDirection(now: number): Vector | null {
    if (diagonalReleasedAt !== undefined && now - diagonalReleasedAt > DIAGONAL_GRACE) {
      diagonalReleasedAt = undefined;
      keyDirection = heldDirection();
    }
    return keyDirection;
  }

  function pointerDirection(): Vector | null {
    if (!pointer) {
      return null;
    }
    return pointer.dragged
      ? direction(pointer.x - pointer.startX, pointer.y - pointer.startY)
      : towards(host, host.toArena(pointer.x, pointer.y));
  }

  function abandon(): void {
    if (pointer && container.hasPointerCapture(pointer.id)) {
      container.releasePointerCapture(pointer.id);
    }
    pointer = undefined;
    held.clear();
    keyDirection = null;
    diagonalReleasedAt = undefined;
    dash = null;
  }

  container.addEventListener(
    'pointerdown',
    (event) => {
      if (!enabled || pointer || held.size > 0 || (event.pointerType === 'mouse' && event.button !== 0)) {
        return;
      }
      host.onGesture('pointer');
      if (!enabled) {
        return;
      }
      container.setPointerCapture(event.pointerId);
      const { clientX: x, clientY: y } = event;
      pointer = { id: event.pointerId, startX: x, startY: y, x, y, dragged: false };
    },
    { signal },
  );
  container.addEventListener(
    'pointermove',
    (event) => {
      if (!pointer || event.pointerId !== pointer.id) {
        return;
      }
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.dragged ||= Math.hypot(pointer.x - pointer.startX, pointer.y - pointer.startY) > DRAG_THRESHOLD;
    },
    { signal },
  );
  container.addEventListener(
    'pointerup',
    (event) => {
      if (!pointer || event.pointerId !== pointer.id) {
        return;
      }
      host.onGesture('pointer');
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      dash = pointerDirection();
      pointer = undefined;
    },
    { signal },
  );
  container.addEventListener(
    'pointercancel',
    (event) => {
      if (pointer && event.pointerId === pointer.id) {
        pointer = undefined;
      }
    },
    { signal },
  );
  container.addEventListener(
    'keydown',
    (event) => {
      if (!(event.key in ARROWS)) {
        return;
      }
      event.preventDefault();
      if (!enabled || event.repeat || pointer) {
        return;
      }
      host.onGesture('keyboard');
      if (!enabled) {
        return;
      }
      held.add(event.key);
      diagonalReleasedAt = undefined;
      keyDirection = heldDirection();
    },
    { signal },
  );
  container.addEventListener(
    'keyup',
    (event) => {
      if (!held.delete(event.key)) {
        return;
      }
      event.preventDefault();
      host.onGesture('keyboard');
      const kept = currentKeyDirection(event.timeStamp);
      if (held.size === 0) {
        dash = kept;
        keyDirection = null;
        diagonalReleasedAt = undefined;
        return;
      }
      if (kept && kept.x !== 0 && kept.y !== 0) {
        diagonalReleasedAt ??= event.timeStamp;
      } else {
        keyDirection = heldDirection();
      }
    },
    { signal },
  );

  return {
    aiming() {
      return pointer !== undefined || held.size > 0;
    },
    direction() {
      return pointer ? pointerDirection() : currentKeyDirection(performance.now());
    },
    takeDash() {
      const taken = dash;
      dash = null;
      return taken;
    },
    setEnabled(value) {
      enabled = value;
      if (!value) {
        abandon();
      }
    },
  };
}

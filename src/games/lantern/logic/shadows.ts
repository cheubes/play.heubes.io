import { offset, positionKey, roomOf } from './level-parser';
import {
  advanceMovement,
  distanceField,
  distanceSquared,
  fieldAt,
  hasCrate,
  isOpenGround,
  sameCell,
  stepCloser,
} from './pathing';
import { CHASE_DISTANCE, CHASE_STEP_TICKS, DIRECTIONS, PATROL_STEP_TICKS } from './types';
import type { Cell, LanternState, Level, LightLevel, Room, Shadow } from './types';

export function spawnShadows(room: Room): Shadow[] {
  return room.shadows.map(({ at, dense, patrol }, id) => ({
    id,
    x: at[0],
    y: at[1],
    dense,
    move: null,
    chasing: false,
    patrolIndex: Math.max(0, patrol.findIndex((cell) => sameCell(cell, at))),
  }));
}

function moved(shadow: Shadow, to: Cell, ticks: number, changes: Partial<Shadow>): Shadow {
  return {
    ...shadow,
    ...changes,
    x: to[0],
    y: to[1],
    move: { from: [shadow.x, shadow.y], to, duration: ticks, remaining: ticks },
  };
}

// Moves the shadows of the room one after the other, each one seeing those before it at their new cell. A shadow that
// cannot flee the light it stands in fades away until the hero enters the room again.
export function moveShadows(level: Level, state: LanternState, light: ReadonlyMap<string, LightLevel>): Shadow[] {
  const room = roomOf(level, state.room);
  const hero: Cell = [state.hero.x, state.hero.y];
  const isWalkable = (cell: Cell) => isOpenGround(room, state, cell) && !hasCrate(state, room.at, cell);
  const isDark = (cell: Cell) => !light.has(positionKey(cell));
  const isDarkWalkable = (cell: Cell) => isWalkable(cell) && isDark(cell);
  const chase = distanceField(isDarkWalkable, hero);

  const shadows: (Shadow | null)[] = [...state.shadows];
  for (const [index, current] of state.shadows.entries()) {
    const shadow = { ...current, move: advanceMovement(current.move) };
    const cell: Cell = [shadow.x, shadow.y];
    const isFree = (target: Cell) =>
      !shadows.some(
        (other, otherIndex) => other !== null && otherIndex !== index && sameCell([other.x, other.y], target),
      );
    const lightHere = light.get(positionKey(cell));
    const isSafe = (target: Cell) => (shadow.dense ? light.get(positionKey(target)) !== 'strong' : isDark(target));

    if (shadow.dense ? lightHere === 'strong' : lightHere !== undefined) {
      let refuge: { cell: Cell; distance: number } | undefined;
      for (const direction of DIRECTIONS) {
        const target = offset(cell, direction);
        const distance = distanceSquared(target, hero);
        const isFarther = refuge === undefined || distance > refuge.distance;
        if (isWalkable(target) && isFree(target) && isSafe(target) && isFarther) {
          refuge = { cell: target, distance };
        }
      }
      shadows[index] = refuge ? moved(shadow, refuge.cell, CHASE_STEP_TICKS, { chasing: false }) : null;
      continue;
    }
    if (shadow.dense || shadow.move !== null) {
      shadows[index] = shadow;
      continue;
    }
    if (fieldAt(chase, cell) <= CHASE_DISTANCE) {
      const next = stepCloser(chase, cell, isFree);
      shadows[index] = next ? moved(shadow, next, CHASE_STEP_TICKS, { chasing: true }) : { ...shadow, chasing: true };
      continue;
    }

    const { patrol } = room.shadows[shadow.id] ?? { patrol: [] };
    const target = patrol[shadow.patrolIndex];
    let next: Cell | undefined;
    let patrolIndex = shadow.patrolIndex;
    if (target === undefined || patrol.length < 2) {
      next = undefined;
    } else if (sameCell(cell, target)) {
      // Patrols may pass twice through the same cell, so the shadow keeps the index of the cell it is at or heads to.
      patrolIndex = (shadow.patrolIndex + 1) % patrol.length;
      const following = patrol[patrolIndex] as Cell;
      next = isDarkWalkable(following) && isFree(following) ? following : undefined;
    } else {
      next = stepCloser(distanceField(isDarkWalkable, target), cell, isFree);
    }
    shadows[index] = next
      ? moved(shadow, next, PATROL_STEP_TICKS, { chasing: false, patrolIndex })
      : { ...shadow, chasing: false };
  }
  return shadows.filter((shadow) => shadow !== null);
}

import type { Combatant } from "../model/Combatant.ts";
import type { WorldBounds } from "../model/WorldBounds.ts";

export function resolveHorizontalCollision(
  first: Combatant,
  second: Combatant,
  previousCenterX: ReadonlyMap<string, number>,
  bounds: WorldBounds,
): void {
  const firstPreviousX = previousCenterX.get(first.id);
  const secondPreviousX = previousCenterX.get(second.id);

  if (firstPreviousX === undefined || secondPreviousX === undefined) {
    throw new Error("Previous positions must exist for both combatants.");
  }

  const [left, right] =
    firstPreviousX < secondPreviousX ||
    (firstPreviousX === secondPreviousX && first.id < second.id)
      ? [first, second]
      : [second, first];
  const requiredSeparation = left.halfWidth + right.halfWidth;
  const currentSeparation = right.centerX - left.centerX;

  if (currentSeparation >= requiredSeparation) {
    return;
  }

  const overlap = requiredSeparation - currentSeparation;
  const leftMin = bounds.minX + left.halfWidth;
  const rightMax = bounds.maxX - right.halfWidth;
  const leftCapacity = left.centerX - leftMin;
  const rightCapacity = rightMax - right.centerX;

  let moveLeft = Math.min(overlap / 2, leftCapacity);
  let moveRight = Math.min(overlap / 2, rightCapacity);
  let remaining = overlap - moveLeft - moveRight;

  const additionalLeft = Math.min(remaining, leftCapacity - moveLeft);
  moveLeft += additionalLeft;
  remaining -= additionalLeft;

  const additionalRight = Math.min(remaining, rightCapacity - moveRight);
  moveRight += additionalRight;
  remaining -= additionalRight;

  if (remaining > Number.EPSILON) {
    throw new RangeError("The world is too narrow to separate the combatants.");
  }

  left.setCenterX(left.centerX - moveLeft);
  right.setCenterX(right.centerX + moveRight);
}

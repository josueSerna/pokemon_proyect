import type { RelativeBoxConfig } from "../model/Hurtbox.ts";

export interface BoxBounds {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
}

export function createOrientedBoxBounds(
  centerX: number,
  verticalPosition: number,
  facing: -1 | 1,
  box: RelativeBoxConfig,
): BoxBounds {
  const boxCenterX = centerX + facing * box.offsetX;
  const boxCenterY = verticalPosition + box.offsetY;

  return {
    minX: boxCenterX - box.width / 2,
    maxX: boxCenterX + box.width / 2,
    minY: boxCenterY - box.height / 2,
    maxY: boxCenterY + box.height / 2,
  };
}

export function overlapsBoxes(first: BoxBounds, second: BoxBounds): boolean {
  return (
    first.maxX > second.minX &&
    first.minX < second.maxX &&
    first.maxY > second.minY &&
    first.minY < second.maxY
  );
}

export interface WorldBounds {
  readonly minX: number;
  readonly maxX: number;
}

export function validateWorldBounds(bounds: WorldBounds): void {
  if (
    !Number.isFinite(bounds.minX) ||
    !Number.isFinite(bounds.maxX) ||
    bounds.maxX <= bounds.minX
  ) {
    throw new RangeError("World bounds must have finite, increasing X limits.");
  }
}

export interface HorizontalHitboxBounds {
  readonly minX: number;
  readonly maxX: number;
}

export function createHorizontalHitbox(
  centerX: number,
  bodyHalfWidth: number,
  direction: -1 | 1,
  reach: number,
): HorizontalHitboxBounds {
  const bodyEdge = centerX + direction * bodyHalfWidth;
  const farEdge = bodyEdge + direction * reach;

  return {
    minX: Math.min(bodyEdge, farEdge),
    maxX: Math.max(bodyEdge, farEdge),
  };
}

export function overlapsHurtbox(
  hitbox: HorizontalHitboxBounds,
  hurtboxCenterX: number,
  hurtboxHalfWidth: number,
): boolean {
  const hurtboxMinX = hurtboxCenterX - hurtboxHalfWidth;
  const hurtboxMaxX = hurtboxCenterX + hurtboxHalfWidth;

  return hitbox.maxX > hurtboxMinX && hitbox.minX < hurtboxMaxX;
}

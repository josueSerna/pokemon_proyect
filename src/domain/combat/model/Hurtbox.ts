export interface HurtboxConfig {
  readonly halfWidth: number;
}

export function validateHurtbox(hurtbox: HurtboxConfig): void {
  if (!Number.isFinite(hurtbox.halfWidth) || hurtbox.halfWidth <= 0) {
    throw new RangeError("A hurtbox half-width must be finite and positive.");
  }
}

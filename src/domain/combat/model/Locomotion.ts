export interface MovementConfig {
  readonly acceleration: number;
  readonly deceleration: number;
  readonly maxSpeed: number;
}

export interface JumpConfig {
  readonly jumpImpulse: number;
  readonly gravity: number;
  readonly maxFallSpeed: number;
}

export interface DashConfig {
  readonly speed: number;
  readonly durationTicks: number;
  readonly recoveryTicks: number;
}

export type DashType = "forward" | "backward";

export type LocomotionState = "idle" | "walking" | "jumping" | "dashing";

export function validateMovementConfig(config: MovementConfig): void {
  if (!Number.isFinite(config.acceleration) || config.acceleration <= 0) {
    throw new RangeError("Movement acceleration must be finite and positive.");
  }
  if (!Number.isFinite(config.deceleration) || config.deceleration <= 0) {
    throw new RangeError("Movement deceleration must be finite and positive.");
  }
  if (!Number.isFinite(config.maxSpeed) || config.maxSpeed <= 0) {
    throw new RangeError("Maximum movement speed must be finite and positive.");
  }
}

export function validateJumpConfig(config: JumpConfig): void {
  if (!Number.isFinite(config.jumpImpulse) || config.jumpImpulse <= 0) {
    throw new RangeError("Jump impulse must be finite and positive.");
  }
  if (!Number.isFinite(config.gravity) || config.gravity <= 0) {
    throw new RangeError("Gravity must be finite and positive.");
  }
  if (!Number.isFinite(config.maxFallSpeed) || config.maxFallSpeed <= 0) {
    throw new RangeError("Maximum fall speed must be finite and positive.");
  }
}

export function validateDashConfig(config: DashConfig): void {
  if (!Number.isFinite(config.speed) || config.speed <= 0) {
    throw new RangeError("Dash speed must be finite and positive.");
  }
  if (!Number.isInteger(config.durationTicks) || config.durationTicks <= 0) {
    throw new RangeError("Dash duration must be a positive number of ticks.");
  }
  if (!Number.isInteger(config.recoveryTicks) || config.recoveryTicks < 0) {
    throw new RangeError("Dash recovery must be a non-negative number of ticks.");
  }
}

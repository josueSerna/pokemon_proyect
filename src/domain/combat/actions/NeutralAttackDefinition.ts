export interface NeutralAttackDefinition {
  readonly damage: number;
  readonly startupTicks: number;
  readonly activeTicks: number;
  readonly recoveryTicks: number;
  readonly hitboxReach: number;
  readonly maxHitsPerActivation: number;
  readonly hitstunTicks: number;
  readonly knockbackSpeed: number;
}

export type AttackPhase = "startup" | "active" | "recovery";

export function validateNeutralAttackDefinition(
  attack: NeutralAttackDefinition,
): void {
  if (!Number.isFinite(attack.damage) || attack.damage <= 0) {
    throw new RangeError("Attack damage must be finite and positive.");
  }
  if (!Number.isInteger(attack.startupTicks) || attack.startupTicks < 0) {
    throw new RangeError("Attack startup must be a non-negative integer number of ticks.");
  }
  if (!Number.isInteger(attack.activeTicks) || attack.activeTicks <= 0) {
    throw new RangeError("Attack active duration must be a positive number of ticks.");
  }
  if (!Number.isInteger(attack.recoveryTicks) || attack.recoveryTicks < 0) {
    throw new RangeError("Attack recovery must be a non-negative integer number of ticks.");
  }
  if (!Number.isFinite(attack.hitboxReach) || attack.hitboxReach <= 0) {
    throw new RangeError("Attack hitbox reach must be finite and positive.");
  }
  if (
    !Number.isInteger(attack.maxHitsPerActivation) ||
    attack.maxHitsPerActivation <= 0
  ) {
    throw new RangeError("Maximum hits per activation must be a positive integer.");
  }
  if (!Number.isInteger(attack.hitstunTicks) || attack.hitstunTicks <= 0) {
    throw new RangeError("Hitstun duration must be a positive number of ticks.");
  }
  if (!Number.isFinite(attack.knockbackSpeed) || attack.knockbackSpeed <= 0) {
    throw new RangeError("Knockback speed must be finite and positive.");
  }
}

export function getAttackDurationTicks(
  attack: NeutralAttackDefinition,
): number {
  return attack.startupTicks + attack.activeTicks + attack.recoveryTicks;
}

export function getAttackPhase(
  attack: NeutralAttackDefinition,
  elapsedTicks: number,
): AttackPhase | null {
  if (elapsedTicks < attack.startupTicks) {
    return "startup";
  }
  if (elapsedTicks < attack.startupTicks + attack.activeTicks) {
    return "active";
  }
  if (elapsedTicks < getAttackDurationTicks(attack)) {
    return "recovery";
  }

  return null;
}

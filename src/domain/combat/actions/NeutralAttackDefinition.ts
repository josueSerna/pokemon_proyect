import type { ImpactReactionDefinition } from "./ImpactReaction.ts";
import {
  validateRelativeBox,
  type RelativeBoxConfig,
} from "../model/Hurtbox.ts";

export interface AttackHitboxDefinition extends RelativeBoxConfig {
  readonly activeStartTick: number;
  readonly activeEndTick: number;
}

export interface NeutralAttackDefinition {
  readonly damage: number;
  readonly shieldDamage: number;
  readonly startupTicks: number;
  readonly activeTicks: number;
  readonly recoveryTicks: number;
  readonly hitboxes: readonly AttackHitboxDefinition[];
  readonly maxHitsPerActivation: number;
  readonly hitstopTicks: number;
  readonly reaction: ImpactReactionDefinition;
}

export type AttackPhase = "startup" | "active" | "recovery";

export function validateNeutralAttackDefinition(
  attack: NeutralAttackDefinition,
): void {
  if (!Number.isFinite(attack.damage) || attack.damage <= 0) {
    throw new RangeError("Attack damage must be finite and positive.");
  }
  if (!Number.isFinite(attack.shieldDamage) || attack.shieldDamage <= 0) {
    throw new RangeError("Shield damage must be finite and positive.");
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
  if (!Array.isArray(attack.hitboxes) || attack.hitboxes.length === 0) {
    throw new TypeError("An attack must define at least one hitbox.");
  }
  for (const hitbox of attack.hitboxes) {
    validateRelativeBox(hitbox, "Attack hitbox");
    if (
      !Number.isInteger(hitbox.activeStartTick) ||
      !Number.isInteger(hitbox.activeEndTick) ||
      hitbox.activeStartTick < 0 ||
      hitbox.activeEndTick <= hitbox.activeStartTick ||
      hitbox.activeEndTick > attack.activeTicks
    ) {
      throw new RangeError(
        "Hitbox active ticks must be an increasing interval within the attack's active phase.",
      );
    }
  }
  if (
    !Number.isInteger(attack.maxHitsPerActivation) ||
    attack.maxHitsPerActivation <= 0
  ) {
    throw new RangeError("Maximum hits per activation must be a positive integer.");
  }
  if (!Number.isInteger(attack.hitstopTicks) || attack.hitstopTicks < 0) {
    throw new RangeError("Hitstop duration must be a non-negative integer number of ticks.");
  }
  if (
    attack.reaction.type !== "ground-push" &&
    attack.reaction.type !== "aerial-launch"
  ) {
    throw new TypeError("Attack reaction type is invalid.");
  }
  if (
    !Number.isInteger(attack.reaction.hitstunTicks) ||
    attack.reaction.hitstunTicks <= 0
  ) {
    throw new RangeError("Hitstun duration must be a positive number of ticks.");
  }
  if (
    !Number.isFinite(attack.reaction.knockbackSpeed) ||
    attack.reaction.knockbackSpeed <= 0
  ) {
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

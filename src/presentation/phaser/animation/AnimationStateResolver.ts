import type {
  CombatAnimationProfile,
  CombatAnimationState,
} from "../../../content/animations/AnimationDefinition.ts";
import type { CombatantSimulationSnapshot } from "../../../domain/combat/simulation/CombatSimulation.ts";

export type CombatAnimationSnapshot = Pick<
  CombatantSimulationSnapshot,
  | "attackPhase"
  | "dashDirection"
  | "dashType"
  | "facing"
  | "horizontalVelocity"
  | "hurtboxStance"
  | "isDashing"
  | "isGrounded"
  | "isGuarding"
  | "reactionType"
  | "verticalVelocity"
>;

export function resolveCombatAnimationState(
  combatant: CombatAnimationSnapshot,
): CombatAnimationState {
  if (combatant.reactionType === "shield-break") {
    return "shieldBreak";
  }
  if (combatant.reactionType !== null) {
    return "hurt";
  }
  if (combatant.attackPhase !== null) {
    return "neutralAttack";
  }
  if (combatant.isDashing) {
    return combatant.dashType === "forward"
      ? "dashForward"
      : "dashBackward";
  }
  if (combatant.isGuarding) {
    return "block";
  }
  if (combatant.hurtboxStance === "crouch") {
    return "crouch";
  }
  if (!combatant.isGrounded) {
    return combatant.verticalVelocity > 0 ? "jump" : "fall";
  }
  if (combatant.horizontalVelocity !== 0) {
    return "walk";
  }

  return "idle";
}

export function resolveCombatAnimationId(
  profile: CombatAnimationProfile,
  state: CombatAnimationState,
  moveId?: string,
): string {
  if (state === "neutralAttack" && moveId !== undefined) {
    return profile.moveAnimations[moveId] ?? profile.states[state];
  }

  return profile.states[state];
}

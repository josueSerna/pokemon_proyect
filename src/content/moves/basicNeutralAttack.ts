import type { NeutralAttackDefinition } from "../../domain/combat/actions/NeutralAttackDefinition.ts";

export const BASIC_NEUTRAL_ATTACK: NeutralAttackDefinition = Object.freeze({
  damage: 18,
  startupTicks: 6,
  activeTicks: 3,
  recoveryTicks: 18,
  hitboxReach: 100,
  maxHitsPerActivation: 1,
  hitstunTicks: 8,
  knockbackSpeed: 240,
});

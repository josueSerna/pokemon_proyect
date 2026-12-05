import type { NeutralAttackDefinition } from "../../domain/combat/actions/NeutralAttackDefinition.ts";

export const BASIC_NEUTRAL_ATTACK = Object.freeze<NeutralAttackDefinition>({
  damage: 18,
  shieldDamage: 18,
  startupTicks: 6,
  activeTicks: 3,
  recoveryTicks: 18,
  hitboxReach: 100,
  maxHitsPerActivation: 1,
  hitstopTicks: 3,
  reaction: {
    type: "ground-push",
    hitstunTicks: 8,
    knockbackSpeed: 240,
  },
});

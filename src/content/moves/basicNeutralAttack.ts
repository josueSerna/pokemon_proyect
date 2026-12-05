import type { NeutralAttackDefinition } from "../../domain/combat/actions/NeutralAttackDefinition.ts";

export const BASIC_NEUTRAL_ATTACK_ID = "basic-neutral-attack";

export const BASIC_NEUTRAL_ATTACK = Object.freeze<NeutralAttackDefinition>({
  damage: 18,
  shieldDamage: 18,
  startupTicks: 6,
  activeTicks: 3,
  recoveryTicks: 18,
  hitboxes: [
    {
      offsetX: 82,
      offsetY: 56,
      width: 100,
      height: 44,
      activeStartTick: 0,
      activeEndTick: 3,
    },
  ],
  maxHitsPerActivation: 1,
  hitstopTicks: 3,
  reaction: {
    type: "ground-push",
    hitstunTicks: 8,
    knockbackSpeed: 240,
  },
});

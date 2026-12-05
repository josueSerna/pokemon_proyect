import type { CombatantConfig } from "../../domain/combat/model/Combatant.ts";
import type { HurtboxConfig } from "../../domain/combat/model/Hurtbox.ts";
import { BASIC_NEUTRAL_ATTACK } from "../moves/basicNeutralAttack.ts";

export const GENGAR_ID = "gengar";

export const GENGAR_IDENTITY = Object.freeze({
  id: GENGAR_ID,
  name: "Gengar",
});

export const GENGAR_HURTBOXES: HurtboxConfig = Object.freeze({
  idle: Object.freeze({
    head: Object.freeze({ offsetX: 0, offsetY: 105, width: 82, height: 54 }),
    torso: Object.freeze({ offsetX: 0, offsetY: 61, width: 94, height: 70 }),
    feet: Object.freeze({ offsetX: 0, offsetY: 19, width: 82, height: 34 }),
  }),
  crouch: Object.freeze({
    head: Object.freeze({ offsetX: 0, offsetY: 73, width: 82, height: 48 }),
    torso: Object.freeze({ offsetX: 0, offsetY: 42, width: 94, height: 46 }),
    feet: Object.freeze({ offsetX: 0, offsetY: 16, width: 88, height: 30 }),
  }),
  jump: Object.freeze({
    head: Object.freeze({ offsetX: 0, offsetY: 119, width: 82, height: 54 }),
    torso: Object.freeze({ offsetX: 0, offsetY: 78, width: 94, height: 70 }),
    feet: Object.freeze({ offsetX: 0, offsetY: 34, width: 82, height: 34 }),
  }),
});

export const GENGAR_COMBATANT_CONFIG: Omit<
  CombatantConfig,
  "id" | "centerX"
> = Object.freeze({
  halfWidth: 52,
  hurtboxes: GENGAR_HURTBOXES,
  movement: {
    maxSpeed: 300,
    acceleration: 1800,
    deceleration: 2400,
  },
  jump: {
    jumpImpulse: 720,
    gravity: 1800,
    maxFallSpeed: 900,
  },
  dash: {
    speed: 900,
    durationTicks: 10,
    recoveryTicks: 20,
  },
  maxHealth: 100,
  shield: {
    maxResistance: 60,
    recoveryDelayTicks: 45,
    recoveryPerTick: 1,
    breakStunTicks: 45,
  },
  capabilities: {
    canBeAerialLaunched: true,
    canJump: true,
  },
});

export const GENGAR_NEUTRAL_ATTACK = BASIC_NEUTRAL_ATTACK;

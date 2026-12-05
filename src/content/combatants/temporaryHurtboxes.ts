import type { HurtboxConfig } from "../../domain/combat/model/Hurtbox.ts";

export const TEMPORARY_PLAYER_ONE_HURTBOXES: HurtboxConfig = {
  idle: {
    head: { offsetX: 0, offsetY: 105, width: 24, height: 20 },
    torso: { offsetX: 0, offsetY: 60, width: 44, height: 56 },
    feet: { offsetX: 0, offsetY: 14, width: 48, height: 28 },
  },
  crouch: {
    head: { offsetX: 0, offsetY: 66, width: 24, height: 18 },
    torso: { offsetX: 0, offsetY: 38, width: 44, height: 36 },
    feet: { offsetX: 0, offsetY: 12, width: 48, height: 24 },
  },
  jump: {
    head: { offsetX: 0, offsetY: 126, width: 24, height: 20 },
    torso: { offsetX: 0, offsetY: 82, width: 44, height: 56 },
    feet: { offsetX: 0, offsetY: 30, width: 48, height: 28 },
  },
};

export const TEMPORARY_PLAYER_TWO_HURTBOXES: HurtboxConfig = {
  idle: {
    head: { offsetX: 2, offsetY: 112, width: 28, height: 24 },
    torso: { offsetX: 0, offsetY: 62, width: 48, height: 60 },
    feet: { offsetX: 0, offsetY: 14, width: 54, height: 28 },
  },
  crouch: {
    head: { offsetX: 1, offsetY: 68, width: 28, height: 20 },
    torso: { offsetX: 0, offsetY: 38, width: 48, height: 38 },
    feet: { offsetX: 0, offsetY: 12, width: 54, height: 24 },
  },
  jump: {
    head: { offsetX: 2, offsetY: 134, width: 28, height: 24 },
    torso: { offsetX: 0, offsetY: 86, width: 48, height: 60 },
    feet: { offsetX: 0, offsetY: 32, width: 54, height: 30 },
  },
};

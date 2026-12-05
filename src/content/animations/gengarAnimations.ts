import {
  AnimationCatalog,
  type AnimationDefinition,
  type CombatAnimationProfile,
  type CombatAnimationState,
} from "./AnimationDefinition.ts";
import { BASIC_NEUTRAL_ATTACK_ID } from "../moves/basicNeutralAttack.ts";

const GENGAR_SPRITE_SIZE = 256;
const DASH_FRAME_INDICES = Object.freeze([0, 1, 5, 6, 7, 8]);

export const GENGAR_ANIMATION_IDS = Object.freeze({
  idle: "gengar.idle",
  walk: "gengar.walk",
  crouch: "gengar.crouch",
  jump: "gengar.jump",
  fall: "gengar.fall",
  dashForward: "gengar.dash-forward",
  dashBackward: "gengar.dash-backward",
  neutralAttack: "gengar.shadow-punch",
  hurt: "gengar.hurt",
  block: "gengar.block",
});

function spritesheet(url: string) {
  return {
    url,
    frameWidth: GENGAR_SPRITE_SIZE,
    frameHeight: GENGAR_SPRITE_SIZE,
  };
}

export const GENGAR_ANIMATION_DEFINITIONS: readonly AnimationDefinition[] =
  Object.freeze([
    {
      id: GENGAR_ANIMATION_IDS.idle,
      resourceKey: GENGAR_ANIMATION_IDS.idle,
      frameCount: 9,
      frameRate: 4,
      repeat: true,
      spritesheet: spritesheet("/assets/gengar/idle/gengar_idle.png"),
    },
    {
      id: GENGAR_ANIMATION_IDS.walk,
      resourceKey: GENGAR_ANIMATION_IDS.walk,
      frameCount: 9,
      frameRate: 10,
      repeat: true,
      spritesheet: spritesheet("/assets/gengar/walk/gengar_walk.png"),
    },
    {
      id: GENGAR_ANIMATION_IDS.crouch,
      resourceKey: GENGAR_ANIMATION_IDS.crouch,
      frameCount: 5,
      frameRate: 6,
      repeat: true,
      spritesheet: spritesheet("/assets/gengar/crouch/gengar_crouch.png"),
    },
    {
      id: GENGAR_ANIMATION_IDS.jump,
      resourceKey: GENGAR_ANIMATION_IDS.jump,
      frameCount: 5,
      frameRate: 12,
      repeat: false,
      spritesheet: spritesheet("/assets/gengar/jump/gengar_jump.png"),
    },
    {
      id: GENGAR_ANIMATION_IDS.fall,
      resourceKey: GENGAR_ANIMATION_IDS.fall,
      frameCount: 5,
      frameRate: 8,
      repeat: true,
      spritesheet: spritesheet("/assets/gengar/fall/gengar_jump_fall.png"),
    },
    {
      id: GENGAR_ANIMATION_IDS.dashForward,
      resourceKey: GENGAR_ANIMATION_IDS.dashForward,
      frameCount: DASH_FRAME_INDICES.length,
      frameRate: 36,
      repeat: false,
      spritesheet: spritesheet("/assets/gengar/dash_forward/gengar_dash.png"),
      frameIndices: DASH_FRAME_INDICES,
    },
    {
      id: GENGAR_ANIMATION_IDS.dashBackward,
      resourceKey: GENGAR_ANIMATION_IDS.dashBackward,
      frameCount: DASH_FRAME_INDICES.length,
      frameRate: 36,
      repeat: false,
      spritesheet: spritesheet(
        "/assets/gengar/dash_backward/gengar_dash_back.png",
      ),
      frameIndices: DASH_FRAME_INDICES,
    },
    {
      id: GENGAR_ANIMATION_IDS.neutralAttack,
      resourceKey: GENGAR_ANIMATION_IDS.neutralAttack,
      frameCount: 9,
      frameRate: 20,
      repeat: false,
      spritesheet: spritesheet(
        "/assets/gengar/neutral_attack/Shadow_punch.png",
      ),
    },
    {
      id: GENGAR_ANIMATION_IDS.hurt,
      resourceKey: GENGAR_ANIMATION_IDS.hurt,
      frameCount: 5,
      frameRate: 36,
      repeat: false,
      spritesheet: spritesheet(
        "/assets/gengar/hurt/gengar_takedame_force.png",
      ),
    },
    {
      id: GENGAR_ANIMATION_IDS.block,
      resourceKey: GENGAR_ANIMATION_IDS.block,
      frameCount: 5,
      frameRate: 6,
      repeat: true,
      spritesheet: spritesheet("/assets/gengar/block/gengar_shield.png"),
    },
  ]);

export const GENGAR_ANIMATION_CATALOG = new AnimationCatalog(
  GENGAR_ANIMATION_DEFINITIONS,
);

export const GENGAR_PROVISIONAL_ANIMATION_STATES: readonly CombatAnimationState[] =
  Object.freeze(["shieldBreak"]);

export const GENGAR_ANIMATION_PROFILE: CombatAnimationProfile =
  Object.freeze({
    states: Object.freeze({
      idle: GENGAR_ANIMATION_IDS.idle,
      walk: GENGAR_ANIMATION_IDS.walk,
      crouch: GENGAR_ANIMATION_IDS.crouch,
      jump: GENGAR_ANIMATION_IDS.jump,
      fall: GENGAR_ANIMATION_IDS.fall,
      dashForward: GENGAR_ANIMATION_IDS.dashForward,
      dashBackward: GENGAR_ANIMATION_IDS.dashBackward,
      neutralAttack: GENGAR_ANIMATION_IDS.neutralAttack,
      hurt: GENGAR_ANIMATION_IDS.hurt,
      block: GENGAR_ANIMATION_IDS.block,
      shieldBreak: GENGAR_ANIMATION_IDS.hurt,
    }),
    moveAnimations: Object.freeze({
      [BASIC_NEUTRAL_ATTACK_ID]: GENGAR_ANIMATION_IDS.neutralAttack,
    }),
  });

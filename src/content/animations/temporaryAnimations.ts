import {
  AnimationCatalog,
  type CombatAnimationProfile,
  type AnimationDefinition,
} from "./AnimationDefinition.ts";

export const TEMPORARY_ANIMATION_IDS = Object.freeze({
  idle: "temporary.idle",
  walk: "temporary.walk",
  crouch: "temporary.crouch",
  jump: "temporary.jump",
  fall: "temporary.fall",
  dashForward: "temporary.dash-forward",
  dashBackward: "temporary.dash-backward",
  neutralAttack: "temporary.neutral-attack",
  hurt: "temporary.hurt",
  block: "temporary.block",
  shieldBreak: "temporary.shield-break",
});

export const TEMPORARY_ANIMATION_DEFINITIONS: readonly AnimationDefinition[] =
  Object.freeze([
    { id: TEMPORARY_ANIMATION_IDS.idle, resourceKey: "temporary-idle", frameCount: 2, frameRate: 3, repeat: true },
    { id: TEMPORARY_ANIMATION_IDS.walk, resourceKey: "temporary-walk", frameCount: 4, frameRate: 8, repeat: true },
    { id: TEMPORARY_ANIMATION_IDS.crouch, resourceKey: "temporary-crouch", frameCount: 2, frameRate: 3, repeat: true },
    { id: TEMPORARY_ANIMATION_IDS.jump, resourceKey: "temporary-jump", frameCount: 3, frameRate: 12, repeat: false },
    { id: TEMPORARY_ANIMATION_IDS.fall, resourceKey: "temporary-fall", frameCount: 2, frameRate: 6, repeat: true },
    { id: TEMPORARY_ANIMATION_IDS.dashForward, resourceKey: "temporary-dash-forward", frameCount: 3, frameRate: 18, repeat: false },
    { id: TEMPORARY_ANIMATION_IDS.dashBackward, resourceKey: "temporary-dash-backward", frameCount: 3, frameRate: 18, repeat: false },
    { id: TEMPORARY_ANIMATION_IDS.neutralAttack, resourceKey: "temporary-neutral-attack", frameCount: 5, frameRate: 15, repeat: false },
    { id: TEMPORARY_ANIMATION_IDS.hurt, resourceKey: "temporary-hurt", frameCount: 3, frameRate: 12, repeat: false },
    { id: TEMPORARY_ANIMATION_IDS.block, resourceKey: "temporary-block", frameCount: 2, frameRate: 4, repeat: true },
    { id: TEMPORARY_ANIMATION_IDS.shieldBreak, resourceKey: "temporary-shield-break", frameCount: 6, frameRate: 12, repeat: false },
  ]);

export const TEMPORARY_ANIMATION_CATALOG = new AnimationCatalog(
  TEMPORARY_ANIMATION_DEFINITIONS,
);

export const TEMPORARY_COMBAT_ANIMATION_PROFILE: CombatAnimationProfile =
  Object.freeze({
    states: Object.freeze({ ...TEMPORARY_ANIMATION_IDS }),
    moveAnimations: Object.freeze({
      "basic-neutral-attack": TEMPORARY_ANIMATION_IDS.neutralAttack,
    }),
  });

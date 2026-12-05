import Phaser from "phaser";
import type { AnimationDefinition } from "../../../content/animations/AnimationDefinition.ts";
import {
  TEMPORARY_ANIMATION_CATALOG,
  TEMPORARY_ANIMATION_IDS,
} from "../../../content/animations/temporaryAnimations.ts";
import type { CombatAnimationState } from "../../../content/animations/AnimationDefinition.ts";

const FRAME_WIDTH = 64;
const FRAME_HEIGHT = 112;

const POSE_BY_ANIMATION_ID: Readonly<
  Record<string, CombatAnimationState>
> = {
  [TEMPORARY_ANIMATION_IDS.idle]: "idle",
  [TEMPORARY_ANIMATION_IDS.walk]: "walk",
  [TEMPORARY_ANIMATION_IDS.crouch]: "crouch",
  [TEMPORARY_ANIMATION_IDS.jump]: "jump",
  [TEMPORARY_ANIMATION_IDS.fall]: "fall",
  [TEMPORARY_ANIMATION_IDS.dashForward]: "dashForward",
  [TEMPORARY_ANIMATION_IDS.dashBackward]: "dashBackward",
  [TEMPORARY_ANIMATION_IDS.neutralAttack]: "neutralAttack",
  [TEMPORARY_ANIMATION_IDS.hurt]: "hurt",
  [TEMPORARY_ANIMATION_IDS.block]: "block",
  [TEMPORARY_ANIMATION_IDS.shieldBreak]: "shieldBreak",
};

export function createTemporarySpriteSheets(scene: Phaser.Scene): void {
  for (const definition of TEMPORARY_ANIMATION_CATALOG.values()) {
    createSpriteSheet(scene, definition);
  }
}

function createSpriteSheet(
  scene: Phaser.Scene,
  definition: AnimationDefinition,
): void {
  if (scene.textures.exists(definition.resourceKey)) {
    return;
  }

  const texture = scene.textures.createCanvas(
    definition.resourceKey,
    FRAME_WIDTH * definition.frameCount,
    FRAME_HEIGHT,
  );
  if (texture === null) {
    throw new Error(
      `Could not create temporary animation texture: ${definition.resourceKey}`,
    );
  }

  const pose = POSE_BY_ANIMATION_ID[definition.id];
  if (pose === undefined) {
    throw new RangeError(`Missing temporary pose for animation: ${definition.id}`);
  }

  for (let frameIndex = 0; frameIndex < definition.frameCount; frameIndex += 1) {
    drawPlaceholderFrame(texture.context, pose, frameIndex, definition.frameCount);
  }
  texture.refresh();

  for (let frameIndex = 0; frameIndex < definition.frameCount; frameIndex += 1) {
    const frame = texture.add(
      frameIndex,
      0,
      frameIndex * FRAME_WIDTH,
      0,
      FRAME_WIDTH,
      FRAME_HEIGHT,
    );
    if (frame === null) {
      throw new Error(
        `Could not add frame ${frameIndex} to ${definition.resourceKey}.`,
      );
    }
  }
}

function drawPlaceholderFrame(
  context: CanvasRenderingContext2D,
  pose: CombatAnimationState,
  frameIndex: number,
  frameCount: number,
): void {
  const frameX = frameIndex * FRAME_WIDTH;
  const cycle = Math.sin((frameIndex / Math.max(frameCount, 1)) * Math.PI * 2);
  const stepping = frameIndex % 2 === 0 ? -1 : 1;
  const crouched = pose === "crouch";
  const bodyX = frameX + FRAME_WIDTH / 2 + poseLean(pose, cycle);
  const headY = crouched ? 58 : 16 + (pose === "idle" ? cycle * 2 : 0);
  const bodyY = crouched ? 70 : 28;
  const bodyHeight = crouched ? 22 : 42;
  const armY = crouched ? 75 : 36;

  context.clearRect(frameX, 0, FRAME_WIDTH, FRAME_HEIGHT);
  context.save();
  context.beginPath();
  context.rect(frameX, 0, FRAME_WIDTH, FRAME_HEIGHT);
  context.clip();
  context.fillStyle = "#ffffff";

  context.beginPath();
  context.arc(bodyX, headY, 9, 0, Math.PI * 2);
  context.fill();
  context.fillRect(bodyX - 13, bodyY, 26, bodyHeight);

  if (pose === "neutralAttack") {
    const reach = 13 + frameIndex * 7;
    context.fillRect(bodyX + 8, armY, reach, 8);
  } else if (pose === "block") {
    context.fillRect(bodyX - 22, armY - 5, 14, 8);
    context.fillRect(bodyX + 8, armY - 5, 14, 8);
  } else if (pose === "jump" || pose === "fall" || pose === "shieldBreak") {
    context.fillRect(bodyX - 23, armY - 7, 12, 8);
    context.fillRect(bodyX + 11, armY - 7, 12, 8);
  } else {
    const armOffset = pose === "walk" ? stepping * 3 : 0;
    context.fillRect(bodyX - 20, armY + armOffset, 8, 24);
    context.fillRect(bodyX + 12, armY - armOffset, 8, 24);
  }

  const legOffset = pose === "walk" ? stepping * 5 : 0;
  const legLength = crouched ? 18 : 30;
  context.fillRect(bodyX - 11, bodyY + bodyHeight, 9, legLength + legOffset);
  context.fillRect(bodyX + 2, bodyY + bodyHeight, 9, legLength - legOffset);
  context.restore();
}

function poseLean(pose: CombatAnimationState, cycle: number): number {
  if (pose === "dashForward" || pose === "neutralAttack") {
    return 5 + cycle * 2;
  }
  if (pose === "dashBackward" || pose === "hurt") {
    return -5 - cycle * 2;
  }
  if (pose === "fall" || pose === "shieldBreak") {
    return cycle * 3;
  }

  return 0;
}

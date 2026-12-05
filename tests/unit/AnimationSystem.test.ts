import assert from "node:assert/strict";
import { test } from "node:test";
import {
  AnimationCatalog,
  type CombatAnimationProfile,
  type AnimationDefinition,
} from "../../src/content/animations/AnimationDefinition.ts";
import {
  resolveCombatAnimationId,
  resolveCombatAnimationState,
  type CombatAnimationSnapshot,
} from "../../src/presentation/phaser/animation/AnimationStateResolver.ts";
import { AnimationPlayer } from "../../src/presentation/phaser/animation/AnimationPlayer.ts";

const definitions: readonly AnimationDefinition[] = [
  {
    id: "looping",
    resourceKey: "looping-sheet",
    frameCount: 2,
    frameRate: 2,
    repeat: true,
  },
  {
    id: "once",
    resourceKey: "once-sheet",
    frameCount: 3,
    frameRate: 10,
    repeat: false,
  },
];

const catalog = new AnimationCatalog(definitions);

function animationState(
  overrides: Partial<CombatAnimationSnapshot> = {},
): CombatAnimationSnapshot {
  return {
    attackPhase: null,
    dashDirection: null,
    dashType: null,
    facing: 1,
    horizontalVelocity: 0,
    hurtboxStance: "idle",
    isDashing: false,
    isGrounded: true,
    isGuarding: false,
    reactionType: null,
    verticalVelocity: 0,
    ...overrides,
  };
}

function animationProfile(): CombatAnimationProfile {
  return {
    states: {
      idle: "looping",
      walk: "looping",
      crouch: "looping",
      jump: "looping",
      fall: "looping",
      dashForward: "looping",
      dashBackward: "looping",
      neutralAttack: "once",
      hurt: "once",
      block: "looping",
      shieldBreak: "once",
    },
    moveAnimations: {
      "basic-neutral-attack": "once",
      "shared-neutral-attack": "once",
    },
  };
}

test("combat animation resolves all supported combat states", () => {
  const cases: readonly [
    CombatAnimationSnapshot,
    ReturnType<typeof resolveCombatAnimationState>,
  ][] = [
    [animationState(), "idle"],
    [animationState({ horizontalVelocity: 10 }), "walk"],
    [animationState({ hurtboxStance: "crouch" }), "crouch"],
    [
      animationState({ isGrounded: false, verticalVelocity: 20 }),
      "jump",
    ],
    [
      animationState({ isGrounded: false, verticalVelocity: -20 }),
      "fall",
    ],
    [
      animationState({ isDashing: true, dashType: "forward" }),
      "dashForward",
    ],
    [
      animationState({ isDashing: true, dashType: "backward" }),
      "dashBackward",
    ],
    [animationState({ attackPhase: "startup" }), "neutralAttack"],
    [animationState({ reactionType: "ground-push" }), "hurt"],
    [animationState({ isGuarding: true }), "block"],
    [animationState({ reactionType: "shield-break" }), "shieldBreak"],
  ];

  for (const [snapshot, expectedState] of cases) {
    assert.equal(resolveCombatAnimationState(snapshot), expectedState);
  }
});

test("reaction and attack states take priority over locomotion", () => {
  assert.equal(
    resolveCombatAnimationState(
      animationState({
        reactionType: "shield-break",
        attackPhase: "active",
        isDashing: true,
      }),
    ),
    "shieldBreak",
  );
  assert.equal(
    resolveCombatAnimationState(
      animationState({
        reactionType: "ground-push",
        attackPhase: "active",
        isGuarding: true,
      }),
    ),
    "hurt",
  );
  assert.equal(
    resolveCombatAnimationState(
      animationState({ attackPhase: "recovery", isGuarding: true }),
    ),
    "neutralAttack",
  );
});

test("different moves can share one animation ID and definition", () => {
  const profile = animationProfile();
  const firstMoveAnimation = resolveCombatAnimationId(
    profile,
    "neutralAttack",
    "basic-neutral-attack",
  );
  const secondMoveAnimation = resolveCombatAnimationId(
    profile,
    "neutralAttack",
    "shared-neutral-attack",
  );

  assert.equal(firstMoveAnimation, secondMoveAnimation);
  assert.strictEqual(catalog.get(firstMoveAnimation), catalog.get(secondMoveAnimation));
});

test("repeating animations advance and wrap without completing", () => {
  const player = new AnimationPlayer(catalog);

  assert.equal(player.play("looping"), true);
  player.advance(500);
  assert.equal(player.frameIndex, 1);
  player.advance(500);
  assert.equal(player.frameIndex, 0);
  assert.equal(player.isComplete, false);
});

test("one-shot animations advance to the final frame and notify once", () => {
  const completedAnimations: string[] = [];
  const player = new AnimationPlayer(catalog, (id) => {
    completedAnimations.push(id);
  });

  player.play("once");
  player.advance(100);
  assert.equal(player.frameIndex, 1);
  player.advance(100);
  assert.equal(player.frameIndex, 2);
  player.advance(100);
  assert.equal(player.isComplete, true);
  player.advance(500);

  assert.deepEqual(completedAnimations, ["once"]);
});

test("state transitions reset playback but repeated state updates do not", () => {
  const player = new AnimationPlayer(catalog);
  player.play("looping");
  player.advance(750);
  assert.equal(player.frameIndex, 1);

  assert.equal(player.play("looping"), false);
  assert.equal(player.frameIndex, 1);

  assert.equal(player.play("once"), true);
  assert.equal(player.frameIndex, 0);
  assert.equal(player.isComplete, false);
});

test("animation playback rejects invalid deltas and unknown IDs", () => {
  const player = new AnimationPlayer(catalog);

  assert.throws(() => player.play("missing"), RangeError);
  assert.throws(() => player.advance(-1), RangeError);
  assert.throws(() => player.advance(Number.NaN), RangeError);
});

test("animation catalog rejects invalid definitions and duplicate IDs", () => {
  assert.throws(
    () =>
      new AnimationCatalog([
        ...definitions,
        { ...definitions[0]!, resourceKey: "another-sheet" },
      ]),
    TypeError,
  );
  assert.throws(
    () =>
      new AnimationCatalog([
        {
          ...definitions[0]!,
          frameCount: 0,
        },
      ]),
    RangeError,
  );
});

test("animation catalog validates and freezes spritesheet frame mappings", () => {
  const definition: AnimationDefinition = {
    id: "mapped",
    resourceKey: "mapped-sheet",
    frameCount: 2,
    frameRate: 12,
    repeat: false,
    spritesheet: {
      url: "/assets/example.png",
      frameWidth: 256,
      frameHeight: 256,
    },
    frameIndices: [0, 5],
  };
  const mappedCatalog = new AnimationCatalog([definition]);
  const storedDefinition = mappedCatalog.get("mapped");

  assert.deepEqual(storedDefinition.frameIndices, [0, 5]);
  assert.notStrictEqual(storedDefinition.frameIndices, definition.frameIndices);
  assert.throws(
    () =>
      new AnimationCatalog([
        { ...definition, frameIndices: [0] },
      ]),
    RangeError,
  );
  assert.throws(
    () =>
      new AnimationCatalog([
        { ...definition, frameIndices: [0, -1] },
      ]),
    RangeError,
  );
});

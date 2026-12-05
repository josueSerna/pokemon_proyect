import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CombatSimulation,
  type CombatSimulationParticipant,
  type CombatSimulationSnapshot,
} from "../../src/domain/combat/simulation/CombatSimulation.ts";
import { FixedStepClock } from "../../src/domain/combat/simulation/FixedStepClock.ts";
import { BASIC_NEUTRAL_ATTACK } from "../../src/content/moves/basicNeutralAttack.ts";
import type { ImpactReactionDefinition } from "../../src/domain/combat/actions/ImpactReaction.ts";
import type { NeutralAttackDefinition } from "../../src/domain/combat/actions/NeutralAttackDefinition.ts";
import type {
  CombatantId,
  PlayerCommand,
} from "../../src/domain/combat/commands/PlayerCommand.ts";
import type {
  DashConfig,
  JumpConfig,
  MovementConfig,
} from "../../src/domain/combat/model/Locomotion.ts";
import {
  validateHurtboxes,
  type HurtboxConfig,
} from "../../src/domain/combat/model/Hurtbox.ts";
import type { ShieldConfig } from "../../src/domain/combat/model/Shield.ts";

const bounds = { minX: 0, maxX: 100 };
const DEFAULT_TEST_MOVEMENT: MovementConfig = {
  maxSpeed: 60,
  acceleration: 3600,
  deceleration: 3600,
};
const TEST_HURTBOXES: HurtboxConfig = {
  idle: {
    head: { offsetX: 0, offsetY: 105, width: 16, height: 20 },
    torso: { offsetX: 0, offsetY: 60, width: 16, height: 56 },
    feet: { offsetX: 0, offsetY: 14, width: 20, height: 28 },
  },
  crouch: {
    head: { offsetX: 0, offsetY: 66, width: 16, height: 18 },
    torso: { offsetX: 0, offsetY: 38, width: 16, height: 36 },
    feet: { offsetX: 0, offsetY: 12, width: 20, height: 24 },
  },
  jump: {
    head: { offsetX: 0, offsetY: 126, width: 16, height: 20 },
    torso: { offsetX: 0, offsetY: 82, width: 16, height: 56 },
    feet: { offsetX: 0, offsetY: 30, width: 20, height: 28 },
  },
};
const DEFAULT_TEST_JUMP: JumpConfig = {
  jumpImpulse: 300,
  gravity: 600,
  maxFallSpeed: 200,
};
const DEFAULT_TEST_DASH: DashConfig = {
  speed: 120,
  durationTicks: 3,
  recoveryTicks: 2,
};
const DEFAULT_TEST_SHIELD: ShieldConfig = {
  maxResistance: 60,
  recoveryDelayTicks: 2,
  recoveryPerTick: 3,
  breakStunTicks: 4,
};

function createSimulation(
  firstX = 30,
  secondX = 70,
  moveSpeed = 60,
  firstAttack: NeutralAttackDefinition = BASIC_NEUTRAL_ATTACK,
  secondAttack: NeutralAttackDefinition = firstAttack,
  maxHealth = 100,
  options: {
    readonly secondShield?: ShieldConfig;
    readonly secondCanBeAerialLaunched?: boolean;
    readonly firstCanJump?: boolean;
    readonly secondCanJump?: boolean;
    readonly firstMovement?: MovementConfig;
    readonly secondMovement?: MovementConfig;
    readonly firstJump?: JumpConfig;
    readonly secondJump?: JumpConfig;
    readonly firstDash?: DashConfig;
    readonly secondDash?: DashConfig;
    readonly firstHurtboxes?: HurtboxConfig;
    readonly secondHurtboxes?: HurtboxConfig;
  } = {},
): CombatSimulation {
  return new CombatSimulation(bounds, [
    participant("player-one", firstX, moveSpeed, firstAttack, maxHealth, {
      canJump: options.firstCanJump,
      movement: options.firstMovement,
      jump: options.firstJump,
      dash: options.firstDash,
      hurtboxes: options.firstHurtboxes,
    }),
    participant(
      "player-two",
      secondX,
      moveSpeed,
      secondAttack,
      maxHealth,
      {
        shield: options.secondShield,
        canBeAerialLaunched: options.secondCanBeAerialLaunched,
        canJump: options.secondCanJump,
        movement: options.secondMovement,
        jump: options.secondJump,
        dash: options.secondDash,
        hurtboxes: options.secondHurtboxes,
      },
    ),
  ]);
}

function participant(
  id: string,
  centerX: number,
  moveSpeed: number,
  neutralAttack: NeutralAttackDefinition,
  maxHealth = 100,
  options: {
    readonly shield?: ShieldConfig;
    readonly canBeAerialLaunched?: boolean;
    readonly canJump?: boolean;
    readonly movement?: MovementConfig;
    readonly jump?: JumpConfig;
    readonly dash?: DashConfig;
    readonly hurtboxes?: HurtboxConfig;
  } = {},
): CombatSimulationParticipant {
  return {
    combatant: {
      id,
      centerX,
      halfWidth: 10,
      hurtboxes: options.hurtboxes ?? TEST_HURTBOXES,
      movement:
        options.movement ?? {
          ...DEFAULT_TEST_MOVEMENT,
          maxSpeed: moveSpeed,
          acceleration: moveSpeed * 60,
          deceleration: moveSpeed * 60,
        },
      jump: options.jump ?? DEFAULT_TEST_JUMP,
      dash: options.dash ?? DEFAULT_TEST_DASH,
      maxHealth,
      shield: options.shield ?? DEFAULT_TEST_SHIELD,
      capabilities: {
        canBeAerialLaunched: options.canBeAerialLaunched ?? true,
        canJump: options.canJump ?? true,
      },
    },
    neutralAttack,
  };
}

function attack(
  overrides: Partial<NeutralAttackDefinition> = {},
): NeutralAttackDefinition {
  const activeTicks = overrides.activeTicks ?? BASIC_NEUTRAL_ATTACK.activeTicks;
  const hitboxes =
    overrides.hitboxes ??
    BASIC_NEUTRAL_ATTACK.hitboxes.map((hitbox) => ({
      ...hitbox,
      activeEndTick: Math.min(hitbox.activeEndTick, activeTicks),
    }));

  return {
    ...BASIC_NEUTRAL_ATTACK,
    hitstopTicks: 0,
    ...overrides,
    hitboxes,
  };
}

function reaction(
  overrides: Partial<ImpactReactionDefinition> = {},
): ImpactReactionDefinition {
  return { ...BASIC_NEUTRAL_ATTACK.reaction, ...overrides };
}

function centerPositions(snapshot: CombatSimulationSnapshot): number[] {
  return snapshot.combatants.map((combatant) => combatant.centerX);
}

function commands(
  first: -1 | 0 | 1,
  second: -1 | 0 | 1,
  firstAttack = false,
  secondAttack = false,
  firstBlock = false,
  secondBlock = false,
  firstJump = false,
  secondJump = false,
  firstDash: -1 | 0 | 1 = 0,
  secondDash: -1 | 0 | 1 = 0,
  firstCrouch = false,
  secondCrouch = false,
): ReadonlyMap<CombatantId, PlayerCommand> {
  return new Map([
    [
      "player-one",
      {
        horizontal: first,
        neutralAttackPressed: firstAttack,
        blockHeld: firstBlock,
        crouchHeld: firstCrouch,
        jumpPressed: firstJump,
        dashPressed: firstDash,
      },
    ],
    [
      "player-two",
      {
        horizontal: second,
        neutralAttackPressed: secondAttack,
        blockHeld: secondBlock,
        crouchHeld: secondCrouch,
        jumpPressed: secondJump,
        dashPressed: secondDash,
      },
    ],
  ]);
}

test("combatants move laterally according to abstract commands", () => {
  const simulation = createSimulation();

  simulation.step(commands(-1, 1));

  assert.deepEqual(centerPositions(simulation.snapshot()), [29, 71]);
  assert.equal(simulation.snapshot().tickNumber, 1);
});

test("horizontal movement accelerates up to each combatant's configured speed", () => {
  const simulation = createSimulation(
    10,
    90,
    120,
    BASIC_NEUTRAL_ATTACK,
    BASIC_NEUTRAL_ATTACK,
    100,
    {
      firstMovement: {
        maxSpeed: 120,
        acceleration: 600,
        deceleration: 900,
      },
    },
  );

  for (let tick = 0; tick < 3; tick += 1) {
    simulation.step(commands(1, 0));
  }
  const accelerating = simulation.snapshot().combatants[0];
  assert.equal(accelerating.horizontalVelocity, 30);
  assert.equal(accelerating.locomotionState, "walking");

  for (let tick = 0; tick < 20; tick += 1) {
    simulation.step(commands(1, 0));
  }
  assert.equal(simulation.snapshot().combatants[0].horizontalVelocity, 120);
});

test("horizontal movement decelerates to a stop when input is released", () => {
  const simulation = createSimulation(
    20,
    80,
    120,
    BASIC_NEUTRAL_ATTACK,
    BASIC_NEUTRAL_ATTACK,
    100,
    {
      firstMovement: {
        maxSpeed: 120,
        acceleration: 1200,
        deceleration: 600,
      },
    },
  );

  for (let tick = 0; tick < 6; tick += 1) {
    simulation.step(commands(1, 0));
  }
  assert.equal(simulation.snapshot().combatants[0].horizontalVelocity, 120);

  simulation.step(commands(0, 0));
  assert.equal(simulation.snapshot().combatants[0].horizontalVelocity, 110);
  for (let tick = 0; tick < 11; tick += 1) {
    simulation.step(commands(0, 0));
  }
  const stopped = simulation.snapshot().combatants[0];
  assert.equal(stopped.horizontalVelocity, 0);
  assert.equal(stopped.locomotionState, "idle");
});

test("jump input creates a gravity-driven vertical trajectory", () => {
  const simulation = createSimulation(
    30,
    70,
    60,
    BASIC_NEUTRAL_ATTACK,
    BASIC_NEUTRAL_ATTACK,
    100,
    {
      firstJump: {
        jumpImpulse: 300,
        gravity: 600,
        maxFallSpeed: 60,
      },
    },
  );

  simulation.step(commands(0, 0, false, false, false, false, true));
  const firstTick = simulation.snapshot().combatants[0];
  assert.equal(firstTick.isGrounded, false);
  assert.equal(firstTick.locomotionState, "jumping");
  assert.ok(firstTick.verticalPosition > 0);
  assert.equal(firstTick.verticalVelocity, 290);

  for (let tick = 0; tick < 39; tick += 1) {
    simulation.step();
  }
  const falling = simulation.snapshot().combatants[0];
  assert.ok(falling.verticalVelocity < 0);
  assert.equal(falling.verticalVelocity, -60);
  assert.ok(falling.verticalPosition > 0);
});

test("a jump cannot be repeated in midair, and landing restores the jump", () => {
  const simulation = createSimulation();

  simulation.step(commands(0, 0, false, false, false, false, true));
  simulation.step(commands(0, 0, false, false, false, false, true));
  assert.equal(simulation.snapshot().combatants[0].verticalVelocity, 280);

  for (let tick = 0; tick < 100; tick += 1) {
    simulation.step();
  }
  const landed = simulation.snapshot().combatants[0];
  assert.equal(landed.isGrounded, true);
  assert.equal(landed.verticalPosition, 0);
  assert.equal(landed.verticalVelocity, 0);
  assert.equal(landed.locomotionState, "idle");

  simulation.step(commands(0, 0, false, false, false, false, true));
  assert.equal(simulation.snapshot().combatants[0].isGrounded, false);
});

test("a combatant without jump capability ignores jump commands", () => {
  const simulation = createSimulation(
    30,
    70,
    60,
    BASIC_NEUTRAL_ATTACK,
    BASIC_NEUTRAL_ATTACK,
    100,
    { firstCanJump: false },
  );

  simulation.step(commands(0, 0, false, false, false, false, true));

  const combatant = simulation.snapshot().combatants[0];
  assert.equal(combatant.isGrounded, true);
  assert.equal(combatant.verticalPosition, 0);
  assert.equal(combatant.verticalVelocity, 0);
  assert.equal(combatant.locomotionState, "idle");
});

test("hurtboxes switch only between idle, crouch, and jump stances", () => {
  const simulation = createSimulation();

  assert.equal(simulation.snapshot().combatants[0].hurtboxStance, "idle");
  assert.deepEqual(
    simulation.snapshot().combatants[0].activeHurtboxes,
    TEST_HURTBOXES.idle,
  );

  simulation.step(commands(0, 0, false, false, false, false, false, false, 0, 0, true));
  assert.equal(simulation.snapshot().combatants[0].hurtboxStance, "crouch");
  assert.deepEqual(
    simulation.snapshot().combatants[0].activeHurtboxes,
    TEST_HURTBOXES.crouch,
  );

  simulation.step(commands(0, 0, false, false, false, false, true, false, 0, 0, true));
  assert.equal(simulation.snapshot().combatants[0].hurtboxStance, "jump");
  assert.deepEqual(
    simulation.snapshot().combatants[0].activeHurtboxes,
    TEST_HURTBOXES.jump,
  );

  for (let tick = 0; tick < 100; tick += 1) {
    simulation.step();
  }
  assert.equal(simulation.snapshot().combatants[0].hurtboxStance, "idle");
});

test("each combatant can use independent hurtbox dimensions", () => {
  const firstHurtboxes: HurtboxConfig = {
    ...TEST_HURTBOXES,
    idle: {
      ...TEST_HURTBOXES.idle,
      torso: { ...TEST_HURTBOXES.idle.torso, width: 30 },
    },
  };
  const secondHurtboxes: HurtboxConfig = {
    ...TEST_HURTBOXES,
    idle: {
      ...TEST_HURTBOXES.idle,
      torso: { ...TEST_HURTBOXES.idle.torso, width: 42 },
    },
  };
  const simulation = createSimulation(
    20,
    80,
    60,
    BASIC_NEUTRAL_ATTACK,
    BASIC_NEUTRAL_ATTACK,
    100,
    { firstHurtboxes, secondHurtboxes },
  );

  const [first, second] = simulation.snapshot().combatants;
  assert.equal(first?.activeHurtboxes.torso.width, 30);
  assert.equal(second?.activeHurtboxes.torso.width, 42);
});

test("hurtbox configurations reject additional stances and zones", () => {
  const withExtraStance = {
    ...TEST_HURTBOXES,
    dash: TEST_HURTBOXES.idle,
  };
  const idleWithExtraZone = {
    ...TEST_HURTBOXES.idle,
    arms: TEST_HURTBOXES.idle.torso,
  };
  const withExtraZone = {
    ...TEST_HURTBOXES,
    idle: idleWithExtraZone,
  };

  assert.throws(() => validateHurtboxes(withExtraStance), TypeError);
  assert.throws(() => validateHurtboxes(withExtraZone), TypeError);
});

test("attacks collide with head, torso, and feet using their configured geometry", () => {
  const targetZones = [
    { offsetY: 105, height: 10 },
    { offsetY: 60, height: 10 },
    { offsetY: 14, height: 10 },
  ];

  for (const zone of targetZones) {
    const zoneAttack = attack({
      startupTicks: 0,
      activeTicks: 1,
      recoveryTicks: 0,
      hitboxes: [
        {
          offsetX: 82,
          offsetY: zone.offsetY,
          width: 100,
          height: zone.height,
          activeStartTick: 0,
          activeEndTick: 1,
        },
      ],
    });
    const simulation = createSimulation(30, 70, 60, zoneAttack);

    assert.equal(simulation.step(commands(0, 0, true))[0]?.type, "attack-hit");
  }
});

test("crouching switches to crouch hurtboxes and can evade a high hitbox", () => {
  const highAttack = attack({
    startupTicks: 0,
    activeTicks: 1,
    recoveryTicks: 0,
    hitboxes: [
      {
        offsetX: 82,
        offsetY: 105,
        width: 100,
        height: 10,
        activeStartTick: 0,
        activeEndTick: 1,
      },
    ],
  });
  const simulation = createSimulation(30, 70, 60, highAttack);

  assert.deepEqual(
    simulation.step(commands(0, 0, true, false, false, false, false, false, 0, 0, false, true)),
    [],
  );
  assert.equal(simulation.snapshot().combatants[1].hurtboxStance, "crouch");
  assert.equal(simulation.snapshot().combatants[1].currentHealth, 100);
});

test("multiple hitboxes use their own orientation, dimensions, and active ticks", () => {
  const layeredAttack = attack({
    startupTicks: 0,
    activeTicks: 2,
    recoveryTicks: 1,
    hitboxes: [
      {
        offsetX: 20,
        offsetY: 60,
        width: 10,
        height: 10,
        activeStartTick: 0,
        activeEndTick: 1,
      },
      {
        offsetX: 40,
        offsetY: 60,
        width: 20,
        height: 10,
        activeStartTick: 1,
        activeEndTick: 2,
      },
    ],
  });
  const simulation = createSimulation(70, 30, 60, layeredAttack);

  assert.deepEqual(simulation.step(commands(0, 0, true)), []);
  const firstTickHitbox = simulation.snapshot().activeHitboxes[0];
  assert.equal(firstTickHitbox?.hitboxIndex, 0);
  assert.equal(
    firstTickHitbox?.bounds.maxX - firstTickHitbox?.bounds.minX,
    10,
  );
  assert.equal(firstTickHitbox?.bounds.minX, 45);

  assert.equal(simulation.step()[0]?.type, "attack-hit");
  const secondTickHitbox = simulation.snapshot().activeHitboxes[0];
  assert.equal(secondTickHitbox?.hitboxIndex, 1);
  assert.equal(secondTickHitbox?.bounds.maxX - secondTickHitbox?.bounds.minX, 20);
  assert.equal(secondTickHitbox?.bounds.maxX, 40);

  simulation.step();
  assert.equal(simulation.snapshot().activeHitboxes.length, 0);
});

test("forward dash moves toward the nearest opponent for either player", () => {
  const firstPlayerSimulation = createSimulation(20, 80);
  firstPlayerSimulation.step(
    commands(0, 0, false, false, false, false, false, false, 1),
  );
  assert.equal(firstPlayerSimulation.snapshot().combatants[0].centerX, 22);
  assert.equal(firstPlayerSimulation.snapshot().combatants[0].dashDirection, 1);
  assert.equal(firstPlayerSimulation.snapshot().combatants[0].dashType, "forward");

  const secondPlayerSimulation = createSimulation(20, 80);
  secondPlayerSimulation.step(
    commands(0, 0, false, false, false, false, false, false, 0, -1),
  );
  assert.equal(secondPlayerSimulation.snapshot().combatants[1].centerX, 78);
  assert.equal(
    secondPlayerSimulation.snapshot().combatants[1].dashDirection,
    -1,
  );
  assert.equal(
    secondPlayerSimulation.snapshot().combatants[1].dashType,
    "forward",
  );
});

test("back dash moves away from the nearest opponent", () => {
  const simulation = createSimulation(20, 80);

  simulation.step(
    commands(0, 0, false, false, false, false, false, false, -1),
  );

  const firstPlayer = simulation.snapshot().combatants[0];
  assert.equal(firstPlayer.centerX, 18);
  assert.equal(firstPlayer.dashDirection, -1);
  assert.equal(firstPlayer.dashType, "backward");
});

test("dash speed and duration are configured independently per combatant", () => {
  const simulation = createSimulation(
    20,
    80,
    60,
    BASIC_NEUTRAL_ATTACK,
    BASIC_NEUTRAL_ATTACK,
    100,
    {
      firstDash: { speed: 300, durationTicks: 4, recoveryTicks: 0 },
      secondDash: { speed: 90, durationTicks: 2, recoveryTicks: 0 },
    },
  );

  simulation.step(
    commands(0, 0, false, false, false, false, false, false, 1, -1),
  );
  for (let tick = 1; tick < 4; tick += 1) {
    simulation.step();
  }

  const [first, second] = simulation.snapshot().combatants;
  assert.equal(first.centerX, 40);
  assert.equal(first.isDashing, false);
  assert.equal(second.centerX, 77);
  assert.equal(second.isDashing, false);
});

test("dash ends after its configured ticks and recovery blocks a new dash", () => {
  const simulation = createSimulation(
    20,
    80,
    60,
    BASIC_NEUTRAL_ATTACK,
    BASIC_NEUTRAL_ATTACK,
    100,
    { firstDash: { speed: 120, durationTicks: 2, recoveryTicks: 2 } },
  );
  const dashRight = commands(0, 0, false, false, false, false, false, false, 1);

  simulation.step(dashRight);
  assert.equal(simulation.snapshot().combatants[0].centerX, 22);
  assert.equal(simulation.snapshot().combatants[0].dashTicksRemaining, 1);

  simulation.step();
  assert.equal(simulation.snapshot().combatants[0].centerX, 24);
  assert.equal(simulation.snapshot().combatants[0].isDashing, false);
  assert.equal(simulation.snapshot().combatants[0].dashType, null);
  assert.equal(
    simulation.snapshot().combatants[0].dashRecoveryTicksRemaining,
    2,
  );

  simulation.step(dashRight);
  assert.equal(simulation.snapshot().combatants[0].isDashing, false);
  assert.equal(
    simulation.snapshot().combatants[0].dashRecoveryTicksRemaining,
    1,
  );
  simulation.step(dashRight);
  assert.equal(simulation.snapshot().combatants[0].isDashing, false);
  assert.equal(
    simulation.snapshot().combatants[0].dashRecoveryTicksRemaining,
    0,
  );

  simulation.step(dashRight);
  assert.equal(simulation.snapshot().combatants[0].centerX, 26);
  assert.equal(simulation.snapshot().combatants[0].isDashing, true);
});

test("dash cannot start during an attack or begin an attack while dashing", () => {
  const attackDefinition = attack({
    startupTicks: 5,
    activeTicks: 1,
    recoveryTicks: 1,
  });
  const simulation = createSimulation(
    20,
    80,
    60,
    attackDefinition,
    attackDefinition,
  );

  simulation.step(
    commands(0, 0, true, false, false, false, false, false, 1),
  );
  assert.equal(simulation.snapshot().combatants[0].isDashing, false);

  const duringDash = createSimulation(20, 80);
  const dashRight = commands(0, 0, false, false, false, false, false, false, 1);
  duringDash.step(dashRight);
  duringDash.step(commands(0, 0, true));

  assert.equal(duringDash.snapshot().combatants[0].isDashing, true);
  assert.equal(duringDash.snapshot().combatants[1].currentHealth, 100);
});

test("dash cannot start while blocking, reacting to a hit, or airborne", () => {
  const blockingSimulation = createSimulation(20, 80);
  blockingSimulation.step(
    commands(0, 0, false, false, true, false, false, false, 1),
  );
  assert.equal(blockingSimulation.snapshot().combatants[0].isDashing, false);

  const reactionAttack = attack({
    startupTicks: 0,
    activeTicks: 2,
    recoveryTicks: 1,
    reaction: reaction({ hitstunTicks: 4, knockbackSpeed: 60 }),
  });
  const reactionSimulation = createSimulation(
    30,
    70,
    60,
    reactionAttack,
    reactionAttack,
  );
  reactionSimulation.step(commands(0, 0, true));
  assert.ok(reactionSimulation.snapshot().combatants[1].hitstunTicksRemaining > 0);
  reactionSimulation.step(
    commands(0, 0, false, false, false, false, false, false, 0, -1),
  );
  assert.equal(reactionSimulation.snapshot().combatants[1].isDashing, false);

  const jumpingSimulation = createSimulation(20, 80);
  jumpingSimulation.step(commands(0, 0, false, false, false, false, true));
  jumpingSimulation.step(
    commands(0, 0, false, false, false, false, false, false, 1),
  );
  assert.equal(jumpingSimulation.snapshot().combatants[0].isGrounded, false);
  assert.equal(jumpingSimulation.snapshot().combatants[0].isDashing, false);
});

test("a hit reaction interrupts an active dash", () => {
  const attackDefinition = attack({
    startupTicks: 0,
    activeTicks: 2,
    recoveryTicks: 1,
    reaction: reaction({ hitstunTicks: 3, knockbackSpeed: 60 }),
  });
  const simulation = createSimulation(
    20,
    80,
    60,
    attackDefinition,
    attackDefinition,
  );

  simulation.step(
    commands(0, 0, false, false, false, false, false, false, 1),
  );
  const hit = simulation.step(commands(0, 0, false, true));

  assert.equal(hit[0]?.type, "attack-hit");
  assert.equal(simulation.snapshot().combatants[0].isDashing, false);
  assert.ok(simulation.snapshot().combatants[0].hitstunTicksRemaining > 0);
});

test("a neutral attack damages the target only during its active window", () => {
  const simulation = createSimulation(
    30,
    70,
    60,
    attack({ startupTicks: 2, activeTicks: 2, recoveryTicks: 2 }),
  );

  assert.deepEqual(simulation.step(commands(0, 0, true)), []);
  assert.equal(simulation.snapshot().combatants[1].currentHealth, 100);
  assert.equal(simulation.snapshot().activeHitboxes.length, 0);

  assert.deepEqual(simulation.step(), []);
  const hit = simulation.step();

  assert.deepEqual(hit, [
    {
      type: "attack-hit",
      attackerId: "player-one",
      targetId: "player-two",
      damage: 18,
      targetHealthRemaining: 82,
      reactionType: "ground-push",
      hitstopTicks: 0,
    },
  ]);
  assert.equal(simulation.snapshot().combatants[1].currentHealth, 82);
  assert.equal(simulation.snapshot().activeHitboxes.length, 1);

  assert.deepEqual(simulation.step(), []);
  assert.equal(simulation.snapshot().combatants[1].currentHealth, 82);
  assert.equal(simulation.snapshot().activeHitboxes.length, 1);
  assert.deepEqual(simulation.step(), []);
  assert.equal(simulation.snapshot().activeHitboxes.length, 0);
});

test("an attack cannot deal damage during recovery even if the target enters its hitbox", () => {
  const shortRangeAttack = attack({
    startupTicks: 0,
    activeTicks: 1,
    recoveryTicks: 3,
    hitboxes: [
      {
        offsetX: 20,
        offsetY: 56,
        width: 20,
        height: 44,
        activeStartTick: 0,
        activeEndTick: 1,
      },
    ],
  });
  const simulation = createSimulation(30, 70, 1200, shortRangeAttack);

  assert.deepEqual(simulation.step(commands(0, 0, true)), []);
  assert.equal(simulation.snapshot().activeHitboxes.length, 1);

  assert.deepEqual(simulation.step(commands(0, -1)), []);
  assert.deepEqual(centerPositions(simulation.snapshot()), [30, 50]);
  assert.equal(simulation.snapshot().combatants[1].currentHealth, 100);
  assert.equal(simulation.snapshot().activeHitboxes.length, 0);
});

test("simulation snapshots expose attack phases without using animation duration", () => {
  const definition = attack({
    startupTicks: 2,
    activeTicks: 3,
    recoveryTicks: 2,
  });
  const simulation = createSimulation(30, 70, 60, definition);

  assert.equal(simulation.snapshot().combatants[0]?.attackPhase, null);
  simulation.step(commands(0, 0, true));
  assert.equal(simulation.snapshot().combatants[0]?.attackPhase, "startup");
  simulation.step();
  assert.equal(simulation.snapshot().combatants[0]?.attackPhase, "active");
  simulation.step();
  assert.equal(simulation.snapshot().combatants[0]?.attackPhase, "active");
  simulation.step();
  simulation.step();
  assert.equal(simulation.snapshot().combatants[0]?.attackPhase, "recovery");
  simulation.step();
  simulation.step();
  assert.equal(simulation.snapshot().combatants[0]?.attackPhase, null);
});

test("player two attacks toward player one using its facing direction", () => {
  const simulation = createSimulation(
    30,
    70,
    60,
    attack({ startupTicks: 0, activeTicks: 1, recoveryTicks: 0 }),
  );

  const [playerOne, playerTwo] = simulation.snapshot().combatants;
  assert.equal(playerOne.facing, 1);
  assert.equal(playerTwo.facing, -1);

  const hit = simulation.step(commands(0, 0, false, true));

  assert.equal(hit[0]?.attackerId, "player-two");
  assert.equal(hit[0]?.targetId, "player-one");
  assert.equal(simulation.snapshot().combatants[0].currentHealth, 82);
});

test("an active attack hits at most its configured number of times", () => {
  const simulation = createSimulation(
    30,
    70,
    60,
    attack({
      startupTicks: 0,
      activeTicks: 4,
      recoveryTicks: 0,
      maxHitsPerActivation: 1,
      reaction: reaction({ knockbackSpeed: 1 }),
    }),
  );

  assert.equal(simulation.step(commands(0, 0, true)).length, 1);
  assert.deepEqual(simulation.step(), []);
  assert.deepEqual(simulation.step(), []);
  assert.equal(simulation.snapshot().combatants[1].currentHealth, 82);
});

test("an explicitly configured multi-hit attack can hit again during its active window", () => {
  const simulation = createSimulation(
    30,
    70,
    60,
    attack({
      startupTicks: 0,
      activeTicks: 3,
      recoveryTicks: 0,
      maxHitsPerActivation: 2,
      reaction: reaction({ knockbackSpeed: 1 }),
    }),
  );

  assert.equal(simulation.step(commands(0, 0, true)).length, 1);
  assert.equal(simulation.step().length, 1);
  assert.equal(simulation.snapshot().combatants[1].currentHealth, 64);
});

test("a hit interrupts attacks and applies simulation-controlled knockback", () => {
  const attackDefinition = attack({
    startupTicks: 0,
    activeTicks: 2,
    recoveryTicks: 2,
    reaction: reaction({ hitstunTicks: 2, knockbackSpeed: 60 }),
  });
  const simulation = createSimulation(
    30,
    70,
    60,
    attackDefinition,
    attackDefinition,
  );

  const trades = simulation.step(commands(0, 0, true, true));
  assert.equal(trades.length, 2);
  assert.equal(trades[0]?.type, "attack-hit");
  if (trades[0]?.type === "attack-hit") {
    assert.equal(trades[0].reactionType, "ground-push");
  }
  assert.equal(simulation.snapshot().combatants[0].hitstunTicksRemaining, 2);
  assert.equal(simulation.snapshot().combatants[1].hitstunTicksRemaining, 2);

  assert.deepEqual(simulation.step(commands(1, -1, true, true)), []);
  assert.deepEqual(centerPositions(simulation.snapshot()), [29, 71]);
  assert.equal(simulation.snapshot().combatants[0].hitstunTicksRemaining, 1);
  assert.equal(simulation.snapshot().activeHitboxes.length, 0);
});

test("health is clamped at zero and marks the combatant defeated", () => {
  const simulation = createSimulation(
    30,
    70,
    60,
    attack({
      startupTicks: 0,
      activeTicks: 3,
      recoveryTicks: 0,
      damage: 50,
      maxHitsPerActivation: 3,
    }),
    BASIC_NEUTRAL_ATTACK,
    20,
  );

  assert.equal(simulation.step(commands(0, 0, true)).length, 1);
  assert.equal(simulation.snapshot().combatants[1].currentHealth, 0);
  assert.equal(simulation.snapshot().combatants[1].isDefeated, true);
  assert.deepEqual(simulation.step(), []);
  assert.equal(simulation.snapshot().combatants[1].currentHealth, 0);
});

test("a front-facing block absorbs an attack with shield resistance", () => {
  const attackDefinition = attack({
    startupTicks: 0,
    activeTicks: 1,
    recoveryTicks: 0,
  });
  const simulation = createSimulation(30, 70, 60, attackDefinition);

  assert.deepEqual(
    simulation.step(commands(0, 0, true, false, false, true)),
    [
      {
        type: "attack-blocked",
        attackerId: "player-one",
        targetId: "player-two",
        shieldDamage: 18,
        shieldResistanceRemaining: 42,
        hitstopTicks: 0,
      },
    ],
  );
  const [target] = simulation.snapshot().combatants.slice(1);
  assert.equal(target.currentHealth, 100);
  assert.equal(target.shield.currentResistance, 42);
  assert.equal(target.isGuarding, true);
});

test("a block does not protect from behind and the hit leaves shield resistance intact", () => {
  const attackDefinition = attack({
    startupTicks: 0,
    activeTicks: 1,
    recoveryTicks: 0,
  });
  const simulation = createSimulation(30, 70, 60, attackDefinition);

  simulation.step(commands(0, 1));
  assert.equal(simulation.snapshot().combatants[1].facing, 1);
  const hit = simulation.step(commands(0, 0, true, false, false, true));

  assert.equal(hit[0]?.type, "attack-hit");
  assert.equal(simulation.snapshot().combatants[1].currentHealth, 82);
  assert.equal(simulation.snapshot().combatants[1].shield.currentResistance, 60);
});

test("shield resistance changes only on blocked impacts and recovers after its delay", () => {
  const attackDefinition = attack({
    startupTicks: 0,
    activeTicks: 1,
    recoveryTicks: 0,
  });
  const simulation = createSimulation(30, 70, 60, attackDefinition);

  simulation.step(commands(0, 0, false, false, false, true));
  assert.equal(simulation.snapshot().combatants[1].shield.currentResistance, 60);

  simulation.step(commands(0, 0, true, false, false, true));
  assert.equal(simulation.snapshot().combatants[1].shield.currentResistance, 42);

  simulation.step(commands(0, 0, false, false, false, true));
  simulation.step(commands(0, 0, false, false, false, true));
  assert.equal(simulation.snapshot().combatants[1].shield.currentResistance, 42);
  simulation.step(commands(0, 0, false, false, false, true));
  assert.equal(simulation.snapshot().combatants[1].shield.currentResistance, 45);
});

test("shield break stuns the defender and leaves it vulnerable until recovery", () => {
  const attackDefinition = attack({
    startupTicks: 0,
    activeTicks: 2,
    recoveryTicks: 1,
    maxHitsPerActivation: 2,
    shieldDamage: 10,
  });
  const simulation = createSimulation(
    30,
    70,
    60,
    attackDefinition,
    attackDefinition,
    100,
    {
      secondShield: {
        maxResistance: 18,
        recoveryDelayTicks: 5,
        recoveryPerTick: 1,
        breakStunTicks: 4,
      },
    },
  );

  simulation.step(commands(0, 0, true, false, false, true));
  const breakEvents = simulation.step(commands(0, 0, false, false, false, true));

  assert.deepEqual(breakEvents, [
    {
      type: "shield-break",
      attackerId: "player-one",
      targetId: "player-two",
      shieldDamage: 10,
      hitstopTicks: 0,
      stunTicks: 4,
    },
  ]);
  assert.equal(simulation.snapshot().combatants[1].shield.isBroken, true);
  assert.equal(simulation.snapshot().combatants[1].reactionType, "shield-break");
  assert.equal(simulation.snapshot().combatants[1].isGuarding, false);

  simulation.step(commands(0, 0, false, false, false, true));
  const hitWhileBroken = simulation.step(
    commands(0, 0, true, false, false, true),
  );
  assert.equal(hitWhileBroken[0]?.type, "attack-hit");
  assert.equal(simulation.snapshot().combatants[1].currentHealth, 82);
});

test("impact data requests an aerial launch only when the target supports it", () => {
  const aerialAttack = attack({
    startupTicks: 0,
    activeTicks: 1,
    recoveryTicks: 0,
    reaction: reaction({ type: "aerial-launch" }),
  });
  const capableTarget = createSimulation(30, 70, 60, aerialAttack);
  const incapableTarget = createSimulation(
    30,
    70,
    60,
    aerialAttack,
    aerialAttack,
    100,
    { secondCanBeAerialLaunched: false },
  );

  const aerialHit = capableTarget.step(commands(0, 0, true));
  const groundedHit = incapableTarget.step(commands(0, 0, true));

  assert.equal(aerialHit[0]?.type, "attack-hit");
  assert.equal(
    capableTarget.snapshot().combatants[1].reactionType,
    "aerial-launch",
  );
  assert.equal(groundedHit[0]?.type, "attack-hit");
  assert.equal(
    incapableTarget.snapshot().combatants[1].reactionType,
    "ground-push",
  );
});

test("hitstop freezes combat simulation ticks while the fixed clock continues", () => {
  const attackDefinition = attack({
    startupTicks: 0,
    activeTicks: 1,
    recoveryTicks: 0,
    hitstopTicks: 3,
  });
  const simulation = createSimulation(30, 70, 60, attackDefinition);
  const hit = simulation.step(commands(0, 0, true));

  assert.equal(hit[0]?.type, "attack-hit");
  assert.equal(simulation.snapshot().hitstopTicksRemaining, 3);
  const positionDuringHitstop = simulation.snapshot().combatants[0].centerX;

  for (let tick = 0; tick < 3; tick += 1) {
    assert.deepEqual(simulation.step(commands(1, 0)), []);
    assert.equal(
      simulation.snapshot().combatants[0].centerX,
      positionDuringHitstop,
    );
  }
  assert.equal(simulation.snapshot().hitstopTicksRemaining, 0);

  simulation.step(commands(1, 0));
  assert.equal(simulation.snapshot().combatants[0].centerX, 31);
});

test("the fixed-step clock advances the simulation independently of frame rate", () => {
  const simulateFrames = (frameCount: number) => {
    const simulation = createSimulation();
    const clock = new FixedStepClock();
    const frameDelta = 100 / frameCount;

    for (let frame = 0; frame < frameCount; frame += 1) {
      clock.advance(frameDelta, () => simulation.step(commands(-1, 0)));
    }

    return {
      tickNumber: clock.tickNumber,
      positions: centerPositions(simulation.snapshot()),
    };
  };

  const at20Hz = simulateFrames(2);
  const at60Hz = simulateFrames(6);
  const at120Hz = simulateFrames(12);

  assert.deepEqual(at20Hz, { tickNumber: 6, positions: [24, 70] });
  assert.deepEqual(at60Hz, at20Hz);
  assert.deepEqual(at120Hz, at20Hz);
});

test("combatants stay within horizontal stage limits", () => {
  const simulation = createSimulation(15, 85, 6000);

  simulation.step(commands(-1, 1));

  assert.deepEqual(centerPositions(simulation.snapshot()), [10, 90]);
});

test("combatants stop at physical contact instead of overlapping", () => {
  const simulation = createSimulation(30, 70, 1200);

  simulation.step(commands(1, -1));

  const [first, second] = centerPositions(simulation.snapshot());
  assert.equal(second - first, 20);
});

test("a combatant pinned at the stage edge is not pushed outside it", () => {
  const simulation = createSimulation(10, 30, 60);

  simulation.step(commands(0, -1));

  const [first, second] = centerPositions(simulation.snapshot());
  assert.equal(first, 10);
  assert.equal(second, 30);
});

test("combatants cannot pass through one another during a tick", () => {
  const simulation = createSimulation(30, 70, 6000);

  simulation.step(commands(1, -1));

  const [first, second] = centerPositions(simulation.snapshot());
  assert.ok(first < second);
  assert.equal(second - first, 20);
});

test("missing commands leave a combatant stationary", () => {
  const simulation = createSimulation();

  simulation.step(
    new Map([
      [
        "player-one",
        {
          horizontal: 1,
          neutralAttackPressed: false,
          blockHeld: false,
          crouchHeld: false,
          jumpPressed: false,
          dashPressed: 0,
        },
      ],
    ]),
  );

  assert.deepEqual(centerPositions(simulation.snapshot()), [31, 70]);
});

test("commands for an unknown combatant are rejected", () => {
  const simulation = createSimulation();

  assert.throws(
    () =>
      simulation.step(
        new Map([
          [
            "unknown",
            {
              horizontal: 1,
              neutralAttackPressed: false,
              blockHeld: false,
              crouchHeld: false,
              jumpPressed: false,
              dashPressed: 0,
            },
          ],
        ]),
      ),
    RangeError,
  );
  assert.equal(simulation.snapshot().tickNumber, 0);
});

test("combatant IDs must be unique", () => {
  assert.throws(
    () =>
      new CombatSimulation(bounds, [
        participant("same", 30, 60, BASIC_NEUTRAL_ATTACK),
        participant("same", 70, 60, BASIC_NEUTRAL_ATTACK),
      ]),
    TypeError,
  );
});

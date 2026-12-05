import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CombatSimulation,
  type CombatSimulationParticipant,
  type CombatSimulationSnapshot,
} from "../../src/domain/combat/simulation/CombatSimulation.ts";
import { FixedStepClock } from "../../src/domain/combat/simulation/FixedStepClock.ts";
import { BASIC_NEUTRAL_ATTACK } from "../../src/content/moves/basicNeutralAttack.ts";
import type { NeutralAttackDefinition } from "../../src/domain/combat/actions/NeutralAttackDefinition.ts";
import type {
  CombatantId,
  PlayerCommand,
} from "../../src/domain/combat/commands/PlayerCommand.ts";

const bounds = { minX: 0, maxX: 100 };

function createSimulation(
  firstX = 30,
  secondX = 70,
  moveSpeed = 60,
  firstAttack: NeutralAttackDefinition = BASIC_NEUTRAL_ATTACK,
  secondAttack: NeutralAttackDefinition = firstAttack,
  maxHealth = 100,
): CombatSimulation {
  return new CombatSimulation(bounds, [
    participant("player-one", firstX, moveSpeed, firstAttack, maxHealth),
    participant("player-two", secondX, moveSpeed, secondAttack, maxHealth),
  ]);
}

function participant(
  id: string,
  centerX: number,
  moveSpeed: number,
  neutralAttack: NeutralAttackDefinition,
  maxHealth = 100,
): CombatSimulationParticipant {
  return {
    combatant: {
      id,
      centerX,
      halfWidth: 10,
      hurtbox: { halfWidth: 8 },
      moveSpeed,
      maxHealth,
    },
    neutralAttack,
  };
}

function attack(
  overrides: Partial<NeutralAttackDefinition> = {},
): NeutralAttackDefinition {
  return { ...BASIC_NEUTRAL_ATTACK, ...overrides };
}

function centerPositions(snapshot: CombatSimulationSnapshot): number[] {
  return snapshot.combatants.map((combatant) => combatant.centerX);
}

function commands(
  first: -1 | 0 | 1,
  second: -1 | 0 | 1,
  firstAttack = false,
  secondAttack = false,
): ReadonlyMap<CombatantId, PlayerCommand> {
  return new Map([
    [
      "player-one",
      { horizontal: first, neutralAttackPressed: firstAttack },
    ],
    [
      "player-two",
      { horizontal: second, neutralAttackPressed: secondAttack },
    ],
  ]);
}

test("combatants move laterally according to abstract commands", () => {
  const simulation = createSimulation();

  simulation.step(commands(-1, 1));

  assert.deepEqual(centerPositions(simulation.snapshot()), [29, 71]);
  assert.equal(simulation.snapshot().tickNumber, 1);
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
    hitboxReach: 5,
  });
  const simulation = createSimulation(30, 70, 1200, shortRangeAttack);

  assert.deepEqual(simulation.step(commands(0, 0, true)), []);
  assert.equal(simulation.snapshot().activeHitboxes.length, 1);

  assert.deepEqual(simulation.step(commands(0, -1)), []);
  assert.deepEqual(centerPositions(simulation.snapshot()), [30, 50]);
  assert.equal(simulation.snapshot().combatants[1].currentHealth, 100);
  assert.equal(simulation.snapshot().activeHitboxes.length, 0);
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
      knockbackSpeed: 1,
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
      knockbackSpeed: 1,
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
    hitstunTicks: 2,
    knockbackSpeed: 60,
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
        { horizontal: 1, neutralAttackPressed: false },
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
          ["unknown", { horizontal: 1, neutralAttackPressed: false }],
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

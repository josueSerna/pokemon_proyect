import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CombatSimulation,
  type CombatSimulationSnapshot,
} from "../../src/domain/combat/simulation/CombatSimulation.ts";
import { FixedStepClock } from "../../src/domain/combat/simulation/FixedStepClock.ts";
import type {
  CombatantId,
  PlayerCommand,
} from "../../src/domain/combat/commands/PlayerCommand.ts";

const bounds = { minX: 0, maxX: 100 };

function createSimulation(
  firstX = 30,
  secondX = 70,
  moveSpeed = 60,
): CombatSimulation {
  return new CombatSimulation(bounds, [
    { id: "player-one", centerX: firstX, halfWidth: 10, moveSpeed },
    { id: "player-two", centerX: secondX, halfWidth: 10, moveSpeed },
  ]);
}

function centerPositions(snapshot: CombatSimulationSnapshot): number[] {
  return snapshot.combatants.map((combatant) => combatant.centerX);
}

function commands(
  first: -1 | 0 | 1,
  second: -1 | 0 | 1,
): ReadonlyMap<CombatantId, PlayerCommand> {
  return new Map([
    ["player-one", { horizontal: first }],
    ["player-two", { horizontal: second }],
  ]);
}

test("combatants move laterally according to abstract commands", () => {
  const simulation = createSimulation();

  simulation.step(commands(-1, 1));

  assert.deepEqual(centerPositions(simulation.snapshot()), [29, 71]);
  assert.equal(simulation.snapshot().tickNumber, 1);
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

  simulation.step(new Map([["player-one", { horizontal: 1 }]]));

  assert.deepEqual(centerPositions(simulation.snapshot()), [31, 70]);
});

test("commands for an unknown combatant are rejected", () => {
  const simulation = createSimulation();

  assert.throws(
    () => simulation.step(new Map([["unknown", { horizontal: 1 }]])),
    RangeError,
  );
  assert.equal(simulation.snapshot().tickNumber, 0);
});

test("combatant IDs must be unique", () => {
  assert.throws(
    () =>
      new CombatSimulation(bounds, [
        { id: "same", centerX: 30, halfWidth: 10, moveSpeed: 60 },
        { id: "same", centerX: 70, halfWidth: 10, moveSpeed: 60 },
      ]),
    TypeError,
  );
});

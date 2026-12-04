import assert from "node:assert/strict";
import { test } from "node:test";
import { FixedStepClock } from "../../src/domain/combat/simulation/FixedStepClock.ts";
import { SIMULATION_TICK_DURATION_MS } from "../../src/domain/combat/simulation/SimulationTime.ts";

test("the clock runs one callback for each complete 60 Hz tick", () => {
  const clock = new FixedStepClock();
  const observedTicks: number[] = [];

  assert.equal(
    clock.advance(SIMULATION_TICK_DURATION_MS / 2, (tick) => observedTicks.push(tick)),
    0,
  );
  assert.equal(
    clock.advance(SIMULATION_TICK_DURATION_MS / 2, (tick) => observedTicks.push(tick)),
    1,
  );
  assert.deepEqual(observedTicks, [1]);
  assert.equal(clock.tickNumber, 1);
});

test("the clock catches up elapsed time and carries the fractional remainder", () => {
  const clock = new FixedStepClock();
  let callbackCount = 0;
  const onTick = () => {
    callbackCount += 1;
  };

  assert.equal(clock.advance(100 + SIMULATION_TICK_DURATION_MS / 2, onTick), 6);
  assert.ok(Math.abs(clock.interpolationAlpha - 0.5) < 1e-12);
  assert.equal(clock.advance(SIMULATION_TICK_DURATION_MS / 2, onTick), 1);
  assert.equal(callbackCount, 7);
  assert.equal(clock.interpolationAlpha, 0);
});

test("the clock rejects invalid elapsed time without advancing", () => {
  const clock = new FixedStepClock();

  assert.throws(() => clock.advance(-1, () => undefined), RangeError);
  assert.throws(() => clock.advance(Number.NaN, () => undefined), RangeError);
  assert.equal(clock.tickNumber, 0);
});

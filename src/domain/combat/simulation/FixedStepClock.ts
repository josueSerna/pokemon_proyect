import { SIMULATION_TICK_DURATION_MS } from "./SimulationTime.ts";

export type SimulationTickCallback = (tickNumber: number) => void;

const CLOCK_EPSILON_MS = 1e-9;

export class FixedStepClock {
  private accumulatedMs = 0;
  private completedTicks = 0;

  get tickNumber(): number {
    return this.completedTicks;
  }

  get interpolationAlpha(): number {
    return this.accumulatedMs / SIMULATION_TICK_DURATION_MS;
  }

  advance(elapsedMs: number, onTick: SimulationTickCallback): number {
    if (!Number.isFinite(elapsedMs) || elapsedMs < 0) {
      throw new RangeError("Elapsed time must be finite and non-negative.");
    }

    this.accumulatedMs += elapsedMs;
    let steps = 0;

    while (this.accumulatedMs + CLOCK_EPSILON_MS >= SIMULATION_TICK_DURATION_MS) {
      const nextTick = this.completedTicks + 1;
      onTick(nextTick);
      this.accumulatedMs = Math.max(
        0,
        this.accumulatedMs - SIMULATION_TICK_DURATION_MS,
      );
      this.completedTicks = nextTick;
      steps += 1;
    }

    return steps;
  }
}

import {
  NEUTRAL_COMMAND,
  type CombatantId,
  type PlayerCommands,
} from "../commands/PlayerCommand.ts";
import { resolveHorizontalCollision } from "../collision/resolveHorizontalCollision.ts";
import {
  Combatant,
  type CombatantConfig,
  type CombatantSnapshot,
} from "../model/Combatant.ts";
import {
  validateWorldBounds,
  type WorldBounds,
} from "../model/WorldBounds.ts";
import { SIMULATION_TICK_DURATION_SECONDS } from "./SimulationTime.ts";

export interface CombatSimulationSnapshot {
  readonly tickNumber: number;
  readonly combatants: readonly CombatantSnapshot[];
}

export class CombatSimulation {
  private readonly bounds: WorldBounds;
  private readonly combatants: readonly [Combatant, Combatant];
  private completedTicks = 0;

  constructor(
    bounds: WorldBounds,
    combatantConfigs: readonly [CombatantConfig, CombatantConfig],
  ) {
    validateWorldBounds(bounds);

    const [firstConfig, secondConfig] = combatantConfigs;
    if (firstConfig.id === secondConfig.id) {
      throw new TypeError("Combatant IDs must be unique.");
    }

    const combinedWidth = 2 * (firstConfig.halfWidth + secondConfig.halfWidth);
    if (bounds.maxX - bounds.minX < combinedWidth) {
      throw new RangeError("The world must be wide enough for both combatants.");
    }

    this.bounds = Object.freeze({ minX: bounds.minX, maxX: bounds.maxX });
    this.combatants = [
      this.createCombatant(firstConfig),
      this.createCombatant(secondConfig),
    ];

    if (
      Math.abs(this.combatants[0].centerX - this.combatants[1].centerX) <
      this.combatants[0].halfWidth + this.combatants[1].halfWidth
    ) {
      throw new RangeError("Combatants must not overlap at the start of simulation.");
    }
  }

  step(commands: PlayerCommands = new Map()): void {
    this.validateCommands(commands);

    const previousCenterX = new Map<CombatantId, number>();
    for (const combatant of this.combatants) {
      previousCenterX.set(combatant.id, combatant.centerX);
    }

    for (const combatant of this.combatants) {
      const command = commands.get(combatant.id) ?? NEUTRAL_COMMAND;
      combatant.move(
        command.horizontal,
        SIMULATION_TICK_DURATION_SECONDS,
        this.bounds.minX + combatant.halfWidth,
        this.bounds.maxX - combatant.halfWidth,
      );
    }

    resolveHorizontalCollision(
      this.combatants[0],
      this.combatants[1],
      previousCenterX,
      this.bounds,
    );
    this.completedTicks += 1;
  }

  snapshot(): CombatSimulationSnapshot {
    return {
      tickNumber: this.completedTicks,
      combatants: this.combatants.map((combatant) => combatant.snapshot()),
    };
  }

  private createCombatant(config: CombatantConfig): Combatant {
    return new Combatant(
      config,
      this.bounds.minX + config.halfWidth,
      this.bounds.maxX - config.halfWidth,
    );
  }

  private validateCommands(commands: PlayerCommands): void {
    const knownCombatantIds = new Set(
      this.combatants.map((combatant) => combatant.id),
    );

    for (const [combatantId, command] of commands) {
      if (!knownCombatantIds.has(combatantId)) {
        throw new RangeError(`Unknown combatant ID in commands: ${combatantId}`);
      }
      if (
        command === undefined ||
        (command.horizontal !== -1 &&
          command.horizontal !== 0 &&
          command.horizontal !== 1)
      ) {
        throw new TypeError(
          `Invalid horizontal command for combatant: ${combatantId}`,
        );
      }
    }
  }
}

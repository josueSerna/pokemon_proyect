import type { HorizontalInput } from "../commands/PlayerCommand.ts";

export interface CombatantConfig {
  readonly id: string;
  readonly centerX: number;
  readonly halfWidth: number;
  readonly moveSpeed: number;
}

export interface CombatantSnapshot extends CombatantConfig {}

export class Combatant {
  readonly id: string;
  readonly halfWidth: number;
  readonly moveSpeed: number;
  private currentCenterX: number;

  constructor(config: CombatantConfig, minCenterX: number, maxCenterX: number) {
    if (config.id.trim().length === 0) {
      throw new TypeError("A combatant must have a non-empty ID.");
    }
    if (!Number.isFinite(config.centerX)) {
      throw new RangeError("A combatant center must be finite.");
    }
    if (!Number.isFinite(config.halfWidth) || config.halfWidth <= 0) {
      throw new RangeError("A combatant half-width must be finite and positive.");
    }
    if (!Number.isFinite(config.moveSpeed) || config.moveSpeed < 0) {
      throw new RangeError("A combatant move speed must be finite and non-negative.");
    }
    if (config.centerX < minCenterX || config.centerX > maxCenterX) {
      throw new RangeError("A combatant must start within the world bounds.");
    }

    this.id = config.id;
    this.halfWidth = config.halfWidth;
    this.moveSpeed = config.moveSpeed;
    this.currentCenterX = config.centerX;
  }

  get centerX(): number {
    return this.currentCenterX;
  }

  move(
    horizontal: HorizontalInput,
    deltaSeconds: number,
    minCenterX: number,
    maxCenterX: number,
  ): void {
    this.currentCenterX = clamp(
      this.currentCenterX + horizontal * this.moveSpeed * deltaSeconds,
      minCenterX,
      maxCenterX,
    );
  }

  setCenterX(centerX: number): void {
    this.currentCenterX = centerX;
  }

  snapshot(): CombatantSnapshot {
    return {
      id: this.id,
      centerX: this.currentCenterX,
      halfWidth: this.halfWidth,
      moveSpeed: this.moveSpeed,
    };
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

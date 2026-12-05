import type { HorizontalInput } from "../commands/PlayerCommand.ts";
import { Health } from "./Health.ts";
import { validateHurtbox, type HurtboxConfig } from "./Hurtbox.ts";

export type FacingDirection = -1 | 1;

export interface CombatantConfig {
  readonly id: string;
  readonly centerX: number;
  readonly halfWidth: number;
  readonly hurtbox: HurtboxConfig;
  readonly moveSpeed: number;
  readonly maxHealth: number;
}

export interface CombatantSnapshot {
  readonly id: string;
  readonly centerX: number;
  readonly halfWidth: number;
  readonly hurtbox: HurtboxConfig;
  readonly moveSpeed: number;
  readonly maxHealth: number;
  readonly currentHealth: number;
  readonly facing: FacingDirection;
  readonly hitstunTicksRemaining: number;
  readonly isDefeated: boolean;
}

export class Combatant {
  readonly id: string;
  readonly halfWidth: number;
  readonly hurtbox: HurtboxConfig;
  readonly moveSpeed: number;
  readonly maxHealth: number;
  private readonly health: Health;
  private currentCenterX: number;
  private currentFacing: FacingDirection = 1;
  private currentHitstunTicks = 0;
  private knockbackDirection: FacingDirection = 1;
  private knockbackSpeed = 0;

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
    validateHurtbox(config.hurtbox);
    if (!Number.isFinite(config.moveSpeed) || config.moveSpeed < 0) {
      throw new RangeError("A combatant move speed must be finite and non-negative.");
    }
    if (config.centerX < minCenterX || config.centerX > maxCenterX) {
      throw new RangeError("A combatant must start within the world bounds.");
    }

    this.id = config.id;
    this.halfWidth = config.halfWidth;
    this.hurtbox = Object.freeze({ halfWidth: config.hurtbox.halfWidth });
    this.moveSpeed = config.moveSpeed;
    this.currentCenterX = config.centerX;
    this.health = new Health(config.maxHealth);
    this.maxHealth = this.health.maximum;
  }

  get centerX(): number {
    return this.currentCenterX;
  }

  get currentHealth(): number {
    return this.health.value;
  }

  get facing(): FacingDirection {
    return this.currentFacing;
  }

  get hitstunTicksRemaining(): number {
    return this.currentHitstunTicks;
  }

  get isInHitstun(): boolean {
    return this.currentHitstunTicks > 0;
  }

  get isDefeated(): boolean {
    return this.health.isDepleted;
  }

  setFacing(direction: FacingDirection): void {
    this.currentFacing = direction;
  }

  move(
    horizontal: HorizontalInput,
    deltaSeconds: number,
    minCenterX: number,
    maxCenterX: number,
  ): void {
    this.moveBy(
      horizontal * this.moveSpeed * deltaSeconds,
      minCenterX,
      maxCenterX,
    );
  }

  moveBy(distance: number, minCenterX: number, maxCenterX: number): void {
    this.currentCenterX = clamp(
      this.currentCenterX + distance,
      minCenterX,
      maxCenterX,
    );
  }

  takeDamage(damage: number): number {
    return this.health.applyDamage(damage);
  }

  startHitReaction(
    direction: FacingDirection,
    speed: number,
    durationTicks: number,
  ): void {
    if (this.isDefeated) {
      return;
    }

    this.knockbackDirection = direction;
    this.knockbackSpeed = speed;
    this.currentHitstunTicks = durationTicks;
  }

  advanceHitReaction(
    deltaSeconds: number,
    minCenterX: number,
    maxCenterX: number,
  ): boolean {
    if (!this.isInHitstun || this.isDefeated) {
      this.currentHitstunTicks = 0;
      return false;
    }

    this.moveBy(
      this.knockbackDirection * this.knockbackSpeed * deltaSeconds,
      minCenterX,
      maxCenterX,
    );
    this.currentHitstunTicks -= 1;
    return true;
  }

  setCenterX(centerX: number): void {
    this.currentCenterX = centerX;
  }

  snapshot(): CombatantSnapshot {
    return {
      id: this.id,
      centerX: this.currentCenterX,
      halfWidth: this.halfWidth,
      hurtbox: this.hurtbox,
      moveSpeed: this.moveSpeed,
      maxHealth: this.maxHealth,
      currentHealth: this.currentHealth,
      facing: this.currentFacing,
      hitstunTicksRemaining: this.currentHitstunTicks,
      isDefeated: this.isDefeated,
    };
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

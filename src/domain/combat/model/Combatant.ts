import type { HorizontalInput } from "../commands/PlayerCommand.ts";
import type { ImpactReactionType } from "../actions/ImpactReaction.ts";
import { Health } from "./Health.ts";
import {
  validateJumpConfig,
  validateMovementConfig,
  type JumpConfig,
  type LocomotionState,
  type MovementConfig,
} from "./Locomotion.ts";
import { Shield, type ShieldConfig, type ShieldSnapshot } from "./Shield.ts";
import { validateHurtbox, type HurtboxConfig } from "./Hurtbox.ts";

export type FacingDirection = -1 | 1;
export type CombatantReactionType = ImpactReactionType | "shield-break";

export interface CombatantCapabilities {
  readonly canBeAerialLaunched: boolean;
  readonly canJump: boolean;
}

export interface CombatantConfig {
  readonly id: string;
  readonly centerX: number;
  readonly halfWidth: number;
  readonly hurtbox: HurtboxConfig;
  readonly movement: MovementConfig;
  readonly jump: JumpConfig;
  readonly maxHealth: number;
  readonly shield: ShieldConfig;
  readonly capabilities: CombatantCapabilities;
}

export interface CombatantSnapshot {
  readonly id: string;
  readonly centerX: number;
  readonly halfWidth: number;
  readonly hurtbox: HurtboxConfig;
  readonly horizontalVelocity: number;
  readonly verticalPosition: number;
  readonly verticalVelocity: number;
  readonly isGrounded: boolean;
  readonly locomotionState: LocomotionState;
  readonly maxHealth: number;
  readonly currentHealth: number;
  readonly shield: ShieldSnapshot;
  readonly capabilities: CombatantCapabilities;
  readonly facing: FacingDirection;
  readonly isBlockHeld: boolean;
  readonly isGuarding: boolean;
  readonly reactionType: CombatantReactionType | null;
  readonly hitstunTicksRemaining: number;
  readonly isDefeated: boolean;
}

export class Combatant {
  readonly id: string;
  readonly halfWidth: number;
  readonly hurtbox: HurtboxConfig;
  readonly maxHealth: number;
  private readonly health: Health;
  private readonly shield: Shield;
  private readonly movement: MovementConfig;
  private readonly jump: JumpConfig;
  readonly capabilities: CombatantCapabilities;
  private currentCenterX: number;
  private currentHorizontalVelocity = 0;
  private currentVerticalPosition = 0;
  private currentVerticalVelocity = 0;
  private currentFacing: FacingDirection = 1;
  private currentBlockHeld = false;
  private currentReactionType: CombatantReactionType | null = null;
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
    validateMovementConfig(config.movement);
    validateJumpConfig(config.jump);
    if (config.centerX < minCenterX || config.centerX > maxCenterX) {
      throw new RangeError("A combatant must start within the world bounds.");
    }

    this.id = config.id;
    this.halfWidth = config.halfWidth;
    this.hurtbox = Object.freeze({ halfWidth: config.hurtbox.halfWidth });
    this.movement = Object.freeze({ ...config.movement });
    this.jump = Object.freeze({ ...config.jump });
    this.currentCenterX = config.centerX;
    this.health = new Health(config.maxHealth);
    this.maxHealth = this.health.maximum;
    this.shield = new Shield(config.shield);
    if (
      typeof config.capabilities.canBeAerialLaunched !== "boolean" ||
      typeof config.capabilities.canJump !== "boolean"
    ) {
      throw new TypeError("Combatant capabilities must be booleans.");
    }
    this.capabilities = Object.freeze({
      canBeAerialLaunched: config.capabilities.canBeAerialLaunched,
      canJump: config.capabilities.canJump,
    });
  }

  get centerX(): number {
    return this.currentCenterX;
  }

  get horizontalVelocity(): number {
    return this.currentHorizontalVelocity;
  }

  get verticalPosition(): number {
    return this.currentVerticalPosition;
  }

  get verticalVelocity(): number {
    return this.currentVerticalVelocity;
  }

  get isGrounded(): boolean {
    return (
      this.currentVerticalPosition === 0 && this.currentVerticalVelocity <= 0
    );
  }

  get locomotionState(): LocomotionState {
    if (!this.isGrounded) {
      return "jumping";
    }

    return this.currentHorizontalVelocity === 0 ? "idle" : "walking";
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

  get shieldResistance(): number {
    return this.shield.resistance;
  }

  get shieldMaximum(): number {
    return this.shield.maximum;
  }

  get shieldBreakStunTicks(): number {
    return this.shield.breakStunTicks;
  }

  get reactionType(): CombatantReactionType | null {
    return this.currentReactionType;
  }

  get isBlockHeld(): boolean {
    return this.currentBlockHeld;
  }

  get isGuarding(): boolean {
    return (
      this.currentBlockHeld &&
      !this.isDefeated &&
      !this.isInHitstun &&
      !this.shield.isBroken
    );
  }

  get canBeAerialLaunched(): boolean {
    return this.capabilities.canBeAerialLaunched;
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

  setBlockHeld(blockHeld: boolean): void {
    this.currentBlockHeld = blockHeld;
  }

  advanceHorizontalMovement(
    horizontal: HorizontalInput,
    deltaSeconds: number,
    minCenterX: number,
    maxCenterX: number,
  ): void {
    const movingAgainstVelocity =
      horizontal !== 0 &&
      this.currentHorizontalVelocity !== 0 &&
      Math.sign(this.currentHorizontalVelocity) !== horizontal;
    const targetVelocity =
      horizontal === 0 || movingAgainstVelocity
        ? 0
        : horizontal * this.movement.maxSpeed;
    const rate =
      targetVelocity === 0
        ? this.movement.deceleration
        : this.movement.acceleration;
    this.currentHorizontalVelocity = moveTowards(
      this.currentHorizontalVelocity,
      targetVelocity,
      rate * deltaSeconds,
    );

    this.moveBy(
      this.currentHorizontalVelocity * deltaSeconds,
      minCenterX,
      maxCenterX,
    );
    if (
      (this.currentCenterX === minCenterX &&
        this.currentHorizontalVelocity < 0) ||
      (this.currentCenterX === maxCenterX &&
        this.currentHorizontalVelocity > 0)
    ) {
      this.currentHorizontalVelocity = 0;
    }
  }

  tryJump(jumpPressed: boolean): boolean {
    if (
      !jumpPressed ||
      !this.capabilities.canJump ||
      !this.isGrounded ||
      this.isInHitstun ||
      this.isDefeated
    ) {
      return false;
    }

    this.currentVerticalVelocity = this.jump.jumpImpulse;
    return true;
  }

  advanceVerticalMovement(deltaSeconds: number): void {
    if (this.isGrounded) {
      this.currentVerticalVelocity = 0;
      return;
    }

    this.currentVerticalVelocity = Math.max(
      -this.jump.maxFallSpeed,
      this.currentVerticalVelocity - this.jump.gravity * deltaSeconds,
    );
    const nextPosition =
      this.currentVerticalPosition +
      this.currentVerticalVelocity * deltaSeconds;
    if (nextPosition <= 0) {
      this.currentVerticalPosition = 0;
      this.currentVerticalVelocity = 0;
      return;
    }

    this.currentVerticalPosition = nextPosition;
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
    reactionType: ImpactReactionType,
    direction: FacingDirection,
    speed: number,
    durationTicks: number,
  ): void {
    if (this.isDefeated) {
      return;
    }

    this.currentReactionType = reactionType;
    this.knockbackDirection = direction;
    this.knockbackSpeed = speed;
    this.currentHorizontalVelocity = 0;
    if (reactionType === "aerial-launch" && this.canBeAerialLaunched) {
      this.currentVerticalVelocity = this.jump.jumpImpulse;
    }
    this.currentHitstunTicks = durationTicks;
  }

  startShieldBreakReaction(durationTicks: number): void {
    if (this.isDefeated) {
      return;
    }

    this.currentReactionType = "shield-break";
    this.knockbackSpeed = 0;
    this.currentHorizontalVelocity = 0;
    this.currentHitstunTicks = durationTicks;
  }

  takeShieldDamage(damage: number): boolean {
    return this.shield.takeDamage(damage);
  }

  advanceShieldRecovery(): void {
    this.shield.advanceRecovery();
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
    if (this.currentHitstunTicks === 0) {
      this.currentReactionType = null;
      this.knockbackSpeed = 0;
    }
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
      horizontalVelocity: this.currentHorizontalVelocity,
      verticalPosition: this.currentVerticalPosition,
      verticalVelocity: this.currentVerticalVelocity,
      isGrounded: this.isGrounded,
      locomotionState: this.locomotionState,
      maxHealth: this.maxHealth,
      currentHealth: this.currentHealth,
      shield: this.shield.snapshot(),
      capabilities: this.capabilities,
      facing: this.currentFacing,
      isBlockHeld: this.isBlockHeld,
      isGuarding: this.isGuarding,
      reactionType: this.reactionType,
      hitstunTicksRemaining: this.currentHitstunTicks,
      isDefeated: this.isDefeated,
    };
  }
}

function moveTowards(current: number, target: number, maxDelta: number): number {
  if (Math.abs(target - current) <= maxDelta) {
    return target;
  }

  return current + Math.sign(target - current) * maxDelta;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export interface ShieldConfig {
  readonly maxResistance: number;
  readonly recoveryDelayTicks: number;
  readonly recoveryPerTick: number;
  readonly breakStunTicks: number;
}

export interface ShieldSnapshot {
  readonly maxResistance: number;
  readonly currentResistance: number;
  readonly recoveryDelayTicksRemaining: number;
  readonly isBroken: boolean;
}

export class Shield {
  readonly maximum: number;
  readonly breakStunTicks: number;
  private readonly recoveryDelayTicks: number;
  private readonly recoveryPerTick: number;
  private current: number;
  private recoveryDelayRemaining = 0;

  constructor(config: ShieldConfig) {
    if (!Number.isFinite(config.maxResistance) || config.maxResistance <= 0) {
      throw new RangeError("Maximum shield resistance must be finite and positive.");
    }
    if (
      !Number.isInteger(config.recoveryDelayTicks) ||
      config.recoveryDelayTicks < 0
    ) {
      throw new RangeError("Shield recovery delay must be a non-negative integer.");
    }
    if (!Number.isFinite(config.recoveryPerTick) || config.recoveryPerTick <= 0) {
      throw new RangeError("Shield recovery must be finite and positive.");
    }
    if (!Number.isInteger(config.breakStunTicks) || config.breakStunTicks <= 0) {
      throw new RangeError("Shield break stun must be a positive integer.");
    }

    this.maximum = config.maxResistance;
    this.current = config.maxResistance;
    this.recoveryDelayTicks = config.recoveryDelayTicks;
    this.recoveryPerTick = config.recoveryPerTick;
    this.breakStunTicks = config.breakStunTicks;
  }

  get resistance(): number {
    return this.current;
  }

  get isBroken(): boolean {
    return this.current === 0;
  }

  takeDamage(amount: number): boolean {
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new RangeError("Shield damage must be finite and positive.");
    }

    if (this.isBroken) {
      return false;
    }

    this.current = Math.max(0, this.current - amount);
    this.recoveryDelayRemaining = this.recoveryDelayTicks;
    return this.isBroken;
  }

  advanceRecovery(): void {
    if (this.current >= this.maximum) {
      return;
    }
    if (this.recoveryDelayRemaining > 0) {
      this.recoveryDelayRemaining -= 1;
      return;
    }

    this.current = Math.min(this.maximum, this.current + this.recoveryPerTick);
  }

  snapshot(): ShieldSnapshot {
    return {
      maxResistance: this.maximum,
      currentResistance: this.current,
      recoveryDelayTicksRemaining: this.recoveryDelayRemaining,
      isBroken: this.isBroken,
    };
  }
}

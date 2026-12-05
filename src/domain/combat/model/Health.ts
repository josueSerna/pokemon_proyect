export class Health {
  readonly maximum: number;
  private current: number;

  constructor(maximum: number) {
    if (!Number.isFinite(maximum) || maximum <= 0) {
      throw new RangeError("Maximum health must be finite and positive.");
    }

    this.maximum = maximum;
    this.current = maximum;
  }

  get value(): number {
    return this.current;
  }

  get isDepleted(): boolean {
    return this.current === 0;
  }

  applyDamage(amount: number): number {
    if (!Number.isFinite(amount) || amount < 0) {
      throw new RangeError("Damage must be finite and non-negative.");
    }

    const damageApplied = Math.min(amount, this.current);
    this.current = Math.max(0, this.current - damageApplied);
    return damageApplied;
  }
}

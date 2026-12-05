export const HURTBOX_STANCES = ["idle", "crouch", "jump"] as const;
export const HURTBOX_ZONES = ["head", "torso", "feet"] as const;

export type HurtboxStance = (typeof HURTBOX_STANCES)[number];
export type HurtboxZone = (typeof HURTBOX_ZONES)[number];

export interface RelativeBoxConfig {
  readonly offsetX: number;
  readonly offsetY: number;
  readonly width: number;
  readonly height: number;
}

export type HurtboxStanceConfig = Readonly<
  Record<HurtboxZone, RelativeBoxConfig>
>;

export type HurtboxConfig = Readonly<
  Record<HurtboxStance, HurtboxStanceConfig>
>;

export function validateHurtboxes(hurtboxes: HurtboxConfig): void {
  if (!hasExactKeys(hurtboxes, HURTBOX_STANCES)) {
    throw new TypeError("Hurtboxes must define exactly idle, crouch, and jump.");
  }

  for (const stance of HURTBOX_STANCES) {
    const zones = hurtboxes[stance];
    if (!hasExactKeys(zones, HURTBOX_ZONES)) {
      throw new TypeError(
        `The ${stance} hurtbox must define exactly head, torso, and feet.`,
      );
    }

    for (const zone of HURTBOX_ZONES) {
      validateRelativeBox(zones[zone], `${stance} ${zone}`);
    }
  }
}

export function validateRelativeBox(box: RelativeBoxConfig, label: string): void {
  if (
    !Number.isFinite(box.offsetX) ||
    !Number.isFinite(box.offsetY) ||
    !Number.isFinite(box.width) ||
    !Number.isFinite(box.height) ||
    box.width <= 0 ||
    box.height <= 0
  ) {
    throw new RangeError(`${label} box offsets must be finite and dimensions positive.`);
  }
}

function hasExactKeys(
  value: object,
  expectedKeys: readonly string[],
): boolean {
  const keys = Object.keys(value);
  return (
    keys.length === expectedKeys.length &&
    expectedKeys.every((key) => Object.prototype.hasOwnProperty.call(value, key))
  );
}

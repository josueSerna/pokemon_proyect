export type AnimationId = string;

export interface AnimationSpritesheetSource {
  readonly url: string;
  readonly frameWidth: number;
  readonly frameHeight: number;
}

export interface AnimationDefinition {
  readonly id: AnimationId;
  readonly resourceKey: string;
  readonly frameCount: number;
  readonly frameRate: number;
  readonly repeat: boolean;
  readonly spritesheet?: AnimationSpritesheetSource;
  readonly frameIndices?: readonly number[];
}

export type CombatAnimationState =
  | "idle"
  | "walk"
  | "crouch"
  | "jump"
  | "fall"
  | "dashForward"
  | "dashBackward"
  | "neutralAttack"
  | "hurt"
  | "block"
  | "shieldBreak";

export interface CombatAnimationProfile {
  readonly states: Readonly<Record<CombatAnimationState, AnimationId>>;
  readonly moveAnimations: MoveAnimationAssignments;
}

export type MoveAnimationAssignments = Readonly<
  Record<string, AnimationId>
>;

export class AnimationCatalog {
  private readonly definitions: ReadonlyMap<AnimationId, AnimationDefinition>;

  constructor(definitions: readonly AnimationDefinition[]) {
    const catalog = new Map<AnimationId, AnimationDefinition>();

    for (const definition of definitions) {
      validateAnimationDefinition(definition);
      if (catalog.has(definition.id)) {
        throw new TypeError(`Duplicate animation ID: ${definition.id}`);
      }

      catalog.set(
        definition.id,
        Object.freeze({
          ...definition,
          ...(definition.spritesheet === undefined
            ? {}
            : { spritesheet: Object.freeze({ ...definition.spritesheet }) }),
          ...(definition.frameIndices === undefined
            ? {}
            : { frameIndices: Object.freeze([...definition.frameIndices]) }),
        }),
      );
    }

    this.definitions = catalog;
  }

  get(id: AnimationId): AnimationDefinition {
    const definition = this.definitions.get(id);
    if (definition === undefined) {
      throw new RangeError(`Unknown animation ID: ${id}`);
    }

    return definition;
  }

  values(): readonly AnimationDefinition[] {
    return [...this.definitions.values()];
  }
}

export function validateAnimationDefinition(
  definition: AnimationDefinition,
): void {
  if (definition.id.trim().length === 0) {
    throw new TypeError("Animation IDs must not be empty.");
  }
  if (definition.resourceKey.trim().length === 0) {
    throw new TypeError("Animation resource keys must not be empty.");
  }
  if (!Number.isInteger(definition.frameCount) || definition.frameCount <= 0) {
    throw new RangeError("Animation frame count must be a positive integer.");
  }
  if (!Number.isFinite(definition.frameRate) || definition.frameRate <= 0) {
    throw new RangeError("Animation frame rate must be finite and positive.");
  }
  if (typeof definition.repeat !== "boolean") {
    throw new TypeError("Animation repeat must be a boolean.");
  }
  if (definition.spritesheet !== undefined) {
    if (definition.spritesheet.url.trim().length === 0) {
      throw new TypeError("Animation spritesheet URLs must not be empty.");
    }
    if (
      !Number.isInteger(definition.spritesheet.frameWidth) ||
      definition.spritesheet.frameWidth <= 0 ||
      !Number.isInteger(definition.spritesheet.frameHeight) ||
      definition.spritesheet.frameHeight <= 0
    ) {
      throw new RangeError(
        "Animation spritesheet frame dimensions must be positive integers.",
      );
    }
  }
  if (definition.frameIndices !== undefined) {
    if (definition.frameIndices.length !== definition.frameCount) {
      throw new RangeError(
        "Animation frame indices must match the logical frame count.",
      );
    }
    if (
      definition.frameIndices.some(
        (frameIndex) => !Number.isInteger(frameIndex) || frameIndex < 0,
      )
    ) {
      throw new RangeError(
        "Animation source frame indices must be non-negative integers.",
      );
    }
  }
}

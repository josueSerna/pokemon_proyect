export type AnimationId = string;

export interface AnimationDefinition {
  readonly id: AnimationId;
  readonly resourceKey: string;
  readonly frameCount: number;
  readonly frameRate: number;
  readonly repeat: boolean;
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

      catalog.set(definition.id, Object.freeze({ ...definition }));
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
}

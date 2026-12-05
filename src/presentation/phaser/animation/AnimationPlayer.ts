import {
  AnimationCatalog,
  type AnimationId,
} from "../../../content/animations/AnimationDefinition.ts";

export type AnimationCompleteListener = (animationId: AnimationId) => void;

export class AnimationPlayer {
  private readonly catalog: AnimationCatalog;
  private readonly onComplete: AnimationCompleteListener;
  private currentAnimationId: AnimationId | null = null;
  private currentFrameIndex = 0;
  private elapsedMilliseconds = 0;
  private completed = false;

  constructor(
    catalog: AnimationCatalog,
    onComplete: AnimationCompleteListener = () => {},
  ) {
    this.catalog = catalog;
    this.onComplete = onComplete;
  }

  get animationId(): AnimationId | null {
    return this.currentAnimationId;
  }

  get frameIndex(): number {
    return this.currentFrameIndex;
  }

  get isComplete(): boolean {
    return this.completed;
  }

  play(animationId: AnimationId): boolean {
    if (animationId === this.currentAnimationId) {
      return false;
    }

    this.catalog.get(animationId);
    this.currentAnimationId = animationId;
    this.currentFrameIndex = 0;
    this.elapsedMilliseconds = 0;
    this.completed = false;
    return true;
  }

  advance(deltaMilliseconds: number): void {
    if (!Number.isFinite(deltaMilliseconds) || deltaMilliseconds < 0) {
      throw new RangeError("Animation delta must be finite and non-negative.");
    }

    if (
      this.currentAnimationId === null ||
      this.completed ||
      deltaMilliseconds === 0
    ) {
      return;
    }

    const definition = this.catalog.get(this.currentAnimationId);
    const frameDuration = 1000 / definition.frameRate;
    const animationDuration = frameDuration * definition.frameCount;
    const nextElapsed = this.elapsedMilliseconds + deltaMilliseconds;

    if (definition.repeat) {
      this.elapsedMilliseconds = nextElapsed % animationDuration;
      this.currentFrameIndex = Math.floor(
        this.elapsedMilliseconds / frameDuration,
      );
      return;
    }

    if (nextElapsed >= animationDuration) {
      this.elapsedMilliseconds = animationDuration;
      this.currentFrameIndex = definition.frameCount - 1;
      this.completed = true;
      this.onComplete(definition.id);
      return;
    }

    this.elapsedMilliseconds = nextElapsed;
    this.currentFrameIndex = Math.floor(
      this.elapsedMilliseconds / frameDuration,
    );
  }
}

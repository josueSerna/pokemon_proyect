import Phaser from "phaser";
import {
  AnimationCatalog,
  type AnimationId,
} from "../../../content/animations/AnimationDefinition.ts";
import { AnimationPlayer } from "./AnimationPlayer.ts";

export const COMBAT_ANIMATION_COMPLETE_EVENT = "combat-animation-complete";

export class PhaserCombatantAnimation {
  readonly sprite: Phaser.GameObjects.Sprite;
  private readonly catalog: AnimationCatalog;
  private readonly combatantId: string;
  private readonly player: AnimationPlayer;

  constructor(
    scene: Phaser.Scene,
    catalog: AnimationCatalog,
    combatantId: string,
    tint: number,
    initialAnimationId: AnimationId,
  ) {
    this.catalog = catalog;
    this.combatantId = combatantId;
    this.player = new AnimationPlayer(catalog, (animationId) => {
      scene.events.emit(COMBAT_ANIMATION_COMPLETE_EVENT, {
        combatantId: this.combatantId,
        animationId,
      });
    });

    const definition = catalog.get(initialAnimationId);
    this.sprite = scene.add
      .sprite(
        0,
        0,
        definition.resourceKey,
        this.sourceFrameIndex(definition, 0),
      )
      .setTint(tint);
    this.player.play(initialAnimationId);
  }

  get animationId(): AnimationId | null {
    return this.player.animationId;
  }

  update(animationId: AnimationId, deltaMilliseconds: number): void {
    if (this.player.play(animationId)) {
      const definition = this.catalog.get(animationId);
      this.sprite.setTexture(
        definition.resourceKey,
        this.sourceFrameIndex(definition, 0),
      );
    }

    this.player.advance(deltaMilliseconds);
    this.sprite.setFrame(
      this.sourceFrameIndex(
        this.catalog.get(animationId),
        this.player.frameIndex,
      ),
    );
  }

  private sourceFrameIndex(
    definition: ReturnType<AnimationCatalog["get"]>,
    animationFrameIndex: number,
  ): number {
    return definition.frameIndices?.[animationFrameIndex] ?? animationFrameIndex;
  }
}

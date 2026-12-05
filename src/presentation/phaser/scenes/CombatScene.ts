import Phaser from "phaser";
import {
  BASIC_NEUTRAL_ATTACK,
  BASIC_NEUTRAL_ATTACK_ID,
} from "../../../content/moves/basicNeutralAttack.ts";
import {
  TEMPORARY_ANIMATION_CATALOG,
  TEMPORARY_COMBAT_ANIMATION_PROFILE,
} from "../../../content/animations/temporaryAnimations.ts";
import {
  GENGAR_ANIMATION_CATALOG,
  GENGAR_ANIMATION_PROFILE,
} from "../../../content/animations/gengarAnimations.ts";
import type {
  AnimationCatalog,
  CombatAnimationProfile,
} from "../../../content/animations/AnimationDefinition.ts";
import {
  GENGAR_COMBATANT_CONFIG,
  GENGAR_ID,
  GENGAR_IDENTITY,
  GENGAR_NEUTRAL_ATTACK,
} from "../../../content/combatants/gengar.ts";
import {
  CombatSimulation,
  type ActiveHitboxSnapshot,
  type AttackHitEvent,
  type CombatEvent,
  type CombatSimulationSnapshot,
} from "../../../domain/combat/simulation/CombatSimulation.ts";
import { FixedStepClock } from "../../../domain/combat/simulation/FixedStepClock.ts";
import type { WorldBounds } from "../../../domain/combat/model/WorldBounds.ts";
import {
  HURTBOX_ZONES,
  type HurtboxZone,
} from "../../../domain/combat/model/Hurtbox.ts";
import { KeyboardCommandSource } from "../../../infrastructure/input/KeyboardCommandSource.ts";
import { HealthBarView } from "../hud/HealthBarView.ts";
import { ShieldBarView } from "../hud/ShieldBarView.ts";
import {
  TEMPORARY_PLAYER_TWO_HURTBOXES,
} from "../../../content/combatants/temporaryHurtboxes.ts";
import { PhaserCombatantAnimation } from "../animation/PhaserCombatantAnimation.ts";
import {
  resolveCombatAnimationId,
  resolveCombatAnimationState,
} from "../animation/AnimationStateResolver.ts";
import { createTemporarySpriteSheets } from "../animation/createTemporarySpriteSheets.ts";

const PLAYER_ONE_ID = GENGAR_ID;
const PLAYER_TWO_ID = "player-two";
const PLAYER_HALF_WIDTH = 32;
const FLOOR_Y = 430;
const TEMPORARY_PLAYER_WIDTH = PLAYER_HALF_WIDTH * 2;
const TEMPORARY_PLAYER_HEIGHT = 112;
const STAGE_BOUNDS: WorldBounds = Object.freeze({ minX: 70, maxX: 890 });
const PLAYER_ONE_COLOR = 0x38bdf8;
const PLAYER_TWO_COLOR = 0xf97316;
const HURTBOX_ZONE_COLORS: Readonly<Record<HurtboxZone, number>> = {
  head: 0xfacc15,
  torso: 0x22c55e,
  feet: 0xe879f9,
};

interface CombatantPresentationProfile {
  readonly label: string;
  readonly width: number;
  readonly height: number;
  readonly crouchHeight: number;
  readonly tint: number;
  readonly animationCatalog: AnimationCatalog;
  readonly animationProfile: CombatAnimationProfile;
}

const COMBATANT_PRESENTATION_PROFILES: ReadonlyMap<
  string,
  CombatantPresentationProfile
> = new Map([
  [
    PLAYER_ONE_ID,
    {
      label: GENGAR_IDENTITY.name.toUpperCase(),
      width: 144,
      height: 144,
      crouchHeight: 144,
      tint: 0xffffff,
      animationCatalog: GENGAR_ANIMATION_CATALOG,
      animationProfile: GENGAR_ANIMATION_PROFILE,
    },
  ],
  [
    PLAYER_TWO_ID,
    {
      label: "P2",
      width: TEMPORARY_PLAYER_WIDTH,
      height: TEMPORARY_PLAYER_HEIGHT,
      crouchHeight: 72,
      tint: PLAYER_TWO_COLOR,
      animationCatalog: TEMPORARY_ANIMATION_CATALOG,
      animationProfile: TEMPORARY_COMBAT_ANIMATION_PROFILE,
    },
  ],
]);

export class CombatScene extends Phaser.Scene {
  private readonly clock = new FixedStepClock();
  private readonly combatantViews = new Map<
    string,
    PhaserCombatantAnimation
  >();
  private readonly attackVisuals = new Map<string, Phaser.GameObjects.Graphics>();
  private simulation!: CombatSimulation;
  private commandSource!: KeyboardCommandSource;
  private playerOne!: PhaserCombatantAnimation;
  private playerTwo!: PhaserCombatantAnimation;
  private playerOneLabel!: Phaser.GameObjects.Text;
  private playerTwoLabel!: Phaser.GameObjects.Text;
  private playerOneHealth!: HealthBarView;
  private playerTwoHealth!: HealthBarView;
  private playerOneShield!: ShieldBarView;
  private playerTwoShield!: ShieldBarView;
  private playerOneAttackVisual!: Phaser.GameObjects.Graphics;
  private playerTwoAttackVisual!: Phaser.GameObjects.Graphics;
  private playerOneGuardVisual!: Phaser.GameObjects.Rectangle;
  private playerTwoGuardVisual!: Phaser.GameObjects.Rectangle;
  private playerOneHurtboxes!: Record<HurtboxZone, Phaser.GameObjects.Rectangle>;
  private playerTwoHurtboxes!: Record<HurtboxZone, Phaser.GameObjects.Rectangle>;

  constructor() {
    super("combat");
  }

  preload(): void {
    for (const definition of GENGAR_ANIMATION_CATALOG.values()) {
      const source = definition.spritesheet;
      if (source === undefined) {
        throw new Error(
          `Gengar animation is missing a spritesheet source: ${definition.id}`,
        );
      }

      this.load.spritesheet(definition.resourceKey, source.url, {
        frameWidth: source.frameWidth,
        frameHeight: source.frameHeight,
      });
    }
  }

  create(): void {
    const keyboard = this.input.keyboard;
    if (keyboard === null) {
      throw new Error("Keyboard input is unavailable in the combat scene.");
    }

    this.simulation = new CombatSimulation(STAGE_BOUNDS, [
      {
        combatant: {
          id: GENGAR_ID,
          centerX: 300,
          ...GENGAR_COMBATANT_CONFIG,
        },
        neutralAttack: GENGAR_NEUTRAL_ATTACK,
      },
      {
        combatant: {
          id: PLAYER_TWO_ID,
          centerX: 660,
          halfWidth: PLAYER_HALF_WIDTH,
          hurtboxes: TEMPORARY_PLAYER_TWO_HURTBOXES,
          movement: {
            maxSpeed: 300,
            acceleration: 1800,
            deceleration: 2400,
          },
          jump: {
            jumpImpulse: 720,
            gravity: 1800,
            maxFallSpeed: 900,
          },
          dash: {
            speed: 900,
            durationTicks: 10,
            recoveryTicks: 20,
          },
          maxHealth: 100,
          shield: {
            maxResistance: 60,
            recoveryDelayTicks: 45,
            recoveryPerTick: 1,
            breakStunTicks: 45,
          },
          capabilities: { canBeAerialLaunched: true, canJump: true },
        },
        neutralAttack: BASIC_NEUTRAL_ATTACK,
      },
    ]);
    this.commandSource = new KeyboardCommandSource(keyboard, [
      PLAYER_ONE_ID,
      PLAYER_TWO_ID,
    ]);
    this.events.once(
      Phaser.Scenes.Events.SHUTDOWN,
      this.commandSource.destroy,
      this.commandSource,
    );

    createTemporarySpriteSheets(this);
    this.createStage();
    this.createCombatants();
    this.renderSimulation(0);
  }

  update(_time: number, delta: number): void {
    const combatEvents: CombatEvent[] = [];
    this.clock.advance(delta, () => {
      combatEvents.push(
        ...this.simulation.step(this.commandSource.readCommands()),
      );
    });

    for (const event of combatEvents) {
      if (event.type === "attack-hit") {
        this.showHitFeedback(event);
      } else if (event.type === "attack-blocked") {
        this.showBlockFeedback(event);
      } else {
        this.showShieldBreakFeedback(event);
      }
    }
    this.renderSimulation(delta);
  }

  private createStage(): void {
    const stageCenterX = (STAGE_BOUNDS.minX + STAGE_BOUNDS.maxX) / 2;
    const stageWidth = STAGE_BOUNDS.maxX - STAGE_BOUNDS.minX;

    this.add
      .text(480, 48, "Pokémon Fighters Tournament", {
        color: "#f9fafb",
        fontFamily: "Arial, sans-serif",
        fontSize: "28px",
      })
      .setOrigin(0.5);

    this.add.rectangle(
      stageCenterX,
      FLOOR_Y + 18,
      stageWidth,
      36,
      0x1e293b,
    );
    this.add.rectangle(STAGE_BOUNDS.minX, FLOOR_Y / 2 + 40, 4, FLOOR_Y - 80, 0x64748b);
    this.add.rectangle(STAGE_BOUNDS.maxX, FLOOR_Y / 2 + 40, 4, FLOOR_Y - 80, 0x64748b);
    this.add.rectangle(stageCenterX, FLOOR_Y, stageWidth, 6, 0xcbd5e1);

    this.playerOneHealth = new HealthBarView(
      this,
      STAGE_BOUNDS.minX + 8,
      92,
      300,
      "JUGADOR 1",
      PLAYER_ONE_COLOR,
    );
    this.playerTwoHealth = new HealthBarView(
      this,
      STAGE_BOUNDS.maxX - 308,
      92,
      300,
      "JUGADOR 2",
      PLAYER_TWO_COLOR,
      true,
    );
    this.playerOneShield = new ShieldBarView(
      this,
      STAGE_BOUNDS.minX + 8,
      164,
      300,
      "ESCUDO JUGADOR 1",
    );
    this.playerTwoShield = new ShieldBarView(
      this,
      STAGE_BOUNDS.maxX - 308,
      164,
      300,
      "ESCUDO JUGADOR 2",
      true,
    );
    const legend = [
      { zone: "head", label: "Cabeza", x: 360 },
      { zone: "torso", label: "Torso", x: 460 },
      { zone: "feet", label: "Pies", x: 550 },
    ] as const;
    for (const item of legend) {
      const color = HURTBOX_ZONE_COLORS[item.zone];
      this.add.rectangle(item.x, 211, 12, 12, color, 0.35).setStrokeStyle(
        1,
        color,
      );
      this.add.text(item.x + 10, 211, item.label, {
        color: "#cbd5e1",
        fontFamily: "Arial, sans-serif",
        fontSize: "12px",
      }).setOrigin(0, 0.5);
    }
  }

  private createCombatants(): void {
    this.playerOneAttackVisual = this.add.graphics().setDepth(1);
    this.playerTwoAttackVisual = this.add.graphics().setDepth(1);
    this.playerOneGuardVisual = this.add
      .rectangle(0, 0, 12, 72, 0x67e8f9, 0.65)
      .setVisible(false);
    this.playerTwoGuardVisual = this.add
      .rectangle(0, 0, 12, 72, 0x67e8f9, 0.65)
      .setVisible(false);
    this.playerOne = new PhaserCombatantAnimation(
      this,
      this.getPresentationProfile(PLAYER_ONE_ID).animationCatalog,
      PLAYER_ONE_ID,
      this.getPresentationProfile(PLAYER_ONE_ID).tint,
      this.getPresentationProfile(PLAYER_ONE_ID).animationProfile.states.idle,
    );
    this.playerTwo = new PhaserCombatantAnimation(
      this,
      this.getPresentationProfile(PLAYER_TWO_ID).animationCatalog,
      PLAYER_TWO_ID,
      this.getPresentationProfile(PLAYER_TWO_ID).tint,
      this.getPresentationProfile(PLAYER_TWO_ID).animationProfile.states.idle,
    );
    this.combatantViews.set(PLAYER_ONE_ID, this.playerOne);
    this.combatantViews.set(PLAYER_TWO_ID, this.playerTwo);
    this.attackVisuals.set(PLAYER_ONE_ID, this.playerOneAttackVisual);
    this.attackVisuals.set(PLAYER_TWO_ID, this.playerTwoAttackVisual);
    this.playerOneLabel = this.add
      .text(0, 0, this.getPresentationProfile(PLAYER_ONE_ID).label, {
        color: "#e0f2fe",
        fontFamily: "Arial, sans-serif",
        fontSize: "18px",
        fontStyle: "bold",
      })
      .setOrigin(0.5);
    this.playerTwoLabel = this.add
      .text(0, 0, "P2", {
        color: "#ffedd5",
        fontFamily: "Arial, sans-serif",
        fontSize: "18px",
        fontStyle: "bold",
      })
      .setOrigin(0.5);
    this.playerOneHurtboxes = this.createHurtboxVisuals();
    this.playerTwoHurtboxes = this.createHurtboxVisuals();
  }

  private renderSimulation(deltaMilliseconds: number): void {
    const snapshot = this.simulation.snapshot();
    const [playerOne, playerTwo] = snapshot.combatants;
    const playerOnePresentation = this.getPresentationProfile(playerOne.id);
    const playerTwoPresentation = this.getPresentationProfile(playerTwo.id);
    const animationDelta =
      snapshot.hitstopTicksRemaining > 0 ? 0 : deltaMilliseconds;
    const playerOneAnimationState = resolveCombatAnimationState(playerOne);
    const playerTwoAnimationState = resolveCombatAnimationState(playerTwo);
    this.playerOne.update(
      resolveCombatAnimationId(
        playerOnePresentation.animationProfile,
        playerOneAnimationState,
        playerOneAnimationState === "neutralAttack"
          ? BASIC_NEUTRAL_ATTACK_ID
          : undefined,
      ),
      animationDelta,
    );
    this.playerTwo.update(
      resolveCombatAnimationId(
        playerTwoPresentation.animationProfile,
        playerTwoAnimationState,
        playerTwoAnimationState === "neutralAttack"
          ? BASIC_NEUTRAL_ATTACK_ID
          : undefined,
      ),
      animationDelta,
    );

    this.playerOne.sprite
      .setPosition(
      playerOne.centerX,
      FLOOR_Y -
        this.getVisualHeight(playerOne) / 2 -
        playerOne.verticalPosition,
      )
      .setDisplaySize(
        playerOnePresentation.width,
        this.getVisualHeight(playerOne),
      )
      .setFlipX(playerOne.facing < 0);
    this.playerTwo.sprite
      .setPosition(
      playerTwo.centerX,
      FLOOR_Y -
        this.getVisualHeight(playerTwo) / 2 -
        playerTwo.verticalPosition,
      )
      .setDisplaySize(
        playerTwoPresentation.width,
        this.getVisualHeight(playerTwo),
      )
      .setFlipX(playerTwo.facing < 0)
      .setAlpha(playerTwo.isDefeated ? 0.45 : 1);
    this.playerOne.sprite.setAlpha(playerOne.isDefeated ? 0.45 : 1);
    this.playerOneLabel.setPosition(
      playerOne.centerX,
      FLOOR_Y -
        this.getVisualHeight(playerOne) -
        18 -
        playerOne.verticalPosition,
    );
    this.playerTwoLabel.setPosition(
      playerTwo.centerX,
      FLOOR_Y -
        this.getVisualHeight(playerTwo) -
        18 -
        playerTwo.verticalPosition,
    );
    this.playerOneHealth.update(
      playerOne.currentHealth,
      playerOne.maxHealth,
    );
    this.playerTwoHealth.update(
      playerTwo.currentHealth,
      playerTwo.maxHealth,
    );
    this.playerOneShield.update(
      playerOne.shield.currentResistance,
      playerOne.shield.maxResistance,
      playerOne.shield.isBroken,
    );
    this.playerTwoShield.update(
      playerTwo.shield.currentResistance,
      playerTwo.shield.maxResistance,
      playerTwo.shield.isBroken,
    );
    this.renderGuardVisual(this.playerOneGuardVisual, playerOne);
    this.renderGuardVisual(this.playerTwoGuardVisual, playerTwo);
    this.renderHurtboxes(this.playerOneHurtboxes, playerOne);
    this.renderHurtboxes(this.playerTwoHurtboxes, playerTwo);

    this.renderAttackHitboxes(snapshot.activeHitboxes);
  }

  private createHurtboxVisuals(): Record<HurtboxZone, Phaser.GameObjects.Rectangle> {
    const createZone = (zone: HurtboxZone): Phaser.GameObjects.Rectangle => {
      const color = HURTBOX_ZONE_COLORS[zone];
      return this.add
        .rectangle(0, 0, 1, 1, color, 0.2)
        .setStrokeStyle(2, color, 0.9);
    };

    return {
      head: createZone("head"),
      torso: createZone("torso"),
      feet: createZone("feet"),
    };
  }

  private renderHurtboxes(
    visuals: Record<HurtboxZone, Phaser.GameObjects.Rectangle>,
    combatant: CombatSimulationSnapshot["combatants"][number],
  ): void {
    for (const zone of HURTBOX_ZONES) {
      const box = combatant.activeHurtboxes[zone];
      visuals[zone]
        .setSize(box.width, box.height)
        .setPosition(
          combatant.centerX + combatant.facing * box.offsetX,
          FLOOR_Y - combatant.verticalPosition - box.offsetY,
        );
    }
  }

  private getVisualHeight(
    combatant: CombatSimulationSnapshot["combatants"][number],
  ): number {
    const presentation = this.getPresentationProfile(combatant.id);
    return combatant.hurtboxStance === "crouch"
      ? presentation.crouchHeight
      : presentation.height;
  }

  private renderGuardVisual(
    visual: Phaser.GameObjects.Rectangle,
    combatant: CombatSimulationSnapshot["combatants"][number],
  ): void {
    visual
      .setPosition(
        combatant.centerX +
          combatant.facing * (combatant.halfWidth + 8),
        FLOOR_Y -
          this.getVisualHeight(combatant) / 2 -
          combatant.verticalPosition,
      )
      .setVisible(combatant.isGuarding);
  }

  private renderAttackHitboxes(
    hitboxes: readonly ActiveHitboxSnapshot[],
  ): void {
    this.playerOneAttackVisual.clear();
    this.playerTwoAttackVisual.clear();

    for (const hitbox of hitboxes) {
      const visual =
        this.attackVisuals.get(hitbox.attackerId);
      if (visual === undefined) {
        throw new RangeError(
          `Missing attack visualization for ${hitbox.attackerId}.`,
        );
      }
      visual.fillStyle(0xfacc15, 0.4);
      visual.lineStyle(2, 0xfacc15, 0.9);
      visual.fillRect(
        hitbox.bounds.minX,
        FLOOR_Y - hitbox.bounds.maxY,
        hitbox.bounds.maxX - hitbox.bounds.minX,
        hitbox.bounds.maxY - hitbox.bounds.minY,
      );
      visual.strokeRect(
        hitbox.bounds.minX,
        FLOOR_Y - hitbox.bounds.maxY,
        hitbox.bounds.maxX - hitbox.bounds.minX,
        hitbox.bounds.maxY - hitbox.bounds.minY,
      );
    }
  }

  private showHitFeedback(event: AttackHitEvent): void {
    const attacker = this.getCombatantView(event.attackerId).sprite;
    const target = this.getCombatantView(event.targetId).sprite;
    const targetPresentation = this.getPresentationProfile(event.targetId);
    const damageLabel = this.add
      .text(
        target.x,
        target.y - targetPresentation.height / 2 - 16,
        `-${event.damage}`,
        {
          color: "#fef08a",
          fontFamily: "Arial, sans-serif",
          fontSize: "20px",
          fontStyle: "bold",
        },
      )
      .setOrigin(0.5);
    const hitLabel = this.add
      .text(
        (attacker.x + target.x) / 2,
        target.y - targetPresentation.height / 2 - 36,
        "¡IMPACTO!",
        {
          color: "#facc15",
          fontFamily: "Arial, sans-serif",
          fontSize: "16px",
          fontStyle: "bold",
        },
      )
      .setOrigin(0.5);

    target.setTint(0xffffff);
    this.time.delayedCall(100, () => target.setTint(targetPresentation.tint));
    this.tweens.add({
      targets: [damageLabel, hitLabel],
      alpha: 0,
      y: "-=24",
      duration: 450,
      onComplete: () => {
        damageLabel.destroy();
        hitLabel.destroy();
      },
    });
    this.showHitstopFeedback(event.hitstopTicks);
  }

  private showBlockFeedback(event: Extract<CombatEvent, { type: "attack-blocked" }>): void {
    const target = this.getCombatantView(event.targetId);
    const targetPresentation = this.getPresentationProfile(event.targetId);
    const label = this.add
      .text(
        target.sprite.x,
        target.sprite.y - targetPresentation.height / 2 - 16,
        "¡BLOQUEO!",
        {
          color: "#67e8f9",
          fontFamily: "Arial, sans-serif",
          fontSize: "18px",
          fontStyle: "bold",
        },
      )
      .setOrigin(0.5);
    this.tweens.add({
      targets: label,
      alpha: 0,
      y: "-=24",
      duration: 450,
      onComplete: () => label.destroy(),
    });
    this.showHitstopFeedback(event.hitstopTicks);
  }

  private showShieldBreakFeedback(
    event: Extract<CombatEvent, { type: "shield-break" }>,
  ): void {
    const target = this.getCombatantView(event.targetId);
    const targetPresentation = this.getPresentationProfile(event.targetId);
    const label = this.add
      .text(
        target.sprite.x,
        target.sprite.y - targetPresentation.height / 2 - 16,
        "¡ESCUDO ROTO!",
        {
          color: "#fca5a5",
          fontFamily: "Arial, sans-serif",
          fontSize: "18px",
          fontStyle: "bold",
        },
      )
      .setOrigin(0.5);
    this.tweens.add({
      targets: label,
      alpha: 0,
      y: "-=24",
      duration: 650,
      onComplete: () => label.destroy(),
    });
    this.showHitstopFeedback(event.hitstopTicks);
  }

  private getCombatantView(combatantId: string): PhaserCombatantAnimation {
    const combatantView = this.combatantViews.get(combatantId);
    if (combatantView === undefined) {
      throw new RangeError(`Missing combatant view for ${combatantId}.`);
    }

    return combatantView;
  }

  private getPresentationProfile(
    combatantId: string,
  ): CombatantPresentationProfile {
    const profile = COMBATANT_PRESENTATION_PROFILES.get(combatantId);
    if (profile === undefined) {
      throw new RangeError(
        `Missing combatant presentation profile for ${combatantId}.`,
      );
    }

    return profile;
  }

  private showHitstopFeedback(durationTicks: number): void {
    if (durationTicks > 0) {
      this.cameras.main.shake(
        Math.max(50, (durationTicks * 1000) / 60),
        0.004,
      );
    }
  }
}

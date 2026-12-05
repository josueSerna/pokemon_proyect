import Phaser from "phaser";
import { BASIC_NEUTRAL_ATTACK } from "../../../content/moves/basicNeutralAttack.ts";
import {
  CombatSimulation,
  type ActiveHitboxSnapshot,
  type AttackHitEvent,
  type CombatEvent,
  type CombatSimulationSnapshot,
} from "../../../domain/combat/simulation/CombatSimulation.ts";
import { FixedStepClock } from "../../../domain/combat/simulation/FixedStepClock.ts";
import type { WorldBounds } from "../../../domain/combat/model/WorldBounds.ts";
import { KeyboardCommandSource } from "../../../infrastructure/input/KeyboardCommandSource.ts";
import { HealthBarView } from "../hud/HealthBarView.ts";
import { ShieldBarView } from "../hud/ShieldBarView.ts";

const PLAYER_ONE_ID = "player-one";
const PLAYER_TWO_ID = "player-two";
const PLAYER_HALF_WIDTH = 32;
const PLAYER_WIDTH = PLAYER_HALF_WIDTH * 2;
const PLAYER_HEIGHT = 112;
const FLOOR_Y = 430;
const MAX_HEALTH = 100;
const STAGE_BOUNDS: WorldBounds = Object.freeze({ minX: 70, maxX: 890 });
const PLAYER_ONE_COLOR = 0x38bdf8;
const PLAYER_TWO_COLOR = 0xf97316;

export class CombatScene extends Phaser.Scene {
  private readonly clock = new FixedStepClock();
  private simulation!: CombatSimulation;
  private commandSource!: KeyboardCommandSource;
  private playerOne!: Phaser.GameObjects.Rectangle;
  private playerTwo!: Phaser.GameObjects.Rectangle;
  private playerOneLabel!: Phaser.GameObjects.Text;
  private playerTwoLabel!: Phaser.GameObjects.Text;
  private playerOneHealth!: HealthBarView;
  private playerTwoHealth!: HealthBarView;
  private playerOneShield!: ShieldBarView;
  private playerTwoShield!: ShieldBarView;
  private playerOneAttackVisual!: Phaser.GameObjects.Rectangle;
  private playerTwoAttackVisual!: Phaser.GameObjects.Rectangle;
  private playerOneGuardVisual!: Phaser.GameObjects.Rectangle;
  private playerTwoGuardVisual!: Phaser.GameObjects.Rectangle;

  constructor() {
    super("combat");
  }

  create(): void {
    const keyboard = this.input.keyboard;
    if (keyboard === null) {
      throw new Error("Keyboard input is unavailable in the combat scene.");
    }

    this.simulation = new CombatSimulation(STAGE_BOUNDS, [
      {
        combatant: {
          id: PLAYER_ONE_ID,
          centerX: 300,
          halfWidth: PLAYER_HALF_WIDTH,
          hurtbox: { halfWidth: 24 },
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
          maxHealth: MAX_HEALTH,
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
      {
        combatant: {
          id: PLAYER_TWO_ID,
          centerX: 660,
          halfWidth: PLAYER_HALF_WIDTH,
          hurtbox: { halfWidth: 24 },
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
          maxHealth: MAX_HEALTH,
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

    this.createStage();
    this.createCombatants();
    this.renderSimulation();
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
    this.renderSimulation();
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
  }

  private createCombatants(): void {
    this.playerOneAttackVisual = this.add
      .rectangle(0, 0, 1, 44, 0xfacc15, 0.55)
      .setVisible(false);
    this.playerTwoAttackVisual = this.add
      .rectangle(0, 0, 1, 44, 0xfacc15, 0.55)
      .setVisible(false);
    this.playerOneGuardVisual = this.add
      .rectangle(0, 0, 12, 72, 0x67e8f9, 0.65)
      .setVisible(false);
    this.playerTwoGuardVisual = this.add
      .rectangle(0, 0, 12, 72, 0x67e8f9, 0.65)
      .setVisible(false);
    this.playerOne = this.add.rectangle(
      0,
      0,
      PLAYER_WIDTH,
      PLAYER_HEIGHT,
      PLAYER_ONE_COLOR,
    );
    this.playerTwo = this.add.rectangle(
      0,
      0,
      PLAYER_WIDTH,
      PLAYER_HEIGHT,
      PLAYER_TWO_COLOR,
    );
    this.playerOneLabel = this.add
      .text(0, 0, "P1", {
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
  }

  private renderSimulation(): void {
    const snapshot = this.simulation.snapshot();
    const [playerOne, playerTwo] = snapshot.combatants;

    this.playerOne.setPosition(
      playerOne.centerX,
      FLOOR_Y - PLAYER_HEIGHT / 2 - playerOne.verticalPosition,
    );
    this.playerTwo.setPosition(
      playerTwo.centerX,
      FLOOR_Y - PLAYER_HEIGHT / 2 - playerTwo.verticalPosition,
    );
    this.playerOne.setAlpha(playerOne.isDefeated ? 0.45 : 1);
    this.playerTwo.setAlpha(playerTwo.isDefeated ? 0.45 : 1);
    this.playerOneLabel.setPosition(
      playerOne.centerX,
      FLOOR_Y - PLAYER_HEIGHT - 18 - playerOne.verticalPosition,
    );
    this.playerTwoLabel.setPosition(
      playerTwo.centerX,
      FLOOR_Y - PLAYER_HEIGHT - 18 - playerTwo.verticalPosition,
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

    this.renderAttackHitboxes(snapshot.activeHitboxes);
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
          PLAYER_HEIGHT / 2 -
          combatant.verticalPosition,
      )
      .setVisible(combatant.isGuarding);
  }

  private renderAttackHitboxes(
    hitboxes: readonly ActiveHitboxSnapshot[],
  ): void {
    this.playerOneAttackVisual.setVisible(false);
    this.playerTwoAttackVisual.setVisible(false);

    for (const hitbox of hitboxes) {
      const attacker =
        hitbox.attackerId === PLAYER_ONE_ID
          ? this.playerOne
          : this.playerTwo;
      const visual =
        hitbox.attackerId === PLAYER_ONE_ID
          ? this.playerOneAttackVisual
          : this.playerTwoAttackVisual;
      visual
        .setSize(hitbox.bounds.maxX - hitbox.bounds.minX, 44)
        .setPosition(
          (hitbox.bounds.minX + hitbox.bounds.maxX) / 2,
          attacker.y,
        )
        .setVisible(true);
    }
  }

  private showHitFeedback(event: AttackHitEvent): void {
    const targetIsPlayerOne = event.targetId === PLAYER_ONE_ID;
    const attacker = targetIsPlayerOne ? this.playerTwo : this.playerOne;
    const target = targetIsPlayerOne ? this.playerOne : this.playerTwo;
    const targetColor = targetIsPlayerOne
      ? PLAYER_ONE_COLOR
      : PLAYER_TWO_COLOR;
    const damageLabel = this.add
      .text(target.x, target.y - PLAYER_HEIGHT / 2 - 16, `-${event.damage}`, {
        color: "#fef08a",
        fontFamily: "Arial, sans-serif",
        fontSize: "20px",
        fontStyle: "bold",
      })
      .setOrigin(0.5);
    const hitLabel = this.add
      .text((attacker.x + target.x) / 2, FLOOR_Y - PLAYER_HEIGHT - 16, "¡IMPACTO!", {
        color: "#facc15",
        fontFamily: "Arial, sans-serif",
        fontSize: "16px",
        fontStyle: "bold",
      })
      .setOrigin(0.5);

    target.setFillStyle(0xffffff);
    this.time.delayedCall(100, () => target.setFillStyle(targetColor));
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
    const label = this.add
      .text(target.x, target.y - PLAYER_HEIGHT / 2 - 16, "¡BLOQUEO!", {
        color: "#67e8f9",
        fontFamily: "Arial, sans-serif",
        fontSize: "18px",
        fontStyle: "bold",
      })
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
    const label = this.add
      .text(target.x, target.y - PLAYER_HEIGHT / 2 - 16, "¡ESCUDO ROTO!", {
        color: "#fca5a5",
        fontFamily: "Arial, sans-serif",
        fontSize: "18px",
        fontStyle: "bold",
      })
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

  private getCombatantView(combatantId: string): Phaser.GameObjects.Rectangle {
    return combatantId === PLAYER_ONE_ID ? this.playerOne : this.playerTwo;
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

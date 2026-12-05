import Phaser from "phaser";
import { CombatSimulation } from "../../../domain/combat/simulation/CombatSimulation.ts";
import { FixedStepClock } from "../../../domain/combat/simulation/FixedStepClock.ts";
import type { WorldBounds } from "../../../domain/combat/model/WorldBounds.ts";
import { KeyboardCommandSource } from "../../../infrastructure/input/KeyboardCommandSource.ts";

const PLAYER_ONE_ID = "player-one";
const PLAYER_TWO_ID = "player-two";
const PLAYER_HALF_WIDTH = 32;
const PLAYER_WIDTH = PLAYER_HALF_WIDTH * 2;
const PLAYER_HEIGHT = 112;
const FLOOR_Y = 430;
const STAGE_BOUNDS: WorldBounds = Object.freeze({ minX: 70, maxX: 890 });

export class CombatScene extends Phaser.Scene {
  private readonly clock = new FixedStepClock();
  private simulation!: CombatSimulation;
  private commandSource!: KeyboardCommandSource;
  private playerOne!: Phaser.GameObjects.Rectangle;
  private playerTwo!: Phaser.GameObjects.Rectangle;
  private playerOneLabel!: Phaser.GameObjects.Text;
  private playerTwoLabel!: Phaser.GameObjects.Text;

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
        id: PLAYER_ONE_ID,
        centerX: 300,
        halfWidth: PLAYER_HALF_WIDTH,
        moveSpeed: 300,
      },
      {
        id: PLAYER_TWO_ID,
        centerX: 660,
        halfWidth: PLAYER_HALF_WIDTH,
        moveSpeed: 300,
      },
    ]);
    this.commandSource = new KeyboardCommandSource(keyboard, [
      PLAYER_ONE_ID,
      PLAYER_TWO_ID,
    ]);

    this.createStage();
    this.createCombatants();
    this.renderSimulation();
  }

  update(_time: number, delta: number): void {
    this.clock.advance(delta, () => {
      this.simulation.step(this.commandSource.readCommands());
    });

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
  }

  private createCombatants(): void {
    this.playerOne = this.add.rectangle(
      0,
      0,
      PLAYER_WIDTH,
      PLAYER_HEIGHT,
      0x38bdf8,
    );
    this.playerTwo = this.add.rectangle(
      0,
      0,
      PLAYER_WIDTH,
      PLAYER_HEIGHT,
      0xf97316,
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
    const [playerOne, playerTwo] = this.simulation.snapshot().combatants;
    const labelY = FLOOR_Y - PLAYER_HEIGHT - 18;

    this.playerOne.setPosition(playerOne.centerX, FLOOR_Y - PLAYER_HEIGHT / 2);
    this.playerTwo.setPosition(playerTwo.centerX, FLOOR_Y - PLAYER_HEIGHT / 2);
    this.playerOneLabel.setPosition(playerOne.centerX, labelY);
    this.playerTwoLabel.setPosition(playerTwo.centerX, labelY);
  }
}

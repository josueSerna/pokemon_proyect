import Phaser from "phaser";
import type {
  CombatantId,
  PlayerCommands,
} from "../../domain/combat/commands/PlayerCommand.ts";

export class KeyboardCommandSource {
  private readonly playerOneLeft: Phaser.Input.Keyboard.Key;
  private readonly playerOneRight: Phaser.Input.Keyboard.Key;
  private readonly playerTwoLeft: Phaser.Input.Keyboard.Key;
  private readonly playerTwoRight: Phaser.Input.Keyboard.Key;
  private readonly playerIds: readonly [CombatantId, CombatantId];

  constructor(
    keyboard: Phaser.Input.Keyboard.KeyboardPlugin,
    playerIds: readonly [CombatantId, CombatantId],
  ) {
    this.playerIds = playerIds;
    this.playerOneLeft = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A);
    this.playerOneRight = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D);
    this.playerTwoLeft = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT);
    this.playerTwoRight = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT);
  }

  readCommands(): PlayerCommands {
    return new Map([
      [
        this.playerIds[0],
        {
          horizontal: this.horizontalInput(
            this.playerOneLeft.isDown,
            this.playerOneRight.isDown,
          ),
        },
      ],
      [
        this.playerIds[1],
        {
          horizontal: this.horizontalInput(
            this.playerTwoLeft.isDown,
            this.playerTwoRight.isDown,
          ),
        },
      ],
    ]);
  }

  private horizontalInput(leftDown: boolean, rightDown: boolean): -1 | 0 | 1 {
    if (leftDown === rightDown) {
      return 0;
    }

    return leftDown ? -1 : 1;
  }
}

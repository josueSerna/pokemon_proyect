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
  private readonly keyboard: Phaser.Input.Keyboard.KeyboardPlugin;
  private readonly playerIds: readonly [CombatantId, CombatantId];
  private readonly heldBlockCodes = new Set<string>();
  private playerOneAttackPending = false;
  private playerTwoAttackPending = false;

  constructor(
    keyboard: Phaser.Input.Keyboard.KeyboardPlugin,
    playerIds: readonly [CombatantId, CombatantId],
  ) {
    this.keyboard = keyboard;
    this.playerIds = playerIds;
    this.playerOneLeft = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A);
    this.playerOneRight = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D);
    this.playerTwoLeft = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT);
    this.playerTwoRight = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT);
    keyboard.on(
      Phaser.Input.Keyboard.Events.ANY_KEY_DOWN,
      this.onAnyKeyDown,
      this,
    );
    keyboard.on(
      Phaser.Input.Keyboard.Events.ANY_KEY_UP,
      this.onAnyKeyUp,
      this,
    );
  }

  readCommands(): PlayerCommands {
    const playerOneAttackPressed = this.playerOneAttackPending;
    const playerTwoAttackPressed = this.playerTwoAttackPending;
    this.playerOneAttackPending = false;
    this.playerTwoAttackPending = false;

    return new Map([
      [
        this.playerIds[0],
        {
          horizontal: this.horizontalInput(
            this.playerOneLeft.isDown,
            this.playerOneRight.isDown,
          ),
          neutralAttackPressed: playerOneAttackPressed,
          blockHeld: this.heldBlockCodes.has("KeyK"),
        },
      ],
      [
        this.playerIds[1],
        {
          horizontal: this.horizontalInput(
            this.playerTwoLeft.isDown,
            this.playerTwoRight.isDown,
          ),
          neutralAttackPressed: playerTwoAttackPressed,
          blockHeld: this.heldBlockCodes.has("Numpad2"),
        },
      ],
    ]);
  }

  destroy(): void {
    this.keyboard.off(
      Phaser.Input.Keyboard.Events.ANY_KEY_DOWN,
      this.onAnyKeyDown,
      this,
    );
    this.keyboard.off(
      Phaser.Input.Keyboard.Events.ANY_KEY_UP,
      this.onAnyKeyUp,
      this,
    );
    this.heldBlockCodes.clear();
  }

  private onAnyKeyDown(event: KeyboardEvent): void {
    if (event.code === "KeyK" || event.code === "Numpad2") {
      this.heldBlockCodes.add(event.code);
    }

    if (event.repeat) {
      return;
    }

    if (event.code === "KeyJ") {
      this.playerOneAttackPending = true;
    } else if (event.code === "Numpad1") {
      this.playerTwoAttackPending = true;
    }
  }

  private onAnyKeyUp(event: KeyboardEvent): void {
    this.heldBlockCodes.delete(event.code);
  }

  private horizontalInput(leftDown: boolean, rightDown: boolean): -1 | 0 | 1 {
    if (leftDown === rightDown) {
      return 0;
    }

    return leftDown ? -1 : 1;
  }
}

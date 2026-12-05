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
  private readonly playerOneJump: Phaser.Input.Keyboard.Key;
  private readonly playerTwoJump: Phaser.Input.Keyboard.Key;
  private readonly keyboard: Phaser.Input.Keyboard.KeyboardPlugin;
  private readonly playerIds: readonly [CombatantId, CombatantId];
  private readonly heldBlockCodes = new Set<string>();
  private playerOneAttackPending = false;
  private playerTwoAttackPending = false;
  private playerOneJumpPending = false;
  private playerTwoJumpPending = false;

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
    this.playerOneJump = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    this.playerTwoJump = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.UP);
    this.playerOneJump.on(
      Phaser.Input.Keyboard.Events.DOWN,
      this.onPlayerOneJumpDown,
      this,
    );
    this.playerTwoJump.on(
      Phaser.Input.Keyboard.Events.DOWN,
      this.onPlayerTwoJumpDown,
      this,
    );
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

    const commands: PlayerCommands = new Map([
      [
        this.playerIds[0],
        {
          horizontal: this.horizontalInput(
            this.playerOneLeft.isDown,
            this.playerOneRight.isDown,
          ),
          neutralAttackPressed: playerOneAttackPressed,
          blockHeld: this.heldBlockCodes.has("KeyK"),
          jumpPressed: this.playerOneJumpPending,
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
          jumpPressed: this.playerTwoJumpPending,
        },
      ],
    ]);
    this.playerOneJumpPending = false;
    this.playerTwoJumpPending = false;
    return commands;
  }

  destroy(): void {
    this.playerOneJump.off(
      Phaser.Input.Keyboard.Events.DOWN,
      this.onPlayerOneJumpDown,
      this,
    );
    this.playerTwoJump.off(
      Phaser.Input.Keyboard.Events.DOWN,
      this.onPlayerTwoJumpDown,
      this,
    );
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

  private onPlayerOneJumpDown(): void {
    this.playerOneJumpPending = true;
  }

  private onPlayerTwoJumpDown(): void {
    this.playerTwoJumpPending = true;
  }

  private horizontalInput(leftDown: boolean, rightDown: boolean): -1 | 0 | 1 {
    if (leftDown === rightDown) {
      return 0;
    }

    return leftDown ? -1 : 1;
  }
}

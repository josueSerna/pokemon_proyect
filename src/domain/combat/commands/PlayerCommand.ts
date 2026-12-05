export type CombatantId = string;
export type HorizontalInput = -1 | 0 | 1;

export interface PlayerCommand {
  readonly horizontal: HorizontalInput;
  readonly neutralAttackPressed: boolean;
  readonly blockHeld: boolean;
  readonly crouchHeld: boolean;
  readonly jumpPressed: boolean;
  readonly dashPressed: HorizontalInput;
}

export type PlayerCommands = ReadonlyMap<CombatantId, PlayerCommand>;

export const NEUTRAL_COMMAND: PlayerCommand = Object.freeze({
  horizontal: 0,
  neutralAttackPressed: false,
  blockHeld: false,
  crouchHeld: false,
  jumpPressed: false,
  dashPressed: 0,
});

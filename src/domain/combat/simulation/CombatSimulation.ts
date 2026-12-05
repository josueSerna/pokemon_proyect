import {
  NEUTRAL_COMMAND,
  type CombatantId,
  type PlayerCommands,
} from "../commands/PlayerCommand.ts";
import {
  getAttackDurationTicks,
  getAttackPhase,
  validateNeutralAttackDefinition,
  type AttackPhase,
  type NeutralAttackDefinition,
} from "../actions/NeutralAttackDefinition.ts";
import type { ImpactReactionType } from "../actions/ImpactReaction.ts";
import {
  createOrientedBoxBounds,
  overlapsBoxes,
  type BoxBounds,
} from "../collision/HorizontalHitbox.ts";
import { resolveHorizontalCollision } from "../collision/resolveHorizontalCollision.ts";
import {
  Combatant,
  type CombatantConfig,
  type CombatantSnapshot,
  type FacingDirection,
} from "../model/Combatant.ts";
import {
  validateWorldBounds,
  type WorldBounds,
} from "../model/WorldBounds.ts";
import { HURTBOX_ZONES } from "../model/Hurtbox.ts";
import { SIMULATION_TICK_DURATION_SECONDS } from "./SimulationTime.ts";

export interface CombatSimulationParticipant {
  readonly combatant: CombatantConfig;
  readonly neutralAttack: NeutralAttackDefinition;
}

export interface ActiveHitboxSnapshot {
  readonly attackerId: CombatantId;
  readonly hitboxIndex: number;
  readonly bounds: BoxBounds;
}

export interface AttackHitEvent {
  readonly type: "attack-hit";
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  readonly damage: number;
  readonly targetHealthRemaining: number;
  readonly reactionType: ImpactReactionType;
  readonly hitstopTicks: number;
}

export interface AttackBlockedEvent {
  readonly type: "attack-blocked";
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  readonly shieldDamage: number;
  readonly shieldResistanceRemaining: number;
  readonly hitstopTicks: number;
}

export interface ShieldBreakEvent {
  readonly type: "shield-break";
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  readonly shieldDamage: number;
  readonly hitstopTicks: number;
  readonly stunTicks: number;
}

export type CombatEvent = AttackHitEvent | AttackBlockedEvent | ShieldBreakEvent;

export interface CombatSimulationSnapshot {
  readonly tickNumber: number;
  readonly hitstopTicksRemaining: number;
  readonly combatants: readonly CombatantSimulationSnapshot[];
  readonly activeHitboxes: readonly ActiveHitboxSnapshot[];
}

export interface CombatantSimulationSnapshot extends CombatantSnapshot {
  readonly attackPhase: AttackPhase | null;
}

interface ActiveAttack {
  readonly definition: NeutralAttackDefinition;
  readonly direction: FacingDirection;
  elapsedTicks: number;
  hitsApplied: number;
}

interface HitCandidate {
  readonly attacker: Combatant;
  readonly target: Combatant;
  readonly attack: ActiveAttack;
}

export class CombatSimulation {
  private readonly bounds: WorldBounds;
  private readonly combatants: readonly [Combatant, Combatant];
  private readonly neutralAttacks: ReadonlyMap<CombatantId, NeutralAttackDefinition>;
  private readonly activeAttacks = new Map<CombatantId, ActiveAttack>();
  private activeHitboxes: readonly ActiveHitboxSnapshot[] = [];
  private completedTicks = 0;
  private hitstopTicksRemaining = 0;

  constructor(
    bounds: WorldBounds,
    participants: readonly [
      CombatSimulationParticipant,
      CombatSimulationParticipant,
    ],
  ) {
    validateWorldBounds(bounds);

    const [first, second] = participants;
    if (first.combatant.id === second.combatant.id) {
      throw new TypeError("Combatant IDs must be unique.");
    }

    validateNeutralAttackDefinition(first.neutralAttack);
    validateNeutralAttackDefinition(second.neutralAttack);

    const firstCombatant = this.createCombatant(first.combatant, bounds);
    const secondCombatant = this.createCombatant(second.combatant, bounds);
    const combinedWidth =
      2 * (firstCombatant.halfWidth + secondCombatant.halfWidth);
    if (bounds.maxX - bounds.minX < combinedWidth) {
      throw new RangeError("The world must be wide enough for both combatants.");
    }

    this.bounds = Object.freeze({ minX: bounds.minX, maxX: bounds.maxX });
    this.combatants = [firstCombatant, secondCombatant];
    this.neutralAttacks = new Map([
      [firstCombatant.id, freezeAttackDefinition(first.neutralAttack)],
      [secondCombatant.id, freezeAttackDefinition(second.neutralAttack)],
    ]);

    if (
      Math.abs(firstCombatant.centerX - secondCombatant.centerX) <
      firstCombatant.halfWidth + secondCombatant.halfWidth
    ) {
      throw new RangeError("Combatants must not overlap at the start of simulation.");
    }

    firstCombatant.setFacing(
      secondCombatant.centerX > firstCombatant.centerX ? 1 : -1,
    );
    secondCombatant.setFacing(
      firstCombatant.centerX > secondCombatant.centerX ? 1 : -1,
    );
  }

  step(commands: PlayerCommands = new Map()): readonly CombatEvent[] {
    this.validateCommands(commands);

    if (this.hitstopTicksRemaining > 0) {
      this.hitstopTicksRemaining -= 1;
      this.completedTicks += 1;
      return [];
    }

    this.activeHitboxes = [];
    this.advanceShieldRecovery();
    this.updateCombatantCommands(commands);
    this.startAttacks(commands);
    this.startDashes(commands);
    this.advanceDashRecovery();
    const previousCenterX = this.capturePositions();
    this.moveCombatants(commands);
    this.resolveBodyCollisions(previousCenterX);

    const hitCandidates = this.collectHitCandidates();
    const events = this.applyHits(hitCandidates);
    this.advanceAttacks();
    this.completedTicks += 1;

    return events;
  }

  snapshot(): CombatSimulationSnapshot {
    return {
      tickNumber: this.completedTicks,
      hitstopTicksRemaining: this.hitstopTicksRemaining,
      combatants: this.combatants.map((combatant) => {
        const attack = this.activeAttacks.get(combatant.id);
        return {
          ...combatant.snapshot(),
          attackPhase:
            attack === undefined
              ? null
              : getAttackPhase(attack.definition, attack.elapsedTicks),
        };
      }),
      activeHitboxes: this.activeHitboxes.map((hitbox) => ({
        attackerId: hitbox.attackerId,
        hitboxIndex: hitbox.hitboxIndex,
        bounds: { ...hitbox.bounds },
      })),
    };
  }

  private advanceShieldRecovery(): void {
    for (const combatant of this.combatants) {
      if (!combatant.isDefeated) {
        combatant.advanceShieldRecovery();
      }
    }
  }

  private startDashes(commands: PlayerCommands): void {
    for (const combatant of this.combatants) {
      const command = commands.get(combatant.id) ?? NEUTRAL_COMMAND;
      if (
        command.dashPressed === 0 ||
        combatant.isDefeated ||
        this.activeAttacks.has(combatant.id)
      ) {
        continue;
      }

      const opponentDirection = this.getNearestOpponentDirection(combatant);
      const dashType =
        command.dashPressed === opponentDirection ? "forward" : "backward";
      const dashDirection =
        dashType === "forward"
          ? opponentDirection
          : oppositeDirection(opponentDirection);
      combatant.tryStartDash(dashDirection, dashType);
    }
  }

  private advanceDashRecovery(): void {
    for (const combatant of this.combatants) {
      combatant.advanceDashRecovery();
    }
  }

  private getNearestOpponentDirection(combatant: Combatant): FacingDirection {
    let nearestOpponent: Combatant | undefined;
    let nearestDistance = Number.POSITIVE_INFINITY;
    let nearestDirection = combatant.facing;

    for (const candidate of this.combatants) {
      if (candidate.id === combatant.id || candidate.isDefeated) {
        continue;
      }

      const distance = Math.abs(candidate.centerX - combatant.centerX);
      const relativePosition = candidate.centerX - combatant.centerX;
      const candidateDirection =
        relativePosition === 0
          ? combatant.facing
          : relativePosition > 0
            ? 1
            : -1;
      if (
        distance < nearestDistance ||
        (distance === nearestDistance &&
          candidateDirection === combatant.facing &&
          nearestDirection !== combatant.facing)
      ) {
        nearestOpponent = candidate;
        nearestDistance = distance;
        nearestDirection = candidateDirection;
      }
    }

    if (nearestOpponent === undefined) {
      return combatant.facing;
    }

    return nearestDirection;
  }

  private updateCombatantCommands(commands: PlayerCommands): void {
    for (const combatant of this.combatants) {
      const command = commands.get(combatant.id) ?? NEUTRAL_COMMAND;
      combatant.setBlockHeld(command.blockHeld);
      combatant.setCrouchHeld(command.crouchHeld);

      if (
        command.horizontal !== 0 &&
        !combatant.isDefeated &&
        !combatant.isInHitstun &&
        !this.activeAttacks.has(combatant.id)
      ) {
        combatant.setFacing(command.horizontal);
      }
    }
  }

  private createCombatant(config: CombatantConfig, bounds: WorldBounds): Combatant {
    return new Combatant(
      config,
      bounds.minX + config.halfWidth,
      bounds.maxX - config.halfWidth,
    );
  }

  private startAttacks(commands: PlayerCommands): void {
    for (const combatant of this.combatants) {
      if (
        combatant.isDefeated ||
        combatant.isInHitstun ||
        combatant.isDashing ||
        this.activeAttacks.has(combatant.id) ||
        !commands.get(combatant.id)?.neutralAttackPressed
      ) {
        continue;
      }

      const definition = this.neutralAttacks.get(combatant.id);
      if (definition === undefined) {
        throw new Error(`Missing neutral attack for combatant: ${combatant.id}`);
      }

      this.activeAttacks.set(combatant.id, {
        definition,
        direction: combatant.facing,
        elapsedTicks: 0,
        hitsApplied: 0,
      });
    }
  }

  private moveCombatants(commands: PlayerCommands): void {
    for (const combatant of this.combatants) {
      if (combatant.isDefeated) {
        continue;
      }

      const minCenterX = this.bounds.minX + combatant.halfWidth;
      const maxCenterX = this.bounds.maxX - combatant.halfWidth;
      const command = commands.get(combatant.id) ?? NEUTRAL_COMMAND;

      if (
        combatant.advanceHitReaction(
          SIMULATION_TICK_DURATION_SECONDS,
          minCenterX,
          maxCenterX,
        )
      ) {
        combatant.advanceVerticalMovement(SIMULATION_TICK_DURATION_SECONDS);
        continue;
      }
      if (
        combatant.advanceDash(
          SIMULATION_TICK_DURATION_SECONDS,
          minCenterX,
          maxCenterX,
        )
      ) {
        combatant.advanceVerticalMovement(SIMULATION_TICK_DURATION_SECONDS);
        continue;
      }
      if (this.activeAttacks.has(combatant.id)) {
        combatant.advanceHorizontalMovement(
          0,
          SIMULATION_TICK_DURATION_SECONDS,
          minCenterX,
          maxCenterX,
        );
        combatant.advanceVerticalMovement(SIMULATION_TICK_DURATION_SECONDS);
        continue;
      }

      combatant.advanceHorizontalMovement(
        command.horizontal,
        SIMULATION_TICK_DURATION_SECONDS,
        minCenterX,
        maxCenterX,
      );
      combatant.tryJump(command.jumpPressed);
      combatant.advanceVerticalMovement(SIMULATION_TICK_DURATION_SECONDS);
    }
  }

  private capturePositions(): ReadonlyMap<CombatantId, number> {
    const previousCenterX = new Map<CombatantId, number>();
    for (const combatant of this.combatants) {
      previousCenterX.set(combatant.id, combatant.centerX);
    }

    return previousCenterX;
  }

  private resolveBodyCollisions(
    previousCenterX: ReadonlyMap<CombatantId, number>,
  ): void {
    resolveHorizontalCollision(
      this.combatants[0],
      this.combatants[1],
      previousCenterX,
      this.bounds,
    );
  }

  private collectHitCandidates(): HitCandidate[] {
    const hitboxes: ActiveHitboxSnapshot[] = [];
    const candidates: HitCandidate[] = [];

    for (const attacker of this.combatants) {
      const attack = this.activeAttacks.get(attacker.id);
      if (
        attack === undefined ||
        getAttackPhase(attack.definition, attack.elapsedTicks) !== "active"
      ) {
        continue;
      }

      const activeTick = attack.elapsedTicks - attack.definition.startupTicks;
      const activeHitboxes = attack.definition.hitboxes
        .map((definition, hitboxIndex) => ({
          definition,
          hitboxIndex,
        }))
        .filter(
          ({ definition }) =>
            activeTick >= definition.activeStartTick &&
            activeTick < definition.activeEndTick,
        )
        .map(({ definition, hitboxIndex }) => {
          const bounds = createOrientedBoxBounds(
            attacker.centerX,
            attacker.verticalPosition,
            attack.direction,
            definition,
          );
          const hitbox = {
            attackerId: attacker.id,
            hitboxIndex,
            bounds,
          };
          hitboxes.push(hitbox);
          return hitbox;
        });

      const target = this.getOpponent(attacker);
      if (
        target.isDefeated ||
        attack.hitsApplied >= attack.definition.maxHitsPerActivation ||
        !activeHitboxes.some((activeHitbox) =>
          HURTBOX_ZONES.some((zone) =>
            overlapsBoxes(
              activeHitbox.bounds,
              createOrientedBoxBounds(
                target.centerX,
                target.verticalPosition,
                target.facing,
                target.activeHurtboxes[zone],
              ),
            ),
          ),
        )
      ) {
        continue;
      }

      attack.hitsApplied += 1;
      candidates.push({ attacker, target, attack });
    }

    this.activeHitboxes = hitboxes;
    return candidates;
  }

  private applyHits(candidates: readonly HitCandidate[]): CombatEvent[] {
    const events: CombatEvent[] = [];

    for (const { attacker, target, attack } of candidates) {
      if (this.isBlockedBy(target, attacker)) {
        const shieldBroke = target.takeShieldDamage(
          attack.definition.shieldDamage,
        );
        this.startHitstop(attack.definition.hitstopTicks);

        if (shieldBroke) {
          this.activeAttacks.delete(target.id);
          target.startShieldBreakReaction(target.shieldBreakStunTicks);
          events.push({
            type: "shield-break",
            attackerId: attacker.id,
            targetId: target.id,
            shieldDamage: attack.definition.shieldDamage,
            hitstopTicks: attack.definition.hitstopTicks,
            stunTicks: target.shieldBreakStunTicks,
          });
        } else {
          events.push({
            type: "attack-blocked",
            attackerId: attacker.id,
            targetId: target.id,
            shieldDamage: attack.definition.shieldDamage,
            shieldResistanceRemaining: target.shieldResistance,
            hitstopTicks: attack.definition.hitstopTicks,
          });
        }
        continue;
      }

      const damage = target.takeDamage(attack.definition.damage);
      if (damage === 0) {
        continue;
      }

      this.activeAttacks.delete(target.id);
      const reaction = attack.definition.reaction;
      const reactionType: ImpactReactionType =
        reaction.type === "aerial-launch" && !target.canBeAerialLaunched
          ? "ground-push"
          : reaction.type;
      const knockbackDirection =
        target.centerX === attacker.centerX
          ? attack.direction
          : target.centerX > attacker.centerX
            ? 1
            : -1;
      target.startHitReaction(
        reactionType,
        knockbackDirection,
        reaction.knockbackSpeed,
        reaction.hitstunTicks,
      );
      this.startHitstop(attack.definition.hitstopTicks);
      events.push({
        type: "attack-hit",
        attackerId: attacker.id,
        targetId: target.id,
        damage,
        targetHealthRemaining: target.currentHealth,
        reactionType,
        hitstopTicks: attack.definition.hitstopTicks,
      });
    }

    return events;
  }

  private isBlockedBy(target: Combatant, attacker: Combatant): boolean {
    if (!target.isGuarding) {
      return false;
    }

    const incomingDirection: FacingDirection =
      attacker.centerX < target.centerX ? -1 : 1;
    return target.facing === incomingDirection;
  }

  private startHitstop(durationTicks: number): void {
    this.hitstopTicksRemaining = Math.max(
      this.hitstopTicksRemaining,
      durationTicks,
    );
  }

  private advanceAttacks(): void {
    for (const [combatantId, attack] of this.activeAttacks) {
      attack.elapsedTicks += 1;
      if (attack.elapsedTicks >= getAttackDurationTicks(attack.definition)) {
        this.activeAttacks.delete(combatantId);
      }
    }
  }

  private getOpponent(combatant: Combatant): Combatant {
    return this.combatants[0].id === combatant.id
      ? this.combatants[1]
      : this.combatants[0];
  }

  private validateCommands(commands: PlayerCommands): void {
    const knownCombatantIds = new Set(
      this.combatants.map((combatant) => combatant.id),
    );

    for (const [combatantId, command] of commands) {
      if (!knownCombatantIds.has(combatantId)) {
        throw new RangeError(`Unknown combatant ID in commands: ${combatantId}`);
      }
      if (
        command === undefined ||
        (command.horizontal !== -1 &&
          command.horizontal !== 0 &&
          command.horizontal !== 1) ||
        typeof command.neutralAttackPressed !== "boolean" ||
        typeof command.blockHeld !== "boolean" ||
        typeof command.crouchHeld !== "boolean" ||
        typeof command.jumpPressed !== "boolean" ||
        (command.dashPressed !== -1 &&
          command.dashPressed !== 0 &&
          command.dashPressed !== 1)
      ) {
        throw new TypeError(`Invalid command for combatant: ${combatantId}`);
      }
    }
  }
}

function oppositeDirection(direction: FacingDirection): FacingDirection {
  return direction === 1 ? -1 : 1;
}

function freezeAttackDefinition(
  definition: NeutralAttackDefinition,
): NeutralAttackDefinition {
  return Object.freeze({
    ...definition,
    hitboxes: Object.freeze(
      definition.hitboxes.map((hitbox) => Object.freeze({ ...hitbox })),
    ),
    reaction: Object.freeze({ ...definition.reaction }),
  });
}

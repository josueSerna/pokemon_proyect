import {
  NEUTRAL_COMMAND,
  type CombatantId,
  type PlayerCommands,
} from "../commands/PlayerCommand.ts";
import {
  getAttackDurationTicks,
  getAttackPhase,
  validateNeutralAttackDefinition,
  type NeutralAttackDefinition,
} from "../actions/NeutralAttackDefinition.ts";
import {
  createHorizontalHitbox,
  overlapsHurtbox,
  type HorizontalHitboxBounds,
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
import { SIMULATION_TICK_DURATION_SECONDS } from "./SimulationTime.ts";

export interface CombatSimulationParticipant {
  readonly combatant: CombatantConfig;
  readonly neutralAttack: NeutralAttackDefinition;
}

export interface ActiveHitboxSnapshot {
  readonly attackerId: CombatantId;
  readonly bounds: HorizontalHitboxBounds;
}

export interface AttackHitEvent {
  readonly type: "attack-hit";
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  readonly damage: number;
  readonly targetHealthRemaining: number;
}

export interface CombatSimulationSnapshot {
  readonly tickNumber: number;
  readonly combatants: readonly CombatantSnapshot[];
  readonly activeHitboxes: readonly ActiveHitboxSnapshot[];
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
      [firstCombatant.id, Object.freeze({ ...first.neutralAttack })],
      [secondCombatant.id, Object.freeze({ ...second.neutralAttack })],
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

  step(commands: PlayerCommands = new Map()): readonly AttackHitEvent[] {
    this.validateCommands(commands);
    this.activeHitboxes = [];
    this.updateFacing();
    this.startAttacks(commands);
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
      combatants: this.combatants.map((combatant) => combatant.snapshot()),
      activeHitboxes: this.activeHitboxes.map((hitbox) => ({
        attackerId: hitbox.attackerId,
        bounds: { ...hitbox.bounds },
      })),
    };
  }

  private createCombatant(config: CombatantConfig, bounds: WorldBounds): Combatant {
    return new Combatant(
      config,
      bounds.minX + config.halfWidth,
      bounds.maxX - config.halfWidth,
    );
  }

  private updateFacing(): void {
    const [first, second] = this.combatants;

    if (!first.isDefeated && !this.activeAttacks.has(first.id)) {
      first.setFacing(second.centerX >= first.centerX ? 1 : -1);
    }
    if (!second.isDefeated && !this.activeAttacks.has(second.id)) {
      second.setFacing(first.centerX >= second.centerX ? 1 : -1);
    }
  }

  private startAttacks(commands: PlayerCommands): void {
    for (const combatant of this.combatants) {
      if (
        combatant.isDefeated ||
        combatant.isInHitstun ||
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

      if (
        combatant.advanceHitReaction(
          SIMULATION_TICK_DURATION_SECONDS,
          minCenterX,
          maxCenterX,
        )
      ) {
        continue;
      }
      if (this.activeAttacks.has(combatant.id)) {
        continue;
      }

      const command = commands.get(combatant.id) ?? NEUTRAL_COMMAND;
      combatant.move(
        command.horizontal,
        SIMULATION_TICK_DURATION_SECONDS,
        minCenterX,
        maxCenterX,
      );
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

      const bounds = createHorizontalHitbox(
        attacker.centerX,
        attacker.halfWidth,
        attack.direction,
        attack.definition.hitboxReach,
      );
      hitboxes.push({ attackerId: attacker.id, bounds });

      const target = this.getOpponent(attacker);
      if (
        target.isDefeated ||
        attack.hitsApplied >= attack.definition.maxHitsPerActivation ||
        !overlapsHurtbox(bounds, target.centerX, target.hurtbox.halfWidth)
      ) {
        continue;
      }

      attack.hitsApplied += 1;
      candidates.push({ attacker, target, attack });
    }

    this.activeHitboxes = hitboxes;
    return candidates;
  }

  private applyHits(candidates: readonly HitCandidate[]): AttackHitEvent[] {
    const events: AttackHitEvent[] = [];

    for (const { attacker, target, attack } of candidates) {
      const damage = target.takeDamage(attack.definition.damage);
      if (damage === 0) {
        continue;
      }

      this.activeAttacks.delete(target.id);
      const knockbackDirection =
        target.centerX === attacker.centerX
          ? attack.direction
          : target.centerX > attacker.centerX
            ? 1
            : -1;
      target.startHitReaction(
        knockbackDirection,
        attack.definition.knockbackSpeed,
        attack.definition.hitstunTicks,
      );
      events.push({
        type: "attack-hit",
        attackerId: attacker.id,
        targetId: target.id,
        damage,
        targetHealthRemaining: target.currentHealth,
      });
    }

    return events;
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
        typeof command.neutralAttackPressed !== "boolean"
      ) {
        throw new TypeError(`Invalid command for combatant: ${combatantId}`);
      }
    }
  }
}

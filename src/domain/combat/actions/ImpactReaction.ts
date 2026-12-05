export type ImpactReactionType = "ground-push" | "aerial-launch";

export interface ImpactReactionDefinition {
  readonly type: ImpactReactionType;
  readonly hitstunTicks: number;
  readonly knockbackSpeed: number;
}

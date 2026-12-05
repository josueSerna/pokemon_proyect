import Phaser from "phaser";
import { CombatScene } from "../../presentation/phaser/scenes/CombatScene";

export function createGame(): Phaser.Game {
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent: "game",
    width: 960,
    height: 540,
    backgroundColor: "#111827",
    scene: [CombatScene],
  });
}

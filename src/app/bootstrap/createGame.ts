import Phaser from "phaser";
import { BootScene } from "../../presentation/phaser/scenes/BootScene";

export function createGame(): Phaser.Game {
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent: "game",
    width: 960,
    height: 540,
    backgroundColor: "#111827",
    scene: [BootScene],
  });
}

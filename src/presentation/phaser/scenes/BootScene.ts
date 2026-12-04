import Phaser from "phaser";

export class BootScene extends Phaser.Scene {
  constructor() {
    super("boot");
  }

  create(): void {
    this.add
      .text(480, 270, "Pokémon Fighters Tournament", {
        color: "#f9fafb",
        fontFamily: "Arial, sans-serif",
        fontSize: "32px",
      })
      .setOrigin(0.5);
  }
}

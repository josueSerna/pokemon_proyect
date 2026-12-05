import Phaser from "phaser";

export class HealthBarView {
  private readonly background: Phaser.GameObjects.Rectangle;
  private readonly fill: Phaser.GameObjects.Rectangle;
  private readonly valueLabel: Phaser.GameObjects.Text;
  private readonly fillWidth: number;

  constructor(
    scene: Phaser.Scene,
    left: number,
    y: number,
    width: number,
    label: string,
    color: number,
    rightAligned = false,
  ) {
    this.fillWidth = width - 8;
    this.background = scene.add
      .rectangle(left, y, width, 18, 0x334155)
      .setOrigin(0, 0.5);
    this.fill = scene.add
      .rectangle(0, y, this.fillWidth, 10, color)
      .setOrigin(rightAligned ? 1 : 0, 0.5);

    const textX = rightAligned ? left + width : left;
    const textOriginX = rightAligned ? 1 : 0;
    scene.add
      .text(textX, y - 25, label, {
        color: "#f8fafc",
        fontFamily: "Arial, sans-serif",
        fontSize: "16px",
        fontStyle: "bold",
      })
      .setOrigin(textOriginX, 0.5);
    this.valueLabel = scene.add
      .text(textX, y + 24, "", {
        color: "#cbd5e1",
        fontFamily: "Arial, sans-serif",
        fontSize: "14px",
      })
      .setOrigin(textOriginX, 0.5);

    this.fill.setX(rightAligned ? left + width - 4 : left + 4);
  }

  update(current: number, maximum: number): void {
    const ratio = Math.max(0, Math.min(1, current / maximum));
    this.fill.setSize(this.fillWidth * ratio, 10);
    this.valueLabel.setText(`${current} / ${maximum}`);
    this.background.setAlpha(current === 0 ? 0.65 : 1);
  }
}

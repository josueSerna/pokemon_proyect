import Phaser from "phaser";

export class ShieldBarView {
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
    rightAligned = false,
  ) {
    this.fillWidth = width - 8;
    this.background = scene.add
      .rectangle(left, y, width, 14, 0x334155)
      .setOrigin(0, 0.5);
    this.fill = scene.add
      .rectangle(0, y, this.fillWidth, 8, 0x67e8f9)
      .setOrigin(rightAligned ? 1 : 0, 0.5);

    const textX = rightAligned ? left + width : left;
    const textOriginX = rightAligned ? 1 : 0;
    scene.add
      .text(textX, y - 22, label, {
        color: "#a5f3fc",
        fontFamily: "Arial, sans-serif",
        fontSize: "13px",
        fontStyle: "bold",
      })
      .setOrigin(textOriginX, 0.5);
    this.valueLabel = scene.add
      .text(textX, y + 20, "", {
        color: "#cbd5e1",
        fontFamily: "Arial, sans-serif",
        fontSize: "12px",
      })
      .setOrigin(textOriginX, 0.5);

    this.fill.setX(rightAligned ? left + width - 4 : left + 4);
  }

  update(current: number, maximum: number, isBroken: boolean): void {
    const ratio = Math.max(0, Math.min(1, current / maximum));
    this.fill
      .setSize(this.fillWidth * ratio, 8)
      .setFillStyle(isBroken ? 0xef4444 : 0x67e8f9);
    this.valueLabel.setText(
      isBroken ? "ROTO" : `${Math.ceil(current)} / ${maximum}`,
    );
    this.background.setAlpha(isBroken ? 0.8 : 1);
  }
}

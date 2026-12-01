import { Scene, GameObjects } from "phaser";
import * as CONSTS from "../../constants";
import { TEXT_RESOLUTION } from "../../constants";

/**
 * Shared hover tooltip used by Battle and PartyCreation.
 * Owns its game objects and guarantees only one tooltip is visible at a time.
 */
export class Tooltip {
  private objects: GameObjects.GameObject[] | null = null;

  /**
   * Shows a tooltip above an anchor point, replacing any active tooltip.
   *
   * @param scene - The scene to create the tooltip objects in.
   * @param text - The tooltip body text.
   * @param centerX - Horizontal center of the tooltip.
   * @param topY - Top edge of the anchor object (tooltip appears above).
   */
  show(scene: Scene, text: string, centerX: number, topY: number): void {
    this.hide();
    const pad = 8;
    const maxW = 240;
    const body = scene.add
      .text(centerX, topY - pad, text, {
        fontFamily: CONSTS.UI_FONT_FAMILY,
        fontSize: "12px",
        color: CONSTS.HELP_COLOR,
        wordWrap: { width: maxW - pad * 2 },
        resolution: TEXT_RESOLUTION,
      })
      .setOrigin(0.5, 1)
      .setDepth(5);
    const bgRect = scene.add
      .rectangle(
        centerX,
        topY - pad - body.height / 2,
        body.width + pad * 2,
        body.height + pad * 2,
        0x1a1a1a,
      )
      .setStrokeStyle(1, 0x555555)
      .setDepth(4);
    this.objects = [bgRect, body];
  }

  /**
   * Destroys the active tooltip, if any.
   */
  hide(): void {
    if (!this.objects) return;
    for (const obj of this.objects) obj.destroy();
    this.objects = null;
  }
}

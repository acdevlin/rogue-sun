import { describe, it, expect } from "vitest";
import * as Phaser from "phaser";
import { config } from "../StartGame";
import { GAME_WIDTH_SCALE, GAME_HEIGHT_SCALE } from "../../constants";

describe("game scale config", () => {
  it("uses FIT mode so internal resolution stays at the reference size", () => {
    expect(config.scale?.mode).toBe(Phaser.Scale.FIT);
    expect(config.scale?.width).toBe(GAME_WIDTH_SCALE);
    expect(config.scale?.height).toBe(GAME_HEIGHT_SCALE);
  });
});

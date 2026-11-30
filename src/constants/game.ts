/** Fixed game width (and reference for getSceneScale) — internal resolution under Scale.FIT. */
export const GAME_WIDTH_SCALE = 1400;
/** Fixed game height (and reference for getSceneScale) — internal resolution under Scale.FIT. */
export const GAME_HEIGHT_SCALE = 800;

/** Background color for the Phaser game canvas. */
export const BG_COLOR = "#028af8";

/** Delay in milliseconds before an actor's action completes. */
export const TURN_DELAY = 500;

/** Conversion factor from milliseconds to seconds. */
export const MS_TO_S = 1000;

/** Resolution multiplier for crisp text on high-DPI displays. */
export const TEXT_RESOLUTION = Math.ceil(globalThis.devicePixelRatio ?? 1);

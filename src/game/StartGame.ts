import { Boot } from "./scenes/Boot";
import { GameOver } from "./scenes/GameOver";
import { Battle } from "./scenes/Battle";
import { PartyCreation } from "./scenes/PartyCreation";
import { MainMenu } from "./scenes/MainMenu";
import * as Phaser from "phaser";
import { Preloader } from "./scenes/Preloader";
import {
  BG_COLOR,
  GAME_WIDTH_SCALE,
  GAME_HEIGHT_SCALE,
  TEXT_RESOLUTION,
} from "../constants";

/** Body class that swaps the game for the rotation prompt (see public/style.css). */
const ROTATION_PROMPT_CLASS = "force-landscape";

/** Viewport surface needed by the rotation prompt (the real `window` satisfies it). */
type Viewport = {
  innerWidth: number;
  innerHeight: number;
  addEventListener: (event: string, listener: () => void) => void;
};

/** Body surface needed by the rotation prompt (`document.body` satisfies it). */
type Body = {
  classList: {
    toggle: (className: string, force: boolean) => void;
  };
};

/** Orientation lock surface (Phaser's `ScaleManager` satisfies it). */
type OrientationLocker = {
  lockOrientation: (orientation: string) => boolean;
};

/**
 * Standard orientation-lock surface. The TypeScript DOM lib declares only
 * `unlock()`, so the `lock()` call used below is declared here.
 */
type StandardOrientationLock = {
  lock?: (orientation: string) => Promise<void>;
};

/**
 * Best-effort lock of the display into landscape orientation.
 *
 * Phaser's `lockOrientation` never throws — it returns `false` when the API is
 * unavailable — so the standard Screen Orientation API is attempted as well.
 * When neither works (typical on desktops) the rotation prompt covers it.
 *
 * @param locker The orientation lock surface, usually `game.scale`.
 *
 * @returns void
 */
export const lockLandscape = (locker: OrientationLocker): void => {
  // Legacy prefixed API exposed by Phaser; `false` means "unsupported".
  if (locker.lockOrientation("landscape")) return;

  // Standard API on modern browsers; rejects when locking is not permitted.
  const orientation = globalThis.screen?.orientation as
    | StandardOrientationLock
    | undefined;
  if (!orientation?.lock) return;
  orientation.lock("landscape").catch(() => {
    // Rejected locks are expected outside mobile — the prompt is the fallback.
  });
};

/**
 * Keeps the rotation prompt in sync with the viewport while the game runs.
 *
 * The prompt only appears on devices that can actually rotate; desktop windows
 * simply letterbox the game instead of blocking it.
 *
 * @param viewport Source of viewport dimensions and change events (window).
 * @param body Element that receives the prompt's class (document.body).
 * @param canRotate Whether the device is capable of rotating (touch screens).
 *
 * @returns void
 */
export const watchForPortrait = (
  viewport: Viewport,
  body: Body,
  canRotate: boolean,
): void => {
  // Browsers fire a different event when the device rotates.
  const toggle = () =>
    body.classList.toggle(
      ROTATION_PROMPT_CLASS,
      canRotate && viewport.innerHeight > viewport.innerWidth,
    );
  viewport.addEventListener("resize", toggle);
  viewport.addEventListener("orientationchange", toggle);
  // Apply immediately so games that start in portrait are covered.
  toggle();
};

/**
 * Core Phaser game configuration. Registers all scenes and configures resolution scaling.
 * Exported for tests that lock in the scale-mode contract (see AGENTS.md "Scaling").
 */
export const config: Phaser.Types.Core.GameConfig & { resolution: number } = {
  type: Phaser.AUTO,
  scale: {
    // FIT: fixed 1400×800 internal resolution (CSS scales to window); see AGENTS.md "Scaling".
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.Center.CENTER_BOTH,
    width: GAME_WIDTH_SCALE,
    height: GAME_HEIGHT_SCALE,
  },
  parent: "game-container",
  backgroundColor: BG_COLOR,
  dom: {
    createContainer: true,
  },
  resolution: TEXT_RESOLUTION,
  scene: [Boot, Preloader, MainMenu, Battle, GameOver, PartyCreation],
  callbacks: {
    postBoot: (game) => {
      // Force landscape where the browser allows it; failure is not an error.
      lockLandscape(game.scale);
      // Prompt touch devices that are stuck in portrait; desktops letterbox instead.
      watchForPortrait(window, document.body, navigator.maxTouchPoints > 0);
    },
  },
};

/**
 * Creates and returns a new Phaser game instance.
 *
 * @param parent The DOM element ID or HTMLElement to mount the game canvas into.
 * @returns A new Phaser.Game instance configured with the project's scenes and settings.
 */
const StartGame = (parent: string) => {
  return new Phaser.Game({ ...config, parent });
};

export default StartGame;

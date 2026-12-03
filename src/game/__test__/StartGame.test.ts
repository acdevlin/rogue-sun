import { describe, it, expect, vi, afterEach } from "vitest";
import * as Phaser from "phaser";
import { config, lockLandscape, watchForPortrait } from "../StartGame";
import { GAME_WIDTH_SCALE, GAME_HEIGHT_SCALE } from "../../constants";

/** Fake body that tracks its active classes. */
const makeBody = () => {
  const classes = new Set<string>();
  return {
    body: {
      classList: {
        toggle: (className: string, force: boolean) => {
          if (force) {
            classes.add(className);
          } else {
            classes.delete(className);
          }
        },
      },
    },
    classes,
  };
};

/** Fake viewport that lets tests fire the registered listeners. */
const makeViewport = (width: number, height: number) => {
  const listeners = new Map<string, () => void>();
  return {
    viewport: {
      innerWidth: width,
      innerHeight: height,
      addEventListener: (event: string, listener: () => void) => {
        listeners.set(event, listener);
      },
    },
    listeners,
  };
};

describe("game scale config", () => {
  it("uses FIT mode so internal resolution stays at the reference size", () => {
    expect(config.scale?.mode).toBe(Phaser.Scale.FIT);
    expect(config.scale?.width).toBe(GAME_WIDTH_SCALE);
    expect(config.scale?.height).toBe(GAME_HEIGHT_SCALE);
  });
});

describe("lockLandscape", () => {
  /** Stub the `screen` global, which the node test env does not provide. */
  const setScreen = (screen: unknown) => {
    Object.defineProperty(globalThis, "screen", {
      value: screen,
      configurable: true,
    });
  };

  afterEach(() => {
    delete (globalThis as { screen?: unknown }).screen;
  });

  it("does not touch the standard API when Phaser's lock succeeds", () => {
    const standardLock = vi.fn().mockResolvedValue(undefined);
    setScreen({ orientation: { lock: standardLock } });

    lockLandscape({ lockOrientation: vi.fn().mockReturnValue(true) });

    expect(standardLock).not.toHaveBeenCalled();
  });

  it("falls back to the standard API when Phaser's lock is unsupported", () => {
    const standardLock = vi.fn().mockResolvedValue(undefined);
    setScreen({ orientation: { lock: standardLock } });

    lockLandscape({ lockOrientation: vi.fn().mockReturnValue(false) });

    expect(standardLock).toHaveBeenCalledWith("landscape");
  });

  it("swallows standard-API rejections (e.g. desktop browsers)", async () => {
    const standardLock = vi.fn().mockRejectedValue(new Error("denied"));
    setScreen({ orientation: { lock: standardLock } });

    lockLandscape({ lockOrientation: vi.fn().mockReturnValue(false) });

    // A missing .catch() would surface here as an unhandled rejection.
    await vi.waitFor(() => expect(standardLock).toHaveBeenCalled());
  });

  it("stays quiet when no orientation API exists", () => {
    expect(() =>
      lockLandscape({ lockOrientation: vi.fn().mockReturnValue(false) }),
    ).not.toThrow();
  });
});

describe("watchForPortrait", () => {
  it("prompts touch devices that start in portrait", () => {
    const { viewport, listeners } = makeViewport(400, 800);
    const { body, classes } = makeBody();

    watchForPortrait(viewport, body, true);

    expect(classes.has("force-landscape")).toBe(true);
    expect([...listeners.keys()].sort()).toEqual([
      "orientationchange",
      "resize",
    ]);
  });

  it("clears the prompt once the viewport becomes landscape", () => {
    const { viewport, listeners } = makeViewport(400, 800);
    const { body, classes } = makeBody();

    watchForPortrait(viewport, body, true);
    viewport.innerWidth = 800;
    viewport.innerHeight = 400;
    listeners.get("resize")?.();

    expect(classes.has("force-landscape")).toBe(false);
  });

  it("never prompts devices that cannot rotate", () => {
    const { viewport } = makeViewport(400, 800);
    const { body, classes } = makeBody();

    watchForPortrait(viewport, body, false);

    expect(classes.has("force-landscape")).toBe(false);
  });

  it("starts with no prompt in landscape", () => {
    const { viewport } = makeViewport(1000, 500);
    const { body, classes } = makeBody();

    watchForPortrait(viewport, body, true);

    expect(classes.has("force-landscape")).toBe(false);
  });
});

describe("postBoot", () => {
  it("locks landscape and starts the portrait watcher", () => {
    const lockOrientation = vi.fn().mockReturnValue(true);
    const { viewport, listeners } = makeViewport(800, 400);
    const { body, classes } = makeBody();

    // postBoot reads browser globals, which the node test env does not provide.
    const globals = globalThis as Record<string, unknown>;
    const originalNavigator = Object.getOwnPropertyDescriptor(
      globalThis,
      "navigator",
    );
    globals.window = viewport;
    globals.document = { body };
    Object.defineProperty(globalThis, "navigator", {
      value: { maxTouchPoints: 5 },
      configurable: true,
    });

    try {
      config.callbacks?.postBoot?.({
        scale: { lockOrientation },
      } as unknown as Phaser.Game);

      expect(lockOrientation).toHaveBeenCalledWith("landscape");
      expect(listeners.has("resize")).toBe(true);
      expect(listeners.has("orientationchange")).toBe(true);
      // Landscape viewport: no prompt despite being a touch device.
      expect(classes.has("force-landscape")).toBe(false);
    } finally {
      delete globals.window;
      delete globals.document;
      if (originalNavigator) {
        Object.defineProperty(globalThis, "navigator", originalNavigator);
      }
    }
  });
});

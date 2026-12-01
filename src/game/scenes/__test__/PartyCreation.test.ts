import { describe, it, expect, vi, beforeEach } from "vitest";

import { PartyCreation } from "../PartyCreation";
import type { PlayerTeam } from "../../data/PlayerTeam";
import * as CONSTS from "../../../constants";
import { players } from "../../data/playerActorClasses";

describe("PartyCreation Scene", () => {
  let scene: PartyCreation;

  beforeEach(async () => {
    vi.stubGlobal("localStorage", {
      getItem: vi.fn(),
      setItem: vi.fn(),
      removeItem: vi.fn(),
      clear: vi.fn(),
      length: 0,
      key: vi.fn(),
    });
    scene = new PartyCreation();
    // Await create so async team load finishes and isReady becomes true.
    await scene.create();
  });

  it("creates without throwing", () => {
    expect(scene).toBeTruthy();
  });

  it("renders title text 'Party Creation'", () => {
    expect(scene.add.text).toHaveBeenCalledWith(
      expect.any(Number),
      expect.any(Number),
      "Party Creation",
      expect.any(Object),
    );
  });

  it("renders 'Start Battle' button text", () => {
    expect(scene.add.text).toHaveBeenCalledWith(
      expect.any(Number),
      expect.any(Number),
      "Start Battle",
      expect.any(Object),
    );
  });

  /**
   * Creates the scene and returns the Start Battle rectangle.
   * Awaits create so isReady is true before handlers are invoked.
   */
  async function startBtn(party: PartyCreation): Promise<any> {
    const rectSpy = vi.spyOn(party.add, "rectangle");
    const textSpy = vi.spyOn(party.add, "text");
    await party.create();

    // Match the Start Battle label's position — lane cards also register
    // pointerdown after load, so "last pointerdown rect" is no longer unique.
    const startLabelCall = textSpy.mock.calls.find(
      (call: unknown[]) => call[2] === "Start Battle",
    );
    expect(startLabelCall).toBeTruthy();
    const [labelX, labelY] = startLabelCall as [number, number, string];

    for (let i = 0; i < rectSpy.mock.results.length; i++) {
      const rectCall = rectSpy.mock.calls[i];
      const rect = rectSpy.mock.results[i].value;
      if (
        rectCall[0] === labelX &&
        rectCall[1] === labelY &&
        rect.on?.mock?.calls?.some?.(
          (call: string[]) => call[0] === "pointerdown",
        )
      ) {
        return rect;
      }
    }
  }

  it("creates a clickable rectangle behind the button", async () => {
    const partyCreation = new PartyCreation();
    const rect = await startBtn(partyCreation);
    expect(rect).toBeTruthy();
    expect(rect!.setStrokeStyle).toHaveBeenCalledWith(
      CONSTS.BTN_STROKE_W,
      CONSTS.BTN_STROKE,
    );
    expect(rect!.setInteractive).toHaveBeenCalledWith({ useHandCursor: true });
  });

  it("transitions to Battle on Start Game button click", async () => {
    const partyCreation = new PartyCreation();
    const rect = await startBtn(partyCreation);
    partyCreation.workingMembers = [...players];
    const pointerdown = rect.on.mock.calls.find(
      (call: string[]) => call[0] === "pointerdown",
    );
    expect(pointerdown).toBeTruthy();
    await pointerdown![1]();
    expect(partyCreation.scene.start).toHaveBeenCalledWith("Battle", {
      players,
    });
  });

  describe("Start Game saves team", () => {
    it("creates a new 'Current Party' team in localStorage", async () => {
      const partyCreation = new PartyCreation();
      const rect = await startBtn(partyCreation);
      partyCreation.workingMembers = [...players];
      const pointerdown = rect.on.mock.calls.find(
        (call: string[]) => call[0] === "pointerdown",
      );
      await pointerdown![1]();

      const calls = (localStorage.setItem as ReturnType<typeof vi.fn>).mock
        .calls;
      const last = calls[calls.length - 1];
      expect(last[0]).toBe("rogue_sun_player_teams");
      const saved = JSON.parse(last[1]);
      const current = saved.find(
        (team: PlayerTeam) => team.name === CONSTS.TEAM_NAME_CURRENT,
      );
      expect(current).toBeTruthy();
      expect(current.members).toEqual(
        players.map((player) => ({
          actorClassId: player.name,
          position: player.position,
        })),
      );
    });

    it("updates existing 'Current Party' instead of creating a duplicate", async () => {
      const existing = {
        id: "existing-id",
        name: CONSTS.TEAM_NAME_CURRENT,
        members: [{ actorClassId: "Fighter", position: "FRONTLINE" }],
        createdAt: 100,
        lastModified: 100,
      };
      (localStorage.getItem as ReturnType<typeof vi.fn>).mockReturnValue(
        JSON.stringify([existing]),
      );

      const partyCreation = new PartyCreation();
      const rect = await startBtn(partyCreation);
      partyCreation.workingMembers = [...players];
      const pointerdown = rect.on.mock.calls.find(
        (call: string[]) => call[0] === "pointerdown",
      );
      await pointerdown![1]();

      const calls = (localStorage.setItem as ReturnType<typeof vi.fn>).mock
        .calls;
      const last = calls[calls.length - 1];
      const saved = JSON.parse(last[1]);
      const current = saved.find(
        (team: PlayerTeam) => team.id === "existing-id",
      );
      expect(current).toBeTruthy();
      expect(
        saved.filter(
          (team: PlayerTeam) => team.name === CONSTS.TEAM_NAME_CURRENT,
        ),
      ).toHaveLength(1);
      expect(current.members).toEqual(
        players.map((player) => ({
          actorClassId: player.name,
          position: player.position,
        })),
      );
    });
  });

  describe("load team popup", () => {
    it("shows 'Load Team' title in popup", async () => {
      (scene as any).showLoadPopup();
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(scene.add.text).toHaveBeenCalledWith(
        expect.any(Number),
        expect.any(Number),
        "Load Team",
        expect.any(Object),
      );
    });

    it("shows 'No saved teams' when localStorage is empty", async () => {
      (scene as any).showLoadPopup();
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(scene.add.text).toHaveBeenCalledWith(
        expect.any(Number),
        expect.any(Number),
        "No saved teams",
        expect.any(Object),
      );
    });

    it("lists saved team names when teams exist", async () => {
      (localStorage.getItem as ReturnType<typeof vi.fn>).mockReturnValue(
        JSON.stringify([
          {
            id: "a",
            name: "Alpha Team",
            members: [],
            createdAt: 1,
            lastModified: 1,
          },
          {
            id: "b",
            name: "Bravo Squad",
            members: [],
            createdAt: 2,
            lastModified: 2,
          },
        ]),
      );

      const partyCreation = new PartyCreation();
      const textSpy = vi.spyOn(partyCreation.add, "text");
      partyCreation.create();
      (partyCreation as any).showLoadPopup();

      await new Promise((resolve) => setTimeout(resolve, 0));

      const teamNames = textSpy.mock.calls
        .filter((call: unknown[]) => typeof call[2] === "string")
        .map((call: unknown[]) => (call[2] as string).trim());
      expect(teamNames).toContain("Alpha Team");
      expect(teamNames).toContain("Bravo Squad");
    });

    it("sorts 'Current Party' first, then 'Default', then others", async () => {
      (localStorage.getItem as ReturnType<typeof vi.fn>).mockReturnValue(
        JSON.stringify([
          {
            id: "c",
            name: "Z Team",
            members: [],
            createdAt: 1,
            lastModified: 1,
          },
          {
            id: "d",
            name: "Default",
            members: [],
            createdAt: 2,
            lastModified: 2,
          },
          {
            id: "e",
            name: CONSTS.TEAM_NAME_CURRENT,
            members: [],
            createdAt: 3,
            lastModified: 3,
          },
        ]),
      );

      const partyCreation = new PartyCreation();
      const textSpy = vi.spyOn(partyCreation.add, "text");
      partyCreation.create();
      (partyCreation as any).showLoadPopup();

      await new Promise((resolve) => setTimeout(resolve, 0));

      const calls = textSpy.mock.calls;
      let loadTitleIdx = -1;
      for (let i = calls.length - 1; i >= 0; i--) {
        if (calls[i][2] === "Load Team") {
          loadTitleIdx = i;
          break;
        }
      }
      const teamEntries = textSpy.mock.calls
        .slice(loadTitleIdx + 1)
        .filter(
          (call: unknown[]) =>
            typeof call[2] === "string" &&
            call[2] !== "X" &&
            call[2] !== "No saved teams",
        )
        .map((call: unknown[]) => (call[2] as string).trim());
      const idxCurrent = teamEntries.indexOf(CONSTS.TEAM_NAME_CURRENT);
      const idxDefault = teamEntries.indexOf("Default");
      const idxZ = teamEntries.indexOf("Z Team");
      expect(idxCurrent).toBe(0);
      expect(idxDefault).toBe(1);
      expect(idxZ).toBe(2);
    });

    it("team entries are interactive with hover and click handlers", async () => {
      (localStorage.getItem as ReturnType<typeof vi.fn>).mockReturnValue(
        JSON.stringify([
          {
            id: "f",
            name: "Clickable Team",
            members: [],
            createdAt: 1,
            lastModified: 1,
          },
        ]),
      );

      const partyCreation = new PartyCreation();
      const textSpy = vi.spyOn(partyCreation.add, "text");
      partyCreation.create();
      (partyCreation as any).showLoadPopup();

      await new Promise((resolve) => setTimeout(resolve, 0));

      const teamCallIdx = textSpy.mock.calls.findIndex(
        (call: unknown[]) => (call[2] as string).trim() === "Clickable Team",
      );
      expect(teamCallIdx).toBeGreaterThanOrEqual(0);
      const teamText = textSpy.mock.results[teamCallIdx].value;

      expect(teamText.setInteractive).toHaveBeenCalledWith({
        useHandCursor: true,
      });
      expect(teamText.on).toHaveBeenCalledWith(
        "pointerover",
        expect.any(Function),
      );
      expect(teamText.on).toHaveBeenCalledWith(
        "pointerout",
        expect.any(Function),
      );
      expect(teamText.on).toHaveBeenCalledWith(
        "pointerdown",
        expect.any(Function),
      );
    });

    it("clicking a saved team updates workingMembers and closes popup", async () => {
      (localStorage.getItem as ReturnType<typeof vi.fn>).mockReturnValue(
        JSON.stringify([
          {
            id: "g",
            name: "Mages Only",
            members: [
              { actorClassId: "Mage", position: "BACKLINE" },
              { actorClassId: "Summoner", position: "BACKLINE" },
            ],
            createdAt: 1,
            lastModified: 1,
          },
        ]),
      );

      const partyCreation = new PartyCreation();
      const textSpy = vi.spyOn(partyCreation.add, "text");
      partyCreation.create();
      (partyCreation as any).showLoadPopup();

      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(partyCreation.popup).not.toBeNull();

      const teamCallIdx = textSpy.mock.calls.findIndex(
        (call: unknown[]) => (call[2] as string).trim() === "Mages Only",
      );
      expect(teamCallIdx).toBeGreaterThanOrEqual(0);
      const teamText = textSpy.mock.results[teamCallIdx].value;
      const pointerdown = teamText.on.mock.calls.find(
        (call: string[]) => call[0] === "pointerdown",
      );
      pointerdown![1]();

      expect(partyCreation.workingMembers).toHaveLength(2);
      expect(partyCreation.workingMembers[0].name).toBe("Mage");
      expect(partyCreation.workingMembers[1].name).toBe("Summoner");
      expect(partyCreation.popup).toBeNull();
    });

    it("falls back to full roster when clicked team has no resolvable members", async () => {
      (localStorage.getItem as ReturnType<typeof vi.fn>).mockReturnValue(
        JSON.stringify([
          {
            id: "g",
            name: "Unknown Team",
            members: [{ actorClassId: "UnknownClass", position: "FRONTLINE" }],
            createdAt: 1,
            lastModified: 1,
          },
        ]),
      );

      const partyCreation = new PartyCreation();
      const textSpy = vi.spyOn(partyCreation.add, "text");
      await partyCreation.create();
      (partyCreation as any).showLoadPopup();

      await new Promise((resolve) => setTimeout(resolve, 0));

      const teamCallIdx = textSpy.mock.calls.findIndex(
        (call: unknown[]) => (call[2] as string).trim() === "Unknown Team",
      );
      expect(teamCallIdx).toBeGreaterThanOrEqual(0);
      const teamText = textSpy.mock.results[teamCallIdx].value;
      const pointerdown = teamText.on.mock.calls.find(
        (call: string[]) => call[0] === "pointerdown",
      );
      pointerdown![1]();

      expect(partyCreation.workingMembers).toEqual(players);
    });

    it("falls back to full roster when selected team has empty members", async () => {
      (localStorage.getItem as ReturnType<typeof vi.fn>).mockReturnValue(
        JSON.stringify([
          {
            id: "empty",
            name: "Empty Team",
            members: [],
            createdAt: 1,
            lastModified: 1,
          },
        ]),
      );

      const partyCreation = new PartyCreation();
      await partyCreation.create();
      (partyCreation as any).selectTeam({
        id: "empty",
        name: "Empty Team",
        members: [],
        createdAt: 1,
        lastModified: 1,
      });

      expect(partyCreation.workingMembers).toEqual(players);
    });

    it("creates background rectangle with popup dimensions and depth", () => {
      const partyCreation = new PartyCreation();
      const rectSpy = vi.spyOn(partyCreation.add, "rectangle");
      partyCreation.create();
      (partyCreation as any).showLoadPopup();

      const popupBgCalls = rectSpy.mock.calls.filter(
        (call: unknown[]) => call[4] === CONSTS.POPUP_BG,
      );
      const loadPopupBg = popupBgCalls[popupBgCalls.length - 1];
      expect(loadPopupBg).toBeTruthy();
      expect(loadPopupBg[2]).toBe(CONSTS.LOAD_POPUP_W);
      expect(loadPopupBg[3]).toBe(CONSTS.LOAD_POPUP_H);
    });

    it("shows close button that destroys the popup on click", async () => {
      const partyCreation = new PartyCreation();
      const textSpy = vi.spyOn(partyCreation.add, "text");
      partyCreation.create();
      (partyCreation as any).showLoadPopup();
      await new Promise((resolve) => setTimeout(resolve, 0));

      const closeCallIdx = textSpy.mock.calls.findIndex(
        (call: unknown[]) => call[2] === "X" && typeof call[1] === "number",
      );
      expect(closeCallIdx).toBeGreaterThanOrEqual(0);
      const closeText = textSpy.mock.results[closeCallIdx].value;

      expect(closeText.setInteractive).toHaveBeenCalledWith({
        useHandCursor: true,
      });

      const pointerdown = closeText.on.mock.calls.find(
        (call: string[]) => call[0] === "pointerdown",
      );
      expect(pointerdown).toBeTruthy();

      expect(partyCreation.popup).not.toBeNull();
      pointerdown![1]();
      expect(partyCreation.popup).toBeNull();
    });

    it("destroyLoadPopup sets loadPopup to null", () => {
      (scene as any).showLoadPopup();
      expect((scene as any).popup).not.toBeNull();
      (scene as any).destroyPopup();
      expect((scene as any).popup).toBeNull();
    });

    it("replaces popup when showLoadPopup is called while already open", () => {
      const partyCreation = new PartyCreation();
      partyCreation.create();
      (partyCreation as any).showLoadPopup();
      const firstPopup = partyCreation.popup;
      expect(firstPopup).not.toBeNull();

      (partyCreation as any).showLoadPopup();
      expect(partyCreation.popup).not.toBe(firstPopup);
      expect(partyCreation.popup?.length).toBeGreaterThan(0);
    });

    it("ignores stale async callback when popup is replaced during readAll", async () => {
      const partyCreation = new PartyCreation();
      const textSpy = vi.spyOn(partyCreation.add, "text");
      partyCreation.create();
      await new Promise((resolve) => setTimeout(resolve, 0));

      const callsBefore = textSpy.mock.calls.length;

      (partyCreation as any).showLoadPopup();
      (partyCreation as any).showHelpPopup();
      await new Promise((resolve) => setTimeout(resolve, 0));

      // After the flush, showLoadPopup's continuation should have been
      // guarded away — no "No saved teams" or team-entries added
      const newCalls = textSpy.mock.calls.slice(callsBefore);
      const noSaved = newCalls.find(
        (call: unknown[]) => call[2] === "No saved teams",
      );
      expect(noSaved).toBeUndefined();

      // Help popup should still be the active popup
      const helpCall = textSpy.mock.calls.find(
        (call: unknown[]) => call[2] === "Party Creation Rules",
      );
      expect(helpCall).toBeTruthy();
      expect(partyCreation.popup).not.toBeNull();
    });
  });

  describe("initial team selection", () => {
    it("creates 'Default' team in localStorage on scene create", async () => {
      const partyCreation = new PartyCreation();
      partyCreation.create();
      await new Promise((resolve) => setTimeout(resolve, 0));

      const calls = (localStorage.setItem as ReturnType<typeof vi.fn>).mock
        .calls;
      const defaultCall = calls.find(
        (call: string[]) =>
          call[0] === "rogue_sun_player_teams" &&
          JSON.parse(call[1]).some(
            (team: PlayerTeam) => team.name === "Default",
          ),
      );
      expect(defaultCall).toBeTruthy();
      const saved = JSON.parse(defaultCall![1]);
      const defaultTeam = saved.find(
        (team: PlayerTeam) => team.name === "Default",
      );
      expect(defaultTeam.members).toEqual(
        players.map((player) => ({
          actorClassId: player.name,
          position: player.position,
        })),
      );
    });

    it("updates existing 'Default' team instead of creating a duplicate", async () => {
      const existing = {
        id: "existing-default",
        name: CONSTS.TEAM_NAME_DEFAULT,
        members: [{ actorClassId: "Fighter", position: "FRONTLINE" }],
        createdAt: 100,
        lastModified: 100,
      };
      (localStorage.getItem as ReturnType<typeof vi.fn>).mockReturnValue(
        JSON.stringify([existing]),
      );

      const partyCreation = new PartyCreation();
      partyCreation.create();
      await new Promise((resolve) => setTimeout(resolve, 0));

      const calls = (localStorage.setItem as ReturnType<typeof vi.fn>).mock
        .calls;
      const last = calls[calls.length - 1];
      const saved = JSON.parse(last[1]);
      const defaultTeams = saved.filter(
        (team: PlayerTeam) => team.name === CONSTS.TEAM_NAME_DEFAULT,
      );
      expect(defaultTeams).toHaveLength(1);
      expect(defaultTeams[0].id).toBe("existing-default");
      expect(defaultTeams[0].members).toEqual(
        players.map((player) => ({
          actorClassId: player.name,
          position: player.position,
        })),
      );
    });

    it("selects 'Current Party' team on scene create when it exists", async () => {
      (localStorage.getItem as ReturnType<typeof vi.fn>).mockReturnValue(
        JSON.stringify([
          {
            id: "h",
            name: CONSTS.TEAM_NAME_CURRENT,
            members: [
              { actorClassId: "Fighter", position: "FRONTLINE" },
              { actorClassId: "Mage", position: "BACKLINE" },
            ],
            createdAt: 1,
            lastModified: 1,
          },
          {
            id: "i",
            name: "Default",
            members: [],
            createdAt: 2,
            lastModified: 2,
          },
        ]),
      );

      const partyCreation = new PartyCreation();
      partyCreation.create();
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(partyCreation.workingMembers).toHaveLength(2);
      expect(partyCreation.workingMembers[0].name).toBe("Fighter");
      expect(partyCreation.workingMembers[1].name).toBe("Mage");
    });

    it("falls back to 'Default' when no 'Current Party' exists", async () => {
      (localStorage.getItem as ReturnType<typeof vi.fn>).mockReturnValue(
        JSON.stringify([
          {
            id: "j",
            name: "Default",
            members: [{ actorClassId: "Thief", position: "FLANK" }],
            createdAt: 1,
            lastModified: 1,
          },
        ]),
      );

      const partyCreation = new PartyCreation();
      partyCreation.create();
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(partyCreation.workingMembers).toHaveLength(1);
      expect(partyCreation.workingMembers[0].name).toBe("Thief");
    });

    it("shows all players when no saved teams exist", async () => {
      const partyCreation = new PartyCreation();
      partyCreation.create();
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(partyCreation.workingMembers).toEqual(players);
    });
  });

  describe("party lane rendering", () => {
    it("shows lane header labels for each PRIMARY_LANE", () => {
      const textCalls = (scene.add.text as ReturnType<typeof vi.fn>).mock
        .calls as unknown[][];
      const laneHeaders = textCalls.filter(
        (call) => call[1] === CONSTS.LANE_HEADER_Y + 40,
      );
      expect(laneHeaders.length).toBe(CONSTS.PRIMARY_LANES.length);
    });

    it("creates cards for all player characters", () => {
      const rectCalls = (scene.add.rectangle as ReturnType<typeof vi.fn>).mock
        .calls as unknown[][];
      const cardRects = rectCalls.filter((call) => call[4] === CONSTS.CARD_BG);
      expect(cardRects.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe("pool cards", () => {
    it("creates a pool entry for each player class", () => {
      expect(scene.poolCards.length).toBe(players.length);
    });

    it("dims pool cards for placed actors", () => {
      for (const poolCard of scene.poolCards) {
        expect(poolCard.card.setAlpha).toHaveBeenCalledWith(0.4);
        expect(poolCard.card.disableInteractive).toHaveBeenCalled();
      }
    });

    it("fully enables pool cards for unplaced actors", () => {
      (scene as any).workingMembers = [];
      (scene as any).rebuildLanesAndPool();

      for (const poolCard of scene.poolCards) {
        const alphaCalls = (poolCard.card.setAlpha as ReturnType<typeof vi.fn>)
          .mock.calls;
        const lastAlpha = alphaCalls[alphaCalls.length - 1];
        expect(lastAlpha).toEqual([1]);
      }
    });

    it("calls setDraggable for each unplaced pool card", async () => {
      const partyCreation = new PartyCreation();
      const setDrag = (partyCreation.input.setDraggable = vi.fn());
      await partyCreation.create();
      (partyCreation as any).workingMembers = [];
      (partyCreation as any).rebuildLanesAndPool();

      for (const poolCard of partyCreation.poolCards) {
        expect(setDrag).toHaveBeenCalledWith(poolCard.card);
      }
    });
  });

  describe("isReady gate", () => {
    it("is false before async team load completes", () => {
      const partyCreation = new PartyCreation();
      // Intentionally do not await create — isReady stays false until load finishes.
      expect(partyCreation.isReady).toBe(false);
    });

    it("is true after create resolves", async () => {
      const partyCreation = new PartyCreation();
      await partyCreation.create();
      expect(partyCreation.isReady).toBe(true);
    });

    it("ignores Start Battle click while not ready", async () => {
      const partyCreation = new PartyCreation();
      const rectSpy = vi.spyOn(partyCreation.add, "rectangle");
      const textSpy = vi.spyOn(partyCreation.add, "text");
      // Start create but do not await — buttons exist, isReady is false.
      void partyCreation.create();

      const startLabelCall = textSpy.mock.calls.find(
        (call: unknown[]) => call[2] === "Start Battle",
      );
      const [labelX, labelY] = startLabelCall as [number, number, string];
      let startRect: any;
      for (let i = 0; i < rectSpy.mock.results.length; i++) {
        const rectCall = rectSpy.mock.calls[i];
        const rect = rectSpy.mock.results[i].value;
        if (
          rectCall[0] === labelX &&
          rectCall[1] === labelY &&
          rect.on?.mock?.calls?.some?.(
            (call: string[]) => call[0] === "pointerdown",
          )
        ) {
          startRect = rect;
          break;
        }
      }
      expect(startRect).toBeTruthy();
      partyCreation.workingMembers = [...players];
      const pointerdown = startRect.on.mock.calls.find(
        (call: string[]) => call[0] === "pointerdown",
      );
      await pointerdown![1]();
      expect(partyCreation.scene.start).not.toHaveBeenCalled();
      expect(partyCreation.popup).toBeNull();
    });

    it("ignores Save Team click while not ready", async () => {
      const partyCreation = new PartyCreation();
      const rectSpy = vi.spyOn(partyCreation.add, "rectangle");
      const textSpy = vi.spyOn(partyCreation.add, "text");
      void partyCreation.create();

      const saveLabelCall = textSpy.mock.calls.find(
        (call: unknown[]) => call[2] === "Save Team",
      );
      expect(saveLabelCall).toBeTruthy();
      const [labelX, labelY] = saveLabelCall as [number, number, string];
      let saveRect: any;
      for (let i = 0; i < rectSpy.mock.results.length; i++) {
        const rectCall = rectSpy.mock.calls[i];
        const rect = rectSpy.mock.results[i].value;
        if (
          rectCall[0] === labelX &&
          rectCall[1] === labelY &&
          rect.on?.mock?.calls?.some?.(
            (call: string[]) => call[0] === "pointerdown",
          )
        ) {
          saveRect = rect;
          break;
        }
      }
      expect(saveRect).toBeTruthy();
      partyCreation.workingMembers = [...players];
      const pointerdown = saveRect.on.mock.calls.find(
        (call: string[]) => call[0] === "pointerdown",
      );
      pointerdown![1]();
      expect(partyCreation.popup).toBeNull();
      expect(partyCreation.saveErrText).toBeNull();
    });

    it("ignores Load Team click while not ready", async () => {
      const partyCreation = new PartyCreation();
      const rectSpy = vi.spyOn(partyCreation.add, "rectangle");
      const textSpy = vi.spyOn(partyCreation.add, "text");
      void partyCreation.create();

      const loadLabelCall = textSpy.mock.calls.find(
        (call: unknown[]) => call[2] === "Load Team",
      );
      expect(loadLabelCall).toBeTruthy();
      const [labelX, labelY] = loadLabelCall as [number, number, string];
      let loadRect: any;
      for (let i = 0; i < rectSpy.mock.results.length; i++) {
        const rectCall = rectSpy.mock.calls[i];
        const rect = rectSpy.mock.results[i].value;
        if (
          rectCall[0] === labelX &&
          rectCall[1] === labelY &&
          rect.on?.mock?.calls?.some?.(
            (call: string[]) => call[0] === "pointerdown",
          )
        ) {
          loadRect = rect;
          break;
        }
      }
      expect(loadRect).toBeTruthy();
      const pointerdown = loadRect.on.mock.calls.find(
        (call: string[]) => call[0] === "pointerdown",
      );
      pointerdown![1]();
      expect(partyCreation.popup).toBeNull();
    });

    it("ignores dragstart while not ready", async () => {
      const partyCreation = new PartyCreation();
      await partyCreation.create();
      partyCreation.isReady = false;
      (partyCreation as any).workingMembers = [players[0]];
      (partyCreation as any).rebuildLanesAndPool();

      const mageCard = partyCreation.poolCards.find(
        (poolCard) => poolCard.actor.name === "Mage",
      )!.card;
      partyCreation.input.emit("dragstart", { x: 100, y: 100 }, mageCard);

      expect(partyCreation.drag).toBeNull();
    });

    it("ignores dragend while not ready", async () => {
      const partyCreation = new PartyCreation();
      await partyCreation.create();
      partyCreation.isReady = false;
      (partyCreation as any).workingMembers = [];
      (partyCreation as any).rebuildLanesAndPool();

      const fighterCard = partyCreation.poolCards.find(
        (poolCard) => poolCard.actor.name === "Fighter",
      )!.card;
      // Simulate a drag that was started before ready flipped false.
      partyCreation.drag = {
        actor: partyCreation.poolCards.find(
          (poolCard) => poolCard.actor.name === "Fighter",
        )!.actor,
        origX: fighterCard.x,
        origY: fighterCard.y,
        startX: 100,
        startY: 100,
      };
      partyCreation.input.emit("dragend", { x: 50, y: 50 });

      expect(partyCreation.workingMembers).toHaveLength(0);
      expect(partyCreation.drag).not.toBeNull();
    });
  });

  describe("create re-entry", () => {
    it("resets state and stays usable when create runs twice", async () => {
      const partyCreation = new PartyCreation();
      await partyCreation.create();
      partyCreation.workingMembers = [];
      (partyCreation as any).rebuildLanesAndPool();
      const firstPoolCount = partyCreation.poolCards.length;

      await partyCreation.create();

      expect(partyCreation.popup).toBeNull();
      expect(partyCreation.drag).toBeNull();
      expect(partyCreation.popupOverlay).toBeNull();
      expect(partyCreation.saveErrText).toBeNull();
      expect(partyCreation.isReady).toBe(true);
      expect(partyCreation.poolCards).toHaveLength(firstPoolCount);
      expect(partyCreation.poolCards).toHaveLength(players.length);
      expect(partyCreation.workingMembers).toEqual(players);
      // Drag handlers must not double-register after re-entry.
      partyCreation.input.emit("dragstart", { x: 100, y: 100 }, {});
      expect(partyCreation.drag).toBeNull();
    });
  });

  describe("storage failure fallback", () => {
    it("falls back to full roster and still becomes ready when getItem throws", async () => {
      const partyCreation = new PartyCreation();
      (localStorage.getItem as ReturnType<typeof vi.fn>).mockImplementation(
        () => {
          throw new Error("SecurityError");
        },
      );

      await partyCreation.create();

      expect(partyCreation.isReady).toBe(true);
      expect(partyCreation.workingMembers).toEqual(players);
      expect(partyCreation.poolCards).toHaveLength(players.length);
    });
  });

  describe("drag-and-drop", () => {
    it("stores drag state on dragstart for available actor", () => {
      (scene as any).workingMembers = [players[0]];
      (scene as any).rebuildLanesAndPool();

      const mageCard = scene.poolCards.find(
        (poolCard) => poolCard.actor.name === "Mage",
      )!.card;
      scene.input.emit("dragstart", { x: 100, y: 100 }, mageCard);

      expect(scene.drag).not.toBeNull();
      expect(scene.drag!.actor.name).toBe("Mage");
    });

    it("refuses drag for already-placed actor", () => {
      (scene as any).workingMembers = [...players];
      (scene as any).rebuildLanesAndPool();

      const fighterCard = scene.poolCards.find(
        (poolCard) => poolCard.actor.name === "Fighter",
      )!.card;
      scene.input.emit("dragstart", { x: 100, y: 100 }, fighterCard);

      expect(scene.drag).toBeNull();
    });

    it("adds actor to workingMembers when dropped on a lane", () => {
      (scene as any).workingMembers = [];
      (scene as any).rebuildLanesAndPool();

      const fighterCard = scene.poolCards.find(
        (poolCard) => poolCard.actor.name === "Fighter",
      )!.card;
      scene.input.emit("dragstart", { x: 100, y: 100 }, fighterCard);

      const sceneCx = scene.cameras.main.centerX;
      const laneSpan =
        (CONSTS.NUM_LANES - 1) * CONSTS.LANE_OFFSET + CONSTS.PROGRESS_BAR_W;
      const laneLeft = sceneCx - laneSpan / 2;
      const dropX =
        laneLeft + 2 * CONSTS.LANE_OFFSET + CONSTS.PROGRESS_BAR_W / 2;
      const dropY = CONSTS.LANE_FIRST_CARD_Y + 40 + 10;
      scene.input.emit("dragend", { x: dropX, y: dropY });

      expect(scene.workingMembers).toHaveLength(1);
      expect(scene.workingMembers[0].name).toBe("Fighter");
      expect(scene.workingMembers[0].position).toBe(
        CONSTS.ActorPosition.FRONTLINE,
      );
    });

    it("does not add actor when dropped outside lanes", () => {
      (scene as any).workingMembers = [];
      (scene as any).rebuildLanesAndPool();

      const fighterCard = scene.poolCards.find(
        (poolCard) => poolCard.actor.name === "Fighter",
      )!.card;
      scene.input.emit("dragstart", { x: 100, y: 100 }, fighterCard);

      scene.input.emit("dragend", { x: 0, y: 0 });

      expect(scene.workingMembers).toHaveLength(0);
      expect(scene.drag).toBeNull();
    });

    it("updates positions of all pool card sub-objects during drag", async () => {
      const partyCreation = new PartyCreation();
      await partyCreation.create();
      (partyCreation as any).workingMembers = [];
      (partyCreation as any).rebuildLanesAndPool();

      const fighterCard = partyCreation.poolCards.find(
        (poolCard) => poolCard.actor.name === "Fighter",
      )!;
      const objects = fighterCard.objects as any[];

      (partyCreation as any).onDrag(null, fighterCard.card, 200, 150);

      for (const obj of objects) {
        expect(obj.x).toBe(200);
        expect(obj.y).toBe(150);
      }
    });

    it("does nothing when drag event fires for non-pool object", async () => {
      const partyCreation = new PartyCreation();
      await partyCreation.create();
      expect(() =>
        (partyCreation as any).onDrag(null, {} as any, 100, 100),
      ).not.toThrow();
    });
  });

  describe("drop position detection", () => {
    it("detects flank zone below the lane grid", async () => {
      const partyCreation = new PartyCreation();
      await partyCreation.create();
      (partyCreation as any).workingMembers = [
        { name: "Fighter", position: CONSTS.ActorPosition.FRONTLINE },
      ];

      const geo = (partyCreation as any).laneGeometry;
      const maxLane = 1;
      const laneAreaBot =
        geo.startY +
        maxLane * CONSTS.LANE_CARD_GAP +
        CONSTS.CARD_HEIGHT +
        CONSTS.DROP_HIT_PADDING;
      const flankY = laneAreaBot + 10;
      const result = (partyCreation as any).pickDropPos(
        geo.laneLeft + 50,
        flankY,
      );

      expect(result).toBe(CONSTS.ActorPosition.FLANK);
    });

    it("snaps to nearest lane when dropped between lanes", async () => {
      const partyCreation = new PartyCreation();
      await partyCreation.create();

      const geo = (partyCreation as any).laneGeometry;
      const pointerX = geo.laneLeft + CONSTS.PROGRESS_BAR_W + 5;
      const pointerY = geo.headerY + 10;
      const result = (partyCreation as any).pickDropPos(pointerX, pointerY);

      expect(result).toBe(CONSTS.PRIMARY_LANES[0]);
    });
  });

  describe("lane picker popup", () => {
    it("shows popup when pool card is clicked (no drag movement)", async () => {
      const partyCreation = new PartyCreation();
      const textSpy = vi.spyOn(partyCreation.add, "text");
      await partyCreation.create();
      (partyCreation as any).workingMembers = [];
      (partyCreation as any).rebuildLanesAndPool();

      const fighterCard = partyCreation.poolCards.find(
        (poolCard) => poolCard.actor.name === "Fighter",
      )!.card;
      partyCreation.input.emit("dragstart", { x: 100, y: 100 }, fighterCard);
      partyCreation.input.emit("dragend", { x: 100, y: 100 });

      expect(partyCreation.popup).not.toBeNull();

      // Verify "Select Lane" title is rendered
      const titleArgs = textSpy.mock.calls.find(
        (call: unknown[]) => call[2] === "Select Lane",
      );
      expect(titleArgs).toBeTruthy();
    });

    it("selecting a lane from picker places the actor", async () => {
      const partyCreation = new PartyCreation();
      await partyCreation.create();
      (partyCreation as any).workingMembers = [];
      (partyCreation as any).rebuildLanesAndPool();

      const fighterCard = partyCreation.poolCards.find(
        (poolCard) => poolCard.actor.name === "Fighter",
      )!.card;
      partyCreation.input.emit("dragstart", { x: 100, y: 100 }, fighterCard);
      partyCreation.input.emit("dragend", { x: 100, y: 100 });

      expect(partyCreation.popup).not.toBeNull();
      (partyCreation as any).pickLane(
        { name: "Fighter" },
        CONSTS.ActorPosition.BACKLINE,
      );

      const placed = partyCreation.workingMembers.find(
        (mem: { name: string; position?: string }) => mem.name === "Fighter",
      )!;
      expect(placed).toBeTruthy();
      expect(placed.position).toBe(CONSTS.ActorPosition.BACKLINE);
      expect(partyCreation.popup).toBeNull();
    });

    it("close X destroys the picker", async () => {
      const partyCreation = new PartyCreation();
      await partyCreation.create();
      (partyCreation as any).workingMembers = [];
      (partyCreation as any).rebuildLanesAndPool();

      const fighterCard = partyCreation.poolCards.find(
        (poolCard) => poolCard.actor.name === "Fighter",
      )!.card;
      partyCreation.input.emit("dragstart", { x: 100, y: 100 }, fighterCard);
      partyCreation.input.emit("dragend", { x: 100, y: 100 });

      expect(partyCreation.popup).not.toBeNull();

      (partyCreation as any).destroyPopup();

      expect(partyCreation.popup).toBeNull();
    });

    it("lane options have hover effect handlers", async () => {
      const partyCreation = new PartyCreation();
      const textSpy = vi.spyOn(partyCreation.add, "text");
      await partyCreation.create();
      (partyCreation as any).showLanePicker({ name: "Fighter", position: "" });

      // Lane headers also render "FRONTLINE" — take the last match (picker option).
      const frontlineCalls = textSpy.mock.calls.filter(
        (call: unknown[]) => call[2] === CONSTS.ActorPosition.FRONTLINE,
      );
      expect(frontlineCalls.length).toBeGreaterThan(0);
      const frontlineCall = frontlineCalls[frontlineCalls.length - 1];
      const opt =
        textSpy.mock.results[textSpy.mock.calls.indexOf(frontlineCall!)].value;

      const over = opt.on.mock.calls.find(
        (call: string[]) => call[0] === "pointerover",
      );
      expect(over).toBeTruthy();
      over![1]();
      expect(opt.setColor).toHaveBeenCalledWith(CONSTS.LANE_HEADER_COLOR);

      const out = opt.on.mock.calls.find(
        (call: string[]) => call[0] === "pointerout",
      );
      expect(out).toBeTruthy();
      out![1]();
      expect(opt.setColor).toHaveBeenCalledWith(CONSTS.HELP_COLOR);
    });
  });

  describe("remove from team", () => {
    it("removes actor from workingMembers when lane card is clicked", () => {
      const initialLen = scene.workingMembers.length;
      (scene as any).removeFromTeam("Fighter");

      expect(scene.workingMembers.length).toBe(initialLen - 1);
      expect(scene.workingMembers.find((i) => i.name === "Fighter")).toBe(
        undefined,
      );
    });

    it("does nothing when removing non-existent member", () => {
      const initialLen = scene.workingMembers.length;
      (scene as any).removeFromTeam("NonExistent");
      expect(scene.workingMembers.length).toBe(initialLen);
    });
  });

  describe("save team button", () => {
    it("renders a 'Save Team' button", () => {
      expect(scene.add.text).toHaveBeenCalledWith(
        expect.any(Number),
        expect.any(Number),
        "Save Team",
        expect.any(Object),
      );
    });

    it("has a clickable background with pointerdown handler", () => {
      const rectCalls = (
        scene.add.rectangle as unknown as ReturnType<typeof vi.fn>
      ).mock.results as { value: Record<string, ReturnType<typeof vi.fn>> }[];
      const interactiveRects = rectCalls.filter((i) =>
        i.value.setInteractive?.mock.calls.some(
          (call: unknown[]) =>
            typeof call[0] === "object" &&
            (call[0] as Record<string, boolean>).useHandCursor === true,
        ),
      );
      expect(interactiveRects.length).toBeGreaterThanOrEqual(2);
    });

    it("saves team to localStorage via handleSaveTeam", async () => {
      const inputEl = { node: { value: "My Team" } };
      (scene as any).workingMembers = [
        {
          name: "Fighter",
          position: "FRONTLINE",
          speed: 30,
          health: 120,
          stamina: 80,
          energy: 50,
        },
      ];
      await (scene as any).handleSaveTeam(inputEl);

      const calls = (localStorage.setItem as ReturnType<typeof vi.fn>).mock
        .calls;
      const last = calls[calls.length - 1];
      const saved = JSON.parse(last[1]);
      const team = saved.find((i: PlayerTeam) => i.name === "My Team");
      expect(team).toBeTruthy();
      expect(team.members).toEqual([
        { actorClassId: "Fighter", position: "FRONTLINE" },
      ]);
    });

    it("does not save when team name is empty", async () => {
      const inputEl = { node: { value: "  " } };
      (scene as any).workingMembers = [
        { name: "Fighter", position: "FRONTLINE" },
      ];
      const setItemBefore = (localStorage.setItem as ReturnType<typeof vi.fn>)
        .mock.calls.length;
      await (scene as any).handleSaveTeam(inputEl);
      const setItemAfter = (localStorage.setItem as ReturnType<typeof vi.fn>)
        .mock.calls.length;

      expect(setItemAfter).toBe(setItemBefore);
    });

    it("shows error text when name is too short", async () => {
      const partyCreation = new PartyCreation();
      partyCreation.create();
      await new Promise((resolve) => setTimeout(resolve, 0));

      (partyCreation as any).showSavePopup();

      await (partyCreation as any).handleSaveTeam({ node: { value: "A" } });

      expect((partyCreation as any).saveErrText.setText).toHaveBeenCalledWith(
        `Name must be at least ${CONSTS.MIN_TEAM_NAME_LENGTH} characters.`,
      );
    });

    it("rejects duplicate team name with error text", async () => {
      (localStorage.getItem as ReturnType<typeof vi.fn>).mockReturnValue(
        JSON.stringify([
          {
            id: "dup",
            name: "My Team",
            members: [],
            createdAt: 1,
            lastModified: 1,
          },
        ]),
      );

      const partyCreation = new PartyCreation();
      partyCreation.create();
      await new Promise((resolve) => setTimeout(resolve, 0));

      (partyCreation as any).showSavePopup();

      await (partyCreation as any).handleSaveTeam({
        node: { value: "My Team" },
      });

      expect((partyCreation as any).saveErrText.setText).toHaveBeenCalledWith(
        "A team with name 'My Team' already exists.",
      );
    });

    it("shows teamService validation errors in popup", async () => {
      const partyCreation = new PartyCreation();
      partyCreation.create();
      await new Promise((resolve) => setTimeout(resolve, 0));
      (partyCreation as any).workingMembers = [];

      (partyCreation as any).showSavePopup();
      expect((partyCreation as any).saveErrText).not.toBeNull();

      await (partyCreation as any).handleSaveTeam({
        node: { value: "Default" },
      });

      expect((partyCreation as any).saveErrText.setText).toHaveBeenCalled();
    });

    it("applies hover effects on the save button", () => {
      const partyCreation = new PartyCreation();
      partyCreation.create();
      (partyCreation as any).showSavePopup();

      const popup = partyCreation.popup as any[];
      const saveBg = popup[5];
      const saveLabel = popup[6];

      const over = saveBg.on.mock.calls.find(
        (call: string[]) => call[0] === "pointerover",
      );
      over![1]();
      expect(saveBg.setFillStyle).toHaveBeenCalledWith(CONSTS.BTN_HOVER_FILL);
      expect(saveLabel.setColor).toHaveBeenCalledWith(CONSTS.BTN_HOVER_TEXT);

      const out = saveBg.on.mock.calls.find(
        (call: string[]) => call[0] === "pointerout",
      );
      out![1]();
      expect(saveBg.setFillStyle).toHaveBeenCalledWith(CONSTS.BTN_FILL);
      expect(saveLabel.setColor).toHaveBeenCalledWith(CONSTS.MENU_TEXT_COLOR);
    });
  });

  describe("team validation rules", () => {
    async function makeScene(members: { name: string; position: string }[]) {
      const scn = new PartyCreation();
      await scn.create();
      (scn as any).workingMembers = members;
      return scn;
    }

    it("passes for the default full team", () => {
      const errs = (scene as any).validateTeamRules();
      expect(errs).toEqual([]);
    });

    it("passes with exactly 3 characters in one lane", async () => {
      const scn = await makeScene([
        { name: "A", position: "FRONTLINE" },
        { name: "B", position: "FRONTLINE" },
        { name: "C", position: "FRONTLINE" },
        { name: "D", position: "BACKLINE" },
      ]);
      const errs = (scn as any).validateTeamRules();
      expect(errs).toEqual([]);
    });

    it("rejects a lane with 4 characters", async () => {
      const scn = await makeScene([
        { name: "A", position: "FRONTLINE" },
        { name: "B", position: "FRONTLINE" },
        { name: "C", position: "FRONTLINE" },
        { name: "D", position: "FRONTLINE" },
        { name: "E", position: "BACKLINE" },
      ]);
      const errs = (scn as any).validateTeamRules();
      expect(errs).toContain(
        "Maximum of 3 characters per lane - FRONTLINE has 4.",
      );
    });

    it("rejects fewer than 2 non-empty lanes (0 lanes)", async () => {
      const scn = await makeScene([]);
      const errs = (scn as any).validateTeamRules();
      expect(errs).toContain(
        "At least 2 primary lanes must have characters assigned.",
      );
    });

    it("rejects fewer than 2 non-empty lanes (1 lane)", async () => {
      const scn = await makeScene([{ name: "A", position: "FRONTLINE" }]);
      const errs = (scn as any).validateTeamRules();
      expect(errs).toContain(
        "At least 2 primary lanes must have characters assigned.",
      );
    });

    it("rejects more than 2 flank characters", async () => {
      const scn = await makeScene([
        { name: "A", position: "FLANK" },
        { name: "B", position: "FLANK" },
        { name: "C", position: "FLANK" },
        { name: "D", position: "FRONTLINE" },
        { name: "E", position: "BACKLINE" },
      ]);
      const errs = (scn as any).validateTeamRules();
      expect(errs).toContain(
        "Maximum of 2 characters in the Flank lane (has 3).",
      );
    });

    // Flank contract: 0 ≤ flankCount ≤ MAX_FLANK_ACTORS (2) is valid.
    it("allows 0 flank characters", async () => {
      const scn = await makeScene([
        { name: "A", position: "FRONTLINE" },
        { name: "B", position: "FRONTLINE" },
        { name: "C", position: "BACKLINE" },
      ]);
      const errs = (scn as any).validateTeamRules();
      expect(errs).toEqual([]);
    });

    it("allows exactly 1 flank character", async () => {
      const scn = await makeScene([
        { name: "A", position: "FLANK" },
        { name: "B", position: "FRONTLINE" },
        { name: "C", position: "BACKLINE" },
      ]);
      const errs = (scn as any).validateTeamRules();
      expect(errs).toEqual([]);
    });

    it("allows exactly 2 flank characters", async () => {
      const scn = await makeScene([
        { name: "A", position: "FLANK" },
        { name: "B", position: "FLANK" },
        { name: "C", position: "FRONTLINE" },
        { name: "D", position: "BACKLINE" },
      ]);
      const errs = (scn as any).validateTeamRules();
      expect(errs).toEqual([]);
    });

    it("rejects flank without a non-empty lane", async () => {
      const scn = await makeScene([{ name: "A", position: "FLANK" }]);
      const errs = (scn as any).validateTeamRules();
      expect(errs).toContain(
        "When there is a character in the Flank lane, at least 1 other primary lane must have at least 1 character.",
      );
    });

    it("rejects flank when a lane has 3+ characters", async () => {
      const scn = await makeScene([
        { name: "A", position: "FLANK" },
        { name: "B", position: "FRONTLINE" },
        { name: "C", position: "FRONTLINE" },
        { name: "D", position: "FRONTLINE" },
        { name: "E", position: "BACKLINE" },
      ]);
      const errs = (scn as any).validateTeamRules();
      expect(errs.some((msg: string) => /flank.*fewer than 3/i.test(msg))).toBe(
        true,
      );
    });
  });

  describe("Start Game enforces validation", () => {
    it("shows alert popup and does not transition when team is invalid", async () => {
      const partyCreation = new PartyCreation();
      const rect = await startBtn(partyCreation);
      partyCreation.workingMembers = [];
      const pointerdown = rect.on.mock.calls.find(
        (call: string[]) => call[0] === "pointerdown",
      );
      await pointerdown![1]();
      expect(partyCreation.popup).not.toBeNull();
      expect(partyCreation.scene.start).not.toHaveBeenCalled();
    });
  });

  describe("Help popup", () => {
    it("shows and hides the help popup with rules text", () => {
      const partyCreation = new PartyCreation();
      const rectSpy = vi.spyOn(partyCreation.add, "rectangle");
      const textSpy = vi.spyOn(partyCreation.add, "text");
      partyCreation.create();

      (partyCreation as any).showHelpPopup();

      // Popup background rectangle
      expect(rectSpy).toHaveBeenCalledWith(
        expect.any(Number),
        expect.any(Number),
        CONSTS.HELP_POPUP_W,
        CONSTS.HELP_POPUP_H,
        CONSTS.POPUP_BG,
      );

      // Title text
      expect(textSpy).toHaveBeenCalledWith(
        expect.any(Number),
        expect.any(Number),
        "Party Creation Rules",
        expect.any(Object),
      );

      // Close button
      expect(textSpy).toHaveBeenCalledWith(
        expect.any(Number),
        expect.any(Number),
        "X",
        expect.objectContaining({ color: CONSTS.POPUP_CLOSE_COLOR }),
      );

      // Rules body text
      const rulesText = (partyCreation as any).rulesText;
      expect(textSpy).toHaveBeenCalledWith(
        expect.any(Number),
        expect.any(Number),
        rulesText,
        expect.any(Object),
      );

      expect((partyCreation as any).popup).not.toBeNull();

      (partyCreation as any).destroyPopup();

      expect((partyCreation as any).popup).toBeNull();
    });
  });

  describe("Save Team enforces validation", () => {
    it("shows save popup when team is valid", () => {
      const partyCreation = new PartyCreation();
      const domSpy = vi.spyOn(partyCreation.add, "dom");
      partyCreation.create();
      (partyCreation as any).workingMembers = [
        { name: "A", position: "FRONTLINE" },
        { name: "B", position: "BACKLINE" },
      ];

      (partyCreation as any).showSavePopup();

      expect(domSpy).toHaveBeenCalledWith(
        expect.any(Number),
        expect.any(Number),
        "input",
        expect.objectContaining({ type: "text" }),
      );
    });
  });

  describe("popup overlay", () => {
    it("has no overlay by default", () => {
      expect(scene.popupOverlay).toBeNull();
    });

    it("creates overlay when help popup opens", () => {
      (scene as any).showHelpPopup();
      expect(scene.popupOverlay).not.toBeNull();
      expect(scene.popupOverlay!.setInteractive).toHaveBeenCalled();
    });

    it("creates overlay when lane picker opens", () => {
      (scene as any).showLanePicker({ name: "Fighter", position: "" });
      expect(scene.popupOverlay).not.toBeNull();
    });

    it("creates overlay when load popup opens", () => {
      (scene as any).showLoadPopup();
      expect(scene.popupOverlay).not.toBeNull();
    });

    it("destroys overlay when help popup is closed", () => {
      (scene as any).showHelpPopup();
      expect(scene.popupOverlay).not.toBeNull();
      (scene as any).destroyPopup();
      expect(scene.popupOverlay).toBeNull();
    });

    it("destroys overlay when lane picker is closed", () => {
      (scene as any).showLanePicker({ name: "Fighter", position: "" });
      expect(scene.popupOverlay).not.toBeNull();
      (scene as any).destroyPopup();
      expect(scene.popupOverlay).toBeNull();
    });

    it("destroys overlay when load popup is closed", () => {
      (scene as any).showLoadPopup();
      expect(scene.popupOverlay).not.toBeNull();
      (scene as any).destroyPopup();
      expect(scene.popupOverlay).toBeNull();
    });

    it("creates overlay when save popup opens", () => {
      (scene as any).showSavePopup();
      expect(scene.popupOverlay).not.toBeNull();
    });

    it("destroys overlay when save popup is closed", () => {
      (scene as any).showSavePopup();
      expect(scene.popupOverlay).not.toBeNull();
      (scene as any).destroyPopup();
      expect(scene.popupOverlay).toBeNull();
    });

    it("covers the full scene at correct depth", () => {
      (scene as any).showHelpPopup();
      const rect = scene.popupOverlay!;
      expect(rect.setDepth).toHaveBeenCalledWith(CONSTS.POPUP_DEPTH - 1);
    });
  });
});

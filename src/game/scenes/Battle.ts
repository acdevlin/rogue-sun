import { Scene, GameObjects } from "phaser";
import { ActionActor } from "../systems/ActionActor";
import { TimelineSystem } from "../systems/TimelineSystem";
import * as CONSTS from "../../constants";
import { TEXT_RESOLUTION } from "../../constants";
import { ActorData } from "../data/ActorData";
import { PlayerActorData } from "../data/PlayerActorData";
import { EnemyActorData } from "../data/EnemyActorData";
import { players as defaultPlayers } from "../data/playerActorClasses";
import { enemies as defaultEnemies } from "../data/enemyActorClasses";
import { createLaneBlock, createActorCard } from "../utils/UiElements";
import { createBattleActionBar } from "../utils/ActionBar";

interface ActorUI {
  actor: ActionActor;
  card: GameObjects.Rectangle;
  fill: GameObjects.Rectangle;
  bg: GameObjects.Rectangle;
  highlight: GameObjects.Rectangle;
  label: GameObjects.Text;
  healthTxt: GameObjects.Text;
  staminaTxt: GameObjects.Text;
  energyTxt: GameObjects.Text;
}

/**
 * The main battle scene, showing individual actors (both enemies and allies) taking
 * turns based on their speed and readiness threshold.
 */
export class Battle extends Scene {
  timeline!: TimelineSystem;
  actorsUi: ActorUI[] = [];
  currentlyActingHeader!: GameObjects.Text;
  currentlyActingBg!: GameObjects.Rectangle;
  actingActor: ActionActor | null = null;
  // Tooltip elements (background + text) shown when hovering UI sprites, or null.
  tooltip: GameObjects.GameObject[] | null = null;

  players = defaultPlayers;
  enemies = defaultEnemies;

  /**
   * Default constructor.
   */
  constructor() {
    super("Battle");
  }

  /**
   * Initializes all game objects, including timeline system and UI elements.
   *
   * @param overrides - Optional player/enemy data passed from the PartyCreation scene
   *   (e.g. a custom party composition). Falls back to the default roster.
   */
  create(overrides?: {
    players?: PlayerActorData[];
    enemies?: EnemyActorData[];
  }) {
    this.actorsUi = [];
    this.actingActor = null;
    this.timeline = new TimelineSystem();
    this.players = overrides?.players ?? defaultPlayers;
    this.enemies = overrides?.enemies ?? defaultEnemies;
    const { width } = this.cameras.main;
    this.createActingHeader(width / 2);

    const pCounts: Record<string, number> = {};
    const eCounts: Record<string, number> = {};
    const flankActors: { actor: ActionActor; isPlayer: boolean }[] = [];

    this.deploySide(
      this.players,
      CONSTS.ActorController.PLAYER,
      pCounts,
      flankActors,
    );
    this.deploySide(
      this.enemies,
      CONSTS.ActorController.ENEMY,
      eCounts,
      flankActors,
    );

    const playerMaxLane = Math.max(...Object.values(pCounts), 0);
    const enemyMaxLane = Math.max(...Object.values(eCounts), 0);
    let playerFlankIdx = 0;
    let enemyFlankIdx = 0;

    // Position flank actors in a horizontal row across primary lane columns,
    // starting from FRONTLINE inward. All flank cards sit below the last
    // non-flank card with a FLANK_OFFSET gap.
    for (const { actor, isPlayer } of flankActors) {
      const idx = isPlayer ? playerFlankIdx++ : enemyFlankIdx++;
      const maxLane = isPlayer ? playerMaxLane : enemyMaxLane;
      const lidx = Math.max(0, CONSTS.NUM_LANES - 1 - idx);
      const x = isPlayer
        ? CONSTS.LANE_INSET + lidx * CONSTS.LANE_OFFSET
        : width -
          CONSTS.LANE_INSET -
          CONSTS.PROGRESS_BAR_W -
          lidx * CONSTS.LANE_OFFSET;
      const y =
        CONSTS.LANE_FIRST_CARD_Y +
        maxLane * CONSTS.LANE_CARD_GAP +
        CONSTS.FLANK_OFFSET;
      this.createActorUIElement(
        actor,
        x,
        y,
        CONSTS.PROGRESS_BAR_W,
        CONSTS.PROGRESS_FILL,
      );
    }

    const pLaneSpan =
      (CONSTS.NUM_LANES - 1) * CONSTS.LANE_OFFSET + CONSTS.PROGRESS_BAR_W;
    createLaneBlock({
      scene: this,
      laneLeft: CONSTS.LANE_INSET,
      cardW: CONSTS.PROGRESS_BAR_W,
      gap: CONSTS.LANE_CARD_GAP,
      maxLane: playerMaxLane,
      flankIdx: playerFlankIdx,
      headerY: CONSTS.LANE_HEADER_Y,
      startY: CONSTS.LANE_FIRST_CARD_Y,
      controller: CONSTS.ActorController.PLAYER,
    });
    createLaneBlock({
      scene: this,
      laneLeft: width - CONSTS.LANE_INSET - pLaneSpan,
      cardW: CONSTS.PROGRESS_BAR_W,
      gap: CONSTS.LANE_CARD_GAP,
      maxLane: enemyMaxLane,
      flankIdx: enemyFlankIdx,
      headerY: CONSTS.LANE_HEADER_Y,
      startY: CONSTS.LANE_FIRST_CARD_Y,
      controller: CONSTS.ActorController.ENEMY,
    });

    // Align centered actionbar icons near the bottom of the screen
    const y = this.cameras.main.height - CONSTS.BTN_BOTTOM_OFFSET;
    const centerX = width / 2;
    createBattleActionBar({
      scene: this,
      cx: centerX,
      y,
      showTooltip: (text, tooltipCx, topY) =>
        this.showTooltip(text, tooltipCx, topY),
      hideTooltip: () => this.hideTooltip(),
      onRetreat: () => this.retreatActingActor(),
    });
  }

  /**
   * Creates an ActionActor from raw data and registers it on the timeline.
   *
   * @param data Raw player/enemy data.
   * @param controller PLAYER or ENEMY controller value.
   * @returns The newly created ActionActor.
   */
  private createActor(data: ActorData, controller: string): ActionActor {
    const actor = new ActionActor({
      controller,
      name: data.name,
      alias: data.alias,
      speed: data.speed,
      health: data.health,
      stamina: data.stamina,
      energy: data.energy,
      position: data.position,
    });
    this.timeline.addActor(actor);
    return actor;
  }

  /**
   * Places a non-flank actor card in the correct lane column (BACKLINE/MIDLINE/FRONTLINE)
   * and stacks it vertically based on how many cards are already in that lane.
   *
   * @param data Raw actor data (position determines lane).
   * @param actor The ActionActor to create UI for.
   * @param laneCounts Running count of cards per lane on this side.
   * @param isEnemy True if this is an enemy (right-to-left mirroring).
   */
  private positionNonFlank(
    data: ActorData,
    actor: ActionActor,
    laneCounts: Record<string, number>,
    isEnemy: boolean,
  ) {
    const width = this.cameras.main.width;
    const laneIdx = CONSTS.PRIMARY_LANES.indexOf(data.position);
    const x = isEnemy
      ? width -
        CONSTS.LANE_INSET -
        CONSTS.PROGRESS_BAR_W -
        laneIdx * CONSTS.LANE_OFFSET
      : CONSTS.LANE_INSET + laneIdx * CONSTS.LANE_OFFSET;
    const y =
      CONSTS.LANE_FIRST_CARD_Y +
      (laneCounts[data.position] ?? 0) * CONSTS.LANE_CARD_GAP;
    laneCounts[data.position] = (laneCounts[data.position] ?? 0) + 1;
    this.createActorUIElement(
      actor,
      x,
      y,
      CONSTS.PROGRESS_BAR_W,
      CONSTS.PROGRESS_FILL,
    );
  }

  /**
   * Processes all actors for one side (player or enemy): creates each actor,
   * positions non-flank ones immediately, and queues flank actors for later.
   *
   * @param data Array of raw actor data for this side.
   * @param controller PLAYER or ENEMY controller value.
   * @param laneCounts Running count of cards per lane on this side.
   * @param flankActors Accumulator array for flank actors (positioned later).
   */
  private deploySide(
    data: ActorData[],
    controller: string,
    laneCounts: Record<string, number>,
    flankActors: { actor: ActionActor; isPlayer: boolean }[],
  ) {
    const isPlayer = controller === CONSTS.ActorController.PLAYER;
    for (const entry of data) {
      const actor = this.createActor(entry, controller);
      if (entry.position === CONSTS.ActorPosition.FLANK) {
        flankActors.push({ actor, isPlayer });
      } else {
        this.positionNonFlank(entry, actor, laneCounts, !isPlayer);
      }
    }
  }

  /**
   * Creates the "currently acting" header text and background rectangle.
   *
   * @param centerX Horizontal center of the scene in pixels.
   */
  private createActingHeader(centerX: number) {
    this.currentlyActingHeader = this.add
      .text(centerX, CONSTS.ACTING_HEADER_Y, "", {
        fontFamily: CONSTS.UI_FONT_FAMILY,
        fontSize: CONSTS.ACTING_HEADER_FONT,
        color: CONSTS.ACTING_HEADER_TEXT_COLOR,
        stroke: CONSTS.ACTING_HEADER_STROKE_COLOR,
        strokeThickness: CONSTS.ACTING_HEADER_STROKE,
        align: "center",
        resolution: TEXT_RESOLUTION,
      })
      .setOrigin(0.5);
    this.currentlyActingBg = this.add
      .rectangle(centerX, CONSTS.ACTING_HEADER_Y, 0, 0, CONSTS.ACTING_HEADER_BG)
      .setOrigin(0.5)
      .setDepth(-1)
      .setVisible(false);
  }

  /**
   * Creates UI elements for an actor.
   *
   * @param actor The ActionActor to create UI for.
   * @param x The x-coordinate of the top-left corner of the UI card.
   * @param y The y-coordinate of the top-left corner of the UI card.
   * @param width The width of the UI card.
   * @param color The color of the progress bar fill.
   */
  createActorUIElement(
    actor: ActionActor,
    x: number,
    y: number,
    width: number,
    color: number,
  ) {
    // Use shared card creation (card rect, progress bar, label, stats)
    const cardUi = createActorCard({
      scene: this,
      x,
      y,
      w: width,
      name: actor.name,
      alias: actor.alias,
      health: actor.health,
      stamina: actor.stamina,
      energy: actor.energy,
      fillColor: color,
    });

    // Battle-only highlight border for the acting actor
    const highlight = this.add
      .rectangle(
        x + width / 2,
        y + CONSTS.CARD_Y_OFFSET,
        width + CONSTS.CARD_EXTRA_W + CONSTS.HIGHLIGHT_EXTRA,
        CONSTS.CARD_HEIGHT + CONSTS.HIGHLIGHT_EXTRA,
      )
      .setStrokeStyle(CONSTS.HIGHLIGHT_STROKE_W, CONSTS.HIGHLIGHT_COLOR)
      .setOrigin(0.5)
      .setDepth(CONSTS.HIGHLIGHT_DEPTH)
      .setVisible(false);

    this.actorsUi.push({
      actor,
      card: cardUi.card,
      fill: cardUi.fill,
      bg: cardUi.progressBg,
      highlight,
      label: cardUi.label,
      healthTxt: cardUi.healthTxt,
      staminaTxt: cardUi.staminaTxt,
      energyTxt: cardUi.energyTxt,
    });
  }

  /**
   * Overrides the default update loop to handle timeline progression and actor turns.
   *
   * @param _t Unused parameter for current time, required by Phaser's update signature.
   * @param deltaMs Delta time in milliseconds since the last update, used to advance the timeline.
   */
  update(_t: number, deltaMs: number) {
    if (this.actingActor) {
      this.syncUI();
      return;
    }

    const next = this.timeline.step();
    if (next) {
      this.startActorTurn(next);
      return;
    }

    this.advanceTimelineAndHandleReadyQueue(deltaMs);
  }

  /**
   * Starts an actor's turn by setting up the UI and scheduling when their action completes.
   *
   * @param actor The actor whose turn is starting.
   */
  private startActorTurn(actor: ActionActor) {
    this.actingActor = actor;
    const text = `${actor.alias ?? actor.name}'s turn!`;
    this.currentlyActingHeader
      .setText(text)
      .setStroke(
        actor.controller === CONSTS.ActorController.PLAYER
          ? CONSTS.PLAYER_ACTING_STROKE
          : CONSTS.ENEMY_ACTING_STROKE,
        CONSTS.ACTING_HEADER_STROKE,
      );
    const headerWidth = this.currentlyActingHeader.width;
    this.currentlyActingBg
      .setSize(
        headerWidth + CONSTS.ACTING_HEADER_BG_PAD_X,
        this.currentlyActingHeader.height + CONSTS.ACTING_HEADER_BG_PAD_Y,
      )
      .setVisible(true);
    this.syncUI();
    this.time.delayedCall(CONSTS.TURN_DELAY, () => this.completeAction(actor));
  }

  /**
   * Advances the timeline and handles ready queue updates.
   *
   * @param deltaMs The delta time in milliseconds to advance the timeline.
   */
  private advanceTimelineAndHandleReadyQueue(deltaMs: number) {
    const snapshot = new Map<ActionActor, number>();
    for (const actor of this.timeline.actors) {
      snapshot.set(actor, actor.progress);
    }

    const lenBefore = this.timeline.readyQueue.length;

    this.timeline.update(deltaMs / CONSTS.MS_TO_S);

    const lenAfter = this.timeline.readyQueue.length;

    if (lenAfter > lenBefore) {
      for (const actor of this.timeline.actors) {
        if (!this.timeline.readyQueue.includes(actor) && !actor.isReady()) {
          actor.setProgress(snapshot.get(actor)!);
        }
      }
    }

    this.syncUI();
  }

  /**
   * Updates UI elements for all actors at the current timeline state.
   */
  private syncUI() {
    for (const actorUi of this.actorsUi) {
      const actor = actorUi.actor;
      actorUi.fill.width =
        (actor.progress / actor.readyThreshold) *
        (actorUi.bg.width - CONSTS.FILL_INSET * 2);

      actorUi.healthTxt.setText(`HP ${actor.health}/${actor.healthMax}`);
      actorUi.staminaTxt.setText(`SP ${actor.stamina}/${actor.staminaMax}`);
      actorUi.energyTxt.setText(`EP ${actor.energy}/${actor.energyMax}`);

      const acting = actorUi.actor === this.actingActor;
      const ready = actorUi.actor.isReady();

      // Decorate actor's class with ready/acting status. Also display alias for player characters.
      const actorNameSuffix = acting ? " [ACTING]" : ready ? " [READY]" : "";
      const actorNameBase = actorUi.actor.alias
        ? `${actorUi.actor.alias}\n${actorUi.actor.name}`
        : actorUi.actor.name;
      const actorName = `${actorNameBase}${actorNameSuffix}`;
      actorUi.label.setText(actorName);
      actorUi.label.setColor(
        acting || ready ? CONSTS.LABEL_COLOR_ACTIVE : CONSTS.LABEL_COLOR_IDLE,
      );
      actorUi.highlight.setVisible(acting);
    }
  }

  /**
   * Cleanup after an actor's turn is completed.
   *
   * @param actor - The actor whose turn-completion timer fired. Used to ignore
   *   stale completions from a turn that already ended (e.g. via retreat).
   */
  private completeAction(actor?: ActionActor) {
    // Ignore stale completions from a turn that already ended (e.g. via retreat).
    if (!this.actingActor || (actor && this.actingActor !== actor)) return;
    this.actingActor.reset();
    this.actingActor = null;
    this.currentlyActingHeader.setText("");
    this.currentlyActingBg.setVisible(false);
    this.syncUI();
  }

  /**
   * Removes the currently acting player character from combat.
   *
   * Only applies while a player-controlled character is taking its turn;
   * enemy turns and idle time are unaffected. The actor is dropped from
   * the timeline and its UI card is destroyed. If no player-controlled
   * characters remain on the field afterwards, the scene transitions
   * back to PartyCreation.
   */
  private retreatActingActor(): void {
    // Retreat is a player action — only the acting player character may leave.
    const actor = this.actingActor;
    if (!actor || actor.controller !== CONSTS.ActorController.PLAYER) return;

    // Drop the actor from turn order and erase its card from the board.
    this.timeline.removeActor(actor);
    this.removeActorUI(actor);

    // End the turn and clear the acting header.
    this.actingActor = null;
    this.currentlyActingHeader.setText("");
    this.currentlyActingBg.setVisible(false);
    this.syncUI();

    // With no player characters left on the field, the battle is over.
    const playersLeft = this.timeline.actors.some(
      (actorOnField) =>
        actorOnField.controller === CONSTS.ActorController.PLAYER,
    );
    if (!playersLeft) {
      this.scene.start("PartyCreation");
    }
  }

  /**
   * Destroys all Phaser objects backing an actor's UI card and drops
   * its entry from the actorsUi list.
   *
   * @param actor The actor whose UI should be removed.
   */
  private removeActorUI(actor: ActionActor): void {
    const actorUi = this.actorsUi.find((entry) => entry.actor === actor);
    if (!actorUi) return;
    for (const obj of [
      actorUi.card,
      actorUi.fill,
      actorUi.bg,
      actorUi.highlight,
      actorUi.label,
      actorUi.healthTxt,
      actorUi.staminaTxt,
      actorUi.energyTxt,
    ]) {
      obj.destroy();
    }
    this.actorsUi = this.actorsUi.filter((entry) => entry.actor !== actor);
  }

  /**
   * Shows a small tooltip popup above a target point.
   *
   * @param text - The tooltip text to display.
   *
   * @param centerX - Center x-position of the tooltip.
   * @param topY - The top y-position of the anchor object (tooltip appears above).
   */
  private showTooltip(text: string, centerX: number, topY: number): void {
    this.hideTooltip();
    const pad = 8;
    const maxW = 240;
    const body = this.add
      .text(centerX, topY - pad, text, {
        fontFamily: CONSTS.UI_FONT_FAMILY,
        fontSize: "12px",
        color: CONSTS.HELP_COLOR,
        wordWrap: { width: maxW - pad * 2 },
        resolution: TEXT_RESOLUTION,
      })
      .setOrigin(0.5, 1)
      .setDepth(5);
    const tooltipBg = this.add
      .rectangle(
        centerX,
        topY - pad - body.height / 2,
        body.width + pad * 2,
        body.height + pad * 2,
        0x1a1a1a,
      )
      .setStrokeStyle(1, 0x555555)
      .setDepth(4);
    this.tooltip = [tooltipBg, body];
  }

  /**
   * Hides the active tooltip, if any.
   */
  private hideTooltip(): void {
    if (!this.tooltip) return;
    for (const obj of this.tooltip) obj.destroy();
    this.tooltip = null;
  }
}

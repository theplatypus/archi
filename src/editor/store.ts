// What the screen shows, besides the plan itself: view, selection, open panel and current mode.
// The plan changes only through the session, and the store follows it.
import { type Call, type InputOf, type Opening, type FloorSession, type Home, PIECE_KINDS, type Piece, type PieceKind, type PieceSize, type Plan, type Point, Session, type Shape, REASONS, type Step, type Transaction, type WallKind, type Ways, type WindowType, call, calledPiece, computed, findFloor, floorName, floorOf, levelAt, nearestFloor, readProject, roomAround, sameHome, waysOf, writeProject } from "../core";
import { Assistant, type Connection } from "./assistant";
import { carryOn } from "./carry-on";
import { type Marks, NO_MARKS, type News } from "./changes";
import { type Chat, type Conversation, NO_CHAT } from "./chat";
import { type ChosenFile, type Files, type ProjectFile, browserFiles } from "./files";
import { type Drawing, aimWall, continueDrawing, startDrawing, typeLength } from "./drawing";
import { type FloorSetting, type SettingFloor, floorAfter, placesElsewhere, planToFit, typeFloorSetting } from "./floors";
import { type Link, noLink } from "./link";
import { type Choices, type Dragging, type Grip, type Naming, type Refused, type SizeName, type Sizing, type Splitting, type Thickening, aimCut, drag, faceOf, grab, openSize, refusedBy, typeSize, typeThickness } from "./modes";
import { type LevelSetting, type SettingLevel, onlyLevel, ownCeiling, stillLevel, typeLevelSetting } from "./levels";
import { type OpeningChoices, type OpeningGrip, type OpeningKind, type OpeningPart, type OpeningSetting, type OpeningSizing, type Placing, type SettingOpening, type Sliding, type Widening, aimOpening, grabOpening, openOpeningSize, slide, startPlacing, typeOpeningSize, typeSetting, widen } from "./openings";
import { type Furnishing, type MovingPiece, type PieceGrip, type PiecePart, type PieceSetting, type PieceSizing, type SettingPiece, type Stretching, aimPiece, copyOf, dragPiece, grabPiece, openPieceSize, piecesAt, quarterTurn, resizePiece, startFurnishing, stretch, typePieceSetting, typePieceSize } from "./pieces";
import { type Preferences, keepPreferences, readPreferences } from "./preferences";
import { type PullAxis, type Pulling, pull, startPulling } from "./pulling";
import type { Places } from "./snapping";
import { type Scene, type Shown, sceneOf } from "./solid/scene";
import type { Box } from "./solid/shapes";
import { type Outside, fitOutside, followed } from "./solid/viewpoint";
import { type Inside, canEnter, canStand, enter, walk } from "./solid/walking";
import { type ChosenStep, type DrawingStep, type MovingStep, type StepGrip, type StepSizeName, type StepSizing, aimStep, continueStep, dragStep, grabStep, openStepSize, startStep, stillChosen, typeStepLength, typeStepSize } from "./steps";
import { type Size, type View, fit } from "./view";

/** Pixels within which something attracts. */
const SNAP_REACH = 8;
/** Pixels within which the end of a wall joins a corner or another wall. */
const JOIN_REACH = 10;
/** Pixels from a wall within which a door or a window shows in it. */
const PLACE_REACH = 26;
/** Pixels outside its wall before a dragged opening looks for another one, and from that one to move there. */
const LEAVE_REACH = 24;
const CHANGE_REACH = 14;
/** Pixels between the back of a piece and a wall within which it turns to it. */
const TURN_REACH = 14;
/** Milliseconds during which a refused click says why. */
const REFUSED_FOR = 1_500;
/** Milliseconds during which a change by an assistant is pointed out. As long as it takes to fade in theme.css. */
const NEWS_FOR = 4_000;
/** The same for a message that offers to undo, which takes longer to read and to reach. */
const OFFER_FOR = 8_000;

/** The open category of the rail, the settings of what is selected, of a level or of the shown floor, or the assistant. */
export type Panel = "build" | "furnish" | "settings" | "level" | "floor" | "assistant";

/** What the user is in the middle of. Each gesture adds its own mode. */
export type Mode = { readonly kind: "idle" } | Dragging | Sizing | Splitting | Drawing | Naming | Thickening | Placing | Sliding | Widening | OpeningSizing | SettingOpening | Furnishing | MovingPiece | Stretching | Pulling | Entering | PieceSizing | SettingPiece | SettingFloor | DrawingStep | MovingStep | StepSizing | SettingLevel;

/** Going inside: choosing where to stand, in 3D. */
export interface Entering {
  readonly kind: "entering";
  /** Where the pointer is, if a person can stand there. */
  readonly at?: Point;
}

/** What can be dragged. */
export type Held = Grip | OpeningGrip | PieceGrip | StepGrip;

const IDLE: Mode = { kind: "idle" };

/** Undoing ends a chain of walls or a step, and anything else in progress. A tool stays on. */
function afterEdit(mode: Mode): Mode {
  if (mode.kind === "drawing") return startDrawing(mode.wallKind);
  if (mode.kind === "drawing-step") return startStep();
  if (mode.kind === "furnishing") return startFurnishing(mode.pieceKind, mode.size);
  return mode.kind === "placing" ? startPlacing(mode.openingKind) : IDLE;
}

/** Whether something is held, or being drawn. Changes by an assistant wait for its end. */
export const isGesture = (mode: Mode): boolean =>
  mode.kind === "dragging" || mode.kind === "sliding" || mode.kind === "widening" || mode.kind === "moving-piece" || mode.kind === "stretching" || mode.kind === "pulling-piece" || mode.kind === "moving-step" || isDrawingOn(mode);

/** Whether a wall or a step has its start already. */
const isDrawingOn = (mode: Mode): boolean => (mode.kind === "drawing" && mode.start !== undefined) || (mode.kind === "drawing-step" && mode.points.length > 0);

/** Typing in the settings of what is selected, of a level or of the floor. Leaving the field keeps what is possible. */
const isSetting = (mode: Mode): mode is Thickening | SettingOpening | SettingPiece | SettingFloor | SettingLevel =>
  mode.kind === "thickness" || mode.kind === "opening-setting" || mode.kind === "piece-setting" || mode.kind === "floor-setting" || mode.kind === "level-setting";

/** The room whose name is at this place. */
export const roomNamedAt = (plan: Plan, at: Point) => computed(plan).rooms.find(({ labelAt }) => labelAt.x === at.x && labelAt.y === at.y);

/** A dialog about the project. Never opens during a gesture. */
export type Notice =
  /** Unsaved changes would be lost by going on. */
  | { readonly kind: "unsaved"; readonly next: Next }
  | { readonly kind: "failed"; readonly title: string; readonly reason: string };

/** What replaces the current project: a new one, or the file that was chosen. */
type Next = "new" | ChosenFile;

export interface EditorState {
  readonly home: Home;
  /** The id of the floor that is shown. Belongs to the view: it is neither saved nor undone. */
  readonly floor: string;
  /** Of the floor that is shown. */
  readonly plan: Plan;
  readonly size: Size;
  readonly view: View;
  /** True until the view is moved or zoomed. A fitted plan stays fitted when the workspace changes size. */
  readonly fitted: boolean;
  /** What the canvas shows: the plan, or the home in 3D. Like all of the view, it is neither saved nor undone. */
  readonly shows: "plan" | "solid";
  /** The viewpoint in 3D. Missing until it is needed for this project. */
  readonly outside: Outside | undefined;
  /** Where the user stands in the home. Missing when they look at it from outside. */
  readonly inside: Inside | undefined;
  /** What this user prefers in every project. */
  readonly preferences: Preferences;
  /** The selected walls. */
  readonly selection: readonly string[];
  /** The selected door, window or plain opening. Never together with walls. */
  readonly opening: string | undefined;
  /** The selected piece of furniture. Never together with walls or an opening. */
  readonly piece: string | undefined;
  /** The selected step and the line of it that was clicked. Never together with anything else that is selected. */
  readonly step: ChosenStep | undefined;
  /** A point in the selected level. The same. */
  readonly level: Point | undefined;
  readonly panel: Panel | undefined;
  /** The one that is open in Furnish. Stays while the page is open. */
  readonly roomType: string | undefined;
  readonly snap: boolean;
  /** Whether the other floors are shown, and attract. */
  readonly others: boolean;
  /** Whether every size is shown, or only those of the selected wall. */
  readonly allSizes: boolean;
  readonly mode: Mode;
  /** Missing until the project is saved or opened. */
  readonly file: ProjectFile | undefined;
  /** The home as last saved, opened or created. */
  readonly saved: Home;
  readonly notice: Notice | undefined;
  /** Why the last click on a button or shortcut did nothing. Goes away by itself. */
  readonly refused: Refused | undefined;
  /** Outlives the project: opening another one keeps the connection. */
  readonly assistant: Connection;
  /** Outlives the project too, but not the page. */
  readonly chat: Conversation;
  /** What an assistant has just done, or which floor was deleted. Goes away by itself. */
  readonly news: News | undefined;
}

/** The plan to draw: the one of the gesture or size in progress, or the real one. */
export function shownPlan({ mode, plan }: EditorState): Plan {
  if ("preview" in mode) return mode.preview;
  if (mode.kind === "placing" || mode.kind === "furnishing") return mode.place?.preview ?? plan;
  return ((mode.kind === "drawing" || mode.kind === "drawing-step") && mode.next?.preview) || plan;
}

/** The home with what is being typed in the settings of a floor, or the real one. */
export const shownHome = ({ mode, home }: EditorState): Home => (mode.kind === "floor-setting" ? mode.previewHome : home);

/** The height of the ceiling over the plan to draw. */
export const shownCeiling = (state: EditorState): number => floorOf(shownHome(state), state.floor).ceiling;

/** The locked wall that prevents what the user is trying to do. */
export const lockInTheWay = ({ mode, refused }: EditorState): string | undefined => ("lock" in mode ? mode.lock : undefined) ?? refused?.lock;

/** False again when undoing goes back to what was saved. */
export const hasUnsavedChanges = ({ home, saved }: EditorState): boolean => !sameHome(home, saved);

export const projectName = ({ file }: EditorState): string => file?.name.replace(/\.archi$/i, "") ?? "Untitled";

/** What isn't there any more after a change by an assistant, even if something else has its id now. */
export interface Gone {
  readonly floors: readonly string[];
  /** Walls, openings, pieces and steps of the floor that was shown. */
  readonly parts: readonly string[];
}

/** What 3D shows of this state. */
const solidOf = (state: EditorState): Shown => ({
  home: shownHome(state),
  floor: state.floor,
  plan: shownPlan(state),
  ceiling: shownCeiling(state),
  walls: state.selection,
  opening: state.opening,
  piece: state.piece,
});

/** Outside again, when the floor, the room or the place where the user stood isn't there any more. */
function stillInside(before: EditorState, next: EditorState): EditorState {
  const { inside, plan, floor } = next;
  if (!inside || (before.plan === plan && before.floor === floor)) return next;
  const wasInRoom = roomAround(before.plan, inside.at) !== undefined;
  const isThere = before.floor === floor && canStand(plan, inside.at) && (!wasInRoom || roomAround(plan, inside.at) !== undefined);
  return isThere ? next : { ...next, inside: undefined };
}

/** For what needs the plan to point at. */
const ON_PLAN = { shows: "plan", inside: undefined } as const;

/** `tell` hears of every change of the conversation. */
export type MakeChat = (assistant: Assistant, tell: (conversation: Conversation) => void) => Chat;

type OpeningChange = Omit<InputOf<"set-opening">, "opening">;

export class Editor {
  #session: Session;
  #stopFollowing: () => void;
  readonly #files: Files;
  readonly assistant: Assistant;
  readonly #chat: Chat | undefined;
  /** True while a file window is open or a file is being written. */
  #isBusy = false;
  #refusedTimer: ReturnType<typeof setTimeout> | undefined;
  #newsTimer: ReturnType<typeof setTimeout> | undefined;
  #told = 0;
  /** The last one, whose parts are used again. */
  #solid: { readonly shown: Shown; readonly scene: Scene } | undefined;
  #state: EditorState;
  readonly #listeners = new Set<() => void>();

  /** The ways to assistants come from outside, because the page for the web has others. Without them, there are none. */
  constructor(session: Session = new Session(), size: Size = { width: 1_280, height: 800 }, files: Files = browserFiles, link: Link = noLink, makeChat?: MakeChat) {
    this.#session = session;
    this.#files = files;
    this.assistant = new Assistant(this, link, (connection, hasLeft) => this.#showConnection(connection, hasLeft));
    this.#chat = makeChat?.(this.assistant, (chat) => this.#set({ chat }));
    const { home } = session;
    const { plan } = floorOf(home, home.ground);
    this.#state = {
      home,
      floor: home.ground,
      plan,
      size,
      view: fit(planToFit(home, home.ground), size),
      fitted: true,
      shows: "plan",
      outside: undefined,
      inside: undefined,
      preferences: readPreferences(),
      selection: [],
      opening: undefined,
      piece: undefined,
      step: undefined,
      level: undefined,
      panel: undefined,
      roomType: undefined,
      snap: true,
      others: true,
      allSizes: true,
      mode: IDLE,
      file: undefined,
      saved: home,
      notice: undefined,
      refused: undefined,
      assistant: this.assistant.connection,
      chat: this.#chat?.conversation ?? NO_CHAT,
      news: undefined,
    };
    this.#stopFollowing = session.subscribe(() => this.#followSession());
  }

  /** Only for the parts of the screen that belong to it. */
  get chat(): Chat {
    if (!this.#chat) throw new Error("This page has no chat.");
    return this.#chat;
  }

  /** Another one after opening or creating a project. */
  get session(): Session {
    return this.#session;
  }

  /** The floor that is shown, as gestures see it. */
  get #floor(): FloorSession {
    return this.#session.on(this.#state.floor);
  }

  // Arrow functions, because React keeps and calls these two on their own.
  readonly getState = (): EditorState => this.#state;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  resize(size: Size): void {
    const { home, floor, fitted, size: was } = this.#state;
    if (size.width === was.width && size.height === was.height) return;
    this.#set({ size, ...(fitted ? { view: fit(planToFit(home, floor), size) } : {}) });
  }

  look(change: (view: View) => View): void {
    this.#set({ view: change(this.#state.view), fitted: false });
  }

  /** Shows all of the plan, or of the home in 3D. */
  fit(): void {
    const { home, floor, size, shows } = this.#state;
    if (shows === "plan") this.#set({ view: fit(planToFit(home, floor), size), fitted: true });
    else {
      if (this.#state.mode.kind === "entering") this.cancel();
      this.#set({ outside: undefined, inside: undefined });
    }
  }

  /** Shows the home in 3D. What is unfinished ends as with Escape, and a typed setting is kept. */
  showSolid(): void {
    if (this.#state.shows === "solid") return;
    this.finishTyping();
    this.cancel();
    this.#set({ shows: "solid" });
  }

  showPlan(): void {
    const { kind } = this.#state.mode;
    if (kind === "pulling-piece" || kind === "entering") this.cancel();
    this.#set(ON_PLAN);
  }

  /** Back to the plan, because this browser can't show 3D or has stopped doing so. */
  giveUpSolid(why: string): void {
    this.showPlan();
    this.announce(why);
  }

  /** What 3D shows now, also of what is being typed or pulled. */
  get scene(): Scene {
    return this.#sceneOf(this.#state);
  }

  /** Moves the viewpoint in 3D. */
  lookFrom(change: (outside: Outside, home: Box, size: Size) => Outside): void {
    const { outside, size, shows } = this.#state;
    if (outside && shows === "solid") this.#set({ outside: change(outside, this.scene.box, size) });
  }

  /** Waits for a place to stand in a room, or stops waiting. */
  toggleEntering(): void {
    const { shows, mode, inside } = this.#state;
    if (shows === "plan" || inside) return;
    this.finishTyping();
    this.cancel();
    if (mode.kind !== "entering") this.#set({ mode: { kind: "entering" } });
  }

  /** Follows the pointer over the floor. */
  aimInside(at: Point | undefined): void {
    const { mode, plan } = this.#state;
    if (mode.kind !== "entering") return;
    const isPossible = at !== undefined && canEnter(plan, at);
    if (isPossible || mode.at) this.#set({ mode: { kind: "entering", ...(isPossible && { at }) } });
  }

  /** Stands at the chosen place, and looks in the same direction as before. */
  goInside(): void {
    const { mode, outside } = this.#state;
    if (mode.kind === "entering" && mode.at && outside) this.#set({ mode: IDLE, inside: enter(mode.at, outside.turn), selection: [] });
  }

  /** Back to the viewpoint from before. */
  goOut(): void {
    if (this.#state.inside) this.#set({ inside: undefined });
  }

  lookAround(change: (inside: Inside) => Inside): void {
    const { inside } = this.#state;
    if (inside) this.#set({ inside: change(inside) });
  }

  /** So many millimetres ahead and to the right, as far as walls let one. */
  walk(ahead: number, aside: number): void {
    const { inside, plan } = this.#state;
    if (!inside) return;
    const next = walk(plan, this.scene.box, inside, { ahead, aside });
    if (next !== inside) this.#set({ inside: next });
  }

  /** Keeps what the user prefers, for all projects. */
  prefer(change: Partial<Preferences>): void {
    const preferences = { ...this.#state.preferences, ...change };
    keepPreferences(preferences);
    this.#set({ preferences });
  }

  /** Shows another floor, at the same zoom and place. What is being typed is kept if it is possible. */
  showFloor(floor: string): void {
    this.finishTyping();
    if (floor !== this.#state.floor && findFloor(this.session.home, floor)) this.#showHome(floor);
  }

  /** Adds a floor above the highest one or below the lowest one, and shows it. */
  addFloor(where: InputOf<"add-floor">["where"], walls: InputOf<"add-floor">["walls"]): void {
    this.finishTyping();
    const refused = refusedBy(this.session.run({ commands: [call("add-floor", { where, walls })], origin: { kind: "user" } }));
    if (refused) this.#refuse(refused);
  }

  /** Opens the settings of the shown floor. They stay open when another one is shown, and are then about that one. */
  openFloorSettings(): void {
    this.finishTyping();
    this.cancel();
    this.#set({ panel: "floor" });
  }

  closeFloorSettings(): void {
    this.finishTyping();
    if (this.#state.panel === "floor") this.#set({ panel: undefined });
  }

  /** Shows the floor with a typed setting. */
  typeFloorSetting(setting: FloorSetting, text: string): void {
    this.#set({ mode: typeFloorSetting(this.session, this.#state.floor, setting, text) });
  }

  /** Deletes the shown floor with everything on it, and offers to undo that. */
  deleteFloor(): void {
    this.finishTyping();
    const { home, floor } = this.#state;
    const name = floorName(home, floor);
    const refused = refusedBy(this.session.run({ commands: [call("delete-floor", { floor })], origin: { kind: "user" } }));
    if (refused) {
      this.#refuse(refused);
      return;
    }
    this.closeFloorSettings();
    this.announce(`${name} deleted`, undefined, this.session.history.done.at(-1));
  }

  /** Undoes what the message on screen is about. */
  undoNews(): void {
    if (this.#state.news?.undoes) this.undo();
  }

  /** Selects walls, or nothing. */
  select(selection: readonly string[]): void {
    this.#set({ selection });
  }

  /**
   * Lets an assistant change the home, and keeps what the user is typing or aiming at. The user stays on their floor. `goneIn`
   * is asked when something has changed.
   */
  letAssistant<Answer>(change: () => Answer, goneIn: (answer: Answer) => Gone): Answer {
    const { home: before, plan: planBefore, floor: shown } = this.#state;
    this.#stopFollowing();
    let answer: Answer;
    try {
      answer = change();
    } finally {
      this.#stopFollowing = this.session.subscribe(() => this.#followSession());
    }
    const { home } = this.session;
    if (home === before) return answer;
    const { floors, parts: gone } = goneIn(answer);
    const isGone = floors.includes(shown) || !findFloor(home, shown);
    if (isGone) {
      this.#showHome(nearestFloor(before, { ...home, floors: home.floors.filter(({ id }) => !floors.includes(id)) }, shown));
      // Even if the same ids are there.
      this.select([]);
      return answer;
    }
    const { plan } = this.#floor;
    const { mode, selection, opening, piece, step, level: was, view } = this.#state;
    const level = stillLevel(planBefore, plan, was, gone);
    const reach = { ...this.#reaches(false), placing: PLACE_REACH / view.scale, turning: this.#pieceReach(false).turning };
    this.#set({
      home,
      plan,
      mode: plan === planBefore && mode.kind !== "floor-setting" ? mode : carryOn(mode, { session: this.#floor, home: this.session, before: planBefore, gone, step: gone.includes(step?.id ?? "") ? undefined : stillChosen(plan, step), level, reach }),
      selection: selection.filter((wall) => plan.walls.has(wall) && !gone.includes(wall)),
      opening: opening !== undefined && plan.openings.has(opening) && !gone.includes(opening) ? opening : undefined,
      piece: piece !== undefined && plan.pieces.has(piece) && !gone.includes(piece) ? piece : undefined,
      step: gone.includes(step?.id ?? "") ? undefined : stillChosen(plan, step),
      level,
    });
    return answer;
  }

  selectOpening(opening: string): void {
    if (this.#state.plan.openings.has(opening)) this.#set({ selection: [], opening });
  }

  /** Selects the highest piece at a point of the plan. The selected one stays selected when it is there too. */
  selectPieceAt(at: Point): void {
    const under = piecesAt(this.#state.plan, at);
    const [highest] = under;
    if (highest && !under.some(({ id }) => id === this.#state.piece)) this.#set({ selection: [], piece: highest.id });
  }

  selectPiece(piece: string): void {
    if (this.#state.plan.pieces.has(piece)) this.#set({ selection: [], piece });
  }

  /** Goes from the selected piece to the next one below it at this point, then to the highest again. */
  selectPieceBelow(at: Point): void {
    const under = piecesAt(this.#state.plan, at);
    const next = under[(under.findIndex(({ id }) => id === this.#state.piece) + 1) % under.length];
    if (next) this.#set({ selection: [], piece: next.id });
  }

  /** Selects a step, and the line of it that its distances are about. */
  selectStep(id: string, line: number): void {
    const step = stillChosen(this.#state.plan, { id, line });
    if (step) this.#set({ selection: [], step });
  }

  /** Selects the level around a point of the plan, and opens its settings. */
  openLevel(at: Point): void {
    this.finishTyping();
    // Another object each time, so that its field is ready again.
    if (levelAt(this.#state.plan, at)) this.#set({ selection: [], level: { x: at.x, y: at.y }, panel: "level" });
  }

  closeLevel(): void {
    this.finishTyping();
    if (this.#state.panel === "level") this.#set({ panel: undefined });
  }

  /** Opens the settings of a whole room from the field of its name, which keeps what was typed. */
  openRoomLevel(): void {
    const { mode, plan } = this.#state;
    const room = mode.kind === "naming" ? roomNamedAt(plan, mode.at) : undefined;
    const level = room && onlyLevel(plan, room);
    if (level) this.openLevel(level.inside);
  }

  /** Shows the selected level with a typed setting. */
  typeLevelSetting(setting: LevelSetting, text: string): void {
    const { level } = this.#state;
    if (level) this.#set({ mode: typeLevelSetting(this.#floor, level, setting, text) });
  }

  /** Gives the selected level a ceiling of its own, as high as the one that it has, or lets it follow that of the floor again. */
  setOwnCeiling(isOwn: boolean): void {
    this.finishTyping();
    const { level: at, plan, home, floor } = this.#state;
    const level = at && levelAt(plan, at);
    if (level) this.#ask(call("set-level", { x: at.x, y: at.y, ceiling: isOwn ? ownCeiling(level, floorOf(home, floor).ceiling) : "floor" }));
  }

  toggleSnap(): void {
    this.#set({ snap: !this.#state.snap });
  }

  /** Shows the other floors, or hides them. */
  toggleOthers(): void {
    this.#set({ others: !this.#state.others });
  }

  toggleSizes(): void {
    this.#set({ allSizes: !this.#state.allSizes });
  }

  /** Opens or closes the Build panel. */
  toggleBuild(): void {
    this.cancel();
    this.#set({ panel: this.#state.panel === "build" ? undefined : "build" });
  }

  /** Opens or closes the Furnish panel, with the type of room that was open. */
  toggleFurnish(): void {
    this.cancel();
    this.#set({ panel: this.#state.panel === "furnish" ? undefined : "furnish" });
  }

  /** Shows the pieces of a type of room, or all types of room. */
  openRoomType(roomType: string | undefined): void {
    this.cancel();
    this.#set({ roomType });
  }

  /** Opens the Assistant panel. Nothing is looked for before the user has chosen where to talk. */
  openAssistant(): void {
    this.cancel();
    this.#set({ panel: "assistant" });
  }

  /** Waits for an assistant in its own app, with a new code that the panel shows. */
  connectApp(): void {
    if (this.#state.panel === "assistant") this.assistant.open();
  }

  /** Back to the choice. The code isn't worth anything any more. */
  chooseAgain(): void {
    if (this.#state.assistant.state !== "code") return;
    this.assistant.closePanel();
    this.#set({ panel: "assistant" });
  }

  /** Closing the panel ends an attempt to connect, but not a connection. */
  toggleAssistant(): void {
    if (this.#state.panel === "assistant") this.closeAssistant();
    else this.openAssistant();
  }

  closeAssistant(): void {
    if (this.#state.panel === "assistant") this.#set({ panel: undefined });
  }

  /** Points out what an assistant did, or what `undoes` can take back, for a moment. */
  announce(message: string, marks: Marks = NO_MARKS, undoes?: Step): void {
    clearTimeout(this.#newsTimer);
    this.#set({ news: { id: ++this.#told, message, ...marks, ...(undoes && { undoes }) } });
    this.#newsTimer = setTimeout(() => this.#set({ news: undefined }), undoes ? OFFER_FOR : NEWS_FOR);
  }

  /** Opens or closes the settings of the selected wall, opening or piece. */
  toggleSettings(): void {
    this.finishTyping();
    this.#set({ panel: this.#state.panel === "settings" ? undefined : "settings" });
  }

  /** Shows the selected wall with the typed thickness. */
  typeThickness(text: string): void {
    const [wall] = this.#state.selection;
    if (wall !== undefined) this.#set({ mode: typeThickness(this.#floor, wall, text) });
  }

  /** Shows the selected opening with a typed size of its settings. */
  typeSetting(setting: OpeningSetting, text: string): void {
    const { opening } = this.#state;
    if (opening !== undefined) this.#set({ mode: typeSetting(this.#floor, opening, setting, text) });
  }

  /** Shows the selected piece with a typed setting. */
  typePieceSetting(setting: PieceSetting, text: string): void {
    const { piece } = this.#state;
    if (piece !== undefined) this.#set({ mode: typePieceSetting(this.#floor, piece, setting, text) });
  }

  /** Applies the typed thickness or setting as one step to undo. Does nothing while it isn't possible. */
  applySetting(): void {
    const { mode } = this.#state;
    if (!isSetting(mode) || mode.reason) return;
    this.cancel();
    if (mode.transaction) (mode.kind === "floor-setting" ? this.session : this.#floor).run(mode.transaction);
  }

  /** Locks the selected walls in place, or unlocks them when they all are. */
  toggleLock(): void {
    const { plan, selection } = this.#state;
    const locked = !selection.every((wall) => plan.walls.get(wall)?.locked);
    if (selection.length > 0) this.#ask(call("set-locked", { walls: [...selection], locked }));
  }

  deleteWalls(): void {
    const { selection } = this.#state;
    if (selection.length > 0) this.#ask(call("delete-walls", { walls: [...selection] }));
  }

  deleteOpening(): void {
    const { opening } = this.#state;
    if (opening !== undefined) this.#ask(call("delete-openings", { openings: [opening] }));
  }

  deletePiece(): void {
    const { piece } = this.#state;
    if (piece !== undefined) this.#ask(call("delete-pieces", { pieces: [piece] }));
  }

  deleteStep(): void {
    const { step } = this.#state;
    if (step) this.#ask(call("delete-steps", { steps: [step.id] }));
  }

  /** Turns the selected piece by a quarter to the right. A wall in the way moves it aside. */
  turnPiece(): void {
    this.#changePiece(quarterTurn);
  }

  /** Puts the same piece beside the selected one, and selects it. */
  copyPiece(): void {
    const { plan: before } = this.#floor;
    this.#changePiece(copyOf);
    const { plan } = this.#floor;
    const copy = [...plan.pieces.keys()].find((id) => !before.pieces.has(id));
    if (copy !== undefined) this.#set({ selection: [], piece: copy });
  }

  /** Gives the selected piece one of its usual sizes. */
  setPieceSize(size: PieceSize): void {
    this.finishTyping();
    const { piece } = this.#state;
    if (piece === undefined) return;
    const { reason, transaction } = resizePiece(this.#floor, piece, size);
    if (reason !== undefined) this.#refuse({ reason });
    else if (transaction) this.#floor.run(transaction);
  }

  #changePiece(change: (plan: Plan, piece: Piece) => Transaction | undefined): void {
    this.finishTyping();
    const { plan, piece: id } = this.#state;
    const piece = plan.pieces.get(id ?? "");
    if (!piece) return;
    const transaction = change(plan, piece);
    const refused = transaction ? refusedBy(this.#floor.run(transaction)) : { reason: `No space for ${calledPiece(piece)}` };
    if (refused) this.#refuse(refused);
  }

  /** How a door or a window opens. A door with the usual width of its old type takes that of the new one, if there is space. */
  setOpeningType(type: WindowType): void {
    this.#changeOpening((opening) => opening.kind !== "plain" && { type });
  }

  /** Whether a window with leaves also tilts. */
  setAlsoTilts(alsoTilts: boolean): void {
    this.#changeWay("alsoTilts", () => ({ alsoTilts }));
  }

  /** Hinges on the other side, or for what slides, the other way to slide. */
  flipHinges(): void {
    this.#changeWay("hinges", ({ hinges }) => ({ hinges: hinges === "start" ? "end" : "start" }));
  }

  /** Opens the door or the window to the other side of its wall. */
  flipSide(): void {
    this.#changeWay("opensTo", ({ opensTo }) => ({ opensTo: opensTo === "left" ? "right" : "left" }));
  }

  /** Does nothing for an opening that doesn't use this, so that what it keeps for later stays. */
  #changeWay(way: keyof Ways, change: (opening: Exclude<Opening, { kind: "plain" }>) => OpeningChange): void {
    this.#changeOpening((opening) => opening.kind !== "plain" && waysOf(opening)[way] && change(opening));
  }

  #changeOpening(change: (opening: Opening) => OpeningChange | false): void {
    this.finishTyping();
    const { plan, opening: id } = this.#state;
    const opening = plan.openings.get(id ?? "");
    const changes = opening && change(opening);
    if (changes) this.#ask(call("set-opening", { opening: opening.id, ...changes }));
  }

  /** Takes the tool that places a door, a window or a plain opening, or puts it back. */
  togglePlacing(kind: OpeningKind): void {
    const { mode } = this.#state;
    if (mode.kind === "placing" && mode.openingKind === kind) this.cancel();
    else this.#set({ ...ON_PLAN, mode: startPlacing(kind), selection: [] });
  }

  /** Shows the opening that a click would add. `freely` suspends the attraction to the middle. */
  aimOpening(at: Point, { freely = false } = {}): void {
    const { mode, view } = this.#state;
    if (mode.kind !== "placing") return;
    this.#set({ mode: aimOpening(this.#floor, mode, at, { within: this.#reach(freely), touching: PLACE_REACH / view.scale }) });
  }

  /** Adds the opening that is shown, selects it and ends the tool. Without one, it keeps the tool. */
  placeOpening(): void {
    const { mode } = this.#state;
    if (mode.kind !== "placing" || !mode.place) return;
    this.cancel();
    this.#floor.run(mode.place.transaction);
    this.selectOpening(mode.place.opening);
  }

  /** Takes a piece of furniture in a size, by default its first one, or puts it back. */
  toggleFurnishing(kind: PieceKind, size: PieceSize = PIECE_KINDS[kind].first): void {
    const { mode } = this.#state;
    const isHeld = mode.kind === "furnishing" && mode.pieceKind === kind && mode.size.join() === size.join();
    if (isHeld) this.cancel();
    else this.#set({ ...ON_PLAN, mode: startFurnishing(kind, size), selection: [] });
  }

  /** Shows the piece that a click would add. `freely` stops it from turning to walls and lining up. */
  aimPiece(at: Point, { freely = false } = {}): void {
    const { mode } = this.#state;
    if (mode.kind === "furnishing") this.#set({ mode: aimPiece(this.#floor, mode, at, this.#pieceReach(freely)) });
  }

  /** Adds the piece that is shown, selects it and ends the tool. Without one, it keeps the tool. */
  placePiece(): void {
    const { mode } = this.#state;
    if (mode.kind !== "furnishing" || !mode.place) return;
    this.cancel();
    this.#floor.run(mode.place.transaction);
    if (this.#state.plan.pieces.has(mode.place.piece)) this.#set({ selection: [], piece: mode.place.piece });
  }

  /** Takes a drawing tool, or puts it back. */
  toggleDrawing(kind: WallKind): void {
    const { mode } = this.#state;
    if (mode.kind === "drawing" && mode.wallKind === kind) this.cancel();
    else this.#set({ ...ON_PLAN, mode: startDrawing(kind), selection: [] });
  }

  /** Takes the tool that draws a step, or puts it back. */
  toggleDrawingStep(): void {
    if (this.#state.mode.kind === "drawing-step") this.cancel();
    else this.#set({ ...ON_PLAN, mode: startStep(), selection: [] });
  }

  /** Shows where a click would put the next point of a step. `freely` suspends snapping, not joining walls and steps. */
  aimStep(at: Point, { freely = false } = {}): void {
    const { mode } = this.#state;
    if (mode.kind === "drawing-step") this.#set({ mode: aimStep(this.#floor, mode, at, this.#reaches(freely)) });
  }

  /**
   * Places the next point of a step. On a wall, on a step or back at its start, that finishes it and ends the tool. The smaller level is then
   * selected, with its height ready to be typed.
   */
  placeStepPoint(): void {
    const { mode } = this.#state;
    if (mode.kind !== "drawing-step") return;
    if (!mode.next) {
      this.#set({ mode: continueStep(mode) });
      return;
    }
    const { step, level, transaction } = mode.next;
    this.cancel();
    this.#floor.run(transaction);
    if (level) this.openLevel(level);
    else this.selectStep(step, 0);
  }

  /** Replaces the plan by a starting shape, as one step to undo. */
  startAgain(shape: Shape): void {
    this.cancel();
    this.#floor.run({ commands: [call("start-plan", { shape })], origin: { kind: "user" } });
    const { home, floor, size } = this.#state;
    this.#set({ selection: [], view: fit(planToFit(home, floor), size), fitted: true, outside: undefined, inside: undefined });
  }

  /** Shows where a click would put the end of a wall. `freely` suspends snapping, not joining corners and walls. */
  aimWall(at: Point, { freely = false } = {}): void {
    const { mode } = this.#state;
    if (mode.kind === "drawing") this.#set({ mode: aimWall(this.#floor, mode, at, this.#reaches(freely)) });
  }

  /** Places the start of a wall, then its end, where the next wall starts. Joining a corner or a wall ends the chain. */
  placeEnd(): void {
    const { mode } = this.#state;
    if (mode.kind !== "drawing") return;
    if (mode.next) {
      this.#floor.run(mode.next.transaction);
      this.#set({ mode: continueDrawing(this.#floor.plan, mode) });
    } else if (!mode.start && mode.aim) {
      this.#set({ mode: { ...startDrawing(mode.wallKind), start: mode.aim, ...(mode.pointer ? { pointer: mode.pointer } : {}) } });
    }
  }

  /** Whether a wall or a step has its start, so that digits, Backspace and Enter are for its length. */
  get isTypingLength(): boolean {
    return isDrawingOn(this.#state.mode);
  }

  /** Places the end or the point at the typed length. */
  enterLength(): void {
    this.placeEnd();
    this.placeStepPoint();
  }

  /** Changes the length typed for the wall or the line of a step being drawn. */
  typeLength(change: (typed: string) => string): void {
    const { mode } = this.#state;
    if (mode.kind === "drawing") this.#set({ mode: typeLength(this.#floor, mode, change(mode.typed)) });
    if (mode.kind === "drawing-step") this.#set({ mode: typeStepLength(this.#floor, mode, change(mode.typed)) });
  }

  /** Opens the name of the room around a point of the plan. */
  openName(at: Point): void {
    const room = roomNamedAt(this.#state.plan, at);
    if (room) this.#set({ ...ON_PLAN, mode: { kind: "naming", at, text: room.name ?? "" }, selection: [] });
  }

  typeName(text: string): void {
    const { mode } = this.#state;
    if (mode.kind === "naming") this.#set({ mode: { ...mode, text } });
  }

  /** Gives the room its typed name. An empty one restores the default. */
  applyName(): void {
    const { mode } = this.#state;
    if (mode.kind !== "naming") return;
    this.cancel();
    this.#floor.run({ commands: [call("name-room", { ...mode.at, name: mode.text })], origin: { kind: "user" } });
  }

  /** Keeps a name or setting that is being typed, before doing something else. One that isn't possible is dropped. */
  finishTyping(): void {
    this.applyName();
    this.applySetting();
    if (isSetting(this.#state.mode)) this.cancel();
  }

  /** Starts dragging a wall, a corner, an opening or one of its edges, a piece or one of its handles, or a line or point of a step, from a point of the plan. */
  grab(held: Held, at: Point): void {
    const { kind, id } = held;
    const { plan, step } = this.#state;
    let mode: Mode | undefined;
    // It may have been deleted since it was pressed.
    if (kind === "wall" || kind === "corner") mode = (kind === "wall" ? plan.walls : plan.corners).has(id) ? grab(plan, { kind, id }, at) : undefined;
    else if (kind === "step-line" || kind === "step-point") mode = grabStep(plan, held, at, step);
    else if (kind === "opening" || kind === "start-edge" || kind === "end-edge") mode = grabOpening(plan, { kind, id }, at);
    else mode = grabPiece(plan, { kind, id }, at);
    if (mode) this.#set({ mode });
  }

  /** Follows the pointer. `freely` suspends snapping. */
  dragTo(at: Point, { freely = false } = {}): void {
    const { mode, view } = this.#state;
    if (mode.kind === "dragging") this.#set({ mode: drag(this.#floor, mode, at, this.#reaches(freely)) });
    if (mode.kind === "widening") this.#set({ mode: widen(this.#floor, mode, at) });
    if (mode.kind === "moving-piece") this.#set({ mode: dragPiece(this.#floor, mode, at, this.#pieceReach(freely)) });
    if (mode.kind === "stretching") this.#set({ mode: stretch(this.#floor, mode, at) ?? IDLE });
    if (mode.kind === "moving-step") this.#set({ mode: dragStep(this.#floor, mode, at, this.#reaches(freely)) });
    if (mode.kind !== "sliding") return;
    const reach = { within: this.#reach(freely), leaving: LEAVE_REACH / view.scale, joining: CHANGE_REACH / view.scale };
    this.#set({ mode: slide(this.#floor, mode, at, reach) });
  }

  /** Takes one of the arrows of the selected piece in 3D. */
  grabArrow(axis: PullAxis): void {
    const { plan, piece } = this.#state;
    const mode = piece === undefined ? undefined : startPulling(plan, piece, axis);
    if (mode) this.#set({ mode });
  }

  /** Follows the pointer along the arrow: `by` millimetres to the right, the front or the top, at so many pixels for each. `freely` suspends snapping. */
  pull(by: number, scale: number, { freely = false } = {}): void {
    const { mode, snap } = this.#state;
    const within = snap && !freely ? SNAP_REACH / scale : 0;
    if (mode.kind === "pulling-piece") this.#set({ mode: pull(this.#floor, mode, by, { within, ceiling: shownCeiling(this.#state) }) });
  }

  /** Ends the drag. The whole gesture is one step to undo. */
  drop(): void {
    const { mode } = this.#state;
    if (mode.kind !== "dragging" && mode.kind !== "sliding" && mode.kind !== "widening" && mode.kind !== "moving-piece" && mode.kind !== "stretching" && mode.kind !== "pulling-piece" && mode.kind !== "moving-step") return;
    this.cancel();
    if (mode.transaction) this.#floor.run(mode.transaction);
    if (mode.kind === "moving-step") this.selectStep(mode.grip.id, mode.line);
  }

  startSplitting(): void {
    const { plan, selection } = this.#state;
    const lock = selection.find((wall) => plan.walls.get(wall)?.locked);
    if (lock === undefined) this.#set({ ...ON_PLAN, mode: { kind: "splitting", guides: [] } });
    else this.#refuse({ reason: REASONS.locked, lock });
  }

  /** Shows where a click would cut. `wall` is the one under the pointer, if any. */
  aimCut(wall: string | undefined, at: Point, { freely = false } = {}): void {
    if (this.#state.mode.kind === "splitting") this.#set({ mode: aimCut(this.#floor, wall, at, this.#reach(freely)) });
  }

  /** Cuts the wall where the pointer aims, and selects both halves. Away from any wall, it leaves the tool. */
  cut(): void {
    const { mode } = this.#state;
    if (mode.kind !== "splitting" || mode.reason) return;
    this.cancel();
    if (!mode.cut) return;
    this.#floor.run(mode.cut.transaction);
    this.select([mode.cut.wall, mode.cut.newWall]);
  }

  /** Opens the field of a size, from a point of the plan. */
  openSize(size: SizeName, at: Point): void {
    const { plan } = this.#state;
    const face = faceOf(plan, size);
    if (face) this.#set({ mode: openSize(plan, face, at), selection: [face.wall] });
  }

  typeSize(choices: Partial<Choices>): void {
    const { mode } = this.#state;
    if (mode.kind === "sizing") this.#set({ mode: typeSize(this.#floor, mode, choices) });
  }

  /** Opens the field of a size of the selected opening, from a point of the plan. */
  openOpeningSize(part: OpeningPart, at: Point): void {
    const { plan, opening } = this.#state;
    const mode = opening === undefined ? undefined : openOpeningSize(plan, opening, part, at);
    if (mode) this.#set({ mode });
  }

  typeOpeningSize(choices: Partial<OpeningChoices>): void {
    const { mode } = this.#state;
    if (mode.kind === "opening-size") this.#set({ mode: typeOpeningSize(this.#floor, mode, choices) });
  }

  /** Opens the field of a size of the selected piece, or of its distance to a wall. */
  openPieceSize(part: PiecePart): void {
    const { plan, piece } = this.#state;
    const mode = piece === undefined ? undefined : openPieceSize(plan, piece, part);
    if (mode) this.#set({ mode });
  }

  typePieceSize(text: string): void {
    const { mode } = this.#state;
    if (mode.kind === "piece-size") this.#set({ mode: typePieceSize(this.#floor, mode, text) });
  }

  /** Opens the field of a distance between the selected line of a step and a wall. */
  openStepSize(size: StepSizeName): void {
    const { plan, step } = this.#state;
    const mode = step && openStepSize(plan, step, size);
    if (mode) this.#set({ mode });
  }

  typeStepSize(text: string): void {
    const { mode } = this.#state;
    if (mode.kind === "step-size") this.#set({ mode: typeStepSize(this.#floor, mode, text) });
  }

  /** Applies the typed size as one step to undo. Does nothing while the length isn't possible. */
  applySize(): void {
    const { mode } = this.#state;
    if ((mode.kind !== "sizing" && mode.kind !== "opening-size" && mode.kind !== "piece-size" && mode.kind !== "step-size") || mode.reason) return;
    this.cancel();
    if (mode.transaction) this.#floor.run(mode.transaction);
  }

  /** Drops the gesture, tool or size in progress, and tells whether there was one. */
  cancel(): boolean {
    if (this.#state.mode.kind === "idle") return false;
    this.#set({ mode: IDLE });
    return true;
  }

  /** Escape works outwards: the field, gesture or tool, then the panel, then the selection. */
  escape(): void {
    const { mode } = this.#state;
    if (mode.kind === "drawing" && mode.start) {
      this.#set({ mode: startDrawing(mode.wallKind) });
      return;
    }
    if (mode.kind === "drawing-step" && mode.points.length > 0) {
      this.#set({ mode: startStep() });
      return;
    }
    if (this.cancel()) return;
    if (this.#state.inside) return this.goOut();
    if (this.#state.panel) this.#set({ panel: undefined });
    else this.select([]);
  }

  // Undoing in the middle of a gesture drops the gesture too, because the session then has another plan.
  undo(): void {
    this.#set({ news: undefined });
    this.session.undo();
  }

  redo(): void {
    this.#set({ news: undefined });
    this.session.redo();
  }

  newProject(): Promise<void> {
    this.finishTyping();
    return this.#leaveFor("new");
  }

  /** Lets the user choose a project. The current one stays when that project can't be opened. */
  async open(): Promise<void> {
    this.finishTyping();
    let next: ChosenFile | undefined;
    await this.#withFiles("The project couldn't be opened", async () => {
      const chosen = await this.#files.choose();
      if (chosen && (await this.#read(chosen))) next = chosen;
    });
    if (next) await this.#leaveFor(next);
  }

  /** Writes to the project's file, or asks where when there is none. */
  async save(): Promise<void> {
    await this.#save(this.#state.file);
  }

  async saveAs(): Promise<void> {
    await this.#save(undefined);
  }

  /** Answers the notice. Only "save" and "discard" go on with what it warns about. */
  async answer(choice: "save" | "discard" | "cancel"): Promise<void> {
    const { notice, file } = this.#state;
    this.#set({ notice: undefined });
    if (notice?.kind !== "unsaved" || choice === "cancel") return;
    if (choice === "discard" || (await this.#save(file))) await this.#replaceBy(notice.next);
  }

  async #leaveFor(next: Next): Promise<void> {
    if (hasUnsavedChanges(this.#state)) this.#set({ mode: IDLE, notice: { kind: "unsaved", next } });
    else await this.#replaceBy(next);
  }

  async #replaceBy(next: Next): Promise<void> {
    if (next === "new") {
      this.#start(new Session());
      return;
    }
    await this.#withFiles("The project couldn't be opened", async () => {
      // Read again, because the user may just have saved to the same file.
      const home = await this.#read(next);
      if (home) this.#start(new Session(home), next.file);
    });
  }

  async #read(chosen: ChosenFile): Promise<Home | undefined> {
    const reading = readProject(await chosen.read());
    if ("home" in reading) return reading.home;
    this.#set({ notice: { kind: "failed", title: "The project couldn't be opened", reason: reading.problem } });
    return undefined;
  }

  /** Tells whether the plan was saved. */
  async #save(to: ProjectFile | undefined): Promise<boolean> {
    // Not lost by saving in the middle of it.
    this.finishTyping();
    let isSaved = false;
    await this.#withFiles("The project couldn't be saved", async () => {
      const { home } = this.#state;
      const file = await this.#files.save(writeProject(home), `${projectName(this.#state)}.archi`, to);
      if (!file) return;
      this.#set({ file, saved: home });
      isSaved = true;
    });
    return isSaved;
  }

  /** One file window at a time. A failure is shown with the system's reason, and changes nothing. */
  async #withFiles(title: string, work: () => Promise<void>): Promise<void> {
    if (this.#isBusy) return;
    this.#isBusy = true;
    try {
      await work();
    } catch (error) {
      this.#set({ notice: { kind: "failed", title, reason: error instanceof Error ? error.message : String(error) } });
    } finally {
      this.#isBusy = false;
    }
  }

  #start(session: Session, file?: ProjectFile): void {
    this.#stopFollowing();
    this.#session = session;
    this.#stopFollowing = session.subscribe(() => this.#followSession());
    const { home } = session;
    const { plan } = floorOf(home, home.ground);
    const view = fit(planToFit(home, home.ground), this.#state.size);
    const panel = this.#state.panel === "assistant" ? "assistant" : undefined;
    this.#set({ mode: IDLE, home, floor: home.ground, plan, saved: home, file, selection: [], panel, notice: undefined, news: undefined, view, fitted: true, outside: undefined, inside: undefined });
  }

  /** Runs a command from a button or a shortcut, and shows for a moment why it isn't possible. */
  #ask(command: Call): void {
    const refused = refusedBy(this.#floor.run({ commands: [command], origin: { kind: "user" } }));
    if (refused) this.#refuse(refused);
  }

  #refuse(refused: Refused): void {
    clearTimeout(this.#refusedTimer);
    this.#set({ refused });
    this.#refusedTimer = setTimeout(() => this.#set({ refused: undefined }), REFUSED_FOR);
  }

  /** How far snapping reaches, in millimetres. */
  #reach(freely: boolean): number {
    const { snap, view } = this.#state;
    return snap && !freely ? SNAP_REACH / view.scale : 0;
  }

  #reaches(freely: boolean): { within: number; touching: number; elsewhere: Places | undefined } {
    const { home, floor, others, view } = this.#state;
    const within = this.#reach(freely);
    return { within, touching: JOIN_REACH / view.scale, elsewhere: others && within > 0 ? placesElsewhere(home, floor) : undefined };
  }

  #pieceReach(freely: boolean): { within: number; turning: number } {
    const { snap, view } = this.#state;
    return { within: this.#reach(freely), turning: snap && !freely ? TURN_REACH / view.scale : 0 };
  }

  #followSession(): void {
    const { home, floor } = this.#state;
    this.#showHome(floorAfter(home, this.session.home, floor));
  }

  /** The home as it is now, on one of its floors. What was selected stays selected if it is still there. */
  #showHome(floor: string): void {
    const { home } = this.session;
    const { plan } = floorOf(home, floor);
    const { mode: was, plan: before, selection, opening, piece, step, level, floor: shown } = this.#state;
    this.#set({
      mode: afterEdit(was),
      home,
      floor,
      plan,
      // Ids are unique on their floor only.
      ...(floor !== shown && { selection: [] }),
      ...(floor === shown && {
        selection: selection.filter((wall) => plan.walls.has(wall)),
        opening: opening !== undefined && plan.openings.has(opening) ? opening : undefined,
        piece: piece !== undefined && plan.pieces.has(piece) ? piece : undefined,
        step: stillChosen(plan, step),
        level: stillLevel(before, plan, level),
      }),
    });
  }

  /** The panel has nothing left to show when an attempt or a connection ends. */
  #showConnection(assistant: Connection, hasLeft: boolean): void {
    const isOver = assistant.state === "off" && this.#state.panel === "assistant";
    // What went wrong is said there, also when the panel was closed.
    this.#set({ assistant, ...(isOver && { panel: undefined }), ...(assistant.state === "trouble" && { panel: "assistant" }) });
    this.#chat?.follow(assistant, hasLeft);
  }

  #sceneOf(state: EditorState): Scene {
    const shown = solidOf(state);
    const last = this.#solid;
    const isSame = last && (Object.keys(shown) as (keyof Shown)[]).every((key) => shown[key] === last.shown[key]);
    if (!isSame) this.#solid = { shown, scene: sceneOf(shown, last?.scene) };
    return this.#solid?.scene ?? sceneOf(shown);
  }

  /** In 3D, there is always a viewpoint. It follows the size of the workspace and the floor that is shown. */
  #withViewpoint(next: EditorState): EditorState {
    const { shows, floor, size } = this.#state;
    const isSame = next.outside !== undefined && shows === "solid" && next.floor === floor && next.size.width === size.width && next.size.height === size.height;
    if (next.shows === "plan" || isSame) return next;
    const { box } = this.#sceneOf(next);
    return { ...next, outside: next.outside ? followed(next.outside, box, next.size) : fitOutside(box, next.size) };
  }

  #set(change: Partial<EditorState>): void {
    const { panel: was } = this.#state;
    // Selecting walls, or nothing, leaves everything else.
    const all = { ...this.#state, ...(change.selection ? { opening: undefined, piece: undefined, step: undefined, level: undefined } : {}), ...change };
    // Undoing would take back something else than what the message says.
    const isOutdated = all.news?.undoes !== undefined && all.news.undoes !== this.session.history.done.at(-1);
    const next = isOutdated ? { ...all, news: undefined } : all;
    // The settings are those of an opening, a piece or a single wall.
    const hasSettings = next.opening !== undefined || next.piece !== undefined || next.selection.length === 1;
    const isEmpty = (next.panel === "settings" && !hasSettings) || (next.panel === "level" && !next.level);
    this.#state = this.#withViewpoint(stillInside(this.#state, isEmpty ? { ...next, panel: undefined } : next));
    // An attempt to connect ends with its panel, unless it is that of the chat. The assistant then calls this again.
    const isOfChat = this.#state.chat.state !== "closed" && this.#state.chat.state !== "ended";
    if (!isOfChat && was === "assistant" && this.#state.panel !== was) this.assistant.closePanel();
    for (const listener of this.#listeners) listener();
  }
}

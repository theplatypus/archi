// What the user is typing or aiming at stays when an assistant changes the plan. See "Typing while a change arrives" in data-model.md.
import { describe, expect, test } from "vitest";
import { type Home, type Plan, Session, computed, levelAt } from "../../src/core";
import { startDrawing } from "../../src/editor/drawing";
import { Editor, isGesture, shownPlan } from "../../src/editor/store";
import { BOTTOM, LEFT, RIGHT, TOP, partitioned, pieceOf, rectangle, withOpening, withPiece, homeWith, OneFloor, withLevels, withStep } from "../core/build";
import { FakeLink } from "./fake-link";

type Command = { name: string; input: object };
const move = (wall: string, distance: number): Command => ({ name: "move-wall", input: { wall, distance } });
const remove = (wall: string): Command => ({ name: "delete-walls", input: { walls: [wall] } });
const again: Command = { name: "start-plan", input: { shape: "rectangle" } };

function connected(plan: Plan | Home = rectangle) {
  const link = new FakeLink();
  const editor = new Editor("floors" in plan ? new Session(plan) : new OneFloor(plan), undefined, undefined, link);
  editor.openAssistant();
  editor.connectApp();
  link.last.on.proved("Claude");
  editor.assistant.approve();
  const version = () => `${editor.session.id}.${editor.session.revision}`;
  const send = (...commands: Command[]) => expect(link.ask({ action: "change", version: version(), label: "By Claude", commands })).toMatchObject({ status: "changed" });
  /** Gives a way to look at the answer, which may come later. */
  const ask = (...commands: Command[]) => {
    const seen = version();
    const sent = link.sent.length;
    link.ask({ action: "change", version: seen, commands });
    return () => link.sent.slice(sent).flatMap((message) => (message.type === "answer" ? [message.result] : []))[0];
  };
  const takeBack = () => expect(link.ask({ action: "undo", version: version() })).toMatchObject({ status: "undone" });
  return { editor, send, ask, takeBack, mode: () => editor.getState().mode, plan: () => editor.getState().plan };
}

/** The inside of the right wall, 8 metres long. */
const INSIDE_RIGHT = { wall: RIGHT, side: "right", from: "c2", to: "c3" } as const;
const AT = { x: 9_800, y: 4_000 };

describe("typing the size of a wall", () => {
  test("keeps the text and the choices, and checks them on the new plan", () => {
    const { editor, send, mode, plan } = connected();
    editor.openSize(INSIDE_RIGHT, AT);
    editor.typeSize({ text: "700", moves: "from", keepAngles: false });
    send(move(LEFT, -500));
    expect(mode()).toMatchObject({ kind: "sizing", size: INSIDE_RIGHT, text: "700", moves: "from", keepAngles: false, at: AT });
    expect(editor.getState().selection).toEqual([RIGHT]);
    // The preview has both.
    expect(shownPlan(editor.getState()).corners.get("c1")?.x).toBe(plan().corners.get("c1")?.x);
    expect(shownPlan(editor.getState())).not.toEqual(plan());
    editor.applySize();
    const { done } = editor.session.history;
    expect(done.map(({ origin }) => origin.kind)).toEqual(["agent", "user"]);
    const face = computed(plan()).rooms[0]?.faces.find(({ wall }) => wall === RIGHT);
    expect(Math.round(face?.length ?? 0)).toBe(7_000);
  });

  test("says when it isn't possible any more, or possible again", () => {
    const { editor, send, mode } = connected();
    editor.openSize(INSIDE_RIGHT, AT);
    editor.typeSize({ text: "700" });
    send({ name: "set-locked", input: { walls: [BOTTOM, TOP], locked: true } });
    expect(mode()).toMatchObject({ kind: "sizing", text: "700", reason: "Locked wall", lock: expect.any(String) as string });
    send({ name: "set-locked", input: { walls: [BOTTOM, TOP], locked: false } });
    expect(mode()).toMatchObject({ kind: "sizing", text: "700" });
    expect(mode()).not.toHaveProperty("reason");
  });

  test("keeps a text that isn't a length", () => {
    const { editor, send, mode } = connected();
    editor.openSize(INSIDE_RIGHT, AT);
    editor.typeSize({ text: "" });
    send(move(LEFT, -500));
    expect(mode()).toMatchObject({ kind: "sizing", text: "", reason: expect.any(String) as string });
  });

  test("shows the new size when nothing was typed, so that applying doesn't bring the old one back", () => {
    const { editor, send, mode, plan } = connected();
    editor.openSize(INSIDE_RIGHT, AT);
    editor.typeSize({ moves: "both" });
    send(move(BOTTOM, 500));
    expect(mode()).toMatchObject({ kind: "sizing", text: "750", moves: "both" });
    const after = plan();
    editor.applySize();
    expect(plan()).toBe(after);
  });

  test("closes when the wall is gone, also when another one has its id", () => {
    for (const commands of [[remove("p")], [remove("p"), { name: "add-wall", input: { newWall: "p", from: { wall: TOP, distance: 4_000 }, to: { wall: BOTTOM, distance: 6_000 }, kind: "partition" } }]]) {
      const { editor, send, mode, plan } = connected(partitioned());
      const face = computed(plan()).rooms[0]?.faces.find(({ wall }) => wall === "p");
      if (!face) throw new Error("No size");
      editor.openSize(face, AT);
      editor.typeSize({ text: "600" });
      send(...commands);
      expect(mode().kind).toBe("idle");
      expect(shownPlan(editor.getState())).toBe(plan());
    }
  });

  test("closes when the plan starts again", () => {
    const { editor, send, mode } = connected();
    send(move(LEFT, -500));
    editor.openSize(INSIDE_RIGHT, AT);
    send(again);
    expect(mode().kind).toBe("idle");
  });

  test("closes when a new wall divides what it measures", () => {
    const { editor, send, mode } = connected();
    editor.openSize(INSIDE_RIGHT, AT);
    editor.typeSize({ text: "700" });
    send({ name: "add-wall", input: { from: { wall: RIGHT, distance: 4_000 }, to: { wall: LEFT, distance: 4_000 }, kind: "partition" } });
    expect(mode().kind).toBe("idle");
  });
});

const withDoor = () => withOpening(rectangle, "o", TOP, 5_000, "door");

describe("typing the size of an opening", () => {
  test("keeps the text and the side, and checks them on the new plan", () => {
    const { editor, send, mode } = connected(withDoor());
    editor.selectOpening("o");
    editor.openOpeningSize("width", { x: 5_000, y: 0 });
    editor.typeOpeningSize({ text: "120", moves: "end" });
    send(move(BOTTOM, 500));
    expect(mode()).toMatchObject({ kind: "opening-size", opening: "o", part: "width", text: "120", moves: "end" });
    expect(editor.getState().opening).toBe("o");
    editor.applySize();
    expect(editor.getState().plan.openings.get("o")?.width).toBe(1_200);
    expect(editor.getState().plan.corners.get("c3")?.y).toBe(7_500);
  });

  test("shows the new size when nothing was typed", () => {
    const { editor, send, mode } = connected(withDoor());
    editor.selectOpening("o");
    editor.openOpeningSize("width", { x: 5_000, y: 0 });
    send({ name: "set-opening", input: { opening: "o", width: 1_100 } });
    expect(mode()).toMatchObject({ kind: "opening-size", text: "110" });
    editor.applySize();
    expect(editor.getState().plan.openings.get("o")?.width).toBe(1_100);
  });

  test("closes when the opening is gone, also when another one has its id", () => {
    const gone = { name: "delete-openings", input: { openings: ["o"] } };
    for (const commands of [[gone], [gone, { name: "place-opening", input: { newOpening: "o", wall: LEFT, at: 4_000, kind: "door" } }]]) {
      const { editor, send, mode } = connected(withDoor());
      editor.selectOpening("o");
      editor.openOpeningSize("width", { x: 5_000, y: 0 });
      editor.typeOpeningSize({ text: "120" });
      send(...commands);
      expect(mode().kind).toBe("idle");
      expect(editor.getState().opening).toBeUndefined();
    }
  });
});

/** A window that an assistant makes open in another way. */
describe("a window that changes meanwhile", () => {
  const withWindow = () => withOpening(rectangle, "o", TOP, 5_000);
  const ways = { type: "single", hinges: "end", opensTo: "left", alsoTilts: true } as const;
  const change: Command = { name: "set-opening", input: { opening: "o", ...ways } };

  test("keeps the width and the height that are typed, and opens as the assistant said", () => {
    const { editor, send, mode, plan } = connected(withWindow());
    editor.selectOpening("o");
    editor.openOpeningSize("width", { x: 5_000, y: 0 });
    editor.typeOpeningSize({ text: "140" });
    send(change);
    expect(mode()).toMatchObject({ kind: "opening-size", text: "140" });
    expect(shownPlan(editor.getState()).openings.get("o")).toMatchObject({ ...ways, width: 1_400 });
    editor.applySize();
    expect(plan().openings.get("o")).toMatchObject({ ...ways, width: 1_400 });

    editor.toggleSettings();
    editor.typeSetting("aboveFloor", "0");
    send({ name: "set-opening", input: { opening: "o", type: "tilting" } });
    expect(mode()).toMatchObject({ kind: "opening-setting", setting: "aboveFloor", text: "0" });
    editor.applySetting();
    expect(plan().openings.get("o")).toMatchObject({ ...ways, type: "tilting", width: 1_400, bottom: 0 });
  });

  test("waits while the window is dragged, and is too old once it is dropped", async () => {
    for (const drops of [false, true]) {
      const { editor, ask, mode, plan } = connected(withWindow());
      const before = plan();
      editor.grab({ kind: "opening", id: "o" }, { x: 5_000, y: 0 });
      editor.dragTo({ x: 7_000, y: 0 });
      const held = mode();
      expect(isGesture(held)).toBe(true);
      const answer = ask(change);
      expect(answer()).toBeUndefined();
      expect(mode()).toBe(held);
      expect(plan()).toBe(before);
      if (drops) editor.drop();
      else editor.escape();
      await Promise.resolve();
      await Promise.resolve();
      expect(answer()).toMatchObject({ status: drops ? "outdated" : "changed" });
      expect(plan().openings.get("o")).toMatchObject(drops ? { at: 7_000, type: "double", opensTo: "right", alsoTilts: false } : { at: 5_000, ...ways });
    }
  });
});

describe("typing a setting", () => {
  test("keeps a thickness", () => {
    const { editor, send, mode, plan } = connected();
    editor.select([RIGHT]);
    editor.toggleSettings();
    editor.typeThickness("20");
    send(move(BOTTOM, 500));
    expect(mode()).toMatchObject({ kind: "thickness", wall: RIGHT, text: "20" });
    expect(editor.getState().panel).toBe("settings");
    editor.applySetting();
    expect(plan().walls.get(RIGHT)?.thickness).toBe(200);
    expect(plan().corners.get("c3")?.y).toBe(7_500);
  });

  test("keeps the height of an opening", () => {
    const { editor, send, mode, plan } = connected(withDoor());
    editor.selectOpening("o");
    editor.toggleSettings();
    editor.typeSetting("height", "19");
    send(move(BOTTOM, 500));
    expect(mode()).toMatchObject({ kind: "opening-setting", setting: "height", text: "19", reason: expect.any(String) as string });
    editor.typeSetting("height", "190");
    send(move(BOTTOM, 500));
    editor.applySetting();
    expect(plan().openings.get("o")?.height).toBe(1_900);
  });

  test("closes with its wall or its opening", () => {
    const { editor, send, mode } = connected(withOpening(partitioned(), "o", TOP, 8_000, "door"));
    editor.select(["p"]);
    editor.toggleSettings();
    editor.typeThickness("20");
    // Another partition has its id, which nobody chose to change.
    send(remove("p"), { name: "add-wall", input: { newWall: "p", from: { wall: TOP, distance: 4_000 }, to: { wall: BOTTOM, distance: 6_000 }, kind: "partition" } });
    expect(mode().kind).toBe("idle");
    expect(editor.getState().panel).toBeUndefined();
    editor.selectOpening("o");
    editor.toggleSettings();
    editor.typeSetting("height", "190");
    send({ name: "delete-openings", input: { openings: ["o"] } });
    expect(mode().kind).toBe("idle");
    expect(editor.getState().panel).toBeUndefined();
  });
});

describe("typing the name of a room", () => {
  const open = (editor: Editor, index = 0) => {
    const room = computed(editor.getState().plan).rooms[index];
    if (!room) throw new Error("No room");
    editor.openName(room.labelAt);
    return room.labelAt;
  };

  test("keeps the text and the place, and names the room around it", () => {
    const { editor, send, mode, plan } = connected();
    const at = open(editor);
    editor.typeName("Studio");
    send(move(BOTTOM, 500));
    expect(mode()).toEqual({ kind: "naming", at, text: "Studio" });
    editor.applyName();
    expect(computed(plan()).rooms.map(({ name }) => name)).toEqual(["Studio"]);
  });

  test("shows the new name when nothing was typed, and keeps what was typed otherwise", () => {
    const { editor, send, mode } = connected();
    const at = open(editor);
    const name = (text: string) => ({ name: "name-room", input: { ...at, name: text } });
    send(name("Kitchen"));
    expect(mode()).toMatchObject({ kind: "naming", text: "Kitchen" });
    editor.typeName("Kitchen 2");
    send(name("Bedroom"));
    expect(mode()).toMatchObject({ kind: "naming", text: "Kitchen 2" });
  });

  test("goes on in the same room when a wall comes exactly there", () => {
    const { editor, send, mode, plan } = connected();
    const at = open(editor);
    editor.typeName("Studio");
    send({ name: "add-wall", input: { from: { wall: TOP, distance: at.x }, to: { wall: BOTTOM, distance: 10_000 - at.x }, kind: "partition" } });
    expect(mode()).toMatchObject({ kind: "naming", text: "Studio" });
    editor.applyName();
    expect(computed(plan()).rooms.filter(({ name }) => name === "Studio")).toHaveLength(1);
  });

  test("closes when the room is gone, and names no other one", () => {
    const { editor, send, mode, plan } = connected(partitioned());
    const right = computed(plan()).rooms.findIndex(({ labelAt }) => labelAt.x > 4_000);
    open(editor, right);
    editor.typeName("Studio");
    send(remove(RIGHT));
    expect(mode().kind).toBe("idle");
    expect(computed(plan()).rooms.map(({ name }) => name)).toEqual([undefined]);
  });
});

describe("furniture", () => {
  /** A wardrobe of 150 by 60 cm in the middle of the room, selected. */
  function furnished() {
    const all = connected(withPiece(rectangle, "f1", 5_000, 4_000));
    all.editor.selectPieceAt({ x: 5_000, y: 4_000 });
    return { ...all, piece: () => pieceOf(all.plan(), "f1") };
  }
  const remove: Command = { name: "delete-pieces", input: { pieces: ["f1"] } };
  const another: Command = { name: "place-piece", input: { kind: "sofa", place: { x: 5_000, y: 4_000 }, newPiece: "f1" } };
  const shift: Command = { name: "move-piece", input: { piece: "f1", place: { x: 3_000, y: 3_000 } } };
  const set = (input: object): Command => ({ name: "set-piece", input: { piece: "f1", ...input } });

  test("typing a size keeps the text, and changes only that on the new plan", () => {
    const { editor, send, mode, piece } = furnished();
    editor.openPieceSize("width");
    editor.typePieceSize("200");
    send(shift, set({ height: 1_000 }));
    expect(mode()).toMatchObject({ kind: "piece-size", piece: "f1", part: "width", text: "200" });
    expect(pieceOf(shownPlan(editor.getState()), "f1")).toMatchObject({ x: 3_000, width: 2_000, height: 1_000 });
    editor.applySize();
    expect(piece()).toMatchObject({ x: 3_000, y: 3_000, width: 2_000, height: 1_000 });
  });

  test("a size or a distance that nobody has typed shows the new one", () => {
    const { editor, send, mode, plan } = furnished();
    editor.openPieceSize("width");
    send(set({ width: 1_200 }));
    expect(mode()).toMatchObject({ kind: "piece-size", text: "120" });
    editor.openPieceSize("back");
    expect(mode()).toMatchObject({ text: "370" });
    send(shift);
    expect(mode()).toMatchObject({ part: "back", text: "270" });
    const after = plan();
    editor.applySize();
    expect(plan()).toBe(after);
  });

  test("typing a setting keeps the text, and says when there is no space any more", () => {
    const { editor, send, mode, piece } = furnished();
    editor.toggleSettings();
    editor.typePieceSetting("height", "90");
    send(shift);
    expect(mode()).toMatchObject({ kind: "piece-setting", setting: "height", text: "90" });
    expect(editor.getState().panel).toBe("settings");
    editor.applySetting();
    expect(piece()).toMatchObject({ x: 3_000, height: 900 });
    editor.typePieceSetting("width", "300");
    expect(mode()).not.toHaveProperty("reason");
    send({ name: "move-piece", input: { piece: "f1", place: { x: 800, y: 3_000 } } });
    expect(mode()).toMatchObject({ text: "300", reason: expect.any(String) as string });
  });

  test("typing closes when the piece is gone, also when another one has its id", () => {
    for (const commands of [[remove], [remove, another], [again]]) {
      for (const type of [(editor: Editor) => (editor.openPieceSize("width"), editor.typePieceSize("200")), (editor: Editor) => (editor.toggleSettings(), editor.typePieceSetting("name", "Coats"))]) {
        const { editor, send, mode, plan } = furnished();
        type(editor);
        send(...commands);
        expect(mode().kind).toBe("idle");
        expect(editor.getState().piece).toBeUndefined();
        expect(editor.getState().panel).not.toBe("settings");
        expect(shownPlan(editor.getState())).toBe(plan());
      }
    }
  });

  test("a new piece stays in the hand, on the new plan", () => {
    const { editor, send, mode, plan } = connected();
    editor.toggleFurnishing("wardrobe");
    send(move(BOTTOM, 100));
    expect(mode()).toMatchObject({ kind: "furnishing", pieceKind: "wardrobe" });
    editor.aimPiece({ x: 5_000, y: 7_500 }, { freely: true });
    expect(mode()).toHaveProperty("place");
    // The assistant's piece takes the id that this one would have had.
    send({ name: "place-piece", input: { kind: "sofa", place: { x: 2_000, y: 2_000 } } });
    expect(shownPlan(editor.getState()).pieces.size).toBe(2);
    send(move(BOTTOM, 3_000));
    expect(mode()).toMatchObject({ kind: "furnishing", pointer: { x: 5_000, y: 7_500 } });
    editor.aimPiece({ x: 5_000, y: 3_000 }, { freely: true });
    editor.placePiece();
    expect([...plan().pieces.values()].map(({ kind }) => kind)).toEqual(["sofa", "wardrobe"]);
  });

  test.each(["piece", "turn", "left-side"] as const)("a change waits while the %s is held, and comes when it is let go", async (kind) => {
    for (const commands of [[shift], [set({ width: 1_000 })], [remove], [remove, another]]) {
      const { editor, ask, mode, plan } = furnished();
      const before = plan();
      const from = kind === "piece" ? { x: 5_000, y: 4_000 } : kind === "turn" ? { x: 5_000, y: 5_000 } : { x: 4_250, y: 4_000 };
      editor.grab({ kind, id: "f1" }, from);
      editor.dragTo({ x: from.x - 1_000, y: from.y });
      const held = mode();
      expect(isGesture(held)).toBe(true);
      const answer = ask(...commands);
      expect(answer()).toBeUndefined();
      expect(mode()).toBe(held);
      expect(plan()).toBe(before);
      editor.escape();
      await Promise.resolve();
      await Promise.resolve();
      expect(answer()).toMatchObject({ status: "changed" });
      expect(mode().kind).toBe("idle");
      expect(editor.getState().piece).toBe(commands[0] === remove ? undefined : "f1");
    }
  });

  test("what is dropped isn't lost: a change that waited is then too old", async () => {
    const { editor, ask, piece } = furnished();
    editor.grab({ kind: "piece", id: "f1" }, { x: 5_000, y: 4_000 });
    editor.dragTo({ x: 6_000, y: 4_500 }, { freely: true });
    const answer = ask(remove);
    editor.drop();
    await Promise.resolve();
    await Promise.resolve();
    expect(answer()).toEqual({ status: "outdated" });
    expect(piece()).toMatchObject({ x: 6_000, y: 4_500 });
  });
});

describe("a tool that isn't used yet", () => {
  test("placing stays, with its preview on the new plan", () => {
    const { editor, send, mode, plan } = connected();
    editor.togglePlacing("window");
    send(move(BOTTOM, 100));
    expect(mode()).toEqual({ kind: "placing", openingKind: "window", guides: [] });
    editor.aimOpening({ x: 3_000, y: 0 });
    send(move(BOTTOM, 500));
    expect(mode()).toMatchObject({ kind: "placing", pointer: { x: 3_000, y: 0 }, place: {} });
    expect(shownPlan(editor.getState()).corners.get("c3")?.y).toBe(plan().corners.get("c3")?.y);
    editor.placeOpening();
    expect(plan().openings.size).toBe(1);
    expect(plan().corners.get("c3")?.y).toBe(7_400);
  });

  test("placing shows nothing where the wall has gone", () => {
    const { editor, send, mode } = connected(partitioned());
    editor.togglePlacing("door");
    editor.aimOpening({ x: 4_000, y: 4_000 });
    expect(mode()).toHaveProperty("place");
    send(remove("p"));
    expect(mode()).toMatchObject({ kind: "placing" });
    expect(mode()).not.toHaveProperty("place");
  });

  test("splitting stays, and cuts the wall that is under the pointer now", () => {
    const { editor, send, mode, plan } = connected();
    editor.startSplitting();
    editor.aimCut(RIGHT, { x: 10_000, y: 3_000 });
    send(move(BOTTOM, 500));
    expect(mode()).toMatchObject({ kind: "splitting", cut: { wall: RIGHT } });
    editor.cut();
    expect(plan().walls.size).toBe(5);
    expect(plan().corners.get("c3")?.y).toBe(7_500);

    const other = connected();
    other.editor.startSplitting();
    other.editor.aimCut(RIGHT, { x: 10_000, y: 3_000 });
    other.send(move(RIGHT, -2_000));
    expect(other.mode()).toEqual({ kind: "splitting", pointer: { x: 10_000, y: 3_000 }, guides: [] });
  });

  test("drawing before the start stays, and aims at the new plan", () => {
    const { editor, send, mode, plan } = connected();
    editor.toggleDrawing("partition");
    editor.aimWall({ x: 10_000, y: 4_000 });
    expect(mode()).toMatchObject({ aim: { end: { wall: RIGHT } } });
    send(move(RIGHT, -2_000));
    expect(mode()).toMatchObject({ kind: "drawing", wallKind: "partition", pointer: { x: 10_000, y: 4_000 } });
    expect(mode()).not.toMatchObject({ aim: { end: { wall: RIGHT } } });
    editor.placeEnd();
    editor.aimWall({ x: 11_000, y: 4_000 });
    editor.placeEnd();
    expect(plan().walls.size).toBe(5);
  });
});

describe("the assistant takes back its change", () => {
  test("which keeps what is typed as well", () => {
    const { editor, send, takeBack, mode } = connected();
    send(move(LEFT, -500));
    editor.select([RIGHT]);
    editor.typeThickness("20");
    takeBack();
    expect(mode()).toMatchObject({ kind: "thickness", text: "20" });
  });

  test("and nothing takes the place of what it had added", () => {
    const { editor, send, takeBack, mode } = connected();
    send(move(LEFT, -500));
    send(again);
    editor.openSize(INSIDE_RIGHT, AT);
    takeBack();
    expect(mode().kind).toBe("idle");
    expect(editor.getState().selection).toEqual([]);
  });
});

test("undoing by the user still ends what is in progress", () => {
  const { editor, send, mode } = connected();
  send(move(LEFT, -500));
  editor.openSize(INSIDE_RIGHT, AT);
  editor.typeSize({ text: "700" });
  editor.undo();
  expect(mode().kind).toBe("idle");
});

test("the screen changes once for one change", () => {
  const { editor, send, plan } = connected();
  editor.openSize(INSIDE_RIGHT, AT);
  editor.typeSize({ text: "700" });
  const shown = new Set<unknown>();
  editor.subscribe(() => {
    shown.add(editor.getState().plan);
    expect(editor.getState()).toMatchObject({ plan: plan(), mode: { kind: "sizing", text: "700" } });
  });
  send(move(LEFT, -500));
  expect(shown.size).toBe(1);
});

describe("a step or a level in hand", () => {
  /** The left 4 metres of the room are 15 cm higher. */
  const divided = withLevels(withStep(rectangle, "t", [[4_000, 0], [4_000, 8_000]], TOP, BOTTOM), [1_000, 1_000, 150]);
  const LEFT_SIDE = { x: 1_000, y: 1_000 };
  const shift = (distance: number): Command => ({ name: "move-step-line", input: { step: "t", line: 1, distance } });
  const removeStep: Command = { name: "delete-steps", input: { steps: ["t"] } };
  const anotherStep: Command = { name: "add-step", input: { points: [{ wall: TOP, distance: 6_000 }, { wall: BOTTOM, distance: 4_000 }], newStep: "t" } };
  const set = (input: object): Command => ({ name: "set-level", input: { ...LEFT_SIDE, ...input } });

  function typing(text?: string) {
    const all = connected(divided);
    all.editor.openLevel(LEFT_SIDE);
    if (text !== undefined) all.editor.typeLevelSetting("height", text);
    return { ...all, height: (at = LEFT_SIDE) => levelAt(all.plan(), at)?.height };
  }

  test("typing a height keeps the text when the level or its step changes", () => {
    const { editor, send, mode, height } = typing("-30");
    send(set({ height: 400 }), shift(-500));
    expect(mode()).toMatchObject({ kind: "level-setting", text: "-30" });
    expect(height()).toBe(400);
    editor.applySetting();
    expect(height()).toBe(-300);
  });

  test("typing ends with the level: when its step is deleted, also when another one has its id", () => {
    for (const commands of [[removeStep], [removeStep, anotherStep]]) {
      const { editor, send, mode, plan } = typing("-30");
      send(...commands);
      expect(mode().kind).toBe("idle");
      expect(editor.getState().level).toBeUndefined();
      const after = plan();
      editor.applySetting();
      expect(plan()).toBe(after);
    }
  });

  test("typing ends when the room is gone", () => {
    const { editor, send, mode } = typing("-30");
    send(remove(RIGHT));
    expect(mode().kind).toBe("idle");
    expect(editor.getState().level).toBeUndefined();
  });

  test("typing a distance of a step keeps the text, and ends with the step, also when another one has its id", () => {
    for (const commands of [[removeStep], [removeStep, anotherStep]]) {
      const { editor, send, mode } = connected(divided);
      editor.selectStep("t", 0);
      editor.openStepSize({ side: "left", part: 0 });
      editor.typeStepSize("500");
      send(shift(200));
      expect(mode()).toMatchObject({ kind: "step-size", text: "500" });
      send(...commands);
      expect(mode().kind).toBe("idle");
      expect(editor.getState().step).toBeUndefined();
    }
  });

  test("a change waits while a step is held, and comes when it is let go", async () => {
    for (const commands of [[set({ height: -300 })], [removeStep], [removeStep, anotherStep]]) {
      const { editor, ask, mode, plan } = connected(divided);
      editor.selectStep("t", 0);
      editor.grab({ kind: "step-line", id: "t", at: 0 }, { x: 4_000, y: 4_000 });
      editor.dragTo({ x: 5_000, y: 4_000 });
      const held = mode();
      expect(isGesture(held)).toBe(true);
      const answer = ask(...commands);
      expect(answer()).toBeUndefined();
      expect(mode()).toBe(held);
      expect(plan()).toBe(divided);
      editor.escape();
      await Promise.resolve();
      await Promise.resolve();
      expect(answer()).toMatchObject({ status: "changed" });
      expect(editor.getState().step?.id).toBe(commands.includes(removeStep) ? undefined : "t");
    }
  });
});

describe("an assistant on one of several floors", () => {
  const level = { x: 6_000, y: 1_000 };
  const furnished = withPiece(withOpening(withLevels(withStep(partitioned(), "t", [[7_000, 0], [7_000, 8_000]], TOP, BOTTOM), [6_000, 1_000, 150]), "o", TOP, 8_000, "door"), "f1", 8_000, 4_000);
  const two = homeWith([furnished, furnished]);
  const on = (floor: string, { name, input }: Command): Command => ({ name, input: { floor, ...input } });
  const gone: Command = { name: "delete-floor", input: { floor: "s2" } };
  const another: Command = { name: "add-floor", input: { where: "above", walls: "same", newFloor: "s2" } };

  /** Everything that can be typed or aimed at, on the upper floor. */
  const busy: [string, (editor: Editor) => void][] = [
    ["a size", (editor) => { editor.openSize({ ...INSIDE_RIGHT, from: "c2", to: "c3" }, AT); editor.typeSize({ text: "700" }); }],
    ["the size of an opening", (editor) => { editor.selectOpening("o"); editor.openOpeningSize("width", { x: 8_000, y: 0 }); editor.typeOpeningSize({ text: "120" }); }],
    ["a thickness", (editor) => { editor.select([RIGHT]); editor.toggleSettings(); editor.typeThickness("20"); }],
    ["the height of an opening", (editor) => { editor.selectOpening("o"); editor.toggleSettings(); editor.typeSetting("height", "190"); }],
    ["the size of a piece", (editor) => { editor.selectPieceAt({ x: 8_000, y: 4_000 }); editor.openPieceSize("width"); editor.typePieceSize("200"); }],
    ["the height of a piece", (editor) => { editor.selectPieceAt({ x: 8_000, y: 4_000 }); editor.toggleSettings(); editor.typePieceSetting("height", "150"); }],
    ["the name of a room", (editor) => { editor.openName(computed(editor.getState().plan).rooms[0]?.labelAt ?? AT); editor.typeName("Studio"); }],
    ["the height of a level", (editor) => { editor.openLevel(level); editor.typeLevelSetting("height", "-20"); }],
    ["a wall", (editor) => { editor.toggleDrawing("partition"); editor.aimWall({ x: 7_000, y: 2_000 }); }],
  ];

  function at(start: (editor: Editor) => void) {
    const all = connected(two);
    all.editor.showFloor("s2");
    start(all.editor);
    expect(all.mode().kind).not.toBe("idle");
    return all;
  }

  test.each(busy)("%s stays exactly as it was when another floor changes, even things with the same ids", (_what, start) => {
    const { editor, send, mode, plan } = at(start);
    const [held, before, selected] = [mode(), plan(), editor.getState().selection];
    send(on("s1", remove(RIGHT)), on("s1", { name: "delete-openings", input: { openings: ["o"] } }), on("s1", { name: "delete-pieces", input: { pieces: ["f1"] } }));
    expect(mode()).toBe(held);
    expect(plan()).toBe(before);
    expect(editor.getState()).toMatchObject({ floor: "s2", selection: selected });
  });

  test.each(busy)("%s goes on when this floor changes, on the new plan", (_what, start) => {
    const { send, mode } = at(start);
    const was = mode();
    send(on("s2", move(BOTTOM, 500)));
    expect(mode().kind).toBe(was.kind);
    if ("text" in was) expect(mode()).toMatchObject({ text: was.text });
  });

  test.each(busy)("%s ends when the shown floor is deleted, also when another one has its id", (what, start) => {
    for (const commands of [[gone], [gone, another]]) {
      const { editor, send, mode, takeBack } = at(start);
      send(...commands);
      // The tool stays in hand, as when the user shows another floor, and aims at nothing.
      expect(mode()).toEqual(what === "a wall" ? startDrawing("partition") : { kind: "idle" });
      expect(editor.getState()).toMatchObject({ floor: "s1", selection: [] });
      expect(shownPlan(editor.getState())).toBe(furnished);
      takeBack();
      expect(editor.getState().floor).toBe("s1");
      expect(editor.session.home).toEqual(two);
    }
  });

  test("what is typed on a floor is applied there, after another one has changed", () => {
    const { editor, send } = at((one) => { one.select([RIGHT]); one.toggleSettings(); one.typeThickness("20"); });
    send(on("s1", move(RIGHT, -500)));
    editor.applySetting();
    const [ground, upper] = editor.session.home.floors;
    expect(upper?.plan.walls.get(RIGHT)?.thickness).toBe(200);
    expect(ground?.plan.walls.get(RIGHT)?.thickness).not.toBe(200);
    expect(ground?.plan.corners.get("c2")?.x).not.toBe(upper?.plan.corners.get("c2")?.x);
  });

  test("a change to another floor waits for the end of a gesture too, and is then too old", async () => {
    const { editor, ask, mode } = connected(two);
    editor.grab({ kind: "wall", id: RIGHT }, { x: 10_000, y: 4_000 });
    editor.dragTo({ x: 10_500, y: 4_000 });
    const held = mode();
    const answer = ask(on("s2", move(RIGHT, -500)));
    expect(answer()).toBeUndefined();
    expect(mode()).toBe(held);
    editor.drop();
    await Promise.resolve();
    await Promise.resolve();
    expect(answer()).toMatchObject({ status: "outdated" });
    expect(editor.session.home.floors[1]?.plan).toBe(furnished);
  });
});

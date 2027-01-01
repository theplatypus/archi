// What is shown after a change by an assistant. See "News" in data-model.md of the MCP server.
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { type Plan, call } from "../../src/core";
import { changesBetween } from "../../src/editor/changes";
import { Editor } from "../../src/editor/store";
import { BOTTOM, LEFT, RIGHT, TOP, partitioned, rectangle, withOpening, withPiece, OneFloor } from "../core/build";
import { FakeLink } from "./fake-link";

type Command = { name: string; input: object };
const move = (wall: string, distance: number): Command => ({ name: "move-wall", input: { wall, distance } });

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

function connected(plan: Plan = rectangle) {
  const link = new FakeLink();
  const editor = new Editor(new OneFloor(plan), undefined, undefined, link);
  editor.openAssistant();
  editor.connectApp();
  link.last.on.proved("Claude");
  editor.assistant.approve();
  const send = (label: string | undefined, ...commands: Command[]) => {
    const { id, revision } = editor.session;
    return link.ask({ action: "change", version: `${id}.${revision}`, ...(label === undefined ? {} : { label }), commands });
  };
  return { link, editor, send, news: () => editor.getState().news };
}

describe("what a change has altered", () => {
  function altered(plan: Plan, ...commands: Command[]) {
    const session = new OneFloor(plan);
    expect(session.run({ commands, origin: { kind: "user" } })).toMatchObject({ status: "accepted" });
    const { walls, openings, pieces } = changesBetween(plan, session.plan);
    return { walls: walls.toSorted(), openings: openings.toSorted(), pieces: pieces.toSorted() };
  }

  test("a new wall, and not the one it is attached to", () => {
    const wall = { from: { wall: TOP, distance: 3_000 }, to: { x: 3_000, y: 4_000 }, kind: "partition", newWall: "new" };
    expect(altered(rectangle, { name: "add-wall", input: wall })).toEqual({ walls: ["new"], openings: [], pieces: [] });
  });

  test("a wall that moved, and not those that got longer or shorter with it", () => {
    expect(altered(partitioned(), move(RIGHT, -500))).toEqual({ walls: [RIGHT], openings: [], pieces: [] });
  });

  test("walls that turn", () => {
    expect(altered(rectangle, { name: "move-corner", input: { corner: "c1", x: 500, y: -500 } })).toEqual({ walls: [TOP, LEFT], openings: [], pieces: [] });
  });

  test("the thickness, or the lock, of a wall", () => {
    expect(altered(partitioned(), { name: "set-thickness", input: { wall: "p", thickness: 100 } }).walls).toEqual(["p"]);
    expect(altered(rectangle, { name: "set-locked", input: { walls: [TOP], locked: true } }).walls).toEqual([TOP]);
  });

  test("the new half of a wall that is cut", () => {
    expect(altered(rectangle, { name: "split-wall", input: { wall: TOP, distance: 5_000, newWall: "half" } })).toEqual({ walls: ["half"], openings: [], pieces: [] });
  });

  test("an opening that is new, moved, resized, set otherwise or carried by its wall", () => {
    const plan = withOpening(rectangle, "o", TOP, 5_000, "door");
    const only = { walls: [], openings: ["o"], pieces: [] };
    expect(altered(rectangle, { name: "place-opening", input: { wall: TOP, at: 3_000, kind: "door", newOpening: "o" } })).toEqual(only);
    expect(altered(plan, { name: "move-opening", input: { opening: "o", at: 6_000 } })).toEqual(only);
    expect(altered(plan, { name: "set-opening", input: { opening: "o", width: 1_000 } })).toEqual(only);
    expect(altered(plan, { name: "set-opening", input: { opening: "o", opensTo: "left" } })).toEqual(only);
    expect(altered(plan, move(TOP, 500))).toEqual({ walls: [TOP], openings: ["o"], pieces: [] });
  });

  test("a window that only opens in another way, and no other one", () => {
    const plan = withOpening(withOpening(rectangle, "o", TOP, 5_000), "other", TOP, 8_000);
    for (const way of [{ type: "single" }, { type: "fixed" }, { hinges: "end" }, { opensTo: "left" }, { alsoTilts: true }]) {
      expect(altered(plan, { name: "set-opening", input: { opening: "o", ...way } }), JSON.stringify(way)).toEqual({ walls: [], openings: ["o"], pieces: [] });
    }
    expect(altered(plan, { name: "set-opening", input: { opening: "o", type: "double", hinges: "start", opensTo: "right", alsoTilts: false } })).toEqual({ walls: [], openings: [], pieces: [] });
  });

  test("not an opening that stays in place while the start of its wall moves", () => {
    const plan = withOpening(rectangle, "o", TOP, 5_000, "door");
    expect(altered(plan, move(LEFT, 500))).toEqual({ walls: [LEFT], openings: [], pieces: [] });
  });

  test("a piece that is new, moved, turned, resized, lifted or named, and only that one", () => {
    const plan = withPiece(withPiece(rectangle, "f", 5_000, 4_000), "other", 2_000, 7_000);
    const only = { walls: [], openings: [], pieces: ["f"] };
    expect(altered(rectangle, { name: "place-piece", input: { kind: "sofa", place: { x: 5_000, y: 4_000 }, newPiece: "f" } })).toEqual(only);
    expect(altered(plan, { name: "move-piece", input: { piece: "f", place: { x: 5_000, y: 4_500 } } })).toEqual(only);
    expect(altered(plan, { name: "move-piece", input: { piece: "f", place: { x: 5_000, y: 4_000, angle: 30 } } })).toEqual(only);
    for (const setting of [{ width: 1_000 }, { height: 900 }, { aboveFloor: 100 }, { name: "Coats" }]) {
      expect(altered(plan, { name: "set-piece", input: { piece: "f", ...setting } })).toEqual(only);
    }
    expect(altered(plan, { name: "delete-pieces", input: { pieces: ["f"] } })).toEqual({ walls: [], openings: [], pieces: [] });
  });

  test("a piece that a wall moves aside, and not one that it doesn't reach", () => {
    const plan = withPiece(withPiece(rectangle, "f", 9_250, 4_000), "other", 5_000, 4_000);
    expect(altered(plan, move(RIGHT, 500))).toEqual({ walls: [RIGHT], openings: [], pieces: ["f"] });
  });

  test("nothing when something is only deleted or named", () => {
    expect(altered(partitioned(), { name: "delete-walls", input: { walls: ["p"] } })).toEqual({ walls: [], openings: [], pieces: [] });
    expect(altered(rectangle, { name: "name-room", input: { x: 5_000, y: 4_000, name: "Hall" } })).toEqual({ walls: [], openings: [], pieces: [] });
  });
});

describe("the news", () => {
  test("says who did what, and where, for 4 seconds", () => {
    const { send, news } = connected();
    expect(news()).toBeUndefined();
    send("Make it smaller", move(RIGHT, -500));
    expect(news()).toMatchObject({ message: "Claude: Make it smaller", walls: [RIGHT], openings: [], pieces: [] });
    vi.advanceTimersByTime(3_900);
    expect(news()).toBeDefined();
    vi.advanceTimersByTime(200);
    expect(news()).toBeUndefined();
  });

  test("a newer change takes its place, for 4 seconds of its own", () => {
    const { send, news } = connected();
    send("First", move(RIGHT, -500));
    const first = news();
    vi.advanceTimersByTime(3_000);
    send(undefined, move(BOTTOM, -500));
    expect(news()).toMatchObject({ message: "Claude: Move wall", walls: [BOTTOM] });
    expect(news()?.id).not.toBe(first?.id);
    vi.advanceTimersByTime(3_000);
    expect(news()).toBeDefined();
    vi.advanceTimersByTime(1_100);
    expect(news()).toBeUndefined();
  });

  test("undo and redo by the user remove it, and a change by the user doesn't", () => {
    const { editor, send, news } = connected();
    send("Smaller", move(RIGHT, -500));
    editor.session.run({ commands: [call("move-wall", { wall: BOTTOM, distance: -100 })], origin: { kind: "user" } });
    expect(news()).toBeDefined();
    editor.undo();
    expect(news()).toBeUndefined();
    send("Again", move(BOTTOM, -200));
    editor.undo();
    editor.redo();
    expect(news()).toBeUndefined();
  });

  test("the user can do again what the assistant took back, which ends its message", () => {
    const { link, editor, send, news } = connected();
    send("Smaller", move(RIGHT, -500));
    link.ask({ action: "undo", version: `${editor.session.id}.1` });
    expect(news()).toBeDefined();
    editor.redo();
    expect(news()).toBeUndefined();
  });

  test("a new project removes it", async () => {
    const { editor, send, news } = connected();
    send("Smaller", move(RIGHT, -500));
    editor.undo();
    send("Again", move(RIGHT, -500));
    editor.session.undo();
    await editor.newProject();
    expect(news()).toBeUndefined();
  });

  test("nothing is said when nothing changed, when it was refused, or when it was a try", () => {
    const { link, editor, send, news } = connected();
    send("Nothing", { name: "set-locked", input: { walls: [TOP], locked: false } });
    send("Impossible", move(RIGHT, 50_000));
    // Also when there is an earlier step, which isn't news.
    editor.session.run({ commands: [call("move-wall", { wall: BOTTOM, distance: -100 })], origin: { kind: "user" } });
    expect(send("Nothing", { name: "set-locked", input: { walls: [TOP], locked: false } })).toMatchObject({ status: "changed" });
    link.ask({ action: "try", version: `${editor.session.id}.${editor.session.revision}`, commands: [move(RIGHT, -500)] });
    expect(news()).toBeUndefined();
  });

  test("tells that the assistant took back its own change", () => {
    const { link, editor, send, news } = connected();
    send("Smaller", move(RIGHT, -500));
    link.ask({ action: "undo", version: `${editor.session.id}.1` });
    expect(news()).toMatchObject({ message: "Claude: Undo “Smaller”", walls: [], openings: [], pieces: [] });
  });

  test("tells when the other side has gone, and not when the user disconnects", () => {
    const { link, news } = connected();
    link.last.on.gone();
    expect(news()).toMatchObject({ message: "Claude is disconnected", walls: [], openings: [], pieces: [] });
    const other = connected();
    other.editor.assistant.disconnect();
    expect(other.news()).toBeUndefined();
  });

  test("doesn't mention an assistant that was never approved", () => {
    const link = new FakeLink();
    const editor = new Editor(undefined, undefined, undefined, link);
    editor.openAssistant();
    editor.connectApp();
    link.last.on.proved("Claude");
    link.last.on.gone();
    expect(editor.getState().news).toBeUndefined();
  });
});

// What is shown after a change by an assistant. See "News" in data-model.md of the MCP server.
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { type Home, type Plan, Session, call, levelAt } from "../../src/core";
import { changesBetween } from "../../src/editor/changes";
import { Editor } from "../../src/editor/store";
import { BOTTOM, LEFT, RIGHT, TOP, partitioned, rectangle, withOpening, withPiece, homeWith, OneFloor, withLevels, withStep } from "../core/build";
import { FakeLink } from "./fake-link";

type Command = { name: string; input: object };
const move = (wall: string, distance: number): Command => ({ name: "move-wall", input: { wall, distance } });

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

function connected(plan: Plan | Home = rectangle) {
  const link = new FakeLink();
  const editor = new Editor("floors" in plan ? new Session(plan) : new OneFloor(plan), undefined, undefined, link);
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

describe("what a change has altered in steps and levels", () => {
  /** The left 4 metres of the room are 15 cm higher. */
  const divided = withLevels(withStep(rectangle, "t", [[4_000, 0], [4_000, 8_000]], TOP, BOTTOM), [1_000, 1_000, 150]);
  function altered(plan: Plan, ...commands: Command[]) {
    const session = new OneFloor(plan);
    expect(session.run({ commands, origin: { kind: "user" } })).toMatchObject({ status: "accepted" });
    const { levels, ...marks } = changesBetween(plan, session.plan);
    return { ...marks, heights: levels.map((at) => levelAt(session.plan, at)?.height) };
  }
  const only = (more: object) => ({ walls: [], openings: [], pieces: [], steps: [], heights: [], ...more });
  const set = (input: object): Command => ({ name: "set-level", input: { x: 1_000, y: 1_000, ...input } });

  test("a new step, and the side that got a height", () => {
    const add = { name: "add-step", input: { points: [{ wall: TOP, distance: 4_000 }, { wall: BOTTOM, distance: 6_000 }], newStep: "t" } };
    expect(altered(rectangle, add)).toEqual(only({ steps: ["t"], heights: [150] }));
  });

  test("a level with another height or ceiling, and not its step or the other side", () => {
    expect(altered(divided, set({ height: -300 }))).toEqual(only({ heights: [-300] }));
    expect(altered(divided, set({ ceiling: 2_200 }))).toEqual(only({ heights: [150] }));
    expect(altered(divided, set({ height: 150 }))).toEqual(only({}));
    expect(altered(rectangle, set({ height: -300 }))).toEqual(only({ heights: [-300] }));
  });

  test("not the furniture that goes up or down with its level", () => {
    expect(altered(withPiece(divided, "f", 2_000, 4_000), set({ height: -300 }))).toEqual(only({ heights: [-300] }));
  });

  test("a step that moved, and nothing when only a strip changes its level", () => {
    expect(altered(divided, { name: "move-step-line", input: { step: "t", line: 1, distance: 100 } })).toEqual(only({ steps: ["t"] }));
    expect(altered(divided, { name: "move-step-point", input: { step: "t", point: 1, to: { x: 4_500, y: 0 } } })).toEqual(only({ steps: ["t"] }));
  });

  test("not a step that only got longer with its wall", () => {
    expect(altered(divided, move(TOP, 500))).toEqual(only({ walls: [TOP] }));
  });

  test("the level that is left when a step is deleted, unless both were the same", () => {
    const remove = { name: "delete-steps", input: { steps: ["t"] } };
    expect(altered(divided, remove)).toEqual(only({ heights: [0] }));
    expect(altered({ ...divided, levels: [] }, remove)).toEqual(only({}));
  });

  test("the news marks them on the shown floor only", () => {
    const lower = (floor: string): Command => ({ name: "set-level", input: { floor, x: 1_000, y: 1_000, height: -300 } });
    const { send, news } = connected(homeWith([divided, divided]));
    send("Lower", lower("s2"));
    expect(news()).toMatchObject({ message: "Claude: Lower, on Floor 1", steps: [], levels: [] });
    send("Lower", lower("s1"));
    expect(news()).toMatchObject({ message: "Claude: Lower", steps: [], levels: [{}] });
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

describe("the news in a home with several floors", () => {
  const five: Home = { ...homeWith([rectangle, rectangle, rectangle, rectangle, rectangle]), ground: "s2" };
  const on = (floor: string, { name, input }: Command): Command => ({ name, input: { floor, ...input } });
  const smaller = move(RIGHT, -500);
  const remove = (floor: string): Command => ({ name: "delete-floor", input: { floor } });
  const add: Command = { name: "add-floor", input: { where: "above", walls: "none" } };

  function shows(shown: string, label: string | undefined, ...commands: Command[]) {
    const all = connected(five);
    all.editor.showFloor(shown);
    all.send(label, ...commands);
    return all;
  }

  test.each<[string, string, string | undefined, Command[], string]>([
    ["only the shown floor", "s2", "Smaller", [on("s2", smaller)], "Claude: Smaller"],
    ["another floor", "s2", "Add two bedrooms", [on("s3", smaller)], "Claude: Add two bedrooms, on Floor 1"],
    ["the shown floor and another one", "s2", "Smaller", [on("s3", smaller), on("s2", smaller)], "Claude: Smaller, on Ground floor and Floor 1"],
    ["three floors", "s2", "Smaller", [on("s1", smaller), on("s3", smaller), on("s4", smaller)], "Claude: Smaller, on Basement, Floor 1 and Floor 2"],
    ["more floors than there is space for", "s2", "Smaller", ["s1", "s3", "s4", "s5"].map((floor) => on(floor, smaller)), "Claude: Smaller, on 4 floors"],
    ["a new floor", "s2", undefined, [add], "Claude: Add floor, on Floor 4"],
    ["a new name", "s2", undefined, [{ name: "set-floor", input: { floor: "s3", name: "Attic" } }], "Claude: Change floor, on Attic"],
    ["another floor that is gone", "s2", undefined, [remove("s3")], "Claude: Delete floor, on Floor 1"],
    ["the shown floor that is gone", "s3", undefined, [remove("s3")], "Claude: Delete floor. Floor 1 is gone, this is Ground floor"],
    ["the lowest floor that is gone", "s1", undefined, [remove("s1")], "Claude: Delete floor. Basement is gone, this is Ground floor"],
  ])("about %s", (_what, shown, label, commands, message) => {
    expect(shows(shown, label, ...commands).news()?.message).toBe(message);
  });

  test("marks only what is on the shown floor", () => {
    expect(shows("s2", "Smaller", on("s3", smaller)).news()).toMatchObject({ walls: [], openings: [], pieces: [] });
    expect(shows("s2", "Both", on("s3", move(BOTTOM, -500)), on("s2", smaller)).news()).toMatchObject({ walls: [RIGHT] });
    // Nothing of the floor that is shown now has changed.
    expect(shows("s3", "Less", remove("s3")).news()).toMatchObject({ walls: [], openings: [], pieces: [] });
  });

  test("says where something was taken back", () => {
    const undo = ({ link, editor }: ReturnType<typeof shows>) => link.ask({ action: "undo", version: `${editor.session.id}.${editor.session.revision}` });
    const other = shows("s2", "Smaller", on("s3", smaller));
    undo(other);
    expect(other.news()?.message).toBe("Claude: Undo “Smaller”, on Floor 1");
    const added = shows("s5", "One more", add);
    added.editor.showFloor("s6");
    undo(added);
    expect(added.news()?.message).toBe("Claude: Undo “One more”. Floor 4 is gone, this is Floor 3");
  });
});

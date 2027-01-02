// What an assistant may do, whatever its tools send. The link is played by the test.
import { describe, expect, test } from "vitest";
import { type Result, largestMessage } from "../../src/bridge/messages";
import { type Home, type Plan, Session, call, levelAt, listCommands } from "../../src/core";
import { Assistant } from "../../src/editor/assistant";
import type { Files } from "../../src/editor/files";
import { Editor } from "../../src/editor/store";
import { BOTTOM, LEFT, RIGHT, TOP, partitioned, rectangle, withLock, withOpening, homeWith, withPiece, OneFloor, writePlan, withLevels, withStep } from "../core/build";
import { FakeLink } from "./fake-link";

function start(plan: Plan | Home = rectangle) {
  const files: Files = {
    choose: () => Promise.resolve({ file: { name: "Other.archi" }, read: () => Promise.resolve(writePlan(partitioned())) }),
    save: () => Promise.resolve({ name: "House.archi" }),
  };
  const editor = new Editor("floors" in plan ? new Session(plan) : new OneFloor(plan), { width: 1_280, height: 800 }, files);
  const link = new FakeLink();
  const seen: string[] = [];
  const assistant = new Assistant(editor, link, ({ state }) => seen.push(state));
  return { editor, link, assistant, seen };
}

function connected(plan?: Plan | Home, permission: "change" | "look" = "change") {
  const all = start(plan);
  all.assistant.open();
  all.link.last.on.proved("Claude");
  all.assistant.setPermission(permission);
  all.assistant.approve();
  return { ...all, version: () => versionOf(all.link.ask({ action: "read" })) };
}

function versionOf(result: Result | undefined): string {
  if (!result || !("version" in result)) throw new Error(`No version in ${JSON.stringify(result)}`);
  return result.version;
}

const move = (wall: string, distance: number) => ({ name: "move-wall", input: { wall, distance } });

describe("connecting", () => {
  test("nothing is looked for before the panel opens", () => {
    const { link, assistant } = start();
    expect(assistant.connection).toEqual({ state: "off" });
    expect(link.looks).toEqual([]);
  });

  test("goes from the code to the question, then on, and tells each time", () => {
    const { link, assistant, seen } = start();
    assistant.open();
    expect(assistant.connection).toEqual({ state: "code", code: link.last.code });
    link.last.on.proved("Claude");
    expect(assistant.connection).toEqual({ state: "asking", name: "Claude", permission: "change" });
    assistant.approve();
    expect(assistant.connection).toEqual({ state: "on", name: "Claude", permission: "change" });
    expect(link.sent).toEqual([{ type: "approved", permission: "change" }]);
    expect(seen).toEqual(["code", "asking", "on"]);
  });

  test("a new attempt has a new code, and starts with Look and change again", () => {
    const { link, assistant } = start();
    assistant.open();
    link.last.on.proved("Claude");
    assistant.setPermission("look");
    assistant.refuse();
    assistant.open();
    expect(link.looks).toHaveLength(2);
    expect(link.looks[0]?.code).not.toBe(link.looks[1]?.code);
    link.last.on.proved("Claude");
    expect(assistant.connection).toMatchObject({ permission: "change" });
  });

  test("opening the panel again changes nothing", () => {
    const { link, assistant } = start();
    assistant.open();
    assistant.open();
    link.last.on.proved("Claude");
    assistant.open();
    assistant.approve();
    assistant.open();
    expect(link.looks).toHaveLength(1);
    expect(assistant.connection.state).toBe("on");
  });

  test("closing the panel ends an attempt, and not a connection", () => {
    const { link, assistant } = start();
    assistant.open();
    assistant.closePanel();
    expect([assistant.connection.state, link.last.closed]).toEqual(["off", "disconnected"]);
    assistant.open();
    link.last.on.proved("Claude");
    assistant.closePanel();
    expect([assistant.connection.state, link.last.closed]).toEqual(["off", "refused"]);
    assistant.open();
    link.last.on.proved("Claude");
    assistant.approve();
    assistant.closePanel();
    expect([assistant.connection.state, link.last.closed]).toEqual(["on", undefined]);
  });

  test("refusing and disconnecting say so to the tools", () => {
    const { link, assistant } = start();
    assistant.open();
    link.last.on.proved("Claude");
    assistant.refuse();
    expect([assistant.connection.state, link.last.closed]).toEqual(["off", "refused"]);
    assistant.open();
    link.last.on.proved("Claude");
    assistant.approve();
    assistant.disconnect();
    expect([assistant.connection.state, link.last.closed]).toEqual(["off", "disconnected"]);
  });

  test("tools that are gone turn it off, whether the user had answered or not", () => {
    for (const answered of [false, true]) {
      const { link, assistant } = start();
      assistant.open();
      link.last.on.proved("Claude");
      if (answered) assistant.approve();
      link.last.on.gone();
      expect(assistant.connection).toEqual({ state: "off" });
    }
  });

  test("tools of another version are named, and the code stays", () => {
    const { link, assistant } = start();
    assistant.open();
    link.last.on.otherVersion("9.0.0");
    expect(assistant.connection).toEqual({ state: "code", code: link.last.code, otherVersion: "9.0.0" });
  });

  test("nothing from an attempt that has ended counts", () => {
    const { link, assistant } = start();
    assistant.open();
    const old = link.last.on;
    assistant.closePanel();
    old.proved("Claude");
    old.otherVersion("9.0.0");
    expect(assistant.connection.state).toBe("off");
    assistant.open();
    old.proved("Claude");
    expect(assistant.connection.state).toBe("code");
    link.last.on.proved("Claude");
    assistant.approve();
    old.gone();
    expect(assistant.connection.state).toBe("on");
    old.request({ type: "request", id: 99, action: "read" });
    expect(link.answerTo(99)).toBeUndefined();
  });

  test("a second assistant can't take the place of the one that asked", () => {
    const { link, assistant } = start();
    assistant.open();
    link.last.on.proved("Claude");
    link.last.on.proved("Impostor");
    expect(assistant.connection).toMatchObject({ name: "Claude" });
    assistant.approve();
    link.last.on.proved("Impostor");
    expect(assistant.connection).toMatchObject({ state: "on", name: "Claude" });
  });

  test("approving counts only when an assistant asks", () => {
    const { link, assistant } = start();
    assistant.approve();
    assistant.open();
    assistant.approve();
    assistant.refuse();
    expect(assistant.connection.state).toBe("code");
    expect(link.sent).toEqual([]);
  });
});

describe("before approval and after the end", () => {
  test("no request is answered, and nothing changes", () => {
    const { editor, link, assistant } = start();
    const before = editor.getState().plan;
    const version = `${editor.session.id}.0`;
    const tryEverything = () => [
      link.ask({ action: "read" }),
      link.ask({ action: "change", version, commands: [move(RIGHT, -500)] }),
      link.ask({ action: "try", version, commands: [move(RIGHT, -500)] }),
      link.ask({ action: "undo", version }),
    ];
    const nothing = [undefined, undefined, undefined, undefined];
    assistant.open();
    expect(tryEverything()).toEqual(nothing);
    link.last.on.proved("Claude");
    expect(tryEverything()).toEqual(nothing);
    assistant.approve();
    expect(link.ask({ action: "read" })).toBeDefined();
    assistant.disconnect();
    expect(tryEverything()).toEqual(nothing);
    expect(editor.getState().plan).toBe(before);
  });
});

describe("reading", () => {
  test("gives the plan, its version, the project, the selection and the permission", async () => {
    const { editor, link } = connected(withOpening(partitioned(), "d", TOP, 2_000));
    expect(link.ask({ action: "read" })).toMatchObject({
      status: "read",
      version: `${editor.session.id}.0`,
      project: "Untitled",
      selected: [],
      mayChange: true,
      plan: { unit: "mm", totalArea: 79.44 },
    });
    await editor.save();
    editor.select(["p", TOP]);
    expect(link.ask({ action: "read" })).toMatchObject({ project: "House", selected: [{ id: "p", kind: "partition" }, { id: TOP, kind: "wall" }] });
    editor.selectOpening("d");
    expect(link.ask({ action: "read" })).toMatchObject({ selected: [{ id: "d", kind: editor.getState().plan.openings.get("d")?.kind }] });
  });

  test("gives the furniture, what it covers, and the selected piece", () => {
    const { editor, link } = connected(withPiece(withOpening(rectangle, "o", TOP, 5_000), "f1", 5_000, 300));
    editor.selectPieceAt({ x: 5_000, y: 300 });
    expect(link.ask({ action: "read" })).toMatchObject({
      selected: [{ id: "f1", kind: "piece" }],
      plan: { floors: [{ pieces: [{ id: "f1", kind: "wardrobe", room: "Room" }], coverings: [{ piece: "f1", opening: "o" }] }] },
    });
  });

  test("is allowed when only looking, and says that changes aren't", () => {
    const { link } = connected(rectangle, "look");
    expect(link.ask({ action: "read" })).toMatchObject({ status: "read", mayChange: false });
  });
});

describe("changing", () => {
  test("applies several commands as one step, in the name of the assistant", () => {
    const { editor, link, version } = connected();
    const before = editor.getState().plan;
    const answer = link.ask({
      action: "change",
      version: version(),
      label: "Split the top",
      commands: [{ name: "split-wall", input: { wall: TOP, distance: 5_000 } }, move(RIGHT, -500)],
    });
    expect(answer).toMatchObject({ status: "changed", version: `${editor.session.id}.1`, floors: [{ floor: "s1", removed: [] }] });
    // The new corner and the second half.
    expect(answer?.status === "changed" && answer.floors[0]?.created).toHaveLength(2);
    expect(editor.session.history.done.map(({ label, origin }) => [label, origin])).toEqual([["Split the top", { kind: "agent", name: "Claude" }]]);
    expect(editor.getState().plan).toBe(editor.getState().plan);
    editor.undo();
    expect(editor.getState().plan).toBe(before);
  });

  test("takes the title of the command when there is no label", () => {
    const { editor, link, version } = connected();
    link.ask({ action: "change", version: version(), commands: [move(RIGHT, -500)] });
    expect(editor.session.history.done[0]?.label).toBe(listCommands().find(({ name }) => name === "move-wall")?.title);
  });

  test("doesn't list what a later command removed again", () => {
    const { link, version } = connected();
    const wall = { newWall: "new", kind: "partition", from: { wall: TOP, distance: 3_000 }, to: { x: 3_000, y: 4_000 } };
    const added = link.ask({ action: "try", version: version(), commands: [{ name: "add-wall", input: wall }] });
    expect(added).toMatchObject({ status: "tried", floors: [{ floor: "s1", created: expect.arrayContaining(["new"]) as unknown }] });
    const both = [{ name: "add-wall", input: wall }, { name: "delete-walls", input: { walls: ["new"] } }];
    expect(link.ask({ action: "change", version: version(), commands: both })).toMatchObject({ status: "changed", floors: [] });
  });

  test("lists a wall that takes the id of a deleted one as both", () => {
    const { link, version } = connected(partitioned());
    const wall = { newWall: "p", kind: "partition", from: { wall: TOP, distance: 3_000 }, to: { x: 3_000, y: 4_000 } };
    const commands = [{ name: "delete-walls", input: { walls: ["p"] } }, { name: "add-wall", input: wall }];
    const answer = link.ask({ action: "change", version: version(), commands });
    expect(answer).toMatchObject({ floors: [{ created: expect.arrayContaining(["p"]) as unknown, removed: expect.arrayContaining(["p"]) as unknown }] });
  });

  test("refuses all of it when one command is refused, and says which and why", () => {
    const { editor, link, version } = connected(withLock(rectangle, TOP));
    const before = editor.getState().plan;
    expect(link.ask({ action: "change", version: version(), commands: [move(LEFT, 0), move(RIGHT, -500)] })).toEqual({
      status: "refused",
      command: 1,
      name: "move-wall",
      refusal: { code: "impossible", message: expect.any(String) as unknown, reason: "locked", wall: TOP },
    });
    expect(link.ask({ action: "change", version: version(), commands: [{ name: "explode" }] })).toMatchObject({ status: "refused", name: "explode", refusal: { code: "unknown-command" } });
    expect(link.ask({ action: "change", version: version(), commands: [{ name: "move-wall" }] })).toMatchObject({ refusal: { code: "invalid-input", issues: expect.any(Array) as unknown } });
    expect(editor.getState().plan).toBe(before);
  });

  test("needs the version that is on screen, of this project", async () => {
    const { editor, link, version } = connected();
    const old = version();
    editor.session.run({ commands: [call("move-wall", { wall: RIGHT, distance: -500 })], origin: { kind: "user" } });
    const { plan } = editor.getState();
    const { id } = editor.session;
    for (const wrong of [old, "", "nonsense", `${id}.`, `${id}.1.0`, `${id}.01`, `${id}.1 `, `other.1`, `${id}.NaN`]) {
      expect(link.ask({ action: "change", version: wrong, commands: [move(RIGHT, -500)] })).toEqual({ status: "outdated" });
      expect(link.ask({ action: "try", version: wrong, commands: [move(RIGHT, -500)] })).toEqual({ status: "outdated" });
      expect(link.ask({ action: "undo", version: wrong })).toEqual({ status: "outdated" });
    }
    expect(editor.getState().plan).toBe(plan);

    const before = version();
    await editor.save();
    await editor.open();
    expect(link.ask({ action: "change", version: before, commands: [move(RIGHT, -500)] })).toEqual({ status: "outdated" });
    expect(link.ask({ action: "read" })).toMatchObject({ project: "Other", version: `${editor.session.id}.0` });
    expect(link.ask({ action: "change", version: version(), commands: [move(RIGHT, -500)] })).toMatchObject({ status: "changed" });
  });

  test("locks and unlocks only on its own", () => {
    const { editor, link, version } = connected();
    const lock = (locked: boolean) => ({ name: "set-locked", input: { walls: [TOP], locked } });
    for (const commands of [[lock(true), move(RIGHT, 1)], [move(RIGHT, 1), lock(false)]]) {
      expect(link.ask({ action: "change", version: version(), commands })).toEqual({ status: "lock-apart" });
      expect(link.ask({ action: "try", version: version(), commands })).toEqual({ status: "lock-apart" });
    }
    expect(editor.session.history.done).toEqual([]);
    expect(link.ask({ action: "change", version: version(), commands: [lock(true)] })).toMatchObject({ status: "changed" });
    expect(editor.getState().plan.walls.get(TOP)?.locked).toBe(true);
  });
});

describe("warnings", () => {
  /** With a window that starts at 90 cm, and a wardrobe far from it. */
  const plan = withPiece(withOpening(rectangle, "o", TOP, 5_000), "f1", 5_000, 4_000);
  const covered = withPiece(plan, "f1", 5_000, 300);
  const why = "The wardrobe is 200 cm high, the window starts at 90 cm";
  const under = { x: 5_000, y: 300 };

  const low = withPiece(plan, "f1", 5_000, 300, { height: 800 });
  const near = withPiece(plan, "f1", 5_000, 1_300);

  test.each<[string, Plan, string, object, string, string?]>([
    ["a piece that is placed", plan, "place-piece", { kind: "wardrobe", place: { wall: TOP, side: "right", at: 5_000 }, newPiece: "f9" }, why, "f9"],
    ["a piece that is moved", plan, "move-piece", { piece: "f1", place: under }, why],
    ["a piece that gets higher", low, "set-piece", { piece: "f1", height: 2_000 }, why],
    ["an opening that is moved", withPiece(plan, "f1", 2_000, 300), "move-opening", { opening: "o", at: 2_000 }, why],
    ["a window that is lowered", low, "set-opening", { opening: "o", aboveFloor: 700 }, "The wardrobe is 80 cm high, the window starts at 70 cm"],
    ["a wall that comes nearer", near, "move-wall", { wall: TOP, distance: 950 }, why],
    ["a piece that a wall moves aside", near, "move-wall", { wall: TOP, distance: 1_200 }, why],
  ])("come from %s, when changing and when trying", (_name, start, name, input, message, piece = "f1") => {
    const { editor, link, version } = connected(start);
    const warnings = [{ floor: "s1", piece, opening: "o", message }];
    const commands = [{ name, input }];
    expect(link.ask({ action: "try", version: version(), commands })).toMatchObject({ status: "tried", warnings });
    expect(editor.session.revision).toBe(0);
    expect(link.ask({ action: "change", version: version(), commands })).toMatchObject({ status: "changed", warnings });
    expect(editor.session.revision).toBe(1);
    // Taking it back gives a plan that was there before.
    expect(link.ask({ action: "undo", version: version() })).not.toHaveProperty("warnings");
  });

  test("come from an opening that is placed behind a piece", () => {
    const { link, version } = connected(withPiece(rectangle, "f1", 5_000, 300));
    const commands = [{ name: "place-opening", input: { wall: TOP, at: 5_000, kind: "door", newOpening: "d" } }];
    expect(link.ask({ action: "change", version: version(), commands })).toMatchObject({ warnings: [{ piece: "f1", opening: "d", message: "The wardrobe is in front of the door" }] });
  });

  test("only tell what wasn't covered before, and what is still covered in the end", () => {
    const { link, version } = connected(covered);
    const ask = (...commands: { name: string; input: object }[]) => link.ask({ action: "change", version: version(), commands });
    expect(ask(move(BOTTOM, -100))).toMatchObject({ status: "changed", warnings: [] });
    expect(ask({ name: "set-piece", input: { piece: "f1", height: 1_800 } })).toMatchObject({ status: "changed", warnings: [] });
    const second = { name: "place-piece", input: { kind: "wardrobe", place: { x: 6_400, y: 300 }, newPiece: "f2" } };
    expect(ask(second)).toMatchObject({ warnings: [] });
    expect(ask({ name: "move-piece", input: { piece: "f2", place: { x: 5_900, y: 300 } } })).toMatchObject({ warnings: [{ piece: "f2", opening: "o" }] });
    const there = { name: "move-piece", input: { piece: "f1", place: { x: 5_000, y: 4_000 } } };
    ask(there);
    expect(ask({ name: "move-piece", input: { piece: "f1", place: under } }, there)).toMatchObject({ status: "changed", warnings: [] });
  });

  test("also tell of another opening that has the id of a deleted one", () => {
    const { link, version } = connected(covered);
    const door = { name: "place-opening", input: { wall: TOP, at: 5_000, kind: "door", newOpening: "o" } };
    const commands = [{ name: "delete-openings", input: { openings: ["o"] } }, door];
    expect(link.ask({ action: "change", version: version(), commands })).toMatchObject({ warnings: [{ piece: "f1", opening: "o", message: "The wardrobe is in front of the door" }] });
  });

  test("also tell of another piece that has the id of a deleted one, but not when nothing changes", () => {
    const { editor, link, version } = connected(covered);
    const gone = { name: "delete-pieces", input: { pieces: ["f1"] } };
    const place = (kind: string) => ({ name: "place-piece", input: { kind, place: under, newPiece: "f1" } });
    const commands = [gone, place("wardrobe")];
    expect(link.ask({ action: "change", version: version(), commands })).toMatchObject({ status: "changed", warnings: [] });
    expect(editor.session.revision).toBe(0);
    for (const action of ["try", "change"] as const) {
      expect(link.ask({ action, version: version(), commands: [gone, place("tall-cabinet")] })).toMatchObject({ warnings: [{ piece: "f1", opening: "o" }] });
    }
  });

  test("never keep a change from being made, and are given when only looking too", () => {
    const { editor, link, assistant, version } = connected(plan);
    const commands = [{ name: "move-piece", input: { piece: "f1", place: under } }];
    assistant.setPermission("look");
    expect(link.ask({ action: "change", version: version(), commands })).toEqual({ status: "look-only" });
    expect(link.ask({ action: "try", version: version(), commands })).toMatchObject({ warnings: [{ piece: "f1", opening: "o", message: why }] });
    assistant.setPermission("change");
    link.ask({ action: "change", version: version(), commands });
    expect(editor.getState().plan.pieces.get("f1")).toMatchObject(under);
  });
});

describe("what the user sees while the plan changes", () => {
  const send = ({ link, version }: ReturnType<typeof connected>, name: string, input: object) =>
    expect(link.ask({ action: "change", version: version(), commands: [{ name, input }] })).toMatchObject({ status: "changed" });

  test("the view stays, even when the plan gets larger or is replaced", () => {
    const all = connected();
    const { editor } = all;
    const { view, fitted } = editor.getState();
    send(all, "move-wall", { wall: RIGHT, distance: -5_000 });
    send(all, "start-plan", { shape: "l-shape" });
    expect(editor.getState()).toMatchObject({ view, fitted });
  });

  test("the selection and its settings stay when that wall is only changed", () => {
    const all = connected();
    const { editor } = all;
    editor.select([RIGHT]);
    editor.toggleSettings();
    send(all, "move-wall", { wall: RIGHT, distance: -500 });
    expect(editor.getState()).toMatchObject({ selection: [RIGHT], panel: "settings" });
    send(all, "set-thickness", { wall: TOP, thickness: 200 });
    expect(editor.getState()).toMatchObject({ selection: [RIGHT], panel: "settings" });
  });

  test("only what is gone leaves the selection", () => {
    const all = connected(partitioned());
    const { editor } = all;
    editor.select(["p", TOP]);
    send(all, "delete-walls", { walls: ["p"] });
    expect(editor.getState().selection).toEqual([TOP]);
  });

  test("another wall or opening with the id of a deleted one isn't selected", () => {
    const wall = { newWall: "p", kind: "partition", from: { wall: TOP, distance: 3_000 }, to: { x: 3_000, y: 4_000 } };
    const all = connected(withOpening(partitioned(), "o", TOP, 8_000));
    const { editor, link, version } = all;
    editor.select(["p", TOP]);
    link.ask({ action: "change", version: version(), commands: [{ name: "delete-walls", input: { walls: ["p"] } }, { name: "add-wall", input: wall }] });
    expect(editor.getState().selection).toEqual([TOP]);
    editor.selectOpening("o");
    const window = { wall: LEFT, at: 4_000, kind: "window", newOpening: "o" };
    link.ask({ action: "change", version: version(), commands: [{ name: "delete-openings", input: { openings: ["o"] } }, { name: "place-opening", input: window }] });
    expect(editor.getState().plan.openings.has("o")).toBe(true);
    expect(editor.getState().opening).toBeUndefined();
  });

  test("a new plan leaves nothing selected, and closes only the settings", () => {
    for (const panel of ["build", "settings"] as const) {
      const all = connected();
      const { editor } = all;
      editor.select([TOP]);
      if (panel === "build") editor.toggleBuild();
      else editor.toggleSettings();
      send(all, "start-plan", { shape: "l-shape" });
      expect(editor.getState().selection).toEqual([]);
      expect(editor.getState().panel).toBe(panel === "build" ? "build" : undefined);
    }
  });

  test("trying leaves everything", () => {
    const { editor, link, version } = connected();
    editor.select([TOP]);
    const before = editor.getState();
    link.ask({ action: "try", version: version(), commands: [{ name: "start-plan", input: { shape: "blank" } }] });
    expect(editor.getState()).toBe(before);
  });
});

describe("what is selected, after each kind of change", () => {
  const plan = () => withOpening(partitioned(), "d", "p", 2_000, "door");
  const partition = { from: { wall: TOP, distance: 7_000 }, to: { x: 7_000, y: 3_000 }, kind: "partition" };

  test.each<[string, object]>([
    ["add-wall", partition],
    ["move-wall", { wall: "p", distance: 300 }],
    ["split-wall", { wall: "p", distance: 5_000 }],
    ["set-thickness", { wall: "p", thickness: 100 }],
    ["set-locked", { walls: ["p"], locked: true }],
    ["place-opening", { wall: "p", at: 5_000, kind: "door" }],
    ["delete-openings", { openings: ["d"] }],
    ["delete-walls", { walls: [LEFT] }],
    ["name-room", { x: 1_000, y: 1_000, name: "Bath" }],
  ])("%s keeps the partition selected, for the user and for the assistant", (name, input) => {
    const { editor, link, version } = connected(plan());
    editor.select(["p"]);
    expect(link.ask({ action: "change", version: version(), commands: [{ name, input }] })).toMatchObject({ status: "changed" });
    expect(editor.getState().selection).toEqual(["p"]);
    expect(link.ask({ action: "read" })).toMatchObject({ selected: [{ id: "p", kind: "partition" }] });
  });

  test.each<[string, object]>([
    ["move-opening", { opening: "d", at: 5_000 }],
    ["move-opening", { opening: "d", wall: TOP, at: 8_000 }],
    ["set-opening", { opening: "d", width: 800 }],
    ["add-wall", partition],
  ])("%s keeps the door selected", (name, input) => {
    const { editor, link, version } = connected(plan());
    editor.selectOpening("d");
    expect(link.ask({ action: "change", version: version(), commands: [{ name, input }] })).toMatchObject({ status: "changed" });
    expect(link.ask({ action: "read" })).toMatchObject({ selected: [{ id: "d", kind: "door" }] });
  });

  test("a door goes with its wall, and then nothing is selected", () => {
    const { editor, link, version } = connected(plan());
    editor.selectOpening("d");
    link.ask({ action: "change", version: version(), commands: [{ name: "delete-walls", input: { walls: ["p"] } }] });
    expect(link.ask({ action: "read" })).toMatchObject({ selected: [] });
  });

  test.each<[string, object, boolean]>([
    ["move-piece", { piece: "f1", place: { x: 7_000, y: 5_000 } }, true],
    ["set-piece", { piece: "f1", width: 2_000 }, true],
    ["add-wall", partition, true],
    ["delete-pieces", { pieces: ["f1"] }, false],
  ])("after %s a piece is selected only when it is still there", (name, input, stays) => {
    const { editor, link, version } = connected(withPiece(plan(), "f1", 8_000, 5_000));
    editor.selectPieceAt({ x: 8_000, y: 5_000 });
    expect(link.ask({ action: "change", version: version(), commands: [{ name, input }] })).toMatchObject({ status: "changed" });
    expect(link.ask({ action: "read" })).toMatchObject({ selected: stays ? [{ id: "f1", kind: "piece" }] : [] });
  });

  test("another piece with the id of a deleted one isn't selected", () => {
    const { editor, link, version } = connected(withPiece(plan(), "f1", 8_000, 5_000));
    editor.selectPieceAt({ x: 8_000, y: 5_000 });
    const other = { name: "place-piece", input: { kind: "sofa", place: { x: 8_000, y: 5_000 }, newPiece: "f1" } };
    link.ask({ action: "change", version: version(), commands: [{ name: "delete-pieces", input: { pieces: ["f1"] } }, other] });
    expect(link.ask({ action: "read" })).toMatchObject({ selected: [], plan: { floors: [{ pieces: [{ id: "f1", kind: "sofa" }] }] } });
  });

  test("selecting something else shows at the next reading, with the same version", () => {
    const { editor, link } = connected(plan());
    editor.select(["p"]);
    const first = link.ask({ action: "read" });
    editor.select([TOP]);
    const second = link.ask({ action: "read" });
    expect(second).toMatchObject({ selected: [{ id: TOP, kind: "wall" }] });
    expect(versionOf(second)).toBe(versionOf(first));
  });
});

describe("trying", () => {
  test("gives the plan as it would be, and changes nothing", () => {
    const { editor, link, version } = connected();
    const before = editor.getState().plan;
    const tried = link.ask({ action: "try", version: version(), commands: [move(RIGHT, -1_000)] });
    expect(tried).toMatchObject({ status: "tried", floors: [{ floor: "s1", created: [], removed: [] }], plan: { totalArea: 88 } });
    expect([editor.getState().plan, editor.session.revision]).toEqual([before, 0]);
  });
});

describe("looking only", () => {
  test("refuses every command that changes something, and undo, but not trying", () => {
    const { editor, link, version } = connected(rectangle, "look");
    for (const { name, capability } of listCommands()) {
      const answer = link.ask({ action: "change", version: version(), commands: [{ name }] });
      expect(answer?.status, name).toBe(capability === "read" ? "changed" : "look-only");
    }
    expect(link.ask({ action: "change", version: version(), commands: [{ name: "describe-plan" }, move(RIGHT, 1)] })).toEqual({ status: "look-only" });
    expect(link.ask({ action: "undo", version: version() })).toEqual({ status: "look-only" });
    expect(link.ask({ action: "try", version: version(), commands: [move(RIGHT, -500)] })).toMatchObject({ status: "tried" });
    expect(editor.session.revision).toBe(0);
  });

  test("can be switched while connected, and the tools are told", () => {
    const { link, assistant, version } = connected();
    assistant.setPermission("look");
    expect(link.sent.at(-1)).toEqual({ type: "permission", permission: "look" });
    expect(link.ask({ action: "change", version: version(), commands: [move(RIGHT, -500)] })).toEqual({ status: "look-only" });
    assistant.setPermission("change");
    expect(link.ask({ action: "change", version: version(), commands: [move(RIGHT, -500)] })).toMatchObject({ status: "changed" });
  });
});

describe("undoing", () => {
  test("reverses its own last change, and never one of the user", () => {
    const { editor, link, version } = connected();
    const before = editor.getState().plan;
    link.ask({ action: "change", version: version(), label: "Smaller", commands: [move(RIGHT, -500)] });
    expect(link.ask({ action: "undo", version: version() })).toEqual({ status: "undone", label: "Smaller", version: `${editor.session.id}.2` });
    expect(editor.getState().plan).toBe(before);
    expect(link.ask({ action: "undo", version: version() })).toEqual({ status: "nothing-to-undo" });
    editor.session.run({ commands: [call("move-wall", { wall: RIGHT, distance: -500 })], origin: { kind: "user" } });
    expect(link.ask({ action: "undo", version: version() })).toEqual({ status: "nothing-to-undo" });
    expect(editor.session.history.done).toHaveLength(1);
  });
});

describe("steps and levels", () => {
  /** The left 4 metres of the room are 15 cm higher. */
  const divided = withLevels(withStep(rectangle, "t", [[4_000, 0], [4_000, 8_000]], TOP, BOTTOM), [1_000, 1_000, 150]);
  const LEFT_SIDE = { x: 1_000, y: 6_000 };
  const set = (input: object) => ({ name: "set-level", input: { ...LEFT_SIDE, ...input } });
  const remove = { name: "delete-steps", input: { steps: ["t"] } };
  const add = (x: number, newStep: string) => ({ name: "add-step", input: { points: [{ x, y: 0 }, { x, y: 8_000 }].map(({ x: at }, i) => (i === 0 ? { wall: TOP, distance: at } : { wall: BOTTOM, distance: 10_000 - at })), newStep } });

  function open(plan: Plan | Home = divided, permission: "change" | "look" = "change") {
    const all = connected(plan, permission);
    const { editor, link, version } = all;
    const change = (...commands: { name: string; input: object }[]) => link.ask({ action: "change", version: version(), label: "By Claude", commands });
    return { ...all, state: editor.getState, change, height: (at = LEFT_SIDE) => levelAt(editor.getState().plan, at)?.height };
  }

  test("reading says which step or level is selected", () => {
    const { editor, link } = open();
    editor.selectStep("t", 0);
    expect(link.ask({ action: "read" })).toMatchObject({ selected: [{ id: "t", kind: "step" }] });
    editor.openLevel(LEFT_SIDE);
    const answer = link.ask({ action: "read" });
    const [selected] = answer?.status === "read" ? answer.selected : [];
    expect(selected).toEqual({ kind: "level", x: expect.any(Number) as number, y: expect.any(Number) as number });
    // That point is what set-level needs.
    expect(selected?.kind === "level" && levelAt(editor.getState().plan, selected)?.height).toBe(150);
    editor.select([TOP]);
    expect(link.ask({ action: "read" })).toMatchObject({ selected: [{ id: TOP }] });
  });

  test("a new step is answered with a point in the side that got a height, also when trying", () => {
    const { link, version, change, height } = open(rectangle);
    const commands = [add(3_000, "t")];
    const floors = [{ floor: "s1", created: ["t"], removed: [], raised: [{ step: "t", x: expect.any(Number) as number, y: expect.any(Number) as number }] }];
    expect(link.ask({ action: "try", version: version(), commands })).toMatchObject({ status: "tried", floors });
    expect(height()).toBe(0);
    const answer = change(...commands);
    expect(answer).toMatchObject({ status: "changed", floors });
    const [raised] = answer?.status === "changed" ? (answer.floors[0]?.raised ?? []) : [];
    expect(raised?.x).toBeLessThan(3_000);
    expect(height()).toBe(150);
  });

  test("several new steps are answered one by one, and one that is deleted again not at all", () => {
    const { change } = open(rectangle);
    expect(change(add(3_000, "a"), add(8_000, "b"), add(5_000, "c"), { name: "delete-steps", input: { steps: ["c"] } })).toMatchObject({
      floors: [{ created: ["a", "b"], removed: [], raised: [{ step: "a" }, { step: "b" }] }],
    });
  });

  test("a deleted step is gone, and nothing was raised", () => {
    const answer = open().change(remove);
    expect(answer).toMatchObject({ status: "changed", floors: [{ floor: "s1", created: [], removed: ["t"] }] });
    expect(answer?.status === "changed" && answer.floors[0]).not.toHaveProperty("raised");
  });

  test("a refusal names the step, or says what reaches the ceiling", () => {
    const { change, state } = open();
    expect(change(add(4_000, "t2"))).toMatchObject({ status: "refused", refusal: { code: "impossible", step: "t" } });
    expect(change(set({ height: 2_500 }))).toMatchObject({ status: "refused", refusal: { reason: "reaches-ceiling", message: "Room at +250 cm would reach the ceiling." } });
    expect(change({ name: "delete-steps", input: { steps: ["t9"] } })).toMatchObject({ status: "refused", refusal: { code: "unknown-element", id: "t9" } });
    expect(state().plan).toBe(divided);
  });

  test("warnings come from a height too, and not that an opening is now at another height above the floor", () => {
    const tall = withPiece(withOpening(divided, "o", TOP, 2_000), "f1", 2_000, 5_000, { height: 2_300 });
    const { change } = open(tall);
    expect(change(set({ height: 100 }))).toMatchObject({ status: "changed", warnings: [] });
    expect(change(set({ height: 300 }))).toMatchObject({ status: "changed", warnings: [{ floor: "s1", piece: "f1", message: expect.stringContaining("the ceiling") as string }] });
  });

  test("with “Look only”, no step or level can be changed, but it can be tried", () => {
    const { link, version, state } = open(divided, "look");
    const all = [add(8_000, "t2"), { name: "move-step-line", input: { step: "t", line: 1, distance: 100 } }, { name: "move-step-point", input: { step: "t", point: 1, to: { x: 4_500, y: 0 } } }, set({ height: 0 }), remove];
    for (const command of all) {
      expect(link.ask({ action: "change", version: version(), commands: [command] }), command.name).toEqual({ status: "look-only" });
      expect(link.ask({ action: "try", version: version(), commands: [command] }), command.name).toMatchObject({ status: "tried" });
    }
    expect(state().plan).toBe(divided);
  });

  test("the selected step stays when it is moved, and not when another one has its id", () => {
    const { editor, state, change } = open();
    editor.selectStep("t", 0);
    change({ name: "move-step-line", input: { step: "t", line: 1, distance: 100 } });
    expect(state().step).toEqual({ id: "t", line: 0 });
    change(remove, add(6_000, "t"));
    expect(state().step).toBeUndefined();
  });

  test("after a new plan, a step with the id of an earlier one isn't selected", () => {
    const { editor, state, change } = open();
    editor.selectStep("t", 0);
    expect(change({ name: "start-plan", input: { shape: "rectangle" } }, add(4_000, "t"))).toMatchObject({ status: "changed" });
    expect(state().plan.steps.has("t")).toBe(true);
    expect(state().step).toBeUndefined();
  });

  test("a floor that is deleted takes its steps along, and a copy of its walls has none", () => {
    const { change } = open(homeWith([rectangle, divided]));
    const remove_ = { name: "delete-floor", input: { floor: "s2" } };
    const again = { name: "add-floor", input: { where: "above", walls: "same", newFloor: "s2" } };
    const answer = change(remove_, again);
    expect(answer).toMatchObject({ floors: [{ floor: "s2", removed: expect.arrayContaining(["t", TOP]) as unknown, isNew: true, isGone: true }] });
    expect(answer?.status === "changed" && answer.floors[0]?.created).not.toContain("t");
  });

  test("its own change is taken back, with the heights", () => {
    const { link, version, change, state, height } = open();
    change(set({ height: -300 }), { name: "move-step-line", input: { step: "t", line: 1, distance: 100 } });
    expect(height()).toBe(-300);
    expect(link.ask({ action: "undo", version: version() })).toMatchObject({ status: "undone", label: "By Claude" });
    expect(state().plan).toBe(divided);
  });
});

describe("several floors", () => {
  const furnished = withPiece(withOpening(rectangle, "o", TOP, 5_000), "f1", 5_000, 4_000);
  /** A basement, the ground floor and one above it, with the same ids on each. */
  const three = homeWith([rectangle, furnished, furnished], { ground: "s2" });
  const on = (floor: string, { name, input }: { name: string; input: object }) => ({ name, input: { floor, ...input } });
  const wardrobe = { name: "move-piece", input: { piece: "f1", place: { x: 5_000, y: 300 } } };
  const WHY = "The wardrobe is 200 cm high, the window starts at 90 cm";
  const HIGH = "The wardrobe goes up to 200 cm, the ceiling is at 190 cm";

  function open(home: Home = three, shown = "s2", permission: "change" | "look" = "change") {
    const all = connected(home, permission);
    const { editor, link, version } = all;
    editor.showFloor(shown);
    const state = editor.getState;
    const change = (...commands: { name: string; input: object }[]) => link.ask({ action: "change", version: version(), label: "By Claude", commands });
    const undo = () => link.ask({ action: "undo", version: version() });
    return { ...all, state, change, undo };
  }

  test("reading gives all of them, the one that is shown and what is selected on it", () => {
    const { editor, link } = open();
    editor.select([TOP]);
    const whole = [{ id: "s1", name: "Basement" }, { id: "s2", name: "Ground floor", isGround: true }, { id: "s3", name: "Floor 1" }];
    expect(link.ask({ action: "read" })).toMatchObject({ status: "read", shown: "s2", selected: [{ id: TOP }], plan: { floors: whole } });
    editor.showFloor("s3");
    expect(link.ask({ action: "read" })).toMatchObject({ shown: "s3", selected: [] });
  });

  test("reading one gives the others in a few words, and says when there is no such floor", () => {
    const { link } = open();
    const answer = link.ask({ action: "read", floor: "s3" });
    const floors = answer?.status === "read" ? (answer.plan as { floors: object[] }).floors : [];
    expect(floors.map((floor) => "walls" in floor)).toEqual([false, false, true]);
    expect(link.ask({ action: "read", floor: "s9" })).toMatchObject({ status: "refused", name: "describe-plan", refusal: { code: "unknown-element", id: "s9" } });
  });

  test("the same id on another floor is another thing: it alone changes, and the selection stays", () => {
    const { editor, state, change } = open();
    editor.selectPieceAt({ x: 5_000, y: 4_000 });
    const before = state().home;
    expect(change(on("s3", { name: "delete-pieces", input: { pieces: ["f1"] } }))).toMatchObject({ status: "changed", floors: [{ floor: "s3", created: [], removed: ["f1"] }] });
    expect(state()).toMatchObject({ floor: "s2", piece: "f1" });
    expect(state().home.floors[1]).toBe(before.floors[1]);
    expect(state().home.floors[2]?.plan.pieces.size).toBe(0);
  });

  test("a change without its floor is refused, and says which there are", () => {
    const { change, state } = open();
    expect(change(move(RIGHT, -500))).toMatchObject({ status: "refused", refusal: { code: "invalid-input", message: expect.stringContaining("s1 is Basement, s2 is Ground floor, s3 is Floor 1") as string } });
    expect(state().home).toBe(three);
  });

  test("a refusal says on which floor it is", () => {
    const { change } = open({ ...three, floors: three.floors.map((floor) => (floor.id === "s3" ? { ...floor, plan: withLock(rectangle, RIGHT) } : floor)) });
    expect(change(on("s2", move(RIGHT, -500)), on("s3", move(RIGHT, -500)))).toMatchObject({ status: "refused", command: 1, refusal: { reason: "locked", wall: RIGHT, floor: "s3" } });
  });

  test("one change to several floors answers for each, from the lowest, and is one step", () => {
    const { editor, state, change } = open();
    const split = { name: "split-wall", input: { wall: TOP, distance: 2_000, newWall: "half", newCorner: "cut" } };
    // On the ground floor, nothing is different in the end.
    const back = [on("s2", move(RIGHT, -500)), on("s2", move(RIGHT, 500))];
    const both = change(on("s3", split), on("s1", split), on("s3", { name: "delete-pieces", input: { pieces: ["f1"] } }), ...back);
    const created = expect.arrayContaining(["half"]) as unknown;
    expect(both).toMatchObject({ status: "changed", floors: [{ floor: "s1", created, removed: [] }, { floor: "s3", created, removed: ["f1"] }] });
    expect(editor.session.history.done).toHaveLength(1);
    editor.undo();
    expect(state().home).toEqual(three);
  });

  test("a floor that is added, with what is on it, is new, and one that is deleted is gone", () => {
    const { state, change, undo } = open();
    const added = change({ name: "add-floor", input: { where: "above", walls: "same", newFloor: "top" } }, on("top", { name: "name-room", input: { x: 5_000, y: 4_000, name: "Attic" } }));
    expect(added).toMatchObject({ floors: [{ floor: "top", created: expect.arrayContaining([TOP, RIGHT]) as unknown, removed: [], isNew: true }] });
    expect(state()).toMatchObject({ floor: "s2", home: { floors: [{}, {}, {}, { id: "top" }] } });
    expect(undo()).toMatchObject({ status: "undone" });
    expect(state().home).toEqual(three);

    const deleted = change({ name: "delete-floor", input: { floor: "s3" } });
    expect(deleted).toMatchObject({ floors: [{ floor: "s3", created: [], removed: expect.arrayContaining([TOP, "f1", "o"]) as unknown, isGone: true }] });
    expect(deleted?.status === "changed" && deleted.floors[0]).not.toHaveProperty("isNew");
  });

  test("one that is added and deleted again isn't mentioned, and another one with the id of a deleted one is both", () => {
    const { link, version, change } = open();
    const add = { name: "add-floor", input: { where: "above", walls: "none", newFloor: "s3" } };
    const remove = { name: "delete-floor", input: { floor: "s3" } };
    const other = { name: "add-floor", input: { where: "above", walls: "none", newFloor: "s4" } };
    expect(link.ask({ action: "try", version: version(), commands: [other, { name: "delete-floor", input: { floor: "s4" } }] })).toMatchObject({ status: "tried", floors: [] });
    expect(change(remove, add)).toMatchObject({ floors: [{ floor: "s3", created: [], removed: expect.arrayContaining(["f1"]) as unknown, isNew: true, isGone: true }] });
  });

  test("the only floor can't be deleted, and nothing changes", () => {
    const { state, change, editor } = open(homeWith([rectangle]), "s1");
    expect(change({ name: "delete-floor", input: { floor: "s1" } })).toMatchObject({ status: "refused", refusal: { reason: "last-floor" } });
    expect(editor.session.history.done).toEqual([]);
    expect(state().floor).toBe("s1");
  });

  test("warnings say on which floor they are, also for something too tall", () => {
    const { link, version, change } = open();
    const covering = (floor: string) => ({ floor, piece: "f1", opening: "o", message: WHY });
    const commands = [on("s3", wardrobe), on("s2", wardrobe)];
    expect(link.ask({ action: "try", version: version(), commands })).toMatchObject({ warnings: [covering("s2"), covering("s3")] });
    expect(change(on("s3", wardrobe))).toMatchObject({ warnings: [covering("s3")] });
    // Only what is new, on any floor.
    expect(change(on("s2", wardrobe))).toMatchObject({ warnings: [covering("s2")] });
    const low = (floor: string, ceiling: number) => ({ name: "set-floor", input: { floor, ceiling } });
    const lower = change(low("s3", 1_900));
    expect(lower).toMatchObject({ floors: [{ floor: "s3", created: [], removed: [] }], warnings: [{ floor: "s3", piece: "f1", message: HIGH }, { floor: "s3", opening: "o" }] });
    expect(lower?.status === "changed" && lower.warnings[0]).not.toHaveProperty("opening");
    expect(change(low("s3", 1_800))).toMatchObject({ status: "changed", warnings: [] });
    expect(change(on("s2", { name: "set-piece", input: { piece: "f1", height: 2_600 } }))).toMatchObject({ warnings: [{ floor: "s2", piece: "f1" }] });
  });

  test("warnings are given for all of a new floor with the id of a deleted one", () => {
    const low = homeWith([rectangle, withPiece(rectangle, "f1", 5_000, 4_000, { height: 2_600 })]);
    const { change } = open(low, "s1");
    const place = { name: "place-piece", input: { floor: "s2", kind: "wardrobe", place: { x: 5_000, y: 4_000 }, newPiece: "f1" } };
    const commands = [{ name: "delete-floor", input: { floor: "s2" } }, { name: "add-floor", input: { where: "above", walls: "same", newFloor: "s2" } }, place, on("s2", { name: "set-piece", input: { piece: "f1", height: 2_700 } })];
    expect(change(...commands)).toMatchObject({ warnings: [{ floor: "s2", piece: "f1" }] });
  });

  test("with “Look only”, no floor can be added, set or deleted, but it can be tried", () => {
    const { link, version, state } = open(three, "s2", "look");
    for (const command of [{ name: "add-floor", input: { where: "above", walls: "same" } }, { name: "set-floor", input: { floor: "s3", name: "Attic" } }, { name: "delete-floor", input: { floor: "s3" } }]) {
      expect(link.ask({ action: "change", version: version(), commands: [command] })).toEqual({ status: "look-only" });
      expect(link.ask({ action: "try", version: version(), commands: [command] })).toMatchObject({ status: "tried", floors: [{}] });
    }
    expect(state().home).toBe(three);
  });

  test("undoing a change on another floor leaves the user where they are, with what is selected", () => {
    const { editor, state, change, undo } = open();
    editor.select([RIGHT]);
    change(on("s3", { name: "delete-walls", input: { walls: [RIGHT] } }));
    expect(undo()).toMatchObject({ status: "undone", label: "By Claude" });
    expect(state().home).toEqual(three);
    expect(state()).toMatchObject({ floor: "s2", selection: [RIGHT] });
  });

  test("when the shown floor is deleted, the nearest one is shown, also when another one has its id", () => {
    const remove = { name: "delete-floor", input: { floor: "s3" } };
    for (const commands of [[remove], [remove, { name: "add-floor", input: { where: "above", walls: "same", newFloor: "s3" } }]]) {
      const { editor, state, change } = open(three, "s3");
      editor.select([TOP]);
      change(...commands);
      expect(state()).toMatchObject({ floor: "s2", selection: [] });
      expect(state().plan).toBe(state().home.floors[1]?.plan);
    }
  });

  test("when undoing takes the shown floor away, the nearest one is shown", () => {
    const again = [{ name: "delete-floor", input: { floor: "s3" } }, { name: "add-floor", input: { where: "above", walls: "none", newFloor: "s3" } }];
    for (const commands of [[{ name: "add-floor", input: { where: "above", walls: "none", newFloor: "s4" } }], again]) {
      const { editor, state, change, undo } = open();
      change(...commands);
      editor.showFloor(commands === again ? "s3" : "s4");
      undo();
      expect(state().home).toEqual(three);
      expect(state().floor).toBe(commands === again ? "s2" : "s3");
    }
  });

  describe("a home that is too large", () => {
    const long = "x".repeat(60);
    let crowded = rectangle;
    for (let i = 0; i < 1_300; i++) crowded = withPiece(crowded, `f${i}`, 1_000 + i, 4_000, { name: long });
    const large = homeWith([crowded, crowded, rectangle, crowded, crowded]);

    test("is read one floor at a time, which the assistant is told and the user isn't", () => {
      const { link, state } = open(large, "s3");
      expect(JSON.stringify(large.floors.map(({ plan }) => [...plan.pieces.values()])).length).toBeGreaterThan(largestMessage / 2);
      expect(link.ask({ action: "read" })).toMatchObject({ status: "refused", refusal: { code: "too-large", message: expect.stringContaining("one floor at a time: s1 is Ground floor, s2 is Floor 1") as string } });
      expect(state().news).toBeUndefined();
      expect(link.ask({ action: "read", floor: "s2" })).toMatchObject({ status: "read", shown: "s3" });
    });

    test("can be changed, but not tried, which both are told", () => {
      const { link, editor, state } = open(large, "s3");
      const version = `${editor.session.id}.0`;
      expect(link.ask({ action: "change", version, commands: [on("s3", move(RIGHT, -500))] })).toMatchObject({ status: "changed" });
      expect(link.ask({ action: "try", version: `${editor.session.id}.1`, commands: [on("s3", move(RIGHT, -500))] })).toMatchObject({ status: "refused", refusal: { code: "too-large" } });
      expect(state().news?.message).toBe("This home is too large to be sent to an assistant");
    });
  });
});

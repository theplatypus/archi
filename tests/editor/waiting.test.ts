// A change by an assistant waits for the end of a gesture. See "Request" in data-model.md of the MCP server.
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { Result } from "../../src/bridge/messages";
import { type Plan, call } from "../../src/core";
import { Editor } from "../../src/editor/store";
import { BOTTOM, RIGHT, TOP, rectangle, withOpening, withPiece, OneFloor } from "../core/build";
import { FakeLink } from "./fake-link";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const settled = () => vi.advanceTimersByTimeAsync(0);
const smaller = { name: "move-wall", input: { wall: BOTTOM, distance: -500 } };

function connected(plan: Plan = withPiece(withOpening(rectangle, "o", TOP, 5_000, "door"), "s", 5_000, 4_000, { kind: "sofa" })) {
  const link = new FakeLink();
  const editor = new Editor(new OneFloor(plan), undefined, undefined, link);
  editor.openAssistant();
  editor.connectApp();
  link.last.on.proved("Claude");
  editor.assistant.approve();
  let sent = 0;
  /** Gives a way to look at the answer, which may come later. */
  const ask = (request: Parameters<FakeLink["ask"]>[0]): (() => Result | undefined) => {
    link.ask(request);
    const id = ++sent;
    return () => link.answerTo(id);
  };
  const version = () => `${editor.session.id}.${editor.session.revision}`;
  const change = (label = "Smaller", seen = version()) => ask({ action: "change", version: seen, label, commands: [smaller] });
  return { link, editor, ask, change, version };
}

const GESTURES: Record<string, (editor: Editor) => void> = {
  "dragging a wall": (editor) => {
    editor.grab({ kind: "wall", id: RIGHT }, { x: 10_000, y: 4_000 });
    editor.dragTo({ x: 9_000, y: 4_000 });
  },
  "holding a wall without moving it": (editor) => editor.grab({ kind: "wall", id: RIGHT }, { x: 10_000, y: 4_000 }),
  "dragging a corner": (editor) => {
    editor.grab({ kind: "corner", id: "c1" }, { x: 0, y: 0 });
    editor.dragTo({ x: -500, y: 0 });
  },
  "sliding a door": (editor) => {
    editor.grab({ kind: "opening", id: "o" }, { x: 5_000, y: 0 });
    editor.dragTo({ x: 6_000, y: 0 });
  },
  "widening a door": (editor) => {
    editor.grab({ kind: "end-edge", id: "o" }, { x: 5_450, y: 0 });
    editor.dragTo({ x: 5_900, y: 0 });
  },
  "pulling a piece in 3D": (editor) => {
    editor.showSolid();
    editor.selectPiece("s");
    editor.grabArrow("width");
    editor.pull(500, 0.05);
  },
  "drawing a wall from its start": (editor) => {
    editor.toggleDrawing("partition");
    editor.aimWall({ x: 2_000, y: 2_000 });
    editor.placeEnd();
    editor.aimWall({ x: 4_000, y: 2_000 });
  },
};

describe.each(Object.entries(GESTURES))("%s", (_name, begin) => {
  test("isn't disturbed, and the change comes after it when it is dropped", async () => {
    const { editor, change } = connected();
    begin(editor);
    const before = editor.getState();
    const answer = change();
    await vi.advanceTimersByTimeAsync(3_000);
    expect(answer()).toBeUndefined();
    expect(editor.getState()).toBe(before);
    editor.escape();
    await settled();
    expect(answer()).toMatchObject({ status: "changed" });
    expect(editor.session.history.done.map(({ label }) => label)).toEqual(["Smaller"]);
  });
});

test("a change that waited is outdated when the gesture changed the plan", async () => {
  const { editor, change } = connected();
  GESTURES["dragging a wall"]?.(editor);
  const answer = change();
  editor.drop();
  await settled();
  expect(answer()).toEqual({ status: "outdated" });
  expect(editor.session.history.done.map(({ origin }) => origin.kind)).toEqual(["user"]);
});

test("it waits through a whole chain of walls", async () => {
  const { editor, change } = connected();
  GESTURES["drawing a wall from its start"]?.(editor);
  const answer = change();
  editor.placeEnd();
  await settled();
  expect(answer()).toBeUndefined();
  editor.escape();
  await settled();
  expect(answer()).toEqual({ status: "outdated" });
});

test("several changes are answered in their order, each against the plan as it then is", async () => {
  const { link, editor, change } = connected();
  GESTURES["dragging a wall"]?.(editor);
  const [first, second] = [change("First"), change("Second")];
  editor.escape();
  await settled();
  expect(first()).toMatchObject({ status: "changed" });
  expect(second()).toEqual({ status: "outdated" });
  const ids = link.sent.flatMap((message) => (message.type === "answer" ? [message.id] : []));
  expect(ids).toEqual(ids.toSorted((a, b) => a - b));
});

test("after 10 seconds, the assistant is told that the user is busy, and nothing comes later", async () => {
  const { editor, change } = connected();
  GESTURES["dragging a wall"]?.(editor);
  const first = change();
  await vi.advanceTimersByTimeAsync(5_000);
  const second = change();
  await vi.advanceTimersByTimeAsync(4_900);
  expect(first()).toBeUndefined();
  await vi.advanceTimersByTimeAsync(200);
  expect(first()).toEqual({ status: "busy" });
  // Each one has 10 seconds of its own.
  expect(second()).toBeUndefined();
  editor.escape();
  await settled();
  expect(second()).toMatchObject({ status: "changed" });
  await vi.advanceTimersByTimeAsync(20_000);
  // Still one answer each.
  expect(first()).toEqual({ status: "busy" });
  expect(second()).toMatchObject({ status: "changed" });
  expect(editor.session.history.done).toHaveLength(1);
});

test("taking back a change waits too", async () => {
  const { editor, ask, change, version } = connected();
  change();
  GESTURES["dragging a wall"]?.(editor);
  const answer = ask({ action: "undo", version: version() });
  await vi.advanceTimersByTimeAsync(1_000);
  expect(answer()).toBeUndefined();
  editor.escape();
  await settled();
  expect(answer()).toMatchObject({ status: "undone" });
});

test("reading and trying don't wait, and neither does what isn't allowed", () => {
  const { editor, ask, change, version } = connected();
  GESTURES["dragging a wall"]?.(editor);
  const before = editor.getState();
  expect(ask({ action: "read" })()).toMatchObject({ status: "read" });
  expect(ask({ action: "try", version: version(), commands: [smaller] })()).toMatchObject({ status: "tried" });
  expect(ask({ action: "change", version: version(), commands: [smaller, { name: "set-locked", input: { walls: [TOP], locked: true } }] })()).toEqual({ status: "lock-apart" });
  expect(editor.getState()).toBe(before);
  editor.assistant.setPermission("look");
  expect(change()()).toEqual({ status: "look-only" });
  expect(ask({ action: "undo", version: version() })()).toEqual({ status: "look-only" });
});

test("what is allowed is looked at again after the wait", async () => {
  const { editor, change } = connected();
  GESTURES["dragging a wall"]?.(editor);
  const answer = change();
  editor.assistant.setPermission("look");
  editor.escape();
  await settled();
  expect(answer()).toEqual({ status: "look-only" });
});

test("disconnecting drops what waits", async () => {
  for (const end of [({ editor }: ReturnType<typeof connected>) => editor.assistant.disconnect(), ({ link }: ReturnType<typeof connected>) => link.last.on.gone()]) {
    const all = connected();
    const { editor, change } = all;
    GESTURES["dragging a wall"]?.(editor);
    const answer = change();
    end(all);
    editor.escape();
    await vi.advanceTimersByTimeAsync(20_000);
    expect(answer()).toBeUndefined();
    expect(editor.session.revision).toBe(0);
  }
});

test("another connection hears nothing of what waited in the one before", async () => {
  const { link, editor, change } = connected();
  GESTURES["dragging a wall"]?.(editor);
  const answer = change();
  editor.assistant.disconnect();
  editor.assistant.open();
  link.last.on.proved("Claude");
  editor.assistant.approve();
  editor.escape();
  await vi.advanceTimersByTimeAsync(20_000);
  expect(answer()).toBeUndefined();
  expect(editor.session.revision).toBe(0);
});

test("a change that arrives just when the gesture ends doesn't overtake one that waits", async () => {
  const { editor, change } = connected();
  GESTURES["dragging a wall"]?.(editor);
  const first = change("First");
  editor.escape();
  const second = change("Second");
  await settled();
  expect(first()).toMatchObject({ status: "changed" });
  expect(second()).toEqual({ status: "outdated" });
});

test("a change for another project isn't applied, and the connection stays", async () => {
  const { editor, ask, change, version } = connected();
  const seen = version();
  GESTURES["dragging a wall"]?.(editor);
  const waiting = change("Smaller", seen);
  await editor.newProject();
  await settled();
  expect(waiting()).toEqual({ status: "outdated" });
  expect(change("Smaller", seen)()).toEqual({ status: "outdated" });
  expect(editor.session.revision).toBe(0);
  expect(ask({ action: "read" })()).toMatchObject({ status: "read", version: version() });
  expect(change()()).toMatchObject({ status: "changed" });
});

test("without a gesture, or with a tool that isn't used yet, nothing waits", () => {
  const ready: ((editor: Editor) => void)[] = [
    () => {},
    (editor) => editor.toggleDrawing("wall"),
    (editor) => editor.togglePlacing("window"),
    (editor) => editor.startSplitting(),
  ];
  for (const begin of ready) {
    const { editor, change } = connected();
    begin(editor);
    expect(change()()).toMatchObject({ status: "changed" });
  }
});

test("a gesture that begins right after a change has waited is waited for as well", async () => {
  const { editor, change } = connected();
  GESTURES["dragging a wall"]?.(editor);
  const answer = change();
  editor.escape();
  GESTURES["dragging a corner"]?.(editor);
  const { mode } = editor.getState();
  await settled();
  expect(answer()).toBeUndefined();
  expect(editor.getState().mode).toBe(mode);
  editor.session.run({ commands: [call("set-locked", { walls: [TOP], locked: true })], origin: { kind: "user" } });
  await settled();
  expect(answer()).toEqual({ status: "outdated" });
});

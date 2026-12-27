// The Assistant panel in the editor: when a code is shown, and when an attempt or a connection ends.
import { describe, expect, test } from "vitest";
import { call } from "../../src/core";
import { Editor } from "../../src/editor/store";
import { FakeLink } from "./fake-link";

function start() {
  const link = new FakeLink();
  const editor = new Editor(undefined, undefined, undefined, link);
  const panel = () => editor.getState().panel;
  const state = () => editor.getState().assistant.state;
  return { link, editor, panel, state };
}

/** Opens the panel, and chooses the app of the assistant. */
function showCode(editor: Editor): void {
  editor.openAssistant();
  editor.connectApp();
}

function connected() {
  const all = start();
  showCode(all.editor);
  all.link.last.on.proved("Claude");
  all.editor.assistant.approve();
  return all;
}

describe("the Assistant panel", () => {
  test("nothing is looked for before it opens", () => {
    const { link, editor, state } = start();
    editor.toggleBuild();
    editor.undo();
    expect(state()).toBe("off");
    expect(link.looks).toHaveLength(0);
  });

  test("says when the browser keeps Archi from this computer, and only while it does", () => {
    const { link, editor } = start();
    showCode(editor);
    const before = editor.getState();
    link.last.on.blocked(false);
    expect(editor.getState()).toBe(before);
    link.last.on.blocked(true);
    expect(editor.getState().assistant).toEqual({ state: "code", code: link.last.code, isBlocked: true });
    link.last.on.blocked(false);
    expect(editor.getState().assistant).toMatchObject({ isBlocked: false });
    link.last.on.proved("Claude");
    link.last.on.blocked(true);
    expect(editor.getState().assistant).toEqual({ state: "asking", name: "Claude", permission: "change" });
  });

  test("shows a code, and another one each time", () => {
    const { link, editor, panel } = start();
    showCode(editor);
    expect(panel()).toBe("assistant");
    expect(editor.getState().assistant).toEqual({ state: "code", code: link.last.code });
    editor.toggleAssistant();
    showCode(editor);
    expect(link.looks).toHaveLength(2);
    expect(link.looks[0]?.code).not.toBe(link.last.code);
  });

  test("never closes with two opened at once: opening from the menu keeps it open", () => {
    const { link, editor, panel } = start();
    showCode(editor);
    editor.openAssistant();
    editor.connectApp();
    expect(panel()).toBe("assistant");
    expect(link.looks).toHaveLength(1);
  });

  test.each<[string, (editor: Editor) => void]>([
    ["its button", (editor) => editor.toggleAssistant()],
    ["Escape", (editor) => editor.escape()],
    ["another panel", (editor) => editor.toggleBuild()],
  ])("closing it with %s ends the attempt", (_name, close) => {
    for (const isAsking of [false, true]) {
      const { link, editor, panel, state } = start();
      showCode(editor);
      if (isAsking) link.last.on.proved("Claude");
      close(editor);
      expect(panel()).not.toBe("assistant");
      expect(state()).toBe("off");
      expect(link.last.closed).toBe(isAsking ? "refused" : "disconnected");
    }
  });

  test("closing it keeps a connection, and opening it again shows it", () => {
    const { link, editor, state } = connected();
    editor.escape();
    expect(state()).toBe("on");
    editor.toggleAssistant();
    expect(state()).toBe("on");
    expect(link.looks).toHaveLength(1);
  });

  test("closes when the user refuses or disconnects, or when the tools leave", () => {
    for (const end of ["refuse", "disconnect", "gone"] as const) {
      const { link, editor, panel, state } = start();
      showCode(editor);
      link.last.on.proved("Claude");
      if (end !== "refuse") editor.assistant.approve();
      if (end === "gone") link.last.on.gone();
      else editor.assistant[end]();
      expect(state()).toBe("off");
      expect(panel()).toBeUndefined();
    }
  });

  test("another panel stays open when the tools leave", () => {
    const { link, editor, panel } = connected();
    editor.toggleBuild();
    link.last.on.gone();
    expect(panel()).toBe("build");
  });

  test("a new project keeps the connection, which then works on that project", async () => {
    const { link, editor, state } = connected();
    const before = link.ask({ action: "read" });
    await editor.newProject();
    expect(state()).toBe("on");
    const after = link.ask({ action: "read" });
    expect(before?.status).toBe("read");
    expect(after?.status).toBe("read");
    if (before?.status === "read" && after?.status === "read") expect(after.version.split(".")[0]).not.toBe(before.version.split(".")[0]);
  });

  test("a project that opens while a code is shown leaves the panel open", async () => {
    const { link, editor, panel, state } = start();
    showCode(editor);
    await editor.newProject();
    expect(panel()).toBe("assistant");
    expect(state()).toBe("code");
    expect(link.last.closed).toBeUndefined();
  });

  test("opening it ends a gesture, and a change of the plan leaves it open", () => {
    const { editor, panel } = start();
    editor.toggleDrawing("wall");
    editor.toggleAssistant();
    expect(editor.getState().mode.kind).toBe("idle");
    editor.session.run({ commands: [call("start-plan", { shape: "l-shape" })], origin: { kind: "user" } });
    expect(panel()).toBe("assistant");
  });

  test("asks where to talk before anything is looked for, and Back asks again", () => {
    const { link, editor, panel, state } = start();
    editor.openAssistant();
    expect([panel(), state(), link.looks.length]).toEqual(["assistant", "off", 0]);
    editor.connectApp();
    expect(state()).toBe("code");
    const first = link.last;
    editor.chooseAgain();
    expect([panel(), state(), first.closed]).toEqual(["assistant", "off", "disconnected"]);
    editor.connectApp();
    expect(link.last.code).not.toBe(first.code);
    // Not once an assistant has used the code, which would end it without asking.
    link.last.on.proved("Claude");
    editor.chooseAgain();
    expect(state()).toBe("asking");
  });

  test("nobody is let in without the panel", () => {
    const { link, editor } = start();
    editor.connectApp();
    expect(link.looks).toHaveLength(0);
  });
});

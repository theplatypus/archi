// Saving, opening and unsaved changes, with files kept in memory.
import { describe, expect, test } from "vitest";
import { Session, call, writeProject } from "../../src/core";
import type { Files, ProjectFile } from "../../src/editor/files";
import { press } from "../../src/editor/shortcuts";
import { Editor, hasUnsavedChanges, projectName } from "../../src/editor/store";
import { LEFT, TOP, partitioned, rectangle, withOpening, withPiece } from "../core/build";

function open() {
  const disk = new Map<string, string>([["Other.archi", writeProject(partitioned())]]);
  const asked: string[] = [];
  /** What the user picks in the next file window. Undefined closes it. */
  const next: { pick: string | undefined; failure?: Error; during?: () => void } = { pick: undefined };
  const files: Files = {
    choose: () => {
      asked.push("open");
      const name = next.pick;
      return Promise.resolve(name === undefined ? undefined : { file: { name }, read: () => Promise.resolve(disk.get(name) ?? "") });
    },
    save: (text, name, file) => {
      if (!file) asked.push(`save ${name}`);
      const to: ProjectFile | undefined = file ?? (next.pick === undefined ? undefined : { name: next.pick });
      next.during?.();
      if (next.failure) return Promise.reject(next.failure);
      if (to) disk.set(to.name, text);
      return Promise.resolve(to);
    },
  };
  const editor = new Editor(new Session(rectangle), { width: 1_280, height: 800 }, files);
  const pull = (distance = -1_000) =>
    editor.session.run({ commands: [call("move-wall", { wall: LEFT, distance })], origin: { kind: "user" } });
  return { editor, disk, asked, next, pull, unsaved: () => hasUnsavedChanges(editor.getState()) };
}

describe("saving", () => {
  test("the first save asks where, the next ones don't, and Save as asks again", async () => {
    const { editor, disk, asked, next, pull, unsaved } = open();
    expect(unsaved()).toBe(false);
    expect(projectName(editor.getState())).toBe("Untitled");
    pull();
    expect(unsaved()).toBe(true);
    next.pick = "House.archi";
    await editor.save();
    expect(unsaved()).toBe(false);
    expect(projectName(editor.getState())).toBe("House");
    pull();
    await editor.save();
    expect(asked).toEqual(["save Untitled.archi"]);
    expect(disk.get("House.archi")).toBe(writeProject(editor.getState().plan));
    next.pick = "Copy.archi";
    await editor.saveAs();
    expect(asked).toEqual(["save Untitled.archi", "save House.archi"]);
    expect(projectName(editor.getState())).toBe("Copy");
    expect(editor.session.history.done).toHaveLength(2);
  });

  test("undoing back to what was saved clears the mark", async () => {
    const { editor, next, pull, unsaved } = open();
    next.pick = "House.archi";
    pull();
    await editor.save();
    pull();
    expect(unsaved()).toBe(true);
    editor.undo();
    expect(unsaved()).toBe(false);
    editor.undo();
    expect(unsaved()).toBe(true);
  });

  test("closing the window saves nothing", async () => {
    const { editor, pull, unsaved } = open();
    pull();
    await editor.save();
    expect(unsaved()).toBe(true);
    expect(editor.getState()).toMatchObject({ file: undefined, notice: undefined });
  });

  test("a failure is shown with its reason, and the plan stays unsaved", async () => {
    const { editor, disk, next, pull, unsaved } = open();
    next.pick = "House.archi";
    await editor.save();
    const before = disk.get("House.archi");
    pull();
    next.failure = new Error("The disk is full.");
    await editor.save();
    expect(editor.getState().notice).toEqual({ kind: "failed", title: "The project couldn't be saved", reason: "The disk is full." });
    expect(unsaved()).toBe(true);
    expect(disk.get("House.archi")).toBe(before);
    await editor.answer("cancel");
    expect(editor.getState().notice).toBeUndefined();
  });

  test("a change made while the file is being written stays unsaved", async () => {
    const { editor, next, pull, unsaved } = open();
    next.pick = "House.archi";
    next.during = () => pull();
    await editor.save();
    expect(unsaved()).toBe(true);
  });

  test("only one file window opens at a time", async () => {
    const { editor, asked, next } = open();
    next.pick = "House.archi";
    await Promise.all([editor.save(), editor.save(), editor.open()]);
    expect(asked).toEqual(["save Untitled.archi"]);
  });
});

describe("opening", () => {
  test("starts a new session with the plan of the file", async () => {
    const { editor, next, unsaved } = open();
    const before = editor.session;
    editor.select([LEFT]);
    next.pick = "Other.archi";
    await editor.open();
    expect(editor.getState().plan).toEqual(partitioned());
    expect(editor.getState()).toMatchObject({ selection: [], notice: undefined });
    expect(projectName(editor.getState())).toBe("Other");
    expect(unsaved()).toBe(false);
    expect(editor.session.id).not.toBe(before.id);
    expect(editor.session.history.done).toEqual([]);
    // The old session has no say any more.
    before.run({ commands: [call("start-plan", { shape: "blank" })], origin: { kind: "user" } });
    expect(editor.getState().plan).toEqual(partitioned());
  });

  test.each(["", '{ "format": "archi", "version": 99 }'])("a file that can't be opened changes nothing: %s", async (text) => {
    const { editor, disk, next, pull } = open();
    pull();
    const { session } = editor;
    const { plan } = editor.getState();
    disk.set("Other.archi", text);
    next.pick = "Other.archi";
    await editor.open();
    expect(editor.getState().notice).toMatchObject({ kind: "failed", title: "The project couldn't be opened" });
    expect(editor.getState().plan).toBe(plan);
    expect(editor.session).toBe(session);
    expect(disk.get("Other.archi")).toBe(text);
  });
});

describe("with openings", () => {
  const place = (editor: Editor) => {
    editor.session.run({ commands: [call("place-opening", { wall: TOP, at: 2_000, kind: "door" })], origin: { kind: "user" } });
    editor.selectOpening("o1");
  };

  test("a change to one is unsaved until it is saved or undone", async () => {
    const { editor, next, unsaved } = open();
    place(editor);
    expect(unsaved()).toBe(true);
    next.pick = "House.archi";
    await editor.save();
    expect(unsaved()).toBe(false);
    expect(editor.getState().opening).toBe("o1");
    editor.session.run({ commands: [call("set-opening", { opening: "o1", opensTo: "left" })], origin: { kind: "user" } });
    expect(unsaved()).toBe(true);
    editor.undo();
    expect(unsaved()).toBe(false);
  });

  test.each(["open", "new"] as const)("%s leaves the selected one and its open field, even when the next project has one with the same name", async (way) => {
    const { editor, disk, next } = open();
    const other = withOpening(partitioned(), "o1", TOP, 7_000);
    disk.set("Other.archi", writeProject(other));
    next.pick = "Other.archi";
    place(editor);
    editor.openOpeningSize("width", { x: 2_000, y: 0 });
    editor.typeOpeningSize({ text: "140" });
    await (way === "open" ? editor.open() : editor.newProject());
    await editor.answer("discard");
    expect(editor.getState()).toMatchObject({ opening: undefined, selection: [], mode: { kind: "idle" } });
    expect(editor.getState().plan).toEqual(way === "open" ? other : rectangle);
  });

  test("a project that can't be opened leaves the selected one as it is", async () => {
    const { editor, disk, next } = open();
    place(editor);
    const { plan } = editor.getState();
    disk.set("Other.archi", writeProject(withOpening(rectangle, "o1", TOP, 9_800)));
    next.pick = "Other.archi";
    await editor.open();
    expect(editor.getState()).toMatchObject({ plan, opening: "o1", notice: { kind: "failed", reason: "This project is damaged and can't be opened." } });
  });
});

describe("with furniture", () => {
  const place = (editor: Editor) => {
    editor.session.run({ commands: [call("place-piece", { kind: "wardrobe", place: { x: 5_000, y: 4_000 } })], origin: { kind: "user" } });
    const piece = editor.getState().plan.pieces.get("f1");
    if (piece) editor.selectPieceAt(piece);
    editor.toggleSettings();
  };

  test.each([
    ["place", { x: 6_000, y: 4_000 }],
    ["angle", { x: 5_000, y: 4_000, angle: 10 }],
  ])("another %s is unsaved until it is saved or undone", async (_name, to) => {
    const { editor, next, unsaved } = open();
    place(editor);
    expect(unsaved()).toBe(true);
    next.pick = "House.archi";
    await editor.save();
    expect(unsaved()).toBe(false);
    expect(editor.getState()).toMatchObject({ piece: "f1", panel: "settings" });
    editor.session.run({ commands: [call("move-piece", { piece: "f1", place: to })], origin: { kind: "user" } });
    expect(unsaved()).toBe(true);
    editor.undo();
    expect(unsaved()).toBe(false);
  });

  test.each([["width", "140"], ["depth", "70"], ["height", "190"], ["aboveFloor", "5"], ["name", "Blue"]] as const)("a %s that is being typed is in the saved file", async (setting, text) => {
    const { editor, disk, next, unsaved } = open();
    place(editor);
    next.pick = "House.archi";
    await editor.save();
    const before = disk.get("House.archi");
    editor.typePieceSetting(setting, text);
    await editor.save();
    expect(unsaved()).toBe(false);
    expect(disk.get("House.archi")).not.toBe(before);
    expect(disk.get("House.archi")).toBe(writeProject(editor.getState().plan));
    editor.undo();
    expect(unsaved()).toBe(true);
  });

  test.each(["open", "new"] as const)("%s leaves the selected one, its settings and its open field, even when the next project has one with the same name", async (way) => {
    const { editor, disk, next } = open();
    const other = withPiece(partitioned(), "f1", 7_000, 4_000);
    disk.set("Other.archi", writeProject(other));
    next.pick = "Other.archi";
    place(editor);
    editor.openPieceSize("width");
    editor.typePieceSize("140");
    await (way === "open" ? editor.open() : editor.newProject());
    await editor.answer("discard");
    expect(editor.getState()).toMatchObject({ piece: undefined, selection: [], panel: undefined, mode: { kind: "idle" } });
    expect(editor.getState().plan).toEqual(way === "open" ? other : rectangle);
  });

  test("another project ends placing a piece", async () => {
    const { editor, next } = open();
    next.pick = "Other.archi";
    editor.toggleFurnish();
    editor.toggleFurnishing("sofa");
    editor.aimPiece({ x: 5_000, y: 4_000 });
    expect(editor.getState().panel).toBe("furnish");
    await editor.open();
    expect(editor.getState()).toMatchObject({ mode: { kind: "idle" }, panel: undefined });
    expect(editor.getState().plan.pieces.size).toBe(0);
  });

  test("a project that can't be opened leaves the selected one and its settings as they are", async () => {
    const { editor, disk, next } = open();
    place(editor);
    const { plan } = editor.getState();
    disk.set("Other.archi", writeProject(withPiece(rectangle, "f1", 5_000, 0)));
    next.pick = "Other.archi";
    await editor.open();
    expect(editor.getState()).toMatchObject({ plan, piece: "f1", panel: "settings", notice: { kind: "failed", reason: "This project is damaged and can't be opened." } });
  });
});

describe("unsaved changes", () => {
  const leave = { new: (editor: Editor) => editor.newProject(), open: (editor: Editor) => editor.open() };

  test.each(["new", "open"] as const)("%s warns first, and Cancel keeps everything", async (way) => {
    const { editor, next, pull, unsaved } = open();
    pull();
    const { plan } = editor.getState();
    next.pick = "Other.archi";
    await leave[way](editor);
    expect(editor.getState().notice).toMatchObject({ kind: "unsaved" });
    expect(editor.getState().plan).toBe(plan);
    await editor.answer("cancel");
    expect(editor.getState()).toMatchObject({ plan, notice: undefined });
    expect(unsaved()).toBe(true);
  });

  test("Don't save goes on without saving", async () => {
    const { editor, disk, next, pull } = open();
    pull();
    next.pick = "Other.archi";
    await editor.open();
    await editor.answer("discard");
    expect(editor.getState().plan).toEqual(partitioned());
    expect([...disk.keys()]).toEqual(["Other.archi"]);
  });

  test("Save saves first, then goes on", async () => {
    const { editor, disk, next, pull } = open();
    pull();
    const { plan } = editor.getState();
    await editor.newProject();
    next.pick = "House.archi";
    await editor.answer("save");
    expect(disk.get("House.archi")).toBe(writeProject(plan));
    expect(editor.getState().plan).toEqual(rectangle);
    expect(projectName(editor.getState())).toBe("Untitled");
  });

  test("when saving is cancelled or fails, the plan stays", async () => {
    const { editor, next, pull } = open();
    pull();
    const { plan } = editor.getState();
    await editor.newProject();
    await editor.answer("save");
    expect(editor.getState()).toMatchObject({ plan, notice: undefined });
    await editor.newProject();
    next.failure = new Error("The disk is full.");
    await editor.answer("save");
    expect(editor.getState()).toMatchObject({ plan, notice: { kind: "failed" } });
  });

  test("saving to the very file being opened doesn't bring its old content back", async () => {
    const { editor, disk, next, pull } = open();
    next.pick = "House.archi";
    await editor.save();
    pull();
    const { plan } = editor.getState();
    await editor.open();
    await editor.answer("save");
    expect(editor.getState().plan).toEqual(plan);
    expect(disk.get("House.archi")).toBe(writeProject(plan));
  });
});

test("the usual keys save, save as and open", async () => {
  const { editor, asked } = open();
  const key = { metaKey: true, ctrlKey: false, shiftKey: false };
  for (const pressed of [{ ...key, key: "s" }, { ...key, key: "S", shiftKey: true }, { ...key, key: "o" }]) {
    expect(press(editor, pressed)).toBe(true);
    await new Promise((resolve) => setTimeout(resolve));
  }
  expect(asked).toEqual(["save Untitled.archi", "save Untitled.archi", "open"]);
});

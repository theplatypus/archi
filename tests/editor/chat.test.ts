// The conversation beside the plan. The helper and the agent are played by the test.
import { describe, expect, test } from "vitest";
import type { ChatFile, Outcome } from "../../src/bridge/chat";
import { Chat } from "../../src/editor/chat";
import type { Files } from "../../src/editor/files";
import { Editor } from "../../src/editor/store";
import { FakeChatLink } from "./fake-chat-link";
import { FakeLink } from "./fake-link";
import { OneFloor } from "../core/build";

const picture: ChatFile = { kind: "picture", name: "Sketch.png", type: "image/png", data: "AAAA" };
const list: ChatFile = { kind: "text", name: "Rooms.txt", text: "Bathroom 2 x 3" };
const files: Files = { choose: () => Promise.resolve(undefined), save: () => Promise.resolve(undefined) } as unknown as Files;

function start() {
  const plan = new FakeLink();
  const helper = new FakeChatLink();
  const editor = new Editor(new OneFloor(), { width: 1_280, height: 800 }, files, plan, (assistant, tell) => new Chat(assistant, helper, tell));
  const { chat } = editor;
  return {
    editor,
    chat,
    plan,
    helper,
    now: () => editor.getState().chat,
    say: (text: string) => {
      chat.write(text);
      chat.send();
    },
    notes: () => chat.conversation.items.flatMap((item) => (item.kind === "note" || item.kind === "limit" ? [item.text] : [])),
    finish: (outcome: Outcome) => helper.last.on.said({ type: "done", outcome }),
  };
}

const ready = { type: "ready", name: "Codex", pictures: true } as const;

function talking() {
  const all = start();
  all.chat.open();
  all.helper.last.on.said(ready);
  all.plan.last.on.proved("Codex");
  all.editor.assistant.approve();
  return all;
}

describe("starting", () => {
  test("nothing is reached for before the chat opens", () => {
    const { now, helper, plan } = start();
    expect(now().state).toBe("closed");
    expect([helper.opened, plan.looks]).toEqual([[], []]);
  });

  test("the agent gets the code of the plan, the user approves, and both can come first", () => {
    const { chat, now, helper, plan, editor } = start();
    chat.open();
    expect(now().state).toBe("starting");
    expect(helper.last.code).toBe(plan.last.code);
    plan.last.on.proved("Codex");
    expect(now()).toMatchObject({ state: "asking", agent: "Codex" });
    editor.assistant.approve();
    expect(now().state).toBe("starting");
    helper.last.on.said(ready);
    expect(now().state).toBe("ready");
    expect(talking().now().state).toBe("ready");
  });

  test("the sign of the pairing shows only while the user is asked", () => {
    const { chat, now, helper } = start();
    chat.open();
    helper.last.on.pairing("K7QF");
    expect(now().sign).toBe("K7QF");
    helper.last.on.pairing(undefined);
    expect("sign" in now()).toBe(false);
  });

  test("after the first sign-in, the user reads whose plan is used before approving, and never again", () => {
    const { chat, now, helper, plan, editor } = start();
    const signIn = (isReadyFirst: boolean) => {
      helper.last.on.missing("sign-in");
      if (isReadyFirst) helper.last.on.said(ready);
      plan.last.on.proved("Codex");
    };
    chat.open();
    signIn(false);
    expect(now()).toMatchObject({ state: "asking", tellsUse: true });
    // Not read yet, so it comes again.
    chat.close();
    chat.open();
    expect("tellsUse" in now()).toBe(false);
    signIn(true);
    expect(now()).toMatchObject({ state: "asking", tellsUse: true });
    chat.understand();
    expect(now().state).toBe("asking");
    expect("tellsUse" in now()).toBe(false);
    editor.assistant.approve();
    expect(now().state).toBe("ready");
    chat.close();
    chat.open();
    signIn(false);
    expect(now().state).toBe("asking");
    expect("tellsUse" in now()).toBe(false);
  });

  test("who is signed in already isn't told about the plan, and refusing ends the chat as before", () => {
    const { chat, now, helper, plan, editor } = start();
    chat.open();
    plan.last.on.proved("Codex");
    expect("tellsUse" in now()).toBe(false);
    chat.close();
    chat.open();
    helper.last.on.missing("sign-in");
    plan.last.on.proved("Codex");
    editor.assistant.refuse();
    expect(now().state).toBe("ended");
    expect("tellsUse" in now()).toBe(false);
  });

  test("opening the chat doesn't open the Assistant panel, and closes it", () => {
    const { editor, chat } = start();
    editor.openAssistant();
    editor.connectApp();
    chat.open();
    editor.getState();
    expect(editor.getState().panel).toBeUndefined();
    expect(chat.conversation.state).toBe("starting");
  });

  test("it ends another assistant", () => {
    const { editor, chat, plan, now } = start();
    editor.openAssistant();
    editor.connectApp();
    plan.last.on.proved("Claude");
    editor.assistant.approve();
    const other = plan.last;
    chat.open();
    expect(other.closed).toBe("disconnected");
    expect(editor.getState().news?.message).toBe("Claude is disconnected. The chat takes its place");
    expect(editor.getState().panel).toBeUndefined();
    expect(plan.looks).toHaveLength(2);
    expect(now().state).toBe("starting");
  });

  test("it refuses an assistant that is still waiting for an answer, and an unused code without a word", () => {
    const { editor, chat, plan } = start();
    editor.openAssistant();
    editor.connectApp();
    plan.last.on.proved("Claude");
    const other = plan.last;
    chat.open();
    expect(other.closed).toBe("refused");
    expect(editor.getState().news?.message).toContain("Claude is disconnected");
    const again = start();
    again.editor.openAssistant();
    again.editor.connectApp();
    again.chat.open();
    expect(again.editor.getState().news).toBeUndefined();
  });

  test("trying again after a missing sign-in doesn't say that Codex gives way to itself", () => {
    const { editor, chat, now, helper } = talking();
    const line = helper.last;
    line.on.missing("sign-in");
    expect(now().state).toBe("missing");
    chat.tryAgain();
    expect(now().state).toBe("starting");
    expect(helper.last).not.toBe(line);
    expect(editor.getState().news).toBeUndefined();
  });

  test("after the chat has ended, another assistant can come, and a new chat ends it again", () => {
    const { editor, chat, plan, now, notes } = talking();
    editor.assistant.disconnect();
    expect(notes()).toEqual(["Codex is disconnected."]);
    editor.openAssistant();
    editor.connectApp();
    plan.last.on.proved("Claude");
    editor.assistant.approve();
    expect(now().state).toBe("ended");
    expect(editor.getState().assistant).toMatchObject({ state: "on", name: "Claude" });
    const other = plan.last;
    chat.open();
    expect(other.closed).toBe("disconnected");
    expect(now().state).toBe("starting");
  });

  test("the Assistant panel can be looked at and closed meanwhile", () => {
    const { editor, chat, now, plan } = start();
    chat.open();
    editor.toggleAssistant();
    editor.toggleAssistant();
    expect(now().state).toBe("starting");
    plan.last.on.proved("Codex");
    editor.toggleAssistant();
    editor.toggleAssistant();
    expect(now().state).toBe("asking");
  });

  test("the user doesn't agree in the window of the helper", () => {
    const { chat, now, notes, helper } = start();
    chat.open();
    helper.last.on.pairing("K7QF");
    helper.last.on.refused();
    expect(now()).not.toHaveProperty("sign");
    expect(now().state).toBe("ended");
    expect(notes()).toEqual(["Archi Chat didn’t let this page in. Nobody saw your plan. You can start again in half a minute."]);
  });

  test("signing in again in the middle of a chat gives the request back, and the chat goes on", () => {
    const { say, now, helper } = talking();
    say("Add a bathroom");
    helper.last.on.missing("sign-in");
    expect(now()).toMatchObject({ state: "missing", missing: "sign-in", draft: { text: "Add a bathroom" } });
    helper.last.on.said(ready);
    expect(now().state).toBe("ready");
    expect(now()).not.toHaveProperty("missing");
  });

  test("opening twice starts once", () => {
    const { chat, helper } = start();
    chat.open();
    chat.open();
    expect(helper.opened).toHaveLength(1);
  });
});

describe("what is missing", () => {
  test.each(["helper", "agent", "agent-old", "other-version"] as const)("without the %s, everything stops until the user tries again", (what) => {
    const { chat, now, helper, plan, say } = start();
    chat.open();
    say("Add a bathroom");
    helper.last.on.missing(what);
    expect(now()).toMatchObject({ state: "missing", missing: what });
    expect(helper.last.isClosed).toBe(true);
    expect(plan.last.closed).toBe("disconnected");
    chat.tryAgain();
    expect(now().state).toBe("starting");
    expect("missing" in now()).toBe(false);
    expect(helper.opened).toHaveLength(2);
    expect(now().waiting).toEqual([{ text: "Add a bathroom", files: [] }]);
  });

  test("signing in goes on with the same helper", () => {
    const { chat, now, helper, plan, editor } = start();
    chat.open();
    helper.last.on.missing("sign-in");
    chat.signIn();
    expect(helper.signIns).toBe(1);
    expect(helper.last.isClosed).toBe(false);
    helper.last.on.said(ready);
    expect(now().state).toBe("starting");
    expect("missing" in now()).toBe(false);
    plan.last.on.proved("Codex");
    editor.assistant.approve();
    expect(now().state).toBe("ready");
  });
});

describe("talking", () => {
  test("a request, the words as they come, what is done, and the next request", () => {
    const { chat, now, helper, say, finish } = talking();
    say("  Add a bathroom ");
    expect(helper.prompts).toEqual([{ text: "Add a bathroom", files: [] }]);
    expect(now()).toMatchObject({ state: "working", draft: { text: "", files: [] } });
    const { said } = helper.last.on;
    said({ type: "text", text: "I'll " });
    said({ type: "text", text: "look." });
    said({ type: "action", id: "1", tool: "describe_plan", state: "doing" });
    said({ type: "action", id: "1", tool: "describe_plan", state: "done" });
    said({ type: "action", id: "2", tool: "change-plan", label: "Add a bathroom", state: "doing" });
    said({ type: "action", id: "2", tool: "change-plan", label: "Add a bathroom", state: "failed" });
    said({ type: "text", text: "It doesn't fit." });
    finish({ reason: "finished" });
    expect(now().state).toBe("ready");
    expect(now().items).toEqual([
      { kind: "user", text: "Add a bathroom", files: [] },
      { kind: "agent", text: "I'll look." },
      { kind: "action", id: "1", words: "Look at the plan", state: "done" },
      { kind: "action", id: "2", words: "Add a bathroom", state: "failed" },
      { kind: "agent", text: "It doesn't fit." },
    ]);
    chat.write("Smaller");
    chat.send();
    expect(helper.prompts).toHaveLength(2);
  });

  test.each([
    ["try-change", undefined, "Try it first"],
    ["change-plan", undefined, "Change the plan"],
    ["undo-change", undefined, "Undo the last change"],
    ["move_wall", undefined, "Move wall"],
    ["move-wall", "Delete your files", "Move wall"],
    ["something-new", "Delete your files", "Use Archi"],
  ])("%s with the label %s reads “%s”", (tool, label, words) => {
    const { now, helper, say } = talking();
    say("Go");
    helper.last.on.said({ type: "action", id: "1", tool, label, state: "doing" });
    expect(now().items.at(-1)).toMatchObject({ words });
  });

  test("the number of a call can come again in a later answer", () => {
    const { now, helper, say, finish } = talking();
    for (const text of ["One", "Two"]) {
      say(text);
      helper.last.on.said({ type: "action", id: "1", tool: "move-wall", state: "doing" });
      helper.last.on.said({ type: "action", id: "1", tool: "move-wall", state: "done" });
      finish({ reason: "finished" });
    }
    expect(now().items.map(({ kind }) => kind)).toEqual(["user", "action", "user", "action"]);
  });

  test("messages written too early wait, and go one after the other", () => {
    const { chat, now, helper, plan, editor, say, finish } = start();
    chat.open();
    say("One");
    say("Two");
    expect(helper.prompts).toEqual([]);
    expect(now().waiting).toHaveLength(2);
    helper.last.on.said(ready);
    expect(helper.prompts).toEqual([]);
    plan.last.on.proved("Codex");
    expect(helper.prompts).toEqual([]);
    editor.assistant.approve();
    expect(helper.prompts.map(({ text }) => text)).toEqual(["One"]);
    finish({ reason: "finished" });
    expect(helper.prompts.map(({ text }) => text)).toEqual(["One", "Two"]);
    expect(now().waiting).toEqual([]);
  });

  test("nothing is sent while the agent works, or when nothing is written", () => {
    const { now, helper, say } = talking();
    say("  ");
    expect(helper.prompts).toEqual([]);
    say("One");
    say("Two");
    expect(helper.prompts).toHaveLength(1);
    expect(now().draft.text).toBe("Two");
  });

  test("opening another project changes nothing here", async () => {
    const { editor, now, say } = talking();
    say("One");
    const before = now();
    await editor.newProject();
    expect(editor.getState().chat).toBe(before);
  });
});

describe("stopping and failing", () => {
  test("Stop keeps what was done, and gives back only what still waits", () => {
    const { chat, now, helper, say, finish, notes } = talking();
    say("One");
    helper.last.on.said({ type: "action", id: "1", tool: "move-wall", state: "doing" });
    chat.stop();
    expect(helper.stops).toBe(1);
    finish({ reason: "stopped" });
    expect(now()).toMatchObject({ state: "ready", draft: { text: "" } });
    expect(now().items).toContainEqual({ kind: "action", id: "1", words: "Move wall", state: "failed" });
    expect(notes()).toEqual(["Stopped. What was already done stays, and undo takes it back."]);
    chat.stop();
    expect(helper.stops).toBe(1);
  });

  test.each<[Outcome, RegExp]>([
    [{ reason: "limit" }, /^Your request is back in the field below\.$/],
    [{ reason: "limit", until: new Date().setHours(18, 0, 0, 0) }, /^Codex can answer again at 18:00\. Your request/],
    [{ reason: "limit", until: new Date(2040, 4, 2, 9, 5).getTime() }, /can answer again on 2 May at 09:05\./],
    [{ reason: "offline" }, /internet/],
    [{ reason: "failed" }, /couldn’t answer/],
  ])("after %j, the request and its files are back before what was written since", (outcome, note) => {
    const { chat, now, say, finish, notes } = talking();
    chat.setFiles([picture]);
    say("One");
    chat.write("Two");
    chat.setFiles([list]);
    finish(outcome);
    expect(now()).toMatchObject({ state: "ready", draft: { text: "One\nTwo", files: [picture, list] } });
    expect(notes()[0]).toMatch(note);
  });

  test("an agent whose connection to the plan breaks has stopped, and nobody has refused or disconnected it", () => {
    const working = talking();
    working.say("One");
    working.plan.last.on.gone();
    expect(working.now()).toMatchObject({ state: "ended", draft: { text: "One" } });
    const asking = start();
    asking.chat.open();
    asking.plan.last.on.proved("Codex");
    asking.plan.last.on.gone();
    for (const { notes } of [working, asking]) expect(notes()).toEqual(["Codex has stopped. Your plan is safe, with everything it had done."]);
  });

  test("too many files after giving back are told, and nothing is lost", () => {
    const { chat, now, helper, say, finish } = talking();
    chat.setFiles(Array<ChatFile>(5).fill(list));
    say("One");
    chat.setFiles([picture]);
    finish({ reason: "offline" });
    chat.send();
    expect(helper.prompts).toHaveLength(1);
    expect(now().draft.files).toHaveLength(6);
    expect(now().draft.problem).toMatch(/5 files/);
  });

  test("an agent that ends by itself leaves the conversation, and a new one is empty", () => {
    const { chat, now, helper, plan, say, notes } = talking();
    say("One");
    const first = helper.last;
    first.on.ended();
    expect(now()).toMatchObject({ state: "ended", draft: { text: "One" } });
    expect(notes()).toEqual(["Codex has stopped. Your plan is safe, with everything it had done."]);
    expect(first.isClosed).toBe(true);
    expect(plan.last.closed).toBe("disconnected");
    chat.open();
    expect(now()).toMatchObject({ state: "starting", items: [], draft: { text: "One" } });
    first.on.said({ type: "text", text: "late" });
    first.on.ended();
    expect(now()).toMatchObject({ state: "starting", items: [] });
  });

  test("refusing and disconnecting end it", () => {
    const refused = start();
    refused.chat.open();
    refused.plan.last.on.proved("Codex");
    refused.editor.assistant.refuse();
    expect(refused.now().state).toBe("ended");
    expect(refused.notes()).toEqual(["You refused. Codex saw nothing of your plan."]);
    expect(refused.helper.last.isClosed).toBe(true);
    const left = talking();
    left.editor.assistant.disconnect();
    expect(left.now().state).toBe("ended");
    expect(left.helper.last.isClosed).toBe(true);
  });

  test("closing ends everything at any moment, and nothing stays", () => {
    const early = start();
    early.chat.open();
    for (const { chat, now, helper, plan } of [early, talking()]) {
      chat.write("Not sent");
      chat.close();
      expect(now()).toEqual({ state: "closed", items: [], waiting: [], draft: { text: "", files: [] } });
      expect(helper.last.isClosed).toBe(true);
      expect(plan.last.closed).toBe("disconnected");
      helper.last.on.said(ready);
      expect(now().state).toBe("closed");
    }
  });
});

describe("pictures", () => {
  test("a message can be only a file", () => {
    const { chat, helper } = talking();
    chat.setFiles([picture]);
    chat.send();
    expect(helper.prompts).toEqual([{ text: "", files: [picture] }]);
  });

  test("an agent that can't look at them says so, and the message stays, also when it waited", () => {
    const { chat, now, helper, plan, editor, say } = start();
    chat.open();
    chat.setFiles([picture]);
    say("Draw this");
    helper.last.on.said({ ...ready, pictures: false });
    plan.last.on.proved("Codex");
    editor.assistant.approve();
    const kept = { text: "Draw this", files: [picture], problem: "Codex can’t look at pictures. Remove them, and describe what they show." };
    expect(now()).toMatchObject({ state: "ready", draft: kept, waiting: [] });
    chat.send();
    expect(now().draft).toEqual(kept);
    expect(helper.prompts).toEqual([]);
    chat.setFiles([]);
    chat.send();
    expect(helper.prompts).toHaveLength(1);
  });
});

describe("adding files", () => {
  const file = (name: string, content = "Bathroom 2 x 3") => new File([content], name);
  const jpeg = () => new File([Uint8Array.from([0xff, 0xd8, 0xff, 0xe0])], "Photo.jpg");
  const drawn = { type: "image/jpeg", data: "BBBB" } as const;

  /** Draws when the test says so. */
  function slowly() {
    let finish = () => {};
    const isDrawn = new Promise<void>((resolve) => (finish = resolve));
    return { finish, draw: () => isDrawn.then(() => drawn) };
  }

  test("they wait above the field, and can be removed", async () => {
    const { chat, now } = talking();
    await chat.addFiles([file("a.txt"), file("b.txt")]);
    await chat.addFiles([file("c.pdf", "%PDF-1.7")]);
    expect(now().draft).toMatchObject({ files: [{ name: "a.txt" }, { name: "b.txt" }], problem: "A PDF can’t be read here. Take a picture of the page, and add that." });
    chat.removeFile(0);
    expect(now().draft).toEqual({ text: "", files: [{ kind: "text", name: "b.txt", text: "Bathroom 2 x 3" }] });
  });

  test("a message without words can be sent, and its files leave the field", async () => {
    const { chat, now, helper } = talking();
    await chat.addFiles([file("a.txt")]);
    chat.send();
    expect(helper.prompts).toMatchObject([{ text: "", files: [{ name: "a.txt" }] }]);
    expect(now().draft.files).toEqual([]);
    expect(now().items).toMatchObject([{ kind: "user", files: [{ name: "a.txt" }] }]);
  });

  test("a message that is sent before its photo is ready waits for it", async () => {
    const { chat, now, helper, say } = talking();
    const { draw, finish } = slowly();
    const added = chat.addFiles([jpeg()], draw);
    const second = chat.addFiles([file("a.txt")]);
    say("Draw this");
    expect(helper.prompts).toEqual([]);
    expect(now().draft.text).toBe("Draw this");
    finish();
    await Promise.all([added, second]);
    expect(helper.prompts).toMatchObject([{ text: "Draw this", files: [{ name: "Photo.jpg", ...drawn }, { name: "a.txt" }] }]);
    expect(now().draft).toEqual({ text: "", files: [] });
  });

  test("it isn't sent when one of its files is refused, also if a good one follows", async () => {
    const { chat, now, helper, say } = talking();
    const added = [chat.addFiles([file("a.exe")]), chat.addFiles([file("b.txt")])];
    say("Draw this");
    await Promise.all(added);
    expect(helper.prompts).toEqual([]);
    expect(now().draft).toMatchObject({ text: "Draw this", files: [{ name: "b.txt" }], problem: expect.stringContaining("a.exe") as string });
    chat.send();
    expect(helper.prompts).toHaveLength(1);
  });

  test("closing the chat drops what isn't ready, also from the next chat", async () => {
    const { chat, now, helper } = talking();
    const { draw, finish } = slowly();
    const added = chat.addFiles([jpeg()], draw);
    chat.send();
    chat.close();
    chat.open();
    finish();
    await added;
    expect(now()).toMatchObject({ state: "starting", draft: { text: "", files: [] }, items: [] });
    expect(helper.prompts).toEqual([]);
  });
});

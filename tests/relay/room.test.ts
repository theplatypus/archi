import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { type Result, largestMessage } from "../../src/bridge/messages";
import { number } from "../../src/bridge/relay";
import { LIMITS } from "../../src/relay/limits";
import { PretendPage, PretendRelay, patience } from "./pretend-page";

afterEach(() => vi.useRealTimers());

const changed: Result = { status: "changed", version: "a-1.1", created: [], removed: [], warnings: [] };
const wrongKey = "A".repeat(42);
/** Hashes are made outside of the test's clock, and take as long as they take. */
const until = async (isSo: () => boolean) => {
  while (!isSo()) await new Promise((resolve) => setImmediate(resolve));
};
beforeEach(() => vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] }));

async function open() {
  const relay = new PretendRelay();
  const page = new PretendPage(relay);
  await page.hello();
  return { relay, page };
}
async function asking() {
  const all = await open();
  const outcome = all.relay.room.connect("Claude");
  await until(() => all.page.last?.type === "asking");
  return { ...all, outcome };
}
async function on(permission: "change" | "look" = "change") {
  const all = await asking();
  await all.page.send({ type: "approved", permission });
  const outcome = await all.outcome;
  if (outcome.status !== "connected") throw new Error(outcome.status);
  return { ...all, key: outcome.key };
}
const ask = (relay: PretendRelay, key: string) => relay.room.ask(key, { action: "read" });
/** Until the page has heard it, without waiting for the answer. */
async function begin(relay: PretendRelay, page: PretendPage, key: string, request: Parameters<PretendRelay["room"]["ask"]>[1] = { action: "read" }) {
  const heard = page.heard.length;
  const reply = relay.room.ask(key, request);
  await until(() => page.heard.length > heard);
  return { reply };
}

describe("a page opens", () => {
  test("it gets a pass, of which only a hash is kept", async () => {
    const { relay, page } = await open();
    expect(page.heard).toEqual([{ type: "ready", pass: expect.stringMatching(/^[0-9a-f]{32}$/) as string }]);
    expect(relay.kept).toEqual({ state: "open", pass: expect.stringMatching(/^[0-9a-f]{64}$/) as string, unusedUntil: Date.now() + patience.unused });
    expect(relay.stored).not.toContain(page.pass);
  });

  test("a second one at the same place is refused, and doesn't disturb the first", async () => {
    const { relay, page } = await asking();
    for (const pass of [undefined, "0".repeat(32)]) {
      const other = new PretendPage(relay);
      await other.hello(pass);
      expect(other.heard).toEqual([{ type: "bye", reason: "wrong" }]);
      expect(other.isClosed).toBe(true);
    }
    expect(page.isClosed).toBe(false);
    expect(relay.kept?.state).toBe("asking");
  });

  test.each(["", "{", '{"type":"approved","permission":"change"}', '{"type":"bye","reason":"refused"}'])("it has to say hello first, not %s", async (text) => {
    const { relay } = await asking();
    const other = new PretendPage(relay);
    await other.send(text);
    expect(other.heard).toEqual([{ type: "bye", reason: "wrong" }]);
    expect(relay.kept?.state).toBe("asking");
  });

  test("with another number it is told so, and an assistant that waits for it isn't left waiting", async () => {
    const { relay, page, key } = await on();
    const stranger = new PretendPage(relay);
    await stranger.send(JSON.stringify({ type: "hello", number: number + 1 }));
    expect(stranger.heard).toEqual([{ type: "bye", reason: "other-number" }]);
    expect(relay.kept?.state).toBe("on");

    await page.lose();
    const older = new PretendPage(relay);
    await older.send(JSON.stringify({ type: "hello", number: number + 1, pass: page.pass }));
    expect(older.heard).toEqual([{ type: "bye", reason: "other-number" }]);
    expect(relay.kept).toBeUndefined();
    expect(await ask(relay, key)).toEqual({ status: "not-connected" });
  });

  test("a code that nobody uses ends after 10 minutes", async () => {
    const { relay, page } = await open();
    vi.advanceTimersByTime(patience.unused - 1);
    relay.room.tick();
    expect(page.isClosed).toBe(false);
    vi.advanceTimersByTime(1);
    expect(await relay.room.connect("Claude")).toEqual({ status: "no-code" });
    expect(page.last).toEqual({ type: "bye", reason: "too-late" });
    expect(relay.kept).toBeUndefined();
  });
});

describe("an assistant connects", () => {
  test("the user is asked with its name, and it gets its key once they agree", async () => {
    const { relay, page, outcome } = await asking();
    expect(page.last).toEqual({ type: "asking", name: "Claude" });
    await page.send({ type: "approved", permission: "look" });
    expect(await outcome).toEqual({ status: "connected", permission: "look", key: expect.stringMatching(/^K7QF2M9XPD4RK7QF[2-9A-HJ-NP-Z]{26}$/) as string });
    expect(relay.kept).toEqual({ state: "on", permission: "look", pass: expect.any(String) as string, key: expect.stringMatching(/^[0-9a-f]{64}$/) as string });
  });

  test("a code works once, also for two at the same moment", async () => {
    const { relay, page } = await open();
    const both = [relay.room.connect("Claude"), relay.room.connect("Mallory")];
    await Promise.race(both);
    await until(() => page.last?.type === "asking");
    await page.send({ type: "approved", permission: "change" });
    expect((await Promise.all(both)).map(({ status }) => status).toSorted()).toEqual(["connected", "no-code"]);
    expect(page.heard.filter(({ type }) => type === "asking")).toHaveLength(1);
    expect(await relay.room.connect("Mallory")).toEqual({ status: "no-code" });
  });

  test("without a page there is nothing to connect to", async () => {
    expect(await new PretendRelay().room.connect("Claude")).toEqual({ status: "no-code" });
  });

  test("while the page is away for a moment, the code isn't used up", async () => {
    const { relay, page } = await open();
    await page.lose();
    expect(await relay.room.connect("Claude")).toEqual({ status: "away" });
    const back = await page.comeBack();
    void relay.room.connect("Claude");
    await until(() => back.heard.length > 1);
    expect(back.last).toEqual({ type: "asking", name: "Claude" });
  });

  test("when the user takes long, it gets the key all the same, and goes on with it", async () => {
    const { relay, page, outcome } = await asking();
    await vi.advanceTimersByTimeAsync(patience.connect);
    const waiting = await outcome;
    if (waiting.status !== "waiting") throw new Error(waiting.status);
    expect(await ask(relay, waiting.key)).toEqual({ status: "waiting" });
    expect(page.last).toEqual({ type: "asking", name: "Claude" });
    await page.send({ type: "approved", permission: "change" });
    const { reply } = await begin(relay, page, waiting.key);
    await page.send({ type: "answer", id: page.asked, result: changed });
    expect(await reply).toEqual(changed);
  });

  test("when the user refuses, everything is forgotten", async () => {
    const { relay, page, outcome } = await asking();
    await page.send({ type: "bye", reason: "refused" });
    expect(await outcome).toEqual({ status: "refused" });
    expect(page.isClosed).toBe(true);
    expect(relay.kept).toBeUndefined();
    expect(relay.room.until).toBeUndefined();
    expect(await relay.room.connect("Claude")).toEqual({ status: "no-code" });
  });

  test("a page can't approve before anyone asks, nor say that it changed its mind", async () => {
    for (const type of ["approved", "permission"] as const) {
      const { relay, page } = await open();
      await page.send({ type, permission: "change" });
      expect(page.last).toEqual({ type: "bye", reason: "wrong" });
      expect(relay.kept).toBeUndefined();
    }
  });
});

describe("requests", () => {
  test("are passed on, and answered", async () => {
    const { relay, page, key } = await on();
    const { reply } = await begin(relay, page, key, { action: "change", version: "a-1.0", commands: [{ name: "add-wall" }] });
    expect(page.last).toEqual({ type: "request", id: page.asked, action: "change", version: "a-1.0", commands: [{ name: "add-wall" }] });
    await page.send({ type: "answer", id: page.asked, result: changed });
    expect(await reply).toEqual(changed);
  });

  test("need the key, before and after the approval", async () => {
    const waiting = await asking();
    expect(await ask(waiting.relay, wrongKey)).toEqual({ status: "not-connected" });
    const { relay, page, key } = await on();
    for (const wrong of [wrongKey, "", key.slice(0, -1), page.pass ?? "", relay.kept?.key ?? ""]) expect(await ask(relay, wrong)).toEqual({ status: "not-connected" });
    expect(page.last).toEqual({ type: "asking", name: "Claude" });
  });

  test("wrong keys don't use up the requests of the right one", async () => {
    const { relay, page, key } = await on();
    for (let index = 0; index < 200; index++) await relay.room.ask(wrongKey, { action: "read" });
    const { reply } = await begin(relay, page, key);
    await page.send({ type: "answer", id: page.asked, result: changed });
    expect(await reply).toEqual(changed);
  });

  test("get an answer when the page is silent, and a late one isn't taken for another", async () => {
    const { relay, page, key } = await on();
    const first = await begin(relay, page, key);
    const late = page.asked;
    await vi.advanceTimersByTimeAsync(patience.answer);
    expect(await first.reply).toEqual({ status: "no-answer" });
    const second = await begin(relay, page, key);
    await page.send({ type: "answer", id: late, result: { status: "busy" } });
    await page.send({ type: "answer", id: page.asked, result: changed });
    expect(await second.reply).toEqual(changed);
  });

  test("at most 4 at the same time, and 120 a minute", async () => {
    const { relay, page, key } = await on();
    const four = [];
    for (let index = 0; index < 4; index++) four.push(await begin(relay, page, key));
    expect(await ask(relay, key)).toEqual({ status: "too-many" });
    for (const message of page.heard) if (message.type === "request") await page.send({ type: "answer", id: message.id, result: changed });
    for (const { reply } of four) expect(await reply).toEqual(changed);

    for (let index = 5; index < 120; index++) {
      const { reply } = await begin(relay, page, key);
      await page.send({ type: "answer", id: page.asked, result: changed });
      expect(await reply).toEqual(changed);
    }
    expect(await ask(relay, key)).toEqual({ status: "too-many" });
    vi.advanceTimersByTime(60_000);
    const { reply } = await begin(relay, page, key);
    await page.send({ type: "answer", id: page.asked, result: changed });
    expect(await reply).toEqual(changed);
  });

  test("one that is too large isn't sent", async () => {
    const { relay, page, key } = await on();
    const heard = page.heard.length;
    expect(await relay.room.ask(key, { action: "undo", version: "x".repeat(largestMessage) })).toEqual({ status: "too-large" });
    expect(page.heard).toHaveLength(heard);
  });

  test("a new permission is kept, and the page says it", async () => {
    const { relay, page } = await on();
    await page.send({ type: "permission", permission: "look" });
    expect(relay.kept?.permission).toBe("look");
  });

  test("the same permission again isn't written down, and changing it without end stops the connection", async () => {
    const { relay, page, key } = await on("look");
    const { length } = relay.written;
    for (let index = 0; index < 50; index++) await page.send({ type: index % 2 ? "permission" : "approved", permission: "look" });
    expect(relay.written).toHaveLength(length);
    for (let index = 0; index < LIMITS.permissions; index++) await page.send({ type: "permission", permission: index % 2 ? "look" : "change" });
    expect(relay.written).toHaveLength(length + LIMITS.permissions);
    expect(relay.kept?.state).toBe("on");
    await page.send({ type: "permission", permission: "change" });
    expect(page.last).toEqual({ type: "bye", reason: "too-many" });
    expect(relay.written).toHaveLength(length + LIMITS.permissions);
    expect(await ask(relay, key)).toEqual({ status: "not-connected" });
  });

  test("a page that never stops talking is stopped, and a minute later all is well for one that did", async () => {
    const { relay, page, key } = await on();
    // The approval was the first one.
    const talk = async (times: number) => {
      for (let index = 0; index < times; index++) await page.send({ type: "answer", id: 1, result: changed });
    };
    await talk(LIMITS.messages - 1);
    vi.advanceTimersByTime(60_000);
    await talk(LIMITS.messages);
    expect(relay.kept?.state).toBe("on");
    await talk(1);
    expect(page.last).toEqual({ type: "bye", reason: "too-many" });
    expect(await ask(relay, key)).toEqual({ status: "not-connected" });
  });

  test("nonsense from the page ends the connection", async () => {
    for (const text of ["{", '{"type":"answer","id":1,"result":{"status":"done"}}', JSON.stringify({ type: "hello", number })]) {
      const { relay, page, key } = await on();
      const { reply } = await begin(relay, page, key);
      await page.send(text);
      expect(await reply).toEqual({ status: "no-answer" });
      expect(page.last).toEqual({ type: "bye", reason: "wrong" });
      expect(await ask(relay, key)).toEqual({ status: "not-connected" });
    }
  });
});

describe("the way is lost", () => {
  test("the assistant is told, and the page comes back with its pass, without being asked again", async () => {
    const { relay, page, key } = await on("look");
    const { reply } = await begin(relay, page, key);
    await page.lose();
    expect(await reply).toEqual({ status: "no-answer" });
    expect(await ask(relay, key)).toEqual({ status: "away" });
    vi.advanceTimersByTime(patience.away - 1);
    const back = await page.comeBack();
    // Neither a new pass, nor the request that was lost.
    expect(back.heard).toEqual([{ type: "ready" }]);
    expect(relay.kept).toMatchObject({ state: "on", permission: "look" });
    expect(relay.room.until).toBeUndefined();
    const again = await begin(relay, back, key);
    await back.send({ type: "answer", id: back.asked, result: changed });
    expect(await again.reply).toEqual(changed);
  });

  test("it ends after 2 minutes, and the pass is then worth nothing", async () => {
    const { relay, page, key } = await on();
    await page.lose();
    expect(relay.room.until).toBe(Date.now() + patience.away);
    vi.advanceTimersByTime(patience.away);
    relay.room.tick();
    expect(relay.kept).toBeUndefined();
    expect(await ask(relay, key)).toEqual({ status: "not-connected" });
    expect((await page.comeBack()).heard).toEqual([{ type: "bye", reason: "too-late" }]);
  });

  test("a page that comes back before the relay has noticed takes the place of its old way", async () => {
    const { relay, page, key } = await on();
    const { reply } = await begin(relay, page, key);
    const back = await page.comeBack();
    expect(await reply).toEqual({ status: "no-answer" });
    expect(page.isClosed).toBe(true);
    // The old way is noticed only now.
    await relay.room.lost(page);
    expect(relay.room.isCurrent(back)).toBe(true);
    expect(relay.room.until).toBeUndefined();
    await page.send({ type: "bye", reason: "disconnected" }).catch(() => {});
    expect(relay.kept?.state).toBe("on");
  });

  test("while the user is asked, they are asked again, and an approval that was lost can be repeated", async () => {
    const { relay, page, outcome } = await asking();
    await page.lose();
    const back = await page.comeBack();
    expect(back.heard).toEqual([{ type: "ready" }, { type: "asking", name: "Claude" }]);
    await back.send({ type: "approved", permission: "change" });
    expect(await outcome).toMatchObject({ status: "connected" });
    await back.lose();
    const again = await back.comeBack();
    await again.send({ type: "approved", permission: "look" });
    expect(again.isClosed).toBe(false);
    expect(relay.kept).toMatchObject({ state: "on", permission: "look" });
  });

  test("coming back doesn't make an unused code last longer", async () => {
    const { relay, page } = await open();
    const end = relay.room.until;
    vi.advanceTimersByTime(patience.unused - 60_000);
    await page.lose();
    expect(relay.room.until).toBe(end);
    await page.comeBack();
    expect(relay.room.until).toBe(end);
  });
});

describe("the relay loses its memory", () => {
  test("a page whose way outlives it goes on", async () => {
    const { relay, page, key } = await on();
    relay.restart(page);
    const { reply } = await begin(relay, page, key);
    await page.send({ type: "answer", id: page.asked, result: changed });
    expect(await reply).toEqual(changed);
  });

  test("a page whose way was cut has 2 minutes, though nobody has said that it was lost", async () => {
    const { relay, page, key } = await on();
    relay.restart();
    expect(relay.kept?.awayUntil).toBe(Date.now() + patience.away);
    expect(await ask(relay, key)).toEqual({ status: "away" });
    vi.advanceTimersByTime(60_000);
    relay.restart();
    expect(relay.room.until).toBe(Date.now() + 60_000);
    const back = await page.comeBack();
    expect(back.heard).toEqual([{ type: "ready" }]);
  });

  test("an answer to a request from before isn't taken for a new one", async () => {
    const { relay, page, key } = await on();
    await begin(relay, page, key);
    const before = page.asked;
    relay.restart(page);
    const { reply } = await begin(relay, page, key);
    expect(page.asked).not.toBe(before);
    await page.send({ type: "answer", id: before, result: { status: "busy" } });
    await page.send({ type: "answer", id: page.asked, result: changed });
    expect(await reply).toEqual(changed);
  });
});

test("nothing of a request, a plan, the pass or the key is ever written", async () => {
  const { relay, page, key } = await on();
  const { reply } = await begin(relay, page, key, { action: "change", version: "MARK-version", label: "MARK-label", commands: [{ name: "name-room", input: { name: "MARK-room" } }] });
  await page.send({ type: "answer", id: page.asked, result: { status: "read", version: "a", project: "MARK-project", selected: [], mayChange: true, plan: { mark: "MARK-plan" } } });
  await reply;
  await page.lose();
  await page.comeBack();
  const all = relay.written.join("\n");
  for (const secret of ["MARK", key, key.slice(16), page.pass ?? "none"]) expect(all).not.toContain(secret);
  // The name of the assistant is gone once the user has answered.
  expect(relay.stored).not.toContain("Claude");
});

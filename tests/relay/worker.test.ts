// The front of the relay, and what it hands on. The same with Cloudflare's own program is in tests/e2e/online-assistant.spec.ts.
import { describe, expect, test } from "vitest";
import { largestMessage } from "../../src/bridge/messages";
import { readCode } from "../../src/bridge/proof";
import { placeOf } from "../../src/bridge/relay";
import * as wording from "../../src/mcp/wording";
import { serve } from "../../src/relay/desk";
import { COUNTED, networkOf } from "../../src/relay/front";
import { LIMITS } from "../../src/relay/limits";
import { ADDRESS, PretendHost } from "./pretend-host";
import { PretendRelay } from "./pretend-page";

const code = "K7QF-2M9X-PD4R";
const place = await placeOf(readCode(code) ?? "");
const upgrade = { upgrade: "websocket", origin: ADDRESS };
const DAY = 24 * 60 * 60_000;
const settle = () => new Promise((resolve) => setTimeout(resolve, 5));

/** Connected, with the user's yes. */
async function connected() {
  const host = new PretendHost();
  const page = await host.page(place);
  const connecting = host.call("connect", { code, assistant: "Claude" });
  while (page.last?.type !== "asking") await settle();
  await page.send({ type: "approved", permission: "change" });
  const key = /[2-9A-HJ-NP-Z]{42}/.exec((await connecting).text)?.[0] ?? "";
  return { host, page, key };
}

describe("addresses", () => {
  test.each(["/", "/privacy", "/page", "/page/", `/page/${place}/more`, "/mcp/", "/.well-known/oauth-protected-resource", "/sse"])("%s isn't for the relay", async (path) => {
    const host = new PretendHost();
    expect((await host.ask(path, { method: "POST", headers: upgrade })).status).toBe(404);
    expect([host.given, host.opened]).toEqual([[], []]);
  });

  test("the page gets to its own place", async () => {
    const host = new PretendHost();
    expect(await (await host.ask(`/page/${place}`, { headers: upgrade })).text()).toBe("open");
    expect(host.opened).toEqual([place]);
  });

  test.each<[string, string, Record<string, string>, number]>([
    ["another website", `/page/${place}`, { ...upgrade, origin: "https://website.example" }, 403],
    ["a program without a website", `/page/${place}`, { upgrade: "websocket" }, 403],
    ["a page on disk", `/page/${place}`, { ...upgrade, origin: "null" }, 403],
    ["the same name with another port", `/page/${place}`, { ...upgrade, origin: `${ADDRESS}:8080` }, 403],
    ["no WebSocket", `/page/${place}`, { origin: ADDRESS }, 426],
    ["no place", "/page/desk%201", upgrade, 404],
    ["a place in lower case", `/page/${place.toLowerCase()}`, upgrade, 404],
  ])("a way for pages is refused to %s", async (_who, path, headers, status) => {
    const host = new PretendHost();
    expect((await host.ask(path, { headers })).status).toBe(status);
    expect(host.opened).toEqual([]);
  });

  test("another website can't use the tools, and assistants send no website", async () => {
    const host = new PretendHost();
    for (const origin of ["https://website.example", "null", "nonsense"]) expect((await host.call("connect", { code }, { origin })).status).toBe(403);
    expect(host.given).toEqual([]);
    expect((await host.call("connect", { code })).status).toBe(200);
    expect((await host.call("connect", { code }, { origin: ADDRESS })).status).toBe(200);
  });

  test("only POST, and nothing that is too large, whatever it says about its size", async () => {
    const host = new PretendHost();
    expect((await host.ask("/mcp")).status).toBe(405);
    expect((await host.ask("/mcp", { method: "DELETE" })).status).toBe(405);
    expect((await host.ask("/mcp", { method: "POST", body: "x".repeat(largestMessage + 1) })).status).toBe(413);
    expect((await host.ask("/mcp", { method: "POST", body: "{}", headers: { "content-length": String(largestMessage + 1) } })).status).toBe(413);
    expect(host.given).toEqual([]);
  });
});

describe("what is handed on", () => {
  test("nothing about a person", async () => {
    const host = new PretendHost();
    const person = { "x-openai-user-email": "ann@example.org", "x-user-name": "Ann", authorization: "Bearer secret", cookie: "a=b", "cf-connecting-ip": "192.0.2.7", "cf-ipcity": "Paris", "x-forwarded-for": "192.0.2.7", "user-agent": "Ann's browser", referer: "https://ann.example/" };
    await host.call("connect", { code }, person);
    const [handed] = host.given;
    expect(handed?.given.headers.map(([name]) => name).toSorted()).toEqual(["accept", "content-type", "mcp-protocol-version"]);
    const all = JSON.stringify(host.given);
    for (const value of ["ann", "Ann", "secret", "a=b", "192.0.2.7", "Paris"]) expect(all).not.toContain(value);
  });

  test("a call goes to the place of its code or key, and anything else to one of four desks", async () => {
    const { host, key } = await connected();
    host.given.length = 0;
    await host.call("connect", { code: ` "k7qf 2m9x pd4r" ` });
    void host.call("describe-plan", { key: key.toLowerCase() });
    await settle();
    expect(host.given.map(({ name }) => name)).toEqual([place, place]);
    host.given.length = 0;
    for (let index = 0; index < 8; index++) await host.call("describe-plan", { key: "wrong" });
    expect(new Set(host.given.map(({ name }) => name))).toEqual(new Set(["desk 0", "desk 1", "desk 2", "desk 3"]));
  });

  test("a call from the front of the version before is understood, and one from the next too", async () => {
    const { host, page, key } = await connected();
    const body = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "describe-plan", arguments: { key } } });
    const headers = [["content-type", "application/json"], ["accept", "application/json, text/event-stream"]] as const;
    const { room } = host.planAt(place);
    // Without the fields that aren't always there, and with one that isn't known yet.
    for (const given of [{ url: `${ADDRESS}/mcp`, headers, body, place }, { url: `${ADDRESS}/mcp`, headers, body, place, isTooMany: false, later: "more" }]) {
      const answer = serve(given, room);
      while (page.last?.type !== "request") await settle();
      await page.send({ type: "answer", id: page.asked, result: { status: "busy" } });
      expect(await answer).toMatchObject({ status: 200, isWrongCode: false, text: expect.stringContaining("in the middle of something") as string });
      page.heard.push({ type: "ready" });
    }
  });

  test("a desk never lets anyone connect", async () => {
    const { room } = new PretendRelay("desk 1");
    const body = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "connect", arguments: { code } } });
    const answer = await serve({ url: `${ADDRESS}/mcp`, headers: [["content-type", "application/json"], ["accept", "application/json, text/event-stream"]], body }, room);
    expect(answer).toMatchObject({ isWrongCode: true, text: expect.stringContaining("No open Archi shows this code") as string });
  });
});

describe("limits", () => {
  test("wrong codes from one address stop, those from another don't, and a minute later all is well", async () => {
    const { host, key } = await connected();
    const from = { "cf-connecting-ip": "192.0.2.7" };
    for (let index = 0; index < LIMITS.wrongCodes; index++) expect((await host.call("connect", { code: "2222-2222-2222" }, from)).text).toContain("No open Archi");
    expect((await host.call("connect", { code: "2222-2222-2222" }, from)).text).toContain("Too many wrong codes");
    expect((await host.call("connect", { code: "2222-2222-2222" }, { "cf-connecting-ip": "192.0.2.8" })).text).toContain("No open Archi");
    // Everyone who uses the same assistant can come from there: those who are connected go on.
    const { length } = host.given;
    void host.call("describe-plan", { key }, from);
    await settle();
    expect(host.given[length]?.name).toBe(place);
    host.now += 60_000;
    expect((await host.call("connect", { code: "2222-2222-2222" }, from)).text).toContain("No open Archi");
  });

  test("a stranger who waits where unreadable codes would lead gets nobody", async () => {
    const host = new PretendHost();
    const stranger = await host.page(await placeOf(""));
    const from = { "cf-connecting-ip": "192.0.2.7" };
    const example = /[A-Z\d]{4}(-[A-Z\d]{4}){2}/.exec(wording.CONNECT_ONLINE.code)?.[0] ?? "";
    expect(example).toHaveLength(14);
    const unreadable = ["", " ", "K7QF-2M9X-PD4", "K7QF-2M9X-PD4RR", "K7QF-2M9X-PD40", example];
    for (const given of unreadable) expect((await host.call("connect", { code: given }, from)).text).toContain("No open Archi shows this code");
    expect(stranger.heard.map(({ type }) => type)).toEqual(["ready"]);
    expect(host.given.every(({ name, given }) => name.startsWith("desk ") && given.place === undefined)).toBe(true);
    // They count as wrong ones.
    for (let index = unreadable.length; index < LIMITS.wrongCodes; index++) await host.call("connect", { code: "" }, from);
    expect((await host.call("connect", { code: "" }, from)).text).toContain("Too many wrong codes");
  });

  test("no word for assistants holds a code that could be real", () => {
    const words = JSON.stringify(Object.values(wording).filter((one) => typeof one !== "function"));
    const codes = words.match(/\b[A-Z\d]{4}(-[A-Z\d]{4}){2}\b/g) ?? [];
    expect(codes.length).toBeGreaterThan(2);
    expect(codes.map(readCode).filter(Boolean)).toEqual([]);
  });

  test("a visitor with very many addresses is still one", async () => {
    const host = new PretendHost();
    for (let index = 0; index <= LIMITS.pages; index++) await host.ask(`/page/${place}`, { headers: { ...upgrade, "cf-connecting-ip": `2001:db8:0:7::${index.toString(16)}` } });
    expect(host.opened).toHaveLength(LIMITS.pages);
    await host.ask(`/page/${place}`, { headers: { ...upgrade, "cf-connecting-ip": "2001:db8:0:8::1" } });
    expect(host.opened).toHaveLength(LIMITS.pages + 1);
  });

  test.each([
    ["192.0.2.7", "192.0.2.7"],
    ["::ffff:192.0.2.7", "192.0.2.7"],
    ["2001:DB8:0:7:1:2:3:4", "2001:db8:0:7"],
    ["2001:0db8:0000:0007::1", "2001:db8:0:7"],
    ["2001:db8::1", "2001:db8:0:0"],
    ["2001:db8::", "2001:db8:0:0"],
    ["::1", "0:0:0:0"],
  ])("%s is of %s", (address, network) => expect(networkOf(address)).toBe(network));

  test("a visitor who opens too many pages is told so", async () => {
    const host = new PretendHost();
    const headers = { ...upgrade, "cf-connecting-ip": "192.0.2.7" };
    for (let index = 0; index <= LIMITS.pages; index++) await host.ask(`/page/${place}`, { headers });
    expect(host.opened).toHaveLength(LIMITS.pages);
    expect(host.byes).toEqual(["too-many"]);
    await host.ask(`/page/${place}`, { headers: { ...headers, "cf-connecting-ip": "192.0.2.8" } });
    expect(host.opened).toHaveLength(LIMITS.pages + 1);
  });

  test("the day ends for everyone a little before the host's, and the next one starts at midnight UTC", async () => {
    // Counts every time.
    const host = new PretendHost(() => 0);
    host.mostADay = 3 * COUNTED;
    for (let index = 0; index < 2; index++) expect((await host.call("connect", { code })).text).toContain("No open Archi");
    await Promise.all(host.working);
    expect(host.requests).toBe(2 * COUNTED);
    const full = await host.call("connect", { code });
    expect(full).toMatchObject({ status: 200, failed: true, text: expect.stringMatching(/can do in a day.*midnight UTC/) as string });
    await host.ask(`/page/${place}`, { headers: upgrade });
    expect([host.byes, host.opened]).toEqual([["full"], []]);
    host.now = (Math.floor(host.now / DAY) + 1) * DAY;
    host.requests = 0;
    expect((await host.call("connect", { code })).text).toContain("No open Archi");
  });

  test("a front that has just started learns how much of the day is used, and few requests are counted", async () => {
    const host = new PretendHost();
    host.requests = host.mostADay;
    await host.call("connect", { code });
    await Promise.all(host.working);
    expect((await host.call("connect", { code })).text).toContain("midnight UTC");
    expect(host.working).toHaveLength(1);
  });
});

describe("when it can't", () => {
  test("switched off, assistants and pages are told so, and nothing is handed on", async () => {
    const host = new PretendHost();
    host.isOn = false;
    expect(await host.call("connect", { code })).toMatchObject({ failed: true, text: expect.stringContaining("doesn't let assistants in") as string });
    expect((await host.ask(`/page/${place}`, { headers: upgrade })).status).toBe(503);
    expect([host.given, host.opened]).toEqual([[], []]);
  });

  test("a failure behind the front says that the change may have been made, and nothing of the reason", async () => {
    const host = new PretendHost();
    Object.assign(host, { at: () => ({ serve: () => Promise.reject(new Error("secret reason")), open: () => Promise.reject(new Error("secret reason")) }) });
    const { text, failed } = await host.call("describe-plan", { key: "wrong" });
    expect(failed).toBe(true);
    expect(text).toMatch(/may have been made or not.*describe-plan/);
    const page = await host.ask(`/page/${place}`, { headers: upgrade });
    expect([page.status, await page.text(), text].join()).not.toContain("secret reason");
    expect(page.status).toBe(503);
  });
});

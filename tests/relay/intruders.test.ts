// 100,000 attempts to get to a plan without its code or key, while a real assistant works on it (SC-007).
import { expect, test } from "vitest";
import { makeCode, readCode } from "../../src/bridge/proof";
import { makeKey, placeOf } from "../../src/bridge/relay";
import { PretendHost } from "./pretend-host";
import type { PretendPage } from "./pretend-page";

const settle = () => new Promise((resolve) => setImmediate(resolve));

async function plan(host: PretendHost, name: string) {
  const code = makeCode();
  const place = await placeOf(readCode(code) ?? "");
  const page = await host.page(place);
  const connecting = host.call("connect", { code, assistant: name });
  while (page.last?.type !== "asking") await settle();
  await page.send({ type: "approved", permission: "change" });
  const key = /[2-9A-HJ-NP-Z]{42}/.exec((await connecting).text)?.[0] ?? "";
  return { code, place, page, key };
}
const requests = (page: PretendPage) => page.heard.filter(({ type }) => type === "request").length;

test("100,000 attempts find nothing, learn nothing, and don't disturb the one who may", { timeout: 120_000 }, async () => {
  const host = new PretendHost();
  const [mine, other] = [await plan(host, "Claude"), await plan(host, "Another")];
  const open = makeCode();
  const waiting = await host.page(await placeOf(readCode(open) ?? ""));
  const { room } = host.planAt(mine.place);
  let tried = 0;

  // Keys, straight at the place of a connected plan, where the front would only slow them down.
  const last = mine.key.at(-1) === "A" ? "B" : "A";
  const near = [mine.key.slice(0, -1) + last, mine.key.slice(1), `${mine.key}A`, mine.place + other.key.slice(16), "", mine.place, mine.code];
  for (const key of [...near, other.key]) {
    expect(await room.ask(key, { action: "read" })).toEqual({ status: "not-connected" });
    tried++;
  }
  while (tried < 70_000) {
    const answers = await Promise.all(Array.from({ length: 500 }, () => room.ask(makeKey(mine.place), { action: "read" })));
    expect(answers.every(({ status }) => status === "not-connected")).toBe(true);
    tried += answers.length;
  }
  // Codes: none of them leads to a place where a page is.
  while (tried < 97_000) {
    const places = await Promise.all(Array.from({ length: 500 }, () => placeOf(readCode(makeCode()) ?? "")));
    expect(places.some((place) => host.plans.has(place))).toBe(false);
    tried += places.length;
  }
  // All the way, as an assistant would: guessed, used and foreign ones get the same words.
  const words = new Set<string>();
  const sayings = new Set<string>();
  for (let round = 0; round < 1_000; round++) {
    const from = { "cf-connecting-ip": `192.0.2.${round % 200}` };
    const code = [makeCode(), mine.code, other.code][round % 3];
    words.add((await host.call("connect", { code }, from)).text);
    sayings.add((await host.call("describe-plan", { key: [makeKey(mine.place), makeKey(other.place), near[round % near.length]][round % 3] }, from)).text);
    expect((await host.call("describe-plan", { key: mine.key }, { origin: "https://website.example" })).status).toBe(403);
    tried += 3;
  }
  expect(tried).toBeGreaterThanOrEqual(100_000);
  expect(words.size).toBe(1);
  expect(sayings.size).toBe(1);

  for (const page of [mine.page, other.page]) expect([requests(page), page.isClosed]).toEqual([0, false]);
  expect(waiting.heard).toHaveLength(1);
  // The right one still works.
  const answer = host.call("describe-plan", { key: mine.key });
  while (requests(mine.page) === 0) await settle();
  await mine.page.send({ type: "answer", id: mine.page.asked, result: { status: "busy" } });
  expect((await answer).text).toContain("in the middle of something");
});

// SC-005 and SC-006: 200 plans of 50 walls, connected at the same time through the built relay in `workerd`. Each gets a change
// a minute, and nothing of them is left behind (SC-008). Here six times as often, so that it takes ten seconds. ARCHI_LOAD_SECONDS=60 gives the real pace.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import { WebSocket as Socket } from "ws";
import { relayLink } from "../../src/editor/relay-link";
import { Editor } from "../../src/editor/store";
import { large } from "../core/fifty-walls";
import { RelayHere, keyIn } from "./start-relay";
import { OneFloor } from "../core/build";

const PLANS = 200;
const SECONDS = Number(process.env["ARCHI_LOAD_SECONDS"] ?? 10);
const root = resolve(import.meta.dirname, "../..");

let relay: RelayHere;
beforeAll(async () => {
  if (!existsSync(resolve(root, "dist/online/relay.mjs")) || !existsSync(resolve(root, "dist/online/page/index.html"))) {
    for (const config of ["vite.online.config.ts", "vite.relay.config.ts"]) execFileSync("npx", ["vite", "build", "--config", config], { cwd: root });
  }
  relay = await RelayHere.start({}, "workerd");
}, 60_000);
afterAll(() => relay.remove());

const wait = (milliseconds: number) => new Promise((done) => setTimeout(done, milliseconds));
const at = (times: readonly number[], share: number) => Math.round(times[Math.ceil(times.length * share) - 1] ?? Number.NaN);

/** The page without its screen, each from a visitor of its own, as the limits are for each visitor. */
function page(visitor: number): Editor {
  const from = { origin: relay.address, headers: { "cf-connecting-ip": `10.0.${Math.floor(visitor / 250)}.${visitor % 250}` } };
  const open = (place: string) => new Socket(`${relay.address.replace("http", "ws")}/page/${place}`, from) as unknown as WebSocket;
  const editor = new Editor(new OneFloor(large), undefined, undefined, relayLink(open));
  editor.openAssistant();
  editor.connectApp();
  return editor;
}

/** Who never says a word, at a place where nobody is. */
function silent(): Promise<number> {
  const { promise, resolve: done, reject } = Promise.withResolvers<number>();
  const from = { origin: relay.address, headers: { "cf-connecting-ip": "10.1.0.1" } };
  const socket = new Socket(`${relay.address.replace("http", "ws")}/page/2222222222222222`, from);
  let since = Number.NaN;
  socket.on("open", () => (since = performance.now()));
  socket.on("close", () => done(performance.now() - since));
  socket.on("error", reject);
  return promise;
}

test("200 plans at the same time each get their changes within a second", { timeout: 60_000 + SECONDS * 1_000 }, async () => {
  const closed = silent();
  const { ask, client } = await relay.assistant();
  async function connected(visitor: number) {
    const editor = page(visitor);
    const until = async (state: "code" | "asking") => {
      for (;;) {
        const { connection } = editor.assistant;
        if (connection.state === "trouble") throw new Error(`Page ${visitor}: ${connection.trouble}`);
        if (connection.state === state && !("isOpening" in connection && connection.isOpening)) return connection;
        await wait(5);
      }
    };
    const { code } = (await until("code")) as { code: string };
    const connecting = ask("connect", { code, assistant: "Claude" });
    await until("asking");
    editor.assistant.approve();
    const key = keyIn((await connecting).text);
    const { version } = JSON.parse((await ask("describe-plan", { key })).text) as { version: string };
    return { editor, code, key, version };
  }
  const plans: Awaited<ReturnType<typeof connected>>[] = [];
  while (plans.length < PLANS) plans.push(...(await Promise.all(Array.from({ length: 20 }, (_, i) => connected(plans.length + i)))));

  const [shown, answered]: [number[], number[]] = [[], []];
  await Promise.all(
    plans.map(async ({ editor, key, version }, i) => {
      // Not at even times, as people aren't.
      await wait(Math.random() * SECONDS * 1_000);
      const sent = performance.now();
      const seen = new Promise<number>((done) => {
        const stop = editor.subscribe(() => {
          if (editor.getState().plan === large) return;
          stop();
          done(performance.now());
        });
      });
      const answer = await ask("name-room", { key, version, x: 800, y: 400, name: `Room ${i}` });
      answered.push(performance.now() - sent);
      expect(answer.failed, answer.text).toBe(false);
      shown.push((await seen) - sent);
    }),
  );
  // Each plan has its own change, once.
  for (const [i, { editor }] of plans.entries()) {
    expect(editor.session.history.done).toHaveLength(1);
    expect(JSON.stringify(editor.getState().plan.rooms)).toContain(`"Room ${i}"`);
  }
  for (const times of [shown, answered]) times.sort((a, b) => a - b);
  console.log(`${PLANS} plans, one change each in ${SECONDS} s. In the plan: half within ${at(shown, 0.5)} ms, 95% within ${at(shown, 0.95)} ms, all within ${at(shown, 1)} ms. Answered: 95% within ${at(answered, 0.95)} ms`);
  expect(at(shown, 0.95)).toBeLessThan(1_000);
  // Neither the names in the plans, nor the codes and keys, while they are connected and after.
  const marks = plans.flatMap(({ code, key }, i) => [`Room ${i}`, code, code.replaceAll("-", ""), key.slice(16)]);
  const left = () => {
    const { kept, written } = relay;
    return marks.filter((mark) => kept.includes(mark) || written.includes(mark));
  };
  expect(relay.kept).toContain("permission");
  expect(left()).toEqual([]);
  for (const { editor } of plans) editor.assistant.disconnect();
  await client.close();
  const after = await closed;
  // It is told after 10 seconds, and `workerd` lets go of it 10 seconds later.
  expect(after).toBeGreaterThan(9_000);
  expect(after).toBeLessThan(25_000);
  expect(left()).toEqual([]);
});

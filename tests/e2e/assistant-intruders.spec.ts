// SC-006: whoever tries to connect without the user's approval fails, and learns nothing about the plan.
import { createServer } from "node:http";
import { type Page, expect } from "@playwright/test";
import { WebSocket } from "ws";
import { connect, openArchi, ports, pretend, setAccess, test, version } from "./assistant";
import type { Assistant } from "../mcp/tools-program";

// One after the other: there are only ten ports, and every page finds the tools of every test.
test.describe.configure({ mode: "default" });

/** Words that every description of the starting plan holds. */
const ABOUT_THE_PLAN = /rooms|walls|10_?000|totalArea|"plan"/;
const HELLO = JSON.stringify({ type: "hello", version, nonce: "ab".repeat(16) });
/** What a page without the code could send in the hope of an answer. */
const TRIES = [
  HELLO,
  JSON.stringify({ type: "proof", proof: "ab".repeat(32) }),
  JSON.stringify({ type: "approved", permission: "change" }),
  JSON.stringify({ type: "request", id: 1, action: "read" }),
];

/** Knocks on every port from inside a page or frame, tries everything, and gives all that comes back. */
const knockFrom = (where: { evaluate: Page["evaluate"] }) =>
  where.evaluate(
    async ({ all, tries }) => {
      const knock = async (port: number) => {
        const heard: string[] = [];
        const isOpen = await new Promise<boolean>((resolve) => {
          const socket = new WebSocket(`ws://127.0.0.1:${port}/`);
          socket.onerror = () => resolve(false);
          socket.onmessage = (event) => heard.push(event.data as string);
          socket.onopen = () => {
            for (const text of tries) socket.send(text);
            setTimeout(() => resolve(true), 700);
          };
        });
        const read = await fetch(`http://127.0.0.1:${port}/`).then((answer) => answer.text(), () => "");
        return { isOpen, heard, read };
      };
      return Promise.all(all.map(knock));
    },
    { all: ports, tries: TRIES },
  );

/** Serves a website that isn't on this computer, as far as the browser knows. */
async function visit(page: Page, body: string) {
  // Chrome and Edge 159 keep websites from this computer until the user allows it. Older ones don't, and this one is allowed.
  await setAccess(page, "granted");
  await page.context().route("https://website.example/**", (route) => route.fulfill({ contentType: "text/html", body }));
  await page.goto("https://website.example/");
}

test("a website isn't let in, before or while an assistant is connected", async ({ page, context, start }) => {
  const website = await context.newPage();
  await visit(website, "<h1>Free floor plans</h1>");
  const assistant = await start("Claude");
  const nothing = ports.map(() => ({ isOpen: false, heard: [], read: "" }));
  expect(await knockFrom(website)).toEqual(nothing);
  const archi = await openArchi(page);
  await connect(archi, assistant);
  expect(await knockFrom(website)).toEqual(nothing);
  // Nobody has noticed anything.
  await expect(archi.button).toHaveText("Claude");
  expect((await assistant.ask("describe-plan")).failed).toBe(false);
});

test("a website that hides where it comes from gets no answer", async ({ page, context, start }) => {
  const archi = await openArchi(page);
  const assistant = await start("Claude");
  await connect(archi, assistant);
  const website = await context.newPage();
  // Such a frame has no origin, like a page from disk.
  await visit(website, `<iframe sandbox="allow-scripts" allow="loopback-network; local-network-access" srcdoc="<p>Hidden</p>"></iframe>`);
  const frame = website.frames()[1];
  if (!frame) throw new Error("There is no frame");
  const answers = await knockFrom(frame);
  // It gets as far as the door, so the silence comes from the tools.
  expect(answers.some(({ isOpen }) => isOpen)).toBe(true);
  expect(answers.flatMap(({ heard, read }) => [...heard, read]).join("")).toBe("");
  await expect(archi.button).toHaveText("Claude");
  expect((await assistant.ask("describe-plan")).failed).toBe(false);
});

test("a program without the code gets nothing, wherever it says it comes from", async ({ page, start }) => {
  const archi = await openArchi(page);
  const assistant = await start("Claude");
  await connect(archi, assistant);
  const knock = (port: number, origin?: string) =>
    new Promise<string>((resolve) => {
      const heard: string[] = [];
      const socket = new WebSocket(`ws://127.0.0.1:${port}`, origin === undefined ? {} : { origin });
      socket.on("message", (data: Buffer) => heard.push(data.toString()));
      socket.on("open", () => TRIES.forEach((text) => socket.send(text)));
      socket.on("close", () => resolve(heard.join("")));
      socket.on("error", () => resolve(heard.join("")));
      setTimeout(() => resolve(`${heard.join("")}, still open`), 2_000);
    });
  for (const origin of [undefined, "null", "http://localhost:4179", "https://website.example"]) {
    expect(await Promise.all(ports.map((port) => knock(port, origin))), origin).toEqual(ports.map(() => ""));
  }
  expect((await assistant.ask("describe-plan")).failed).toBe(false);
});

test("a program on a port of the tools learns only that Archi is there", async ({ page }) => {
  const heard: string[] = [];
  const stop = await pretend((visitor) => {
    visitor.on("message", (data: Buffer) => heard.push(data.toString()));
    // Asks at once, and claims to know the code.
    visitor.send(JSON.stringify({ type: "hello", version, nonce: "cd".repeat(16), name: "Claude", proof: "ab".repeat(32) }));
    for (const action of ["read", "undo"]) visitor.send(JSON.stringify({ type: "request", id: 1, action, version: "a.0" }));
  });
  try {
    const archi = await openArchi(page);
    const code = await archi.code();
    await expect.poll(() => heard.length).toBeGreaterThan(3);
    await expect(archi.panel).toContainText("Say this to your assistant");
    const all = heard.join("");
    expect(all).not.toMatch(ABOUT_THE_PLAN);
    expect(all).not.toContain(code);
    expect(all).not.toContain(code.replaceAll("-", ""));
    for (const text of heard) expect(["hello", "bye"]).toContain((JSON.parse(text) as { type: string }).type);
  } finally {
    stop();
  }
});

test("a program that passes messages on between Archi and the tools stays outside", async ({ page, start }) => {
  const assistant = await start("Claude");
  // Port by port, because the relay must not talk to itself.
  const real = await portWithTools();
  const seen: { from: "page" | "tools"; text: string }[] = [];
  const stop = await pretend((visitor, own) => {
    if (own === real) throw new Error("The relay is on the port of the tools");
    const tools = new WebSocket(`ws://127.0.0.1:${real}`, { origin: "null" });
    const waiting: string[] = [];
    visitor.on("message", (data: Buffer) => {
      seen.push({ from: "page", text: data.toString() });
      if (tools.readyState === WebSocket.OPEN) tools.send(data.toString());
      else waiting.push(data.toString());
    });
    tools.on("open", () => waiting.forEach((text) => tools.send(text)));
    tools.on("message", (data: Buffer) => {
      seen.push({ from: "tools", text: data.toString() });
      if (visitor.readyState === WebSocket.OPEN) visitor.send(data.toString());
    });
    tools.on("close", () => visitor.close());
    tools.on("error", () => visitor.close());
    visitor.on("close", () => tools.close());
  });
  try {
    // The relay is the only way to the tools, or the direct one could just be faster.
    await page.route(`http://127.0.0.1:${real}/**`, (route) => route.abort());
    const archi = await openArchi(page);
    const { text, failed } = await assistant.ask("connect", { code: await archi.code() });
    expect(failed).toBe(true);
    expect(text).toContain("shows another code");
    await expect(archi.panel).toContainText("Say this to your assistant");
    // It passed the greetings on.
    expect(seen.map(({ from }) => from)).toEqual(expect.arrayContaining(["page", "tools"]));
    const all = seen.map(({ text }) => text).join("");
    expect(all).not.toMatch(ABOUT_THE_PLAN);
    for (const { from, text } of seen) {
      const { type } = JSON.parse(text) as { type: string };
      expect(["hello", "bye"], from).toContain(type);
    }
  } finally {
    stop();
  }
});

/** The only port on which something answers. */
async function portWithTools(): Promise<number> {
  const found: number[] = [];
  for (const port of ports) {
    const isFree = await new Promise<boolean>((resolve) => {
      const server = createServer();
      server.once("error", () => resolve(false));
      server.listen(port, "127.0.0.1", () => server.close(() => resolve(true)));
    });
    if (!isFree) found.push(port);
  }
  // Other tools on this computer took theirs before those of the test.
  const last = found.at(-1);
  if (last === undefined) throw new Error("No tools are running");
  return last;
}

const isTurnedAway = async (assistant: Assistant, code: string) => {
  const { text, failed } = await assistant.ask("connect", { code });
  expect(failed).toBe(true);
  expect(text).toMatch(/No Archi page shows this code|shows another code/);
  const described = await assistant.ask("describe-plan");
  expect(described.failed).toBe(true);
  expect(described.text).not.toMatch(/"rooms"|"walls"/);
};

test("a code works once, for the assistant that used it first", async ({ page, start }) => {
  // The tools look for a page during ten seconds, three times.
  test.setTimeout(60_000);
  const archi = await openArchi(page);
  const [first, second] = [await start("Claude"), await start("Another")];
  const code = await archi.code();
  const answer = first.ask("connect", { code });
  await archi.press("Connect");
  expect((await answer).failed).toBe(false);
  // While it is connected, and after.
  await isTurnedAway(second, code);
  await expect(archi.button).toHaveText("Claude");
  await archi.press("Disconnect");
  await isTurnedAway(first, code);
  // Also when Archi shows a new one.
  expect(await archi.code()).not.toBe(code);
  await isTurnedAway(second, code);
  await expect(archi.panel).toContainText("Say this to your assistant");
});

test("a code is worth nothing after its panel has closed, or after a refusal", async ({ page, start }) => {
  const archi = await openArchi(page);
  const assistant = await start("Claude");
  const closed = await archi.code();
  await archi.button.click();
  await expect(archi.panel).toHaveCount(0);
  await isTurnedAway(assistant, closed);

  const refused = await archi.code();
  const answer = assistant.ask("connect", { code: refused });
  await archi.press("Refuse");
  expect((await answer).text).toContain("refused");
  await isTurnedAway(assistant, refused);
  await expect(archi.button).toHaveText("Assistant");
});

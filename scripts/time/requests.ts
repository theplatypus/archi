// Times real requests in the chat, with the built page and the real Codex (SC-002 and SC-003 of the chat). They use the ChatGPT plan of
// whoever runs them, who has to be signed in from the chat of Archi: npm run time. With TIME_PRETEND=1, one request to the pretend agent of the
// tests shows whether the script itself works.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { type BrowserContext, type Page, expect, test } from "@playwright/test";
import { build } from "vite";
import { type Plan, computed } from "../../src/core";
import { openChat } from "../../tests/e2e/chat";
import { type Judge, holds, layout, openings, openingsOf, room, roomsOf } from "./judge";
import { readPlan } from "../../tests/core/build";

const isPretend = process.env["TIME_PRETEND"] === "1";
const root = resolve(import.meta.dirname, "../..");
/** Milliseconds for one answer. A slower one counts as too slow. */
const PATIENCE = 180_000;

interface Ask {
  readonly text: string;
  readonly judge: Judge;
}

const LAYOUT: Ask = { text: "Make two bedrooms and a bathroom, with a door for each and a window in each bedroom.", judge: layout };

/** The first request of a chat, on the starting room of 10 by 8 metres. */
const FIRST: readonly Ask[] = [
  { text: "Add a front door in the bottom wall.", judge: holds((plan) => openings(plan, "door").length === 1 && openings(plan, "door")[0]?.wall === "w3") },
  { text: "Put a window in the middle of the left wall.", judge: holds((plan) => openings(plan, "window").some(({ wall, at }) => wall === "w4" && Math.abs(at - 4_000) < 10)) },
  { text: "Make the outer walls 40 cm thick.", judge: holds((plan) => [...plan.walls.values()].every(({ thickness }) => thickness === 400)) },
  { text: "Make the room 9 metres wide instead of 10.", judge: holds((plan) => computed(plan).rooms.length === 1 && Math.abs(computed(plan).totalArea - 72e6) < 1e5) },
  { text: "Call this room Studio.", judge: holds((plan) => roomsOf(plan, /^studio$/i).length === 1) },
];

/** After a layout, in the same chat. */
const LATER: readonly Ask[] = [
  { text: "Make the bathroom door 75 cm wide.", judge: holds((plan) => roomsOf(plan, /bath/i).some((bath) => openingsOf(plan, bath, "door").some(({ width }) => width === 750))) },
  { text: "Make the bedroom windows 160 cm wide.", judge: holds((plan) => roomsOf(plan, /bed/i).every((bed) => openingsOf(plan, bed, "window").every(({ width }) => width === 1_600))) },
  { text: "Rename the bathroom to Shower room.", judge: holds((plan) => roomsOf(plan, /^shower room$/i).length === 1 && roomsOf(plan, /bath/i).length === 0) },
  {
    text: "Make the bathroom door a sliding door.",
    judge: holds((plan) => roomsOf(plan, /bath/i).some((bath) => openingsOf(plan, bath, "door").some((door) => door.kind === "door" && door.type === "sliding"))),
  },
  { text: "Make all the doors 2.2 metres high.", judge: holds((plan) => openings(plan, "door").every(({ height }) => height === 2_200)) },
];

/** On the starting room, or after one of the small changes to it. */
const ROOMS: readonly Ask[] = [
  { text: "Add a bathroom with a door.", judge: room(/bath/i) },
  { text: "Add a bedroom of 3 by 4 metres with a door.", judge: room(/bed/i, 12) },
  { text: "Add an office with a door in the top left corner.", judge: room(/office/i) },
  { text: "Add a storage room of 2 by 2 metres with a door.", judge: room(/stor/i, 4) },
  { text: "Add a small toilet with a door.", judge: room(/toilet|wc/i) },
];

interface Answer {
  readonly group: string;
  readonly text: string;
  /** Milliseconds from the Enter key to the end of the answer. */
  readonly time: number;
  /** Until the last change was in the plan. */
  readonly changed: number | undefined;
  readonly wrong: readonly string[];
  readonly reply: string;
}

type Chat = Awaited<ReturnType<typeof open>>;

async function open(context: BrowserContext, folder: string) {
  const page = await context.newPage();
  await keepSaved(page);
  const archi = await openChat(page);
  await archi.start();
  await expect(async () => {
    const sign = archi.chat.locator(".sign");
    if ((await sign.count()) > 0) allow(folder, await sign.innerText());
    await expect(archi.chat).toContainText("What may it do?", { timeout: 200 });
  }).toPass({ timeout: 60_000 });
  await archi.press("Look and change");
  await expect(archi.chat.locator(".note")).toHaveCount(0, { timeout: 60_000 });
  return { ...archi, page };
}

/** Only for the page that shows the sign which the helper asks about. */
function allow(folder: string, shown: string): void {
  const file = join(folder, "sign");
  if (existsSync(file) && readFileSync(file, "utf8") === shown.trim()) writeFileSync(join(folder, "allowed"), shown.trim());
}

/** Saving writes to a variable of the page. */
const keepSaved = (page: Page) =>
  page.addInitScript(() => {
    window.showSaveFilePicker = () =>
      Promise.resolve({
        name: "Home.archi",
        createWritable: () => Promise.resolve({ write: (text: string) => Promise.resolve(void ((window as unknown as { saved: string }).saved = text)), close: () => Promise.resolve(), abort: () => Promise.resolve() }),
      } as unknown as FileSystemFileHandle);
  });

async function planOf(page: Page): Promise<{ plan: Plan; text: string }> {
  await page.evaluate(() => void ((window as unknown as { saved?: string }).saved = undefined));
  await page.locator(".top-bar .assistant").focus();
  await page.keyboard.press("ControlOrMeta+s");
  await expect.poll(() => page.evaluate(() => (window as unknown as { saved?: string }).saved)).toBeTruthy();
  const text = await page.evaluate(() => (window as unknown as { saved: string }).saved);
  const reading = readPlan(text);
  if (!("plan" in reading)) throw new Error(reading.problem);
  return { plan: reading.plan, text };
}

/** The clock runs in the page, as the user sees it. */
async function ask({ page, chat, field }: Chat, group: string, { text, judge }: Ask, keep: string): Promise<Answer> {
  const count = await chat.locator(".log > :not(.spoken)").count();
  await field.fill(text);
  const clock = page.evaluate(
    (patience) =>
      new Promise<{ time: number; changed: number | undefined }>((done) => {
        const log = document.querySelector(".chat .log");
        const isWorking = () => [...(log?.querySelectorAll(".note") ?? [])].some(({ textContent }) => textContent === "Working…");
        const changes = () => [...(log?.querySelectorAll(".did.done") ?? [])].filter(({ textContent }) => textContent !== "Look at the plan").length;
        const before = changes();
        let [start, hasStarted, seen]: [number, boolean, number] = [0, false, before];
        let changed: number | undefined;
        const end = () => {
          observer.disconnect();
          done({ time: performance.now() - start, changed });
        };
        const observer = new MutationObserver(() => {
          if (changes() !== seen) [seen, changed] = [changes(), performance.now() - start];
          if (isWorking()) hasStarted = true;
          else if (hasStarted) end();
        });
        if (log) observer.observe(log, { subtree: true, childList: true, characterData: true, attributes: true });
        document.addEventListener("keydown", () => ((start = performance.now()), setTimeout(end, patience)), { once: true, capture: true });
      }),
    PATIENCE,
  );
  await field.press("Enter");
  const { time, changed } = await clock;
  const said = await chat.locator(".log > :not(.spoken)").allInnerTexts();
  const { plan, text: saved } = await planOf(page);
  const reply = said.slice(count + 1).join(" | ").replaceAll(/\s+/g, " ").trim();
  const file = `${group}-${text}`.replaceAll(/\W+/g, "-").toLowerCase();
  let name = file;
  for (let again = 2; existsSync(join(keep, `${name}.archi`)); again++) name = `${file}${again}`;
  writeFileSync(join(keep, `${name}.archi`), saved);
  await page.locator(".canvas").screenshot({ path: join(keep, `${name}.png`) });
  const answer = { group, text, time, changed, wrong: judge(plan), reply };
  const at = (one: number | undefined) => (one === undefined ? "never" : `${(one / 1_000).toFixed(1)} s`);
  console.log(`\n${answer.wrong.length > 0 ? "WRONG" : "right"}  ${at(time)}, changed ${at(changed)}  [${group}] ${text}\n       ${answer.wrong.join(", ")}\n       ${reply.slice(0, 500)}`);
  // Nothing after it would be answered either, or it would only use up what is left.
  if (/limit of your|can’t be reached|has stopped/.test(reply)) throw new Error("Codex can't go on");
  return answer;
}

test("time real requests", async ({ browser }) => {
  const keep = join(root, "node_modules/.cache/archi-time-plans");
  rmSync(keep, { recursive: true, force: true });
  mkdirSync(keep, { recursive: true });
  const folder = mkdtempSync(join(tmpdir(), "archi-time-"));
  const program = join(folder, "archi-chat.mjs");
  const source = isPretend ? "tests/chat/pretend-helper.ts" : "scripts/time/helper.ts";
  await build({ root, configFile: join(root, "vite.chat.config.ts"), logLevel: "error", build: { outDir: folder, ssr: join(root, source) } });
  const helper = spawn(process.execPath, [program], {
    env: { PATH: "/usr/bin:/bin", HOME: process.env["HOME"], TMPDIR: tmpdir(), TIME_FOLDER: folder, PRETEND_FOLDER: folder, PRETEND_AGENT: join(root, "tests/chat/pretend-agent.ts") },
    stdio: "ignore",
  });
  const context = await browser.newContext();
  const answers: Answer[] = [];

  /** Chats that are ready, one after the other because only one page can be paired at a time. The helper goes when all of them are closed. */
  const chats = async (count: number) => {
    const opened: Chat[] = [];
    for (let i = 0; i < count; i++) opened.push(await open(context, folder));
    return opened;
  };
  const close = (all: readonly Chat[]) => Promise.all(all.map(({ page }) => page.close()));
  /** Alone, so that nothing else slows it down. */
  const alone = async (all: readonly Chat[], group: string, asks: readonly Ask[]) => {
    for (const [index, chat] of all.entries()) answers.push(await ask(chat, group, asks[index] as Ask, keep));
  };

  try {
    // Keeps the helper alive between the groups.
    const [waiting] = await chats(1);
    if (!waiting) throw new Error("No chat");
    if (isPretend) {
      answers.push(await ask(waiting, "pretend", { text: "Add a bathroom", judge: () => [] }, keep));
      return;
    }
    // The rooms that are right matter here, not the time, so four go at once beside the chat that waits.
    const layouts = async (count: number) => {
      const all = await chats(count);
      answers.push(...(await Promise.all(all.map((chat) => ask(chat, "layout", LAYOUT, keep)))));
      return all;
    };
    const early = await layouts(4);
    await alone(early, "small, later", LATER.slice(0, 4));
    await close(early);
    const late = await layouts(4);
    await alone(late.slice(0, 1), "small, later", LATER.slice(4));
    await close(late);
    await close(await layouts(2));
    const small = await chats(4);
    await alone(small, "small, first", FIRST.slice(0, 4));
    await alone(small, "room, later", ROOMS.slice(0, 4));
    await close(small);
    const rooms = await chats(4);
    await alone(rooms, "room, first", ROOMS.slice(0, 4));
    await close(rooms);
    const [last] = await chats(1);
    if (!last) throw new Error("No chat");
    await alone([last], "room, first", ROOMS.slice(4));
    await alone([waiting], "small, first", FIRST.slice(4));
    await alone([waiting], "room, later", ROOMS.slice(4));
  } finally {
    summarise(answers);
    writeFileSync(join(keep, "answers.json"), JSON.stringify(answers, null, 2));
    await context.close();
    helper.kill();
    rmSync(folder, { recursive: true, force: true });
  }
});

function summarise(answers: readonly Answer[]): void {
  const line = (words: string, group: string, limit?: number) => {
    const all = answers.filter((one) => one.group.startsWith(group));
    if (all.length === 0) return;
    const times = all.map(({ time }) => time / 1_000).sort((a, b) => a - b);
    const inTime = limit === undefined ? "" : `, ${times.filter((time) => time <= limit).length} within ${limit} s`;
    console.log(`${words}: ${all.filter(({ wrong }) => wrong.length === 0).length} of ${all.length} right${inTime}, ${times.map((time) => time.toFixed(1)).join(" ")} s`);
  };
  console.log("");
  line("Small changes", "small", 15);
  line("  first in a chat", "small, first", 15);
  line("  later in a chat", "small, later", 15);
  line("A room with a door", "room", 40);
  line("  first in a chat", "room, first", 40);
  line("  later in a chat", "room, later", 40);
  line("Two bedrooms and a bathroom, up to four at once", "layout");
}

// SC-005 of the first feature: with 50 walls and 30 openings, each movement is shown within 50 ms. Measured with the development build of React, which
// is slower than the real one, from the pointer event to the frame that shows it.
// SC-007 of furniture: the same with 60 pieces too.
// SC-009 of the chat: the same beside it.
// SC-003 of several levels: the same with five such floors, and how soon another one is shown.
// SC-003 of several levels: the same with ten steps.
// SC-005 of the 3D view: how soon it is there, and that it turns without a break.
// SC-003 and SC-008 of the MCP server: the same with an assistant at work, and how soon its changes are on screen.
import { type Page, expect } from "@playwright/test";
import { connect, openArchi } from "./assistant";
import { openChat, test } from "./chat";

/** GitHub's shared computers are slower and uneven: there the test only stops what has become far too slow. */
const LIMIT = process.env["GITHUB_ACTIONS"] ? 200 : 50;
/** In 3D. They also have no graphics card, so that the processor draws: 43 to 62 images in three seconds, and 95% of movements within 230 ms. */
const LIMIT_3D = process.env["GITHUB_ACTIONS"] ? 500 : 50;
/** While walking for three seconds: how many images, and how long 95% of them take at most. */
const WALKING = process.env["GITHUB_ACTIONS"] ? { images: 15, each: 500 } : { images: 90, each: 1_000 / 30 };

interface Drag {
  readonly name: string;
  readonly from: readonly [number, number];
  readonly to: readonly [number, number];
}

const drags: readonly [Drag, Drag, Drag, Drag, Drag] = [
  { name: "an outer wall that five partitions follow", from: [5_000, -150], to: [5_000, -1_800] },
  { name: "a partition that others follow", from: [4_950, 500], to: [5_400, 500] },
  { name: "a wall held at its limit", from: [-150, 500], to: [3_500, 500] },
  { name: "a window along the outer wall, past others", from: [825, -150], to: [9_200, -150] },
  { name: "a door from wall to wall", from: [2_475, 920], to: [2_475, 5_920] },
];

/** A base cabinet of the furnished home. */
const PIECE = [2_775, 4_300] as const;
const furnishedDrags: readonly Drag[] = [
  ...drags,
  { name: "the outer wall at the bottom, up to furniture in six rooms", from: [5_000, 8_150], to: [5_000, 7_200] },
  { name: "a piece through many rooms", from: PIECE, to: [8_000, 6_000] },
  { name: "a piece held where there is no place for it", from: PIECE, to: [-4_000, 3_000] },
];

const PAGE = "http://localhost:4180/tests/e2e/speed.html";

async function expectFullPlan(page: Page) {
  await expect(page.locator(".wall-grip")).toHaveCount(50);
  await expect(page.locator(".floor")).toHaveCount(47);
  await expect(page.locator(".opening")).toHaveCount(30);
}

/** The plan is fitted just after the workspace has its new size, so its place is read once ten frames in a row have left it alone. */
async function expectSettled(page: Page) {
  await page.evaluate(async () => {
    const place = () => document.querySelector(".canvas > g")?.getAttribute("transform");
    let last = place();
    for (let same = 0; same < 10; ) {
      await new Promise(requestAnimationFrame);
      const now = place();
      same = now === last ? same + 1 : 0;
      last = now;
    }
  });
}

/** Drags in 60 movements, and gives how long each took to be on screen. `meanwhile` runs until the end of the drag. */
async function timeDrag(page: Page, { from, to }: Pick<Drag, "from" | "to">, meanwhile?: (isOver: () => boolean) => Promise<void>) {
  const view = await page.locator(".canvas > g").first().getAttribute("transform");
  const [x = 0, y = 0, scale = 1] = (view?.match(/-?[\d.]+/g) ?? []).map(Number);
  const at = ([px, py]: readonly [number, number]) => [px * scale + x, py * scale + y] as const;

  await listenForMovements(page);
  await page.mouse.move(...at(from));
  await page.mouse.down();
  // The drag begins after a few pixels.
  await page.mouse.move(...at([from[0] + (to[0] - from[0]) / 10, from[1] + (to[1] - from[1]) / 10]));
  await page.evaluate(() => ((window as unknown as { times: number[] }).times.length = 0));
  let isOver = false;
  const others = meanwhile?.(() => isOver);
  await page.mouse.move(...at(to), { steps: 60 });
  isOver = true;
  await others;
  await expect(page.locator(".wall.selected, .opening.selected, .piece.selected, .step-sign.selected")).toHaveCount(1);
  const times = await page.evaluate(() => (window as unknown as { times: number[] }).times);
  await page.mouse.up();
  return times;
}

/** Keeps how long each movement with the button down took to be on screen. */
const listenForMovements = (page: Page) =>
  page.evaluate(() => {
    const times: number[] = [];
    Object.assign(window, { times });
    window.addEventListener(
      "pointermove",
      (event) => {
        if (event.buttons === 0) return;
        requestAnimationFrame(() => {
          // A message runs right after the frame is drawn.
          const { port1, port2 } = new MessageChannel();
          port1.onmessage = () => times.push(performance.now() - event.timeStamp);
          port2.postMessage(undefined);
        });
      },
      { capture: true },
    );
  });

/** Like `timeDrag`, between two points of the window in 3D. */
async function timeMovements(page: Page, { from, to }: Pick<Drag, "from" | "to">, atEnd?: () => Promise<void>) {
  await listenForMovements(page);
  await page.mouse.move(...from);
  await page.mouse.down();
  await page.mouse.move(from[0] + (to[0] - from[0]) / 10, from[1] + (to[1] - from[1]) / 10);
  await page.evaluate(() => ((window as unknown as { times: number[] }).times.length = 0));
  await page.mouse.move(...to, { steps: 60 });
  const times = await page.evaluate(() => (window as unknown as { times: number[] }).times);
  await atEnd?.();
  await page.mouse.up();
  return times;
}

/** Writes the times down, and gives the one that 95% stay within. */
function report(name: string, what: string, unsorted: readonly number[]): number {
  const times = unsorted.toSorted((a, b) => a - b);
  const share = (part: number) => times[Math.floor((times.length - 1) * part)] ?? Number.NaN;
  const summary = `${times.length} ${what}: half within ${share(0.5).toFixed(0)} ms, 95% within ${share(0.95).toFixed(0)} ms, all within ${share(1).toFixed(0)} ms`;
  test.info().annotations.push({ type: "speed", description: summary });
  console.log(`${test.info().project.name}, ${name}. ${summary}`);
  return share(0.95);
}

for (const { name, from, to } of drags) {
  test(name, async ({ page }) => {
    await page.goto(PAGE);
    await expectFullPlan(page);
    const times = await timeDrag(page, { from, to });
    expect(times.length).toBeGreaterThan(20);
    expect(report(name, "movements", times)).toBeLessThan(LIMIT);
  });
}

// SC-007 of furniture.
for (const { name, from, to } of furnishedDrags) {
  test(`${name}, in a furnished home`, async ({ page }) => {
    await page.goto(`${PAGE}?furnished`);
    await expectFullPlan(page);
    await expect(page.locator(".piece")).toHaveCount(60);
    const times = await timeDrag(page, { from, to });
    expect(times.length).toBeGreaterThan(20);
    expect(report(`${name}, in a furnished home`, "movements", times)).toBeLessThan(LIMIT);
  });
}

// SC-003 of several levels. The third floor has the second one faded under it, and the outside walls of the fourth.
async function openFloor(page: Page, name: string) {
  await page.goto(`${PAGE}?floors`);
  await showFloor(page, name);
  await expectFullPlan(page);
  await expect(page.locator(".other-floor")).toHaveCount(2);
}

// SC-003 of several levels: with ten steps, the slowest drags and that of a step.
for (const { name, from, to } of [...furnishedDrags, { name: "a step", from: [825 - 500, 1_400], to: [825 - 500, 1_880] } satisfies Drag]) {
  test(`${name}, in a furnished home with ten steps`, async ({ page }) => {
    await page.goto(`${PAGE}?levels`);
    await expectFullPlan(page);
    await expect(page.locator(".step-sign")).toHaveCount(10);
    await expect(page.locator(".piece")).toHaveCount(60);
    const times = await timeDrag(page, { from, to });
    expect(times.length).toBeGreaterThan(20);
    expect(report(`${name}, in a furnished home with ten steps`, "movements", times)).toBeLessThan(LIMIT);
  });
}

async function showFloor(page: Page, name: string) {
  await page.locator(".floor-name").click();
  await page.locator(".floor-row").filter({ hasText: name }).click();
  await expect(page.locator(".floor-name")).toHaveText(name);
}

for (const { name, from, to } of [drags[0], drags[1], drags[2]]) {
  test(`${name}, with five floors`, async ({ page }) => {
    await openFloor(page, "Floor 1");
    const beside = ([x, y]: readonly [number, number]) => [x + 600, y] as const;
    const times = await timeDrag(page, { from: beside(from), to: beside(to) });
    expect(times.length).toBeGreaterThan(20);
    expect(report(`${name}, with five floors`, "movements", times)).toBeLessThan(LIMIT);
  });
}

test("another of five floors is shown within 200 ms", async ({ page }) => {
  await openFloor(page, "Floor 1");
  const times: number[] = [];
  for (let i = 0; i < 20; i++) {
    await page.locator(".floor-name").click();
    const row = page.locator(".floor-row").filter({ hasText: i % 2 ? "Floor 1" : "Floor 2" });
    times.push(
      await row.evaluate(
        (button: HTMLElement) =>
          new Promise<number>((done) => {
            const start = performance.now();
            button.click();
            requestAnimationFrame(() => {
              const { port1, port2 } = new MessageChannel();
              port1.onmessage = () => done(performance.now() - start);
              port2.postMessage(undefined);
            });
          }),
      ),
    );
    await expect(page.locator(".floor-name")).toHaveText(i % 2 ? "Floor 1" : "Floor 2");
  }
  expect(report("another of five floors", "changes of floor", times)).toBeLessThan(process.env["GITHUB_ACTIONS"] ? 800 : 200);
});

// SC-005 of the 3D view. The first time includes starting the graphics and making all shapes.
test("a full home is there in 3D within a second, each time", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`${PAGE}?levels`);
  await expectFullPlan(page);
  const times: number[] = [];
  for (let i = 0; i < 10; i++) {
    times.push(
      await page.getByRole("button", { name: "3D", exact: true }).evaluate(
        (button: HTMLElement) =>
          new Promise<number>((done) => {
            const start = performance.now();
            button.click();
            requestAnimationFrame(() => {
              const canvas = document.querySelector<HTMLCanvasElement>(".solid canvas");
              // Waits for the graphics card.
              canvas?.getContext("webgl2")?.readPixels(0, 0, 1, 1, WebGL2RenderingContext.RGBA, WebGL2RenderingContext.UNSIGNED_BYTE, new Uint8Array(4));
              const { port1, port2 } = new MessageChannel();
              port1.onmessage = () => done(canvas ? performance.now() - start : Number.NaN);
              port2.postMessage(undefined);
            });
          }),
      ),
    );
    await expect(page.locator(".solid-marks")).toBeVisible();
    await page.getByRole("button", { name: "2D", exact: true }).click();
  }
  console.log(`speed, 3D for the first time: ${times[0]?.toFixed(0)} ms`);
  report("3D", "times", times);
  expect(Math.max(...times)).toBeLessThan(process.env["GITHUB_ACTIONS"] ? 4_000 : 1_000);
});

/** The highest of five floors stands on four others. */
async function openTower(page: Page) {
  await page.goto(`${PAGE}?floors=up`);
  await expectFullPlan(page);
  await page.locator(".floor-name").click();
  await page.locator(".floor-row").filter({ hasText: "Floor 4" }).first().click();
  await expect(page.locator(".floor-name")).toHaveText("Floor 4");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expectFullPlan(page);
}

async function openLevels(page: Page) {
  await page.goto(`${PAGE}?levels`);
  await expectFullPlan(page);
}

// SC-005 of the 3D view: turning, and pulling a piece, also where there is no place for it. SC-006: the same with five floors.
for (const [home, open] of [["a full home", openLevels], ["five floors", openTower]] as const) {
  test(`turning ${home} in 3D`, async ({ page }) => {
    await open(page);
    await page.getByRole("button", { name: "3D", exact: true }).click();
    await expect(page.locator(".solid-marks")).toBeVisible();
    const times = await timeMovements(page, { from: [400, 300], to: [1_000, 420] });
    expect(times.length).toBeGreaterThan(20);
    expect(report(`turning ${home} in 3D`, "movements", times)).toBeLessThan(LIMIT_3D);
  });

  for (const [name, by] of [["across its room", [0.5, 0.5]], ["against a wall", [3, 3]]] as const) {
    test(`pulling a piece ${name} in 3D, in ${home}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await open(page);
      const at = await page.locator(".piece").first().boundingBox();
      if (!at) throw new Error("There is no piece.");
      await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2);
      await expect(page.locator(".piece.selected")).toHaveCount(1);
      await page.getByRole("button", { name: "3D", exact: true }).click();
      const placesIn = async (part: string) => (await page.locator(`[data-arrow="depth"] ${part}`).getAttribute("d"))?.match(/[\d.]+/g)?.map(Number) ?? [];
      const [x = 0, y = 0] = await placesIn(".head");
      const [fromX = 0, fromY = 0] = await placesIn(".line");
      const times = await timeMovements(page, { from: [x, y], to: [x + (x - fromX) * by[0], y + (y - fromY) * by[1]] }, async () => {
        await expect(page.locator("[data-arrow]")).toHaveCount(1);
      });
      expect(times.length).toBeGreaterThan(20);
      expect(report(`pulling a piece ${name} in 3D, in ${home}`, "movements", times)).toBeLessThan(LIMIT_3D);
    });
  }
}

test("typing the height of a piece in 3D, in five floors", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openTower(page);
  const at = await page.locator(".piece").first().boundingBox();
  if (!at) throw new Error("There is no piece.");
  await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2);
  await page.getByRole("button", { name: "3D", exact: true }).click();
  await page.locator(".selection-toolbar").getByRole("button", { name: "Settings" }).click();
  const field = page.getByRole("textbox", { name: "Height in centimetres", exact: true });
  const times: number[] = [];
  for (let i = 0; i < 30; i++) {
    times.push(
      await field.evaluate(
        (input: HTMLInputElement, text) =>
          new Promise<number>((done) => {
            const start = performance.now();
            // As React notices it.
            Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, text);
            input.dispatchEvent(new Event("input", { bubbles: true }));
            requestAnimationFrame(() => {
              const { port1, port2 } = new MessageChannel();
              port1.onmessage = () => done(performance.now() - start);
              port2.postMessage(undefined);
            });
          }),
        String(60 + i),
      ),
    );
  }
  expect(report("typing a height in 3D, in five floors", "changes", times)).toBeLessThan(LIMIT_3D);
});

// SC-006 of the 3D view: at least 30 images per second in 95% of the time, for three seconds of walking and looking around.
for (const [home, open] of [["a full home", openLevels], ["five floors", openTower]] as const) {
  test(`walking in ${home}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page);
    await page.getByRole("button", { name: "3D", exact: true }).click();
    await page.getByRole("button", { name: "Go inside", exact: true }).click();
    const canStand = page.getByText("Click to stand here");
    for (let x = 500; x < 900 && (await canStand.count()) === 0; x += 20) await page.mouse.move(x, 380);
    await page.mouse.down();
    await page.mouse.up();
    await expect(page.getByRole("button", { name: "Go out", exact: true })).toBeVisible();
    await page.getByRole("application").focus();
    const times = page.evaluate(
      () =>
        new Promise<number[]>((done) => {
          const found: number[] = [];
          const start = performance.now();
          const next = (now: number) => {
            found.push(now);
            if (now - start < 3_000) requestAnimationFrame(next);
            else done(found.slice(1).map((one, i) => one - (found[i] ?? one)));
          };
          requestAnimationFrame(next);
        }),
    );
    for (const key of ["ArrowUp", "ArrowLeft", "ArrowDown", "ArrowRight"]) {
      await page.keyboard.down("ArrowUp");
      await page.keyboard.down(key);
      await page.waitForTimeout(700);
      await page.keyboard.up(key);
      await page.keyboard.up("ArrowUp");
    }
    const images = await times;
    expect(images.length).toBeGreaterThan(WALKING.images);
    expect(report(`walking in ${home}`, "images", images)).toBeLessThan(WALKING.each);
  });
}

// SC-009 of the chat. The width changes how much of the plan is drawn, and what the chat costs doesn't depend on the agent.
for (const [size, key] of [
  ["narrowest", "ArrowRight"],
  ["widest", "ArrowLeft"],
] as const) {
  test(`${drags[0].name}, beside the ${size} chat`, async ({ page, helper }) => {
    helper();
    await page.setViewportSize({ width: 1440, height: 800 });
    const archi = await openChat(page, PAGE);
    await expectFullPlan(page);
    await archi.talk();
    // There is no room for one here, so the plan stays, and the chat has something to show.
    await archi.say("Add a bathroom");
    await expect(archi.chat).toContainText("There is a bathroom now");
    await expectFullPlan(page);
    await archi.chat.getByRole("separator").focus();
    for (let i = 0; i < 40; i++) await page.keyboard.press(key);
    await expect(archi.chat).toHaveCSS("width", size === "widest" ? "900px" : "280px");
    await expectSettled(page);
    const times = await timeDrag(page, drags[0]);
    expect(times.length).toBeGreaterThan(20);
    expect(report(`${drags[0].name}, beside the ${size} chat`, "movements", times)).toBeLessThan(LIMIT);
  });
}

for (const { name, from, to } of [drags[0], drags[2]]) {
  test(`${name}, while an assistant reads and tries changes`, async ({ page, start }) => {
    const archi = await openArchi(page, PAGE);
    await expectFullPlan(page);
    const assistant = await start("Claude");
    await connect(archi, assistant);
    const { version } = JSON.parse((await assistant.ask("describe-plan")).text) as { version: string };
    const move = { version, commands: [{ name: "move-wall", input: { wall: "w2", distance: 200 } }] };
    // Sent during the drag, so it waits for its end.
    let waiting: ReturnType<typeof assistant.ask> | undefined;
    let answers = 0;
    const times = await timeDrag(page, { from, to }, async (isOver) => {
      waiting = assistant.ask("change-plan", { ...move, label: "Larger" });
      while (!isOver()) {
        const { failed, text } = await assistant.ask("try-change", move);
        expect(failed, text).toBe(false);
        answers += 1;
      }
    });
    expect((await waiting)?.text).toContain("describe-plan");
    console.log(`${answers} answers to the assistant during the drag`);
    expect(answers).toBeGreaterThan(5);
    expect(times.length).toBeGreaterThan(20);
    expect(report(`${name}, while an assistant works`, "movements", times)).toBeLessThan(LIMIT);
  });
}

test("a change by an assistant is on screen within half a second", async ({ page, start }) => {
  const archi = await openArchi(page, PAGE);
  await expectFullPlan(page);
  const assistant = await start("Claude");
  await connect(archi, assistant);
  await page.evaluate(() => {
    const shown: number[] = [];
    Object.assign(window, { shown });
    const news = document.querySelector(".news");
    if (!news) throw new Error("There is no place for news");
    new MutationObserver(() =>
      requestAnimationFrame(() => {
        const { port1, port2 } = new MessageChannel();
        port1.onmessage = () => shown.push(performance.timeOrigin + performance.now());
        port2.postMessage(undefined);
      }),
    ).observe(news, { childList: true, characterData: true, subtree: true });
  });
  const times: number[] = [];
  for (let i = 0; i < 30; i++) {
    const { version } = JSON.parse((await assistant.ask("describe-plan")).text) as { version: string };
    await page.evaluate(() => ((window as unknown as { shown: number[] }).shown.length = 0));
    const sent = performance.timeOrigin + performance.now();
    const answer = await assistant.ask("change-plan", { version, label: `Change ${i}`, commands: [{ name: "move-wall", input: { wall: "w2", distance: i % 2 ? 300 : -300 } }] });
    expect(answer.failed, answer.text).toBe(false);
    await expect(page.locator(".news")).toHaveText(`Claude: Change ${i}`);
    const shown = await page.waitForFunction(() => (window as unknown as { shown: number[] }).shown[0]);
    times.push(((await shown.jsonValue()) ?? Number.NaN) - sent);
  }
  // This computer's clock is the same for both.
  expect(Math.min(...times)).toBeGreaterThan(0);
  report("a change by an assistant", "changes", times);
  expect(Math.max(...times)).toBeLessThan(500);
});

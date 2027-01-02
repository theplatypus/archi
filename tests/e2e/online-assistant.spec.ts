// The page for the web, the relay and an assistant, together as they would be online, on this computer.
import { expect } from "@playwright/test";
import { RelayHere } from "../relay/start-relay";
import { assistantButton, button, connect, panel, showCode, test } from "./online-relay";

for (const protocol of ["older", "newest"] as const) {
  test(`an assistant with the ${protocol} protocol connects, reads, changes and undoes`, async ({ page, relay }) => {
    await page.goto(relay.address);
    const assistant = await relay.assistant(protocol);
    expect((await assistant.client.listTools()).tools.length).toBeGreaterThan(20);
    const { ask, read, code } = await connect(page, assistant);
    await expect(panel(page)).toContainText("Claude is connected");
    await expect(assistantButton(page)).toHaveText("Claude");

    const plan = await read();
    expect(plan.mayChange).toBe(true);
    const named = await ask("name-room", { version: plan.version, x: 5_000, y: 4_000, name: "Studio" });
    expect(named.failed, named.text).toBe(false);
    await expect(page.locator(".canvas")).toContainText("Studio");
    await expect(page.locator(".news")).toContainText("Claude: ");
    // Refused, with the reason, and nothing changes.
    const refused = await ask("place-opening", { version: (await read()).version, wall: "nope", at: 1, kind: "door" });
    expect(refused).toMatchObject({ failed: true, text: expect.stringContaining("nope") as unknown });
    expect((await ask("undo-change", { version: (await read()).version })).failed).toBe(false);
    await expect(page.locator(".canvas")).not.toContainText("Studio");

    // The code worked once.
    expect(await assistant.ask("connect", { code })).toMatchObject({ failed: true, text: expect.stringContaining("No open Archi shows this code") as unknown });
    await button(page, "Disconnect").click();
    await expect.poll(async () => (await ask("describe-plan")).text).toContain("There is no connection with this key");
  });
}

test("a window opens in another way through the relay, and back with undo", async ({ page, relay }) => {
  await page.goto(relay.address);
  const { ask, read } = await connect(page, await relay.assistant());
  const window = async () => ((await read()) as unknown as { openings: object[] }).openings[0];
  const call = async (name: string, input: object) => ask(name, { ...input, version: (await read()).version });
  const placed = await call("place-opening", { wall: "w1", at: 5_000, kind: "window", newOpening: "o" });
  expect(placed.failed, placed.text).toBe(false);
  const sign = page.locator(".opening");
  await expect(page.locator(".opening")).toHaveCount(1);
  const before = await sign.innerHTML();
  const changed = await call("set-opening", { opening: "o", type: "single", hinges: "end", opensTo: "left", alsoTilts: true });
  expect(changed.failed, changed.text).toBe(false);
  expect(await window()).toMatchObject({ type: "single", hinges: "end", opensTo: "left", alsoTilts: true });
  await expect.poll(() => sign.innerHTML()).not.toBe(before);
  await page.getByRole("button", { name: /^Undo/ }).click();
  await expect.poll(() => sign.innerHTML()).toBe(before);
  expect(await window()).toMatchObject({ type: "double", opensTo: "right", alsoTilts: false });
});

test("an assistant works on every floor through the relay, while the user stays on theirs", async ({ page, relay }) => {
  await page.goto(relay.address);
  const { ask } = await connect(page, await relay.assistant());
  const read = async (floor?: string) => JSON.parse((await ask("describe-plan", floor === undefined ? {} : { floor })).text) as { version: string; shown: string; floors: { id: string; name: string; walls?: object[] }[] };
  const call = async (name: string, input: object) => ask(name, { ...input, version: (await read()).version });
  const shown = page.locator(".floor-name");
  const news = page.locator(".news");

  // The only floor can't be deleted.
  expect(await call("delete-floor", { floor: "s1" })).toMatchObject({ failed: true, text: expect.stringContaining("A home needs at least one floor.") as unknown });
  await expect(button(page, /^Undo/)).toBeDisabled();
  const commands = [
    { name: "add-floor", input: { where: "above", walls: "same", newFloor: "up" } },
    { name: "add-wall", input: { floor: "up", from: { wall: "w1", distance: 5_000 }, to: { wall: "w3", distance: 5_000 }, kind: "partition" } },
    { name: "name-room", input: { floor: "up", x: 2_000, y: 4_000, name: "Bedroom" } },
  ];
  const added = await call("change-plan", { label: "Add a bedroom", commands });
  expect(added.failed, added.text).toBe(false);
  expect(JSON.parse(added.text)).toMatchObject({ floors: [{ floor: "up", isNew: true }], warnings: [] });
  await expect(news).toHaveText("Claude: Add a bedroom, on Floor 1");
  await expect(shown).toHaveText("Ground floor");
  await expect(page.locator(".canvas")).not.toContainText("Bedroom");

  const home = await read();
  expect(home).toMatchObject({ shown: "s1", floors: [{ id: "s1", name: "Ground floor" }, { id: "up", name: "Floor 1" }] });
  expect((await read("up")).floors.map(({ walls }) => walls?.length)).toEqual([undefined, 5]);
  expect((await call("move-wall", { wall: "w1", distance: 100 })).text).toContain("s1 is Ground floor, up is Floor 1");
  expect((await call("move-wall", { floor: "up", wall: "w1", distance: 100 })).failed).toBe(false);
  await expect(news).toHaveText("Claude: Move wall, on Floor 1");

  await shown.click();
  await page.getByRole("dialog", { name: "Floors of this home" }).locator(".floor-row").filter({ hasText: "Floor 1" }).click();
  await expect(page.locator(".canvas")).toContainText("Bedroom");
  expect((await call("delete-floor", { floor: "up" })).failed).toBe(false);
  await expect(news).toHaveText("Claude: Delete floor. Floor 1 is gone, this is Ground floor");
  // The deletion, the wall, then the floor with its rooms.
  for (let i = 0; i < 3; i++) await button(page, /^Undo/).click();
  await expect(button(page, /^Undo/)).toBeDisabled();
  expect((await read()).floors).toHaveLength(1);
});

test("an assistant draws a step and changes heights through the relay", async ({ page, relay }) => {
  await page.goto(relay.address);
  const { ask } = await connect(page, await relay.assistant());
  const call = async (name: string, input: object) => ask(name, { ...input, version: (JSON.parse((await ask("describe-plan")).text) as { version: string }).version });
  const step = { points: [{ wall: "w1", distance: 3_000 }, { wall: "w3", distance: 7_000 }], newStep: "t" };
  const added = await call("add-step", step);
  expect(added.failed, added.text).toBe(false);
  const { floors } = JSON.parse(added.text) as { floors: { raised: { x: number; y: number }[] }[] };
  expect(floors).toMatchObject([{ floor: "s1", created: ["t"], raised: [{ step: "t" }] }]);
  const levels = page.locator(".level");
  await expect(levels.filter({ hasText: "+15 cm" })).toHaveCount(1);
  const { x, y } = floors[0]?.raised[0] ?? {};
  expect((await call("set-level", { x, y, height: -300 })).failed).toBe(false);
  await expect(page.locator(".news")).toHaveText("Claude: Change level");
  await expect(levels.filter({ hasText: "−30 cm" })).toHaveCount(1);
  expect(await call("add-step", { ...step, newStep: "t2" })).toMatchObject({ failed: true, text: expect.stringContaining("Steps can't cross. The cause is step t on floor s1.") as unknown });
  for (let i = 0; i < 2; i++) expect((await call("undo-change", {})).failed).toBe(false);
  await expect(page.locator(".step-sign, .level")).toHaveCount(0);
});

test("a change through the relay is outlined in 3D, which stays open", async ({ page, relay }) => {
  await page.goto(relay.address);
  const { ask } = await connect(page, await relay.assistant());
  await page.getByRole("button", { name: "3D", exact: true }).click();
  const { version } = JSON.parse((await ask("describe-plan", {})).text) as { version: string };
  const { failed, text } = await ask("place-piece", { version, kind: "sofa", place: { x: 5_000, y: 4_000 } });
  expect(failed, text).toBe(false);
  await expect(page.locator(".solid-marks .fresh")).toHaveCount(1);
  await expect(page.getByRole("application", { name: /^3D view/ })).toBeVisible();
  await button(page, /^Undo/).click();
  await expect(page.locator(".solid-marks .fresh")).toHaveCount(0);
});

test("the approval says where the plan goes, and the user can refuse, or only let it look", async ({ page, relay }) => {
  await page.goto(relay.address);
  const assistant = await relay.assistant();
  const first = assistant.ask("connect", { code: await showCode(page), assistant: "Claude" });
  await expect(panel(page)).toContainText("An assistant wants to connect. It calls itself Claude");
  await expect(panel(page)).toContainText("goes through Archi’s server, which keeps nothing of it, to this assistant and the company behind it");
  await expect(panel(page)).toContainText("Only connect if you have just given it the code.");
  await expect(panel(page).getByRole("link", { name: "More" })).toHaveAttribute("href", "/privacy");
  await button(page, "Refuse").click();
  expect(await first).toMatchObject({ failed: true, text: expect.stringContaining("refused the connection") as unknown });
  await expect(panel(page)).toHaveCount(0);

  const { ask, read } = await connect(page, assistant, "Claude", "look");
  const { version, mayChange } = await read();
  expect(mayChange).toBe(false);
  expect((await ask("name-room", { version, x: 5_000, y: 4_000, name: "Studio" })).text).toContain("only lets you look");
  await button(page, /^Look and change/).click();
  await expect.poll(async () => (await read()).mayChange).toBe(true);
});

test("the first step is for once: it says where to add Archi, and folds away after a first connection", async ({ page, relay, context, browserName }) => {
  // WebKit never lets a test read what was copied.
  const canRead = browserName === "chromium";
  if (canRead) await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(relay.address);
  await assistantButton(page).click();
  const step = panel(page).locator("details.step");
  await expect(step).toHaveAttribute("open", "");
  for (const [name, words] of [["Claude", "every Claude plan"], ["ChatGPT", "Plus plan"], ["Mistral", "only its administrator"], ["Another", "web address of an MCP server"]] as const) {
    await button(page, name).click();
    await expect(step).toContainText(words);
    await expect(step.locator(".address")).toHaveText(`${relay.address}/mcp`);
  }
  await button(page, "Copy the address").click();
  await expect(button(page, "Copied")).toBeVisible();
  if (canRead) expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`${relay.address}/mcp`);
  await assistantButton(page).click();

  await connect(page, await relay.assistant());
  await button(page, "Disconnect").click();
  await page.reload();
  await assistantButton(page).click();
  await expect(step).not.toHaveAttribute("open", "");
  await expect(button(page, "Show the code")).toBeVisible();
});

test("the relay is started again: the same connection comes back by itself, and changes are made once", async ({ page, relay }) => {
  await page.goto(relay.address);
  const { ask, read } = await connect(page, await relay.assistant());
  const { version } = await read();
  await relay.stop();
  await expect(panel(page)).toContainText("Connection lost. Archi is trying again");
  await expect(assistantButton(page)).toHaveAttribute("data-state", "lost");
  // The user goes on drawing meanwhile.
  await page.keyboard.press("Escape");
  await relay.run();
  await expect(assistantButton(page)).toHaveAttribute("data-state", "on", { timeout: 20_000 });
  expect((await ask("name-room", { version, x: 5_000, y: 4_000, name: "Studio" })).failed).toBe(false);
  // Sent again by an assistant that didn't get the answer.
  expect((await ask("name-room", { version, x: 5_000, y: 4_000, name: "Studio" })).text).toContain("has changed since you read it");
  expect((await read()).rooms.map(({ name }) => name)).toEqual(["Studio"]);
});

test("without the internet for a moment, the page comes back as soon as it is there", async ({ page, relay, context }) => {
  await page.goto(relay.address);
  const { read } = await connect(page, await relay.assistant());
  await context.setOffline(true);
  await expect(assistantButton(page)).toHaveAttribute("data-state", "lost");
  await page.waitForTimeout(1_000);
  await context.setOffline(false);
  await expect(assistantButton(page)).toHaveAttribute("data-state", "on");
  expect((await read()).mayChange).toBe(true);
});

test("the relay off: assistants and the panel say so, and drawing and saving go on", async ({ page, relay }) => {
  await relay.stop();
  await relay.run({ RELAY: "off" });
  await page.goto(relay.address);
  await assistantButton(page).click();
  await button(page, "Show the code").click();
  await expect(panel(page)).toContainText("Assistants can’t connect right now");
  await expect(button(page, "Try again")).toBeFocused();
  await expect(panel(page).getByRole("link", { name: "What happens to my plan?" })).toBeVisible();
  for (const protocol of ["older", "newest"] as const) {
    const { ask } = await relay.assistant(protocol);
    expect(await ask("connect", { code: "2222-2222-2222" })).toMatchObject({ failed: true, text: expect.stringContaining("doesn't let assistants in") as unknown });
  }

  // Drawing goes on.
  await page.locator(".project-name").click();
  await page.getByRole("menuitem", { name: "New" }).click();
  await expect(page.getByTitle("Total area")).toHaveText("80.0 m²");
  // And assistants come back once it is on.
  await relay.stop();
  await relay.run();
  await button(page, "Close").click();
  await connect(page, await relay.assistant());
});

test("two plans at the same time stay apart", async ({ page, relay, context }) => {
  const other = await context.newPage();
  await page.goto(relay.address);
  await other.goto(relay.address);
  const assistant = await relay.assistant();
  const [mine, theirs] = [await connect(page, assistant), await connect(other, assistant, "Mistral")];
  await mine.ask("name-room", { version: (await mine.read()).version, x: 5_000, y: 4_000, name: "Studio" });
  expect((await mine.read()).rooms.map(({ name }) => name)).toEqual(["Studio"]);
  expect(JSON.stringify(await theirs.read())).not.toContain("Studio");
});

test("hosted without Cloudflare, page and assistant work the same, also after it was started again", async ({ page }) => {
  const relay = await RelayHere.start({}, "workerd");
  try {
    const answer = await page.request.get(relay.address);
    expect(answer.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect((await page.request.get(`${relay.address}/privacy`)).status()).toBe(200);
    expect((await page.request.get(`${relay.address}/nothing`)).status()).toBe(404);
    await page.goto(relay.address);
    const { ask, read } = await connect(page, await relay.assistant());
    await relay.stop();
    await expect(panel(page)).toContainText("Connection lost");
    await relay.run();
    await expect(panel(page)).toContainText("Claude is connected", { timeout: 20_000 });
    const named = await ask("name-room", { version: (await read()).version, x: 5_000, y: 4_000, name: "Studio" });
    expect(named.failed, named.text).toBe(false);
    await expect(page.locator(".canvas")).toContainText("Studio");
    await button(page, "Disconnect").click();
    await expect.poll(async () => (await ask("describe-plan")).text).toContain("There is no connection with this key");
  } finally {
    await relay.remove();
  }
});

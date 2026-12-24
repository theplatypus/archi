// User story 3 of the MCP server: see what the assistant did, and take it back.
import { type Page, expect } from "@playwright/test";
import { connect, openArchi, test } from "./assistant";

// One after the other: there are only ten ports, and every page finds the tools of every test.
test.describe.configure({ mode: "default" });

type Command = { name: string; input: object };
type Start = Parameters<Parameters<typeof test>[2]>[0]["start"];

async function begin(page: Page, start: Start, { name = "Claude", permission = "Look and change" as "Look and change" | "Look only" } = {}) {
  const archi = await openArchi(page);
  const assistant = await start(name);
  await connect(archi, assistant, permission);
  const read = async () => JSON.parse((await assistant.ask("describe-plan")).text) as { version: string; mayChange: boolean };
  const change = async (label: string, ...commands: Command[]) => assistant.ask("change-plan", { version: (await read()).version, label, commands });
  return {
    ...archi,
    assistant,
    read,
    change,
    undoOwn: async () => assistant.ask("undo-change", { version: (await read()).version }),
    drawn: () => page.locator(".wall-grip").evaluateAll((walls) => walls.map((wall) => wall.getAttribute("d"))),
    undo: page.getByRole("button", { name: /^Undo/ }),
    redo: page.getByRole("button", { name: /^Redo/ }),
    news: page.locator(".news"),
    fresh: page.locator(".fresh"),
    /** Archi's own way to make a change. */
    chooseShape: async (shape: string) => {
      await page.getByRole("button", { name: "Build", exact: true }).click();
      await page.getByRole("button", { name: shape }).click();
    },
  };
}

const PARTITION: Command = { name: "add-wall", input: { from: { wall: "w1", distance: 4_000 }, to: { wall: "w3", distance: 6_000 }, kind: "partition", newWall: "p" } };
const DOOR: Command = { name: "place-opening", input: { wall: "p", at: 2_000, kind: "door", newOpening: "o" } };
const move = (wall: string, distance: number): Command => ({ name: "move-wall", input: { wall, distance } });
const outline = (page: Page, wall: string) => page.locator(`.wall-grip[data-id="${wall}"]`).getAttribute("d");

test("a change is highlighted and announced for a moment", async ({ page, start }) => {
  const { change, news, fresh } = await begin(page, start);
  await expect(news).toHaveAttribute("role", "status");
  await expect(news).toBeEmpty();
  await expect(news).toBeHidden();
  await change("Add a partition", PARTITION, DOOR);
  await expect(news).toHaveText("Claude: Add a partition");
  // The wall and the door, and not the walls that the partition is attached to.
  await expect(fresh).toHaveCount(2);
  await expect(fresh.first()).toHaveAttribute("d", (await outline(page, "p")) ?? "");
  const [bar, message] = [await page.locator(".top-bar").boundingBox(), await news.boundingBox()];
  expect(message?.y).toBeGreaterThan((bar?.y ?? 0) + (bar?.height ?? 0));
  await expect(news).toBeHidden({ timeout: 6_000 });
  await expect(fresh).toHaveCount(0);
});

test("the highlight fades, or stays still for people who prefer less movement", async ({ page, start }) => {
  const { change, fresh } = await begin(page, start);
  const opacity = () => fresh.evaluate((path) => Number(getComputedStyle(path).opacity));
  await change("Smaller", move("w2", -500));
  await expect.poll(opacity).toBeLessThan(0.9);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await change("Smaller", move("w2", -500));
  await expect(fresh).toHaveCount(1);
  await page.waitForTimeout(1_500);
  expect(await opacity()).toBe(1);
});

test("a second change is highlighted from its beginning, and undo ends it", async ({ page, start }) => {
  const { change, news, fresh, undo } = await begin(page, start);
  await change("First", move("w2", -500));
  await page.waitForTimeout(1_500);
  await change("Second", move("w2", -500));
  await expect(news).toHaveText("Claude: Second");
  const age = await fresh.evaluate((path) => Number(path.getAnimations()[0]?.currentTime));
  expect(age).toBeLessThan(1_000);
  await undo.click();
  await expect(news).toBeHidden();
  await expect(fresh).toHaveCount(0);
});

test("undo and redo name each step, and the assistant when it made it", async ({ page, start }) => {
  const { change, chooseShape, undo, redo, drawn } = await begin(page, start);
  const keys = { undo: /^Undo \((⌘Z|Ctrl\+Z)\)$/, redo: /^Redo \((⇧⌘Z|Ctrl\+Shift\+Z)\)$/ };
  await expect(undo).toHaveAttribute("title", keys.undo);
  await expect(redo).toHaveAttribute("title", keys.redo);
  const start0 = await drawn();
  await chooseShape("L-shape");
  const shape0 = await drawn();
  const own = (await undo.getAttribute("title")) ?? "";
  expect(own).toMatch(/^Undo: [A-Z].* \((⌘Z|Ctrl\+Z)\)$/);
  expect(own).not.toContain("Claude");
  await change("Make it smaller", move("w2", -500));
  await change("And smaller", move("w2", -500));
  await expect(undo).toHaveAttribute("title", /^Undo: And smaller, by Claude \(/);
  await expect(undo).toHaveAccessibleName(/^Undo: And smaller, by Claude \(/);
  await undo.click();
  await expect(undo).toHaveAttribute("title", /^Undo: Make it smaller, by Claude \(/);
  await expect(redo).toHaveAttribute("title", /^Redo: And smaller, by Claude \(/);
  await expect(redo).toHaveAccessibleName(/^Redo: And smaller, by Claude \(/);
  await undo.click();
  expect(await drawn()).toEqual(shape0);
  await expect(undo).toHaveAttribute("title", own);
  await undo.click();
  expect(await drawn()).toEqual(start0);
  await expect(undo).toHaveAttribute("title", keys.undo);
});

test("with “Look only” it reads, tries, and can't change or undo anything", async ({ page, start }) => {
  const { assistant, read, change, undoOwn, drawn, undo } = await begin(page, start, { permission: "Look only" });
  const before = await drawn();
  const { version, mayChange } = await read();
  expect(mayChange).toBe(false);
  const { tools } = await assistant.client.listTools();
  for (const { name, annotations } of tools) {
    if (annotations?.readOnlyHint || name === "undo-change" || name === "change-plan") continue;
    expect(await assistant.ask(name, { version }), name).toMatchObject({ failed: true, text: expect.stringContaining("only lets you look") });
  }
  expect((await change("Smaller", move("w2", -500))).text).toContain("only lets you look");
  expect((await undoOwn()).text).toContain("only lets you look");
  expect((await assistant.ask("try-change", { version, commands: [move("w2", -500)] })).failed).toBe(false);
  expect(await drawn()).toEqual(before);
  await expect(undo).toBeDisabled();
});

test("switching what it may do applies from the next request", async ({ page, start }) => {
  const { change, press, read } = await begin(page, start);
  const smaller = () => change("Smaller", move("w2", -100));
  expect((await smaller()).failed).toBe(false);
  await press("Look only");
  expect(await smaller()).toMatchObject({ failed: true, text: expect.stringContaining("only lets you look") });
  expect((await read()).mayChange).toBe(false);
  await press("Look and change");
  expect((await smaller()).failed).toBe(false);
});

test("a wall that the user locked stays, and the assistant is told which one", async ({ page, start }) => {
  const { assistant, read, drawn } = await begin(page, start);
  await page.locator('.wall-grip[data-id="w2"]').click();
  await page.getByRole("button", { name: "Lock in place" }).click();
  await expect(page.locator(".lock")).toHaveCount(1);
  const before = await drawn();
  for (const [name, input] of [["move-wall", { wall: "w2", distance: -500 }], ["delete-walls", { walls: ["w2"] }]] as const) {
    const { failed, text } = await assistant.ask(name, { ...input, version: (await read()).version });
    expect(failed).toBe(true);
    expect(text).toMatch(/^\S+ was refused, and nothing has changed: .*lock.*wall w2/i);
  }
  expect(await drawn()).toEqual(before);
});

test("it takes back its own last change, and never a step of the user", async ({ page, start }) => {
  const { change, undoOwn, chooseShape, drawn, news, fresh, redo } = await begin(page, start);
  const before = await drawn();
  expect(await undoOwn()).toMatchObject({ failed: true, text: expect.stringContaining("isn't yours") });
  await change("Smaller", move("w2", -500));
  const { failed, text } = await undoOwn();
  expect(failed).toBe(false);
  expect(JSON.parse(text)).toMatchObject({ label: "Smaller" });
  expect(await drawn()).toEqual(before);
  await expect(news).toHaveText("Claude: Undo “Smaller”");
  await expect(fresh).toHaveCount(0);
  await expect(redo).toHaveAttribute("title", /^Redo: Smaller, by Claude/);

  await change("Smaller", move("w2", -500));
  await chooseShape("L-shape");
  const mine = await drawn();
  expect(await undoOwn()).toMatchObject({ failed: true, text: expect.stringContaining("isn't yours") });
  expect(await drawn()).toEqual(mine);
});

test("names with markup are shown as they are written", async ({ page, start }) => {
  const name = "<img src=x onerror=alert(1)>";
  const { change, news, undo, errors } = await begin(page, start, { name });
  const dialogs: string[] = [];
  page.on("dialog", (dialog) => {
    dialogs.push(dialog.message());
    void dialog.dismiss();
  });
  await change("<b>Bold</b>", move("w2", -500));
  await expect(news).toHaveText(`${name}: <b>Bold</b>`);
  await expect(undo).toHaveAttribute("title", new RegExp(`^Undo: <b>Bold</b>, by <img`));
  await expect(page.locator(".news b, .news img, .top-bar img:not(svg)")).toHaveCount(0);
  expect([...dialogs, ...errors]).toEqual([]);
});

test("the message fits, however long the name and the label are", async ({ page, start }) => {
  await page.setViewportSize({ width: 760, height: 600 });
  const { change, news } = await begin(page, start, { name: "An assistant with a remarkably long name" });
  await change("Make room for a bathroom with a shower beside the bedroom", move("w2", -500));
  await expect(news).toBeVisible();
  const box = await news.boundingBox();
  expect(box?.x).toBeGreaterThanOrEqual(0);
  expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(760);
  expect(await news.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
});

test("Archi says when the assistant has gone", async ({ page, start }) => {
  const { assistant, news, fresh } = await begin(page, start);
  await assistant.client.close();
  await expect(news).toHaveText("Claude is disconnected");
  await expect(fresh).toHaveCount(0);
});

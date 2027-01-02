// User story 4 of the MCP server: the user and the assistant work at the same time.
import { type Locator, type Page, expect } from "@playwright/test";
import { connect, openArchi, test, readOneFloor } from "./assistant";
import { centreOf } from "./plan-on-screen";

// One after the other: there are only ten ports, and every page finds the tools of every test.
test.describe.configure({ mode: "default" });

type Command = { name: string; input: object };
type Start = Parameters<Parameters<typeof test>[2]>[0]["start"];

async function begin(page: Page, start: Start) {
  const archi = await openArchi(page);
  const assistant = await start("Claude");
  await connect(archi, assistant);
  await archi.panel.getByRole("button", { name: "Close" }).click();
  const read = async () => readOneFloor((await assistant.ask("describe-plan")).text) as { version: string; walls: { id: string; thickness: number }[]; rooms: { name: string }[] };
  const { version } = await read();
  /** Sends a change without waiting for the answer. */
  const send = (label: string, commands: Command[], seen = version) => assistant.ask("change-plan", { version: seen, label, commands });
  const change = async (label: string, ...commands: Command[]) => {
    const answer = await send(label, commands, (await read()).version);
    expect(answer.failed, answer.text).toBe(false);
  };
  return {
    ...archi,
    assistant,
    read,
    send,
    change,
    news: page.locator(".news"),
    grip: (wall: string) => page.locator(`.wall-grip[data-id="${wall}"]`),
    undo: page.getByRole("button", { name: /^Undo/ }),
  };
}

const move = (wall: string, distance: number): Command => ({ name: "move-wall", input: { wall, distance } });
const PARTITION: Command = { name: "add-wall", input: { from: { wall: "w1", distance: 4_000 }, to: { wall: "w3", distance: 6_000 }, kind: "partition", newWall: "p" } };
/** What is selected in a field. */
const selected = (field: Locator) => field.evaluate((input: HTMLInputElement) => input.value.slice(input.selectionStart ?? 0, input.selectionEnd ?? 0));
const cursor = (field: Locator) => field.evaluate((input: HTMLInputElement) => [input.selectionStart, input.selectionEnd]);

test("a drag goes on undisturbed, and the change comes when it is dropped at the start", async ({ page, start }) => {
  const { send, news, grip, read } = await begin(page, start);
  const middle = await centreOf(grip("w2"));
  const outline = () => grip("w2").getAttribute("d");
  const before = await outline();
  await page.mouse.move(middle.x, middle.y);
  await page.mouse.down();
  await page.mouse.move(middle.x - 60, middle.y, { steps: 5 });
  const held = await outline();
  expect(held).not.toBe(before);
  let isAnswered = false;
  const answer = send("Add a partition", [PARTITION]).finally(() => (isAnswered = true));
  await page.waitForTimeout(1_000);
  expect(isAnswered).toBe(false);
  await expect(news).toBeHidden();
  expect(await outline()).toBe(held);
  // Still in the hand.
  await page.mouse.move(middle.x - 90, middle.y, { steps: 3 });
  expect(await outline()).not.toBe(held);
  await page.keyboard.press("Escape");
  expect((await answer).failed).toBe(false);
  await expect(news).toHaveText("Claude: Add a partition");
  expect(await outline()).toBe(before);
  await page.mouse.up();
  expect((await read()).walls.map(({ id }) => id)).toContain("p");
});

test("when the drag has changed the plan, the assistant is told to read it again", async ({ page, start }) => {
  const { send, grip, read, undo } = await begin(page, start);
  const middle = await centreOf(grip("w2"));
  await page.mouse.move(middle.x, middle.y);
  await page.mouse.down();
  await page.mouse.move(middle.x - 60, middle.y, { steps: 5 });
  const answer = send("Add a partition", [PARTITION]);
  await page.waitForTimeout(300);
  await page.mouse.up();
  const { failed, text } = await answer;
  expect(failed).toBe(true);
  expect(text).toContain("The plan has changed since you read it");
  await expect(undo).not.toHaveAttribute("title", /Claude/);
  // After reading it again, it works.
  expect((await send("Add a partition", [PARTITION], (await read()).version)).failed).toBe(false);
});

test("after 10 seconds, the assistant is told that the user is busy, and the wall is still held", async ({ page, start }) => {
  const { send, grip, news } = await begin(page, start);
  const middle = await centreOf(grip("w2"));
  await page.mouse.move(middle.x, middle.y);
  await page.mouse.down();
  await page.mouse.move(middle.x - 60, middle.y, { steps: 5 });
  const held = await grip("w2").getAttribute("d");
  const { failed, text } = await send("Add a partition", [PARTITION]);
  expect(failed).toBe(true);
  expect(text).toMatch(/middle of something.*Nothing was changed/);
  expect(await grip("w2").getAttribute("d")).toBe(held);
  await page.mouse.up();
  expect(await grip("w2").getAttribute("d")).toBe(held);
  await page.waitForTimeout(300);
  await expect(news).toBeHidden();
  await expect(grip("p")).toHaveCount(0);
});

test("the preview of a door stays at the pointer, and a click places it in the new plan", async ({ page, start }) => {
  const { change, grip, read } = await begin(page, start);
  await page.getByRole("button", { name: "Build", exact: true }).click();
  await page.getByRole("button", { name: /^Door/ }).click();
  const top = await centreOf(grip("w1"));
  await page.mouse.move(top.x + 120, top.y);
  await expect(page.locator(".opening.door")).toHaveCount(1);
  await change("Smaller", move("w3", 500));
  await expect(page.locator(".opening.door")).toHaveCount(1);
  await page.mouse.click(top.x + 120, top.y);
  await expect(page.locator(".opening.door")).toHaveCount(1);
  expect(JSON.stringify(await read())).toContain('"kind":"door"');
});

test("a size that is typed stays, with its cursor", async ({ page, start }) => {
  const { change } = await begin(page, start);
  await page.locator('.size[data-size="w2"][data-side="right"]').click();
  const field = page.getByRole("textbox", { name: "Length in centimetres" });
  await expect(field).toBeFocused();
  await page.keyboard.type("7005");
  await page.keyboard.press("ArrowLeft");
  await change("Wider", move("w4", -500));
  await expect(field).toBeFocused();
  await expect(field).toHaveValue("7005");
  expect(await cursor(field)).toEqual([3, 3]);
  await page.keyboard.press("Delete");
  await expect(field).toHaveValue("700");
  await page.keyboard.press("Enter");
  await expect(field).toHaveCount(0);
  await expect(page.locator('.size[data-size="w2"][data-side="right"]')).toContainText("700");
});

test("a size that isn't typed yet follows the plan, and typing still replaces it", async ({ page, start }) => {
  const { change } = await begin(page, start);
  await page.locator('.size[data-size="w2"][data-side="right"]').click();
  const field = page.getByRole("textbox", { name: "Length in centimetres" });
  await expect(field).toHaveValue("800");
  await change("Smaller", move("w3", 500));
  await expect(field).toHaveValue("750");
  expect(await selected(field)).toBe("750");
  await page.keyboard.type("6");
  await expect(field).toHaveValue("6");
});

test("a thickness that is typed stays, and one that isn't follows the plan", async ({ page, start }) => {
  const { change, grip, read } = await begin(page, start);
  await grip("w2").click();
  await page.getByRole("button", { name: /settings/i }).click();
  const field = page.getByRole("textbox", { name: "Thickness in centimetres" });
  await field.focus();
  await change("Thinner", { name: "set-thickness", input: { wall: "w2", thickness: 250 } });
  await expect(field).toHaveValue("25");
  expect(await selected(field)).toBe("25");
  await page.keyboard.type("22");
  await change("Smaller", move("w3", 500));
  await expect(field).toBeFocused();
  await expect(field).toHaveValue("22");
  expect(await cursor(field)).toEqual([2, 2]);
  await page.keyboard.press("Enter");
  expect((await read()).walls.find(({ id }) => id === "w2")?.thickness).toBe(220);
});

test("the name of a room that is typed stays, in the same place", async ({ page, start }) => {
  const { change, read } = await begin(page, start);
  await page.locator(".room").click();
  const field = page.getByRole("textbox", { name: "Room name" });
  await page.keyboard.type("Studo");
  await page.keyboard.press("ArrowLeft");
  const place = await field.boundingBox();
  await change("Smaller", move("w3", 500));
  await expect(field).toBeFocused();
  await expect(field).toHaveValue("Studo");
  expect(await field.boundingBox()).toEqual(place);
  // The field is shown instead of the name, and not over it.
  await expect(page.locator(".room text")).toHaveCount(0);
  await page.keyboard.type("i");
  await page.keyboard.press("Enter");
  expect((await read()).rooms.map(({ name }) => name)).toEqual(["Studio"]);
});

test("a change meant for another project isn't applied, and the connection stays", async ({ page, start }) => {
  const { send, read, button } = await begin(page, start);
  const { version } = await read();
  await page.locator(".project-name").click();
  await page.getByRole("menuitem", { name: "New" }).click();
  await expect.poll(async () => (await read()).version).not.toBe(version);
  const { failed, text } = await send("Add a partition", [PARTITION], version);
  expect(failed).toBe(true);
  expect(text).toContain("The plan has changed since you read it");
  await expect(button).toContainText("Claude");
  expect((await send("Add a partition", [PARTITION], (await read()).version)).failed).toBe(false);
});

import { type Page, expect, test } from "@playwright/test";

const floor = async (page: Page) => {
  const box = await page.locator(".floor").boundingBox();
  if (!box) throw new Error("There is no floor on screen.");
  return box;
};

test.beforeEach(async ({ page }) => {
  await page.goto("/archi.html");
});

test("Archi opens on a room of 80 m², fitted on screen", async ({ page }) => {
  await expect(page.locator(".room text")).toHaveText(["Room", "80.0 m²"]);
  await expect(page.getByTitle("Total area")).toHaveText("80.0 m²");
  await expect(page.locator(".floor")).toHaveCount(1);
  const { width, height } = await floor(page);
  expect(width / height).toBeCloseTo(10 / 8, 2);
});

test("the wheel zooms at the pointer", async ({ page }) => {
  const before = await floor(page);
  await page.mouse.move(before.x, before.y);
  await page.mouse.wheel(0, -200);
  await expect.poll(async () => (await floor(page)).width).toBeGreaterThan(before.width * 1.3);
  const after = await floor(page);
  expect(Math.abs(after.x - before.x)).toBeLessThan(1.5);
  expect(Math.abs(after.y - before.y)).toBeLessThan(1.5);
});

test("dragging moves the view, a click doesn't, and Fit brings the plan back", async ({ page }) => {
  const before = await floor(page);
  await page.mouse.move(200, 300);
  await page.mouse.down();
  await page.mouse.move(202, 300);
  expect(await floor(page)).toEqual(before);
  await page.mouse.move(260, 340, { steps: 4 });
  await page.mouse.up();
  const after = await floor(page);
  expect(after.x - before.x).toBeCloseTo(60, 0);
  expect(after.y - before.y).toBeCloseTo(40, 0);
  await page.mouse.move(400, 400);
  expect(await floor(page)).toEqual(after);
  await page.getByRole("button", { name: "Fit" }).click();
  expect(await floor(page)).toEqual(before);
});

// As the chat will do.
const narrow = (page: Page) => page.addStyleTag({ content: ".workspace { right: 400px }" });
const centre = async (page: Page, selector: string) => {
  const box = await page.locator(selector).boundingBox();
  if (!box) throw new Error(`There is no ${selector} on screen.`);
  return box.x + box.width / 2;
};

test("everything follows a narrower workspace, and a fitted plan is fitted again", async ({ page }) => {
  const before = await floor(page);
  await narrow(page);
  await expect.poll(async () => (await floor(page)).width).toBeLessThan(before.width);
  const after = await floor(page);
  expect(after.x + after.width).toBeLessThan(880);
  expect(await centre(page, ".top-bar")).toBeCloseTo(440, 0);
  for (const card of await page.locator(".workspace .card").all()) {
    const box = await card.boundingBox();
    if (box) expect(box.x + box.width).toBeLessThanOrEqual(880);
  }
});

test("a view that the user has chosen stays where it is in a narrower workspace", async ({ page }) => {
  await page.mouse.move(300, 300);
  await page.mouse.wheel(0, -200);
  const width = (await floor(page)).width;
  await narrow(page);
  await expect.poll(() => page.locator(".canvas").evaluate((canvas) => canvas.clientWidth)).toBe(880);
  expect((await floor(page)).width).toBe(width);
});

test("a wall let go outside the workspace stays where it was", async ({ page }) => {
  await narrow(page);
  await expect.poll(() => page.locator(".canvas").evaluate((canvas) => canvas.clientWidth)).toBe(880);
  const before = await floor(page);
  await page.mouse.move(before.x + before.width + 5, before.y + before.height / 4);
  await page.mouse.down();
  await page.mouse.move(before.x + before.width + 25, before.y + before.height / 4, { steps: 4 });
  await expect.poll(async () => (await floor(page)).width).toBeGreaterThan(before.width);
  await page.mouse.move(1_000, before.y + before.height / 4, { steps: 4 });
  await page.mouse.up();
  expect(await floor(page)).toEqual(before);
});

test("the slider and buttons zoom, down to their limits", async ({ page }) => {
  const before = await floor(page);
  await page.getByRole("button", { name: "Zoom in" }).click();
  expect((await floor(page)).width / before.width).toBeCloseTo(1.25, 1);
  await page.getByRole("slider", { name: "Zoom" }).press("End");
  await expect(page.getByRole("button", { name: "Zoom in" })).toBeDisabled();
  await page.getByRole("slider", { name: "Zoom" }).press("Home");
  await expect(page.getByRole("button", { name: "Zoom out" })).toBeDisabled();
  await expect(page.locator(".scale")).toHaveText("10 m");
});

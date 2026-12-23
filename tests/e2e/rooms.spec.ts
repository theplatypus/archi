// The acceptance scenarios of story 5, with real clicks and typing.
import { type Page, expect, test } from "@playwright/test";
import { centreOf, openRoom } from "./plan-on-screen";

async function open(page: Page) {
  const room = await openRoom(page);
  const names = page.locator(".room text:not(.area)");
  const field = page.getByRole("textbox", { name: "Room name" });
  const click = async (x: number, y: number) => {
    await room.grab(x, y);
    await room.drop();
  };
  return {
    ...room,
    click,
    build: page.getByRole("button", { name: "Build" }),
    partition: page.getByRole("button", { name: "Partition" }),
    panel: page.getByRole("complementary", { name: "Build" }),
    hint: page.locator(".hint"),
    areas: page.locator(".room .area"),
    names,
    field,
    rename: async (which: number, text: string) => {
      const { x, y } = await centreOf(names.nth(which));
      await page.mouse.click(x, y);
      await expect(field).toBeFocused();
      await page.keyboard.type(text);
      await page.keyboard.press("Enter");
      await expect(field).toHaveCount(0);
    },
    /** From the top wall to the bottom one, slightly crooked. */
    divide: async (x: number) => {
      await click(x, -150);
      await room.move(x + 60, 8_150);
      await click(x + 60, 8_150);
    },
  };
}

test("1. a partition from the top wall to the bottom one makes two rooms", async ({ page }) => {
  const room = await open(page);
  await expect(room.panel).toHaveCount(0);
  await room.build.click();
  await room.partition.click();
  await expect(room.partition).toHaveAttribute("aria-pressed", "true");
  await room.move(4_000, -150);
  await expect(room.hint).toHaveText("Click to start");
  await room.click(4_000, -150);
  await room.move(4_060, 8_150);
  // Both rooms, and the length of the partition, before the last click.
  await expect(room.areas).toHaveCount(2);
  await expect(page.locator(".size.chip text")).toHaveText("800 cm");
  await expect(room.undo).toBeDisabled();
  await room.click(4_060, 8_150);
  await expect(room.areas).toHaveCount(2);
  const areas = (await room.areas.allTextContents()).map((text) => Number.parseFloat(text));
  expect((areas[0] ?? 0) + (areas[1] ?? 0)).toBeCloseTo(79.4, 0);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(room.panel).toHaveCount(0);
  expect(await room.walls()).toHaveLength(5);
  // The outer walls are whole: their outside sizes haven't changed.
  expect((await room.sizes()).filter((size) => size === "1060 cm")).toHaveLength(2);
  room.expectNoSurprise();
});

test("2 and 3. it follows its walls, and dragging it changes both rooms and nothing else", async ({ page }) => {
  const room = await open(page);
  await room.build.click();
  await room.partition.click();
  await room.divide(4_000);
  await page.keyboard.press("Escape");
  const outline = (await room.walls()).filter((wall) => !wall.startsWith("w5"));

  await room.grab(4_000, 4_000);
  await room.move(6_000, 4_000);
  await room.drop();
  await expect(room.areas).toHaveText([/^47\.\d m²$/, /^31\.\d m²$/]);
  expect((await room.walls()).filter((wall) => !wall.startsWith("w5"))).toEqual(outline);

  await room.grab(2_000, -150);
  await room.move(2_000, 1_850);
  await room.drop();
  await expect(room.areas).toHaveText([/^35\.\d m²$/, /^23\.\d m²$/]);
  expect((await room.walls()).find((wall) => wall.startsWith("w5"))).toContain(" 2000");
});

test("4. a new name is typed in place of the old one, and stays with its room", async ({ page }) => {
  const room = await open(page);
  await room.rename(0, "Studio");
  await expect(room.names).toHaveText(["Studio"]);
  await room.grab(-150, 4_000);
  await room.move(1_850, 4_000);
  await room.drop();
  await expect(room.names).toHaveText(["Studio"]);

  // Escape forgets, clicking elsewhere keeps, and undo in the field belongs to the text.
  const at = async () => centreOf(room.names.first());
  let { x, y } = await at();
  await page.mouse.click(x, y);
  await expect(room.field).toHaveValue("Studio");
  await page.keyboard.type("Garage");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(room.field).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(room.names).toHaveText(["Studio"]);
  ({ x, y } = await at());
  await page.mouse.click(x, y);
  await page.keyboard.type("Loft");
  await room.click(8_000, 7_000);
  await expect(room.names).toHaveText(["Loft"]);
  await room.undo.click();
  await expect(room.names).toHaveText(["Studio"]);
  room.expectNoSurprise();
});

test("5. a room divided by a partition gives its name to one part only", async ({ page }) => {
  const room = await open(page);
  await room.rename(0, "Living room");
  await room.build.click();
  await room.partition.click();
  await room.divide(3_000);
  await expect(room.names).toHaveText(["Room", "Living room"]);
});

test("a home of three named rooms, from the rectangle", async ({ page }) => {
  const room = await open(page);
  await room.build.click();
  await room.partition.click();
  await room.divide(4_000);
  // From the partition to the right wall. The tool is still on.
  await room.click(4_000, 3_000);
  await room.move(10_150, 3_050);
  await room.click(10_150, 3_050);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(room.names).toHaveCount(3);
  for (const [i, text] of ["One", "Two", "Three"].entries()) await room.rename(i, text);
  await expect(room.names).toHaveText(["One", "Two", "Three"]);
  await expect(room.total).toHaveText(/^79\.0 m²$|^78\.9 m²$/);
});

test("in a small window, the panel leaves its place to the plan while drawing", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 700 });
  const room = await open(page);
  await room.build.click();
  await room.partition.click();
  await expect(room.panel).toHaveCount(0);
  await room.divide(4_000);
  await page.keyboard.press("Escape");
  await expect(room.panel).toHaveCount(1);
});

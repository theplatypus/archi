import { type Locator, type Page, expect } from "@playwright/test";

/** What a test needs to drag things on the starting room. Positions are in millimetres in the plan. */
export async function openRoom(page: Page) {
  const dialogs: string[] = [];
  const errors: string[] = [];
  page.on("dialog", (dialog) => {
    dialogs.push(dialog.message());
    void dialog.dismiss();
  });
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/archi.html");

  const box = await page.locator(".floor").boundingBox();
  if (!box) throw new Error("There is no floor on screen.");
  const at = (x: number, y: number) => ({ x: box.x + (x * box.width) / 10_000, y: box.y + (y * box.height) / 8_000 });
  const move = async (x: number, y: number, steps = 8) => {
    const point = at(x, y);
    await page.mouse.move(point.x, point.y, { steps });
  };
  return {
    move,
    grab: async (x: number, y: number) => {
      await move(x, y, 1);
      await page.mouse.down();
    },
    drop: () => page.mouse.up(),
    /** Sizes on screen, such as "1060 cm". */
    sizes: async () => (await page.locator(".size text").allTextContents()).map((text) => text.replace("\u202f", "")).sort((a, b) => a.localeCompare(b)),
    /** Outline of each wall, to compare two moments. */
    walls: () => page.locator(".wall-grip").evaluateAll((paths) => paths.map((path) => `${path.getAttribute("data-id")} ${path.getAttribute("d")}`).sort((a, b) => a.localeCompare(b))),
    total: page.getByTitle("Total area"),
    undo: page.getByRole("button", { name: "Undo" }),
    redo: page.getByRole("button", { name: "Redo" }),
    reason: page.locator(".reason"),
    angle: page.locator(".angle text"),
    guides: page.locator(".guide"),
    handles: page.locator(".handle"),
    selected: page.locator(".wall.selected"),
    expectNoSurprise: () => {
      expect(dialogs).toEqual([]);
      expect(errors).toEqual([]);
    },
  };
}

export async function centreOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error("Not on screen.");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

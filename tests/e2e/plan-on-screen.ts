import { type Locator, type Page, expect } from "@playwright/test";

/**
 * Playwright only catches the window that asks for a file while a test listens. It starts to listen too late for a window that a key opens at once,
 * so a test that uses keys listens from its beginning.
 */
export const listenForFileWindows = (page: Page) => page.on("filechooser", () => {});

type OpeningTool = "Door" | "Window" | "Opening";

/** What a test needs to drag things on the starting room. Positions are in millimetres in the plan. */
export async function openRoom(page: Page) {
  const dialogs: string[] = [];
  const errors: string[] = [];
  page.on("dialog", (dialog) => {
    dialogs.push(dialog.message());
    void dialog.dismiss();
  });
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("");

  const box = await page.locator(".floor").boundingBox();
  if (!box) throw new Error("There is no floor on screen.");
  const at = (x: number, y: number) => ({ x: box.x + (x * box.width) / 10_000, y: box.y + (y * box.height) / 8_000 });
  const move = async (x: number, y: number, steps = 8) => {
    const point = at(x, y);
    await page.mouse.move(point.x, point.y, { steps });
  };
  const grab = async (x: number, y: number) => {
    await move(x, y, 1);
    await page.mouse.down();
  };
  const click = async (x: number, y: number) => {
    await grab(x, y);
    await page.mouse.up();
  };
  const tool = (name: OpeningTool) => page.getByRole("button", { name: new RegExp(`^${name}(?! settings)`) });
  /** Takes a tool of the Build panel, which it opens if needed. */
  const take = async (name: OpeningTool) => {
    if ((await page.locator(".panel").count()) === 0) await page.getByRole("button", { name: "Build", exact: true }).click();
    await tool(name).click();
  };
  return {
    move,
    grab,
    click,
    tool,
    take,
    /** Adds an opening to the wall at this place, and leaves it selected. */
    place: async (name: OpeningTool, x: number, y: number) => {
      await take(name);
      await move(x, y);
      await click(x, y);
    },
    /** Everything drawn for each opening, to compare two moments. */
    signs: () => page.locator(".opening").evaluateAll((signs) => signs.map((sign) => [...sign.querySelectorAll("path")].map((path) => path.getAttribute("d")).join(" "))),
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

/** Opens a project file with this text in the starting page. The page may not have been opened yet. */
export async function openFile(page: Page, text: string) {
  await page.addInitScript((file) => {
    const handle = { kind: "file", name: "House.archi", getFile: () => Promise.resolve(new File([file], "House.archi")) };
    window.showOpenFilePicker = () => Promise.resolve([handle as unknown as FileSystemFileHandle]);
  }, text);
  const room = await openRoom(page);
  await page.keyboard.press("ControlOrMeta+o");
  await expect(page.locator(".project-name")).toContainText("House");
  return room;
}

export async function centreOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error("Not on screen.");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

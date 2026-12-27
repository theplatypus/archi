// The acceptance scenarios of story 4. Tests can't click the system's file windows, so in Chrome and Edge those
// windows give a real file of the browser's private storage. Writing, reading and failing are all real.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { type Page, expect, test } from "@playwright/test";
import { centreOf, openRoom } from "./plan-on-screen";

const EXAMPLE = resolve(import.meta.dirname, "../../specs/005-furniture/contracts/example.archi");
const example = readFileSync(EXAMPLE, "utf8");
/** Saved before furniture. */
const openingsOnly = readFileSync(resolve(import.meta.dirname, "../../specs/002-doors-and-windows/contracts/example.archi"), "utf8");
/** Saved before doors and windows. */
const earlier = readFileSync(resolve(import.meta.dirname, "../../specs/001-draw-and-reshape/contracts/example.archi"), "utf8");

/** What the page's stand-in for the file windows uses. */
interface Desk {
  pick: string | undefined;
  asked: string[];
  isFull: boolean;
}
declare global {
  interface Window {
    desk: Desk;
  }
}

function replaceFileWindows() {
  const desk: Desk = { pick: undefined, asked: [], isFull: false };
  window.desk = desk;
  const pick = async (asked: string) => {
    desk.asked.push(asked);
    if (desk.pick === undefined) throw new DOMException("The user aborted a request.", "AbortError");
    const folder = await navigator.storage.getDirectory();
    const handle = await folder.getFileHandle(desk.pick, { create: true });
    const write = handle.createWritable.bind(handle);
    // Half of the file goes through before the disk is full.
    handle.createWritable = async () => {
      const copy = await write();
      if (desk.isFull) {
        const real = copy.write.bind(copy);
        copy.write = async (text) => {
          if (typeof text === "string") await real(text.slice(0, 200));
          throw new DOMException("The disk is full.", "QuotaExceededError");
        };
      }
      return copy;
    };
    return handle;
  };
  window.showOpenFilePicker = async () => [await pick("open")];
  window.showSaveFilePicker = ({ suggestedName }) => pick(`save ${suggestedName}`);
}

async function open(page: Page) {
  await page.addInitScript(replaceFileWindows);
  const room = await openRoom(page);
  const name = page.locator(".project-name");
  const menu = async (item: string) => {
    await name.click();
    await page.getByRole("menuitem", { name: item }).click();
  };
  return {
    ...room,
    name,
    unsaved: page.getByRole("img", { name: "Unsaved changes" }),
    dialog: page.getByRole("alertdialog"),
    answer: (choice: string) => page.getByRole("alertdialog").getByRole("button", { name: choice, exact: true }).click(),
    choose: (item: "New" | "Open…" | "Save as…") => menu(item),
    chooseSave: async () => {
      await name.click();
      await page.getByRole("menuitem", { name: /^Save(?! as)/ }).click();
    },
    /** The file that the next window gives. Without one, the window is closed. */
    pick: (file?: string) => page.evaluate((pick) => void (window.desk.pick = pick), file),
    fill: (isFull: boolean) => page.evaluate((full) => void (window.desk.isFull = full), isFull),
    asked: () => page.evaluate(() => window.desk.asked),
    read: (file: string) =>
      page.evaluate(async (wanted) => {
        const folder = await navigator.storage.getDirectory();
        return (await (await folder.getFileHandle(wanted)).getFile()).text();
      }, file),
    put: (file: string, text: string) =>
      page.evaluate(
        async ([wanted, content]) => {
          const folder = await navigator.storage.getDirectory();
          const copy = await (await folder.getFileHandle(wanted, { create: true })).createWritable();
          await copy.write(content);
          await copy.close();
        },
        [file, text] as const,
      ),
    /** Moves the left wall by whole metres. */
    pull: async (from: number, to: number) => {
      await room.grab(from * 1_000 - 150, 3_000);
      await room.move(to * 1_000 - 150, 3_000);
      await room.drop();
    },
  };
}

test.describe("with file access", () => {
  test.skip(({ browserName }) => browserName === "webkit", "Covered by the downloads below.");

  test("1. saving writes the file, clears the mark, and writes to the same file next time", async ({ page, context }) => {
    const room = await open(page);
    await context.setOffline(true);
    await expect(room.name).toHaveText("Untitled");
    await expect(room.unsaved).toHaveCount(0);
    await room.pull(0, 1);
    await expect(room.unsaved).toHaveCount(1);
    await room.pick("House.archi");
    await room.chooseSave();
    await expect(room.unsaved).toHaveCount(0);
    await expect(room.name).toHaveText("House");
    const first = await room.read("House.archi");
    expect(JSON.parse(first)).toMatchObject({ format: "archi", version: 3, unit: "mm" });

    await room.pull(1, 2);
    await expect(room.unsaved).toHaveCount(1);
    await page.keyboard.press("ControlOrMeta+s");
    await expect(room.unsaved).toHaveCount(0);
    expect(await room.read("House.archi")).not.toBe(first);
    expect(await room.asked()).toEqual(["save Untitled.archi"]);

    await room.pick("Copy.archi");
    await page.keyboard.press("ControlOrMeta+Shift+s");
    await expect(room.name).toHaveText("Copy");
    expect(await room.asked()).toEqual(["save Untitled.archi", "save House.archi"]);
    expect(await room.read("Copy.archi")).toBe(await room.read("House.archi"));
    room.expectNoSurprise();
  });

  test("2. a project reopens exactly as it was, in a new page", async ({ page }) => {
    const room = await open(page);
    await room.pull(0, 1);
    await room.pick("House.archi");
    await page.keyboard.press("ControlOrMeta+s");
    await expect(room.name).toHaveText("House");
    // A selected wall shows more sizes, and the selection isn't saved.
    await page.keyboard.press("Escape");
    const [walls, sizes, text] = [await room.walls(), await room.sizes(), await room.read("House.archi")];

    await page.reload();
    await expect(room.total).toHaveText("80.0 m²");
    await room.pick("House.archi");
    await page.keyboard.press("ControlOrMeta+o");
    await expect(room.total).toHaveText("72.0 m²");
    await expect(room.name).toHaveText("House");
    expect(await room.sizes()).toEqual(sizes);
    expect(await room.walls()).toEqual(walls);
    await expect(room.undo).toBeDisabled();
    await expect(room.unsaved).toHaveCount(0);
    // Saving it again without a change gives the same file.
    await page.keyboard.press("ControlOrMeta+s");
    expect(await room.read("House.archi")).toBe(text);
    room.expectNoSurprise();
  });

  test("the documented example opens with its two rooms", async ({ page }) => {
    const room = await open(page);
    await room.put("Example.archi", example);
    await room.pick("Example.archi");
    await room.choose("Open…");
    await expect(room.name).toHaveText("Example");
    await expect(page.locator(".canvas")).toContainText("Kitchen");
    await expect(page.locator(".canvas")).toContainText("Bedroom");
    // The plan can be edited straight away, except for its locked wall.
    await room.grab(5_000, 4_000);
    await room.drop();
    await expect(room.unsaved).toHaveCount(0);
  });

  test("3. opening or creating another project warns about unsaved changes first", async ({ page }) => {
    const room = await open(page);
    await room.put("Example.archi", example);
    await room.pull(0, 1);
    await room.pick("Example.archi");
    await room.choose("Open…");
    await expect(room.dialog).toContainText("Save the changes to Untitled?");
    await page.keyboard.press("Escape");
    await expect(room.dialog).toHaveCount(0);
    await expect(room.total).toHaveText("72.0 m²");
    await expect(room.unsaved).toHaveCount(1);

    await room.choose("New");
    await room.answer("Cancel");
    await expect(room.total).toHaveText("72.0 m²");

    await room.choose("New");
    await room.pick("House.archi");
    await room.answer("Save");
    await expect(room.total).toHaveText("80.0 m²");
    await expect(room.name).toHaveText("Untitled");
    expect((await room.read("House.archi")).length).toBeGreaterThan(500);

    // The page still answers to the pointer after a menu and a dialog.
    await room.pull(0, 1);
    await expect(room.total).toHaveText("72.0 m²");
    await room.pick("Example.archi");
    await room.choose("Open…");
    await room.answer("Don't save");
    await expect(room.name).toHaveText("Example");
    room.expectNoSurprise();
  });

  test("4. a file that can't be opened says why, and nothing changes", async ({ page }) => {
    const room = await open(page);
    await room.pull(0, 1);
    const before = await room.walls();
    for (const [text, reason] of [
      ["Dear diary", "This file isn't an Archi project."],
      [example.replace('"version": 3', '"version": 99'), "This project uses format 99. This version of Archi opens format 3."],
      [example.replace('"end": "c2"', '"end": "c9"'), "This project is damaged and can't be opened."],
    ] as const) {
      await room.put("Bad.archi", text);
      await room.pick("Bad.archi");
      await room.choose("Open…");
      await expect(room.dialog).toContainText("The project couldn't be opened");
      await expect(room.dialog).toContainText(reason);
      await room.answer("OK");
      expect(await room.walls()).toEqual(before);
      expect(await room.read("Bad.archi")).toBe(text);
    }
    await expect(room.name).toHaveText("Untitled");
    await expect(room.unsaved).toHaveCount(1);
  });

  test("openings 1. each kind of opening reopens as it was, offline", async ({ page, context }) => {
    const room = await open(page);
    await context.setOffline(true);
    await room.place("Door", 2_000, 100);
    await room.place("Opening", 10_150, 4_000);
    await room.place("Window", 7_000, -150);
    // To the millimetre, and not on the starting place.
    const width = await centreOf(page.locator(".opening-size text").nth(1));
    await page.mouse.click(width.x, width.y);
    await page.keyboard.type("143,5");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Escape");
    await expect(room.unsaved).toHaveCount(1);
    const signs = await room.signs();
    expect(signs).toHaveLength(3);
    await room.pick("House.archi");
    await page.keyboard.press("ControlOrMeta+s");
    await expect(room.unsaved).toHaveCount(0);
    const text = await room.read("House.archi");
    expect((JSON.parse(text) as { openings: object[] }).openings).toMatchObject([
      { wall: "w1", kind: "door", width: 900, height: 2_100, type: "single", hinges: "start", opensTo: "right" },
      { wall: "w2", kind: "plain", width: 900, height: 2_100 },
      { wall: "w1", kind: "window", width: 1_435, height: 1_200, aboveFloor: 900 },
    ]);

    await room.choose("New");
    await expect(page.locator(".opening")).toHaveCount(0);
    await page.keyboard.press("ControlOrMeta+o");
    await expect(room.name).toHaveText("House");
    expect(await room.signs()).toEqual(signs);
    await expect(room.unsaved).toHaveCount(0);
    await expect(room.undo).toBeDisabled();
    await room.pick("Copy.archi");
    await page.keyboard.press("ControlOrMeta+Shift+s");
    await expect(room.name).toHaveText("Copy");
    expect(await room.read("Copy.archi")).toBe(text);

    // Any change to an opening counts, and undoing it doesn't any more.
    await room.click(2_000, -150);
    await page.keyboard.press("Delete");
    await expect(room.unsaved).toHaveCount(1);
    await room.undo.click();
    await expect(room.unsaved).toHaveCount(0);
    room.expectNoSurprise();
  });

  test("openings 1. every type of door and its settings stay in the file", async ({ page, context }) => {
    const room = await open(page);
    await context.setOffline(true);
    const text = example.replace('"type": "single", "hinges": "start", "opensTo": "right"', '"type": "single", "hinges": "end", "opensTo": "left"');
    expect(text).not.toBe(example);
    await room.put("House.archi", text);
    await room.pick("House.archi");
    await page.keyboard.press("ControlOrMeta+o");
    await expect(page.locator(".opening")).toHaveCount(6);
    await room.pick("Copy.archi");
    await page.keyboard.press("ControlOrMeta+Shift+s");
    await expect(room.name).toHaveText("Copy");
    expect(JSON.parse(await room.read("Copy.archi"))).toEqual(JSON.parse(text));
  });

  test("openings 2 and 3. an impossible opening and an earlier project are refused, and nothing changes", async ({ page }) => {
    const room = await open(page);
    await room.place("Door", 3_000, 100);
    const [walls, signs] = [await room.walls(), await room.signs()];
    const damaged = "This project is damaged and can't be opened.";
    for (const [text, reason] of [
      [example.replace('"wall": "w1", "at": 2000', '"wall": "w1", "at": 9500'), damaged],
      [example.replace('"wall": "w5", "at": 2000', '"wall": "w5", "at": 5500'), damaged],
      [earlier, "This project uses format 1. This version of Archi opens format 3."],
      [openingsOnly, "This project uses format 2. This version of Archi opens format 3."],
      // A cabinet inside the top wall.
      [example.replace('"x": 1700, "y": 300', '"x": 1700, "y": 200'), damaged],
    ] as const) {
      expect(text).not.toBe(example);
      await room.put("Bad.archi", text);
      await room.pick("Bad.archi");
      await room.choose("Open…");
      await expect(room.dialog).toContainText("The project couldn't be opened");
      await expect(room.dialog).toContainText(reason);
      await room.answer("OK");
      expect(await room.walls()).toEqual(walls);
      expect(await room.signs()).toEqual(signs);
      expect(await room.read("Bad.archi")).toBe(text);
      // Still selected, and still to be saved.
      await expect(page.locator(".opening.selected")).toHaveCount(1);
      await expect(room.name).toHaveText("Untitled");
      await expect(room.unsaved).toHaveCount(1);
    }
    room.expectNoSurprise();
  });

  test("a failed save says why, keeps the mark, and leaves the earlier file whole", async ({ page }) => {
    const room = await open(page);
    await room.pick("House.archi");
    await page.keyboard.press("ControlOrMeta+s");
    await expect(room.name).toHaveText("House");
    const saved = await room.read("House.archi");
    await room.pull(0, 1);
    await room.fill(true);
    await page.keyboard.press("ControlOrMeta+s");
    await expect(room.dialog).toContainText("The project couldn't be saved");
    await expect(room.dialog).toContainText("The disk is full.");
    await room.answer("OK");
    await expect(room.unsaved).toHaveCount(1);
    expect(await room.read("House.archi")).toBe(saved);
    await room.fill(false);
    await page.keyboard.press("ControlOrMeta+s");
    await expect(room.unsaved).toHaveCount(0);
    expect(await room.read("House.archi")).not.toBe(saved);
  });

  test("closing the file window changes nothing", async ({ page }) => {
    const room = await open(page);
    await room.pull(0, 1);
    await room.pick();
    await page.keyboard.press("ControlOrMeta+s");
    await page.keyboard.press("ControlOrMeta+o");
    await expect.poll(room.asked).toEqual(["save Untitled.archi", "open"]);
    await expect(room.dialog).toHaveCount(0);
    await expect(room.unsaved).toHaveCount(1);
    await expect(room.total).toHaveText("72.0 m²");
  });
});

test("closing the page warns only when there are unsaved changes", async ({ page }) => {
  const room = await open(page);
  const warnings: string[] = [];
  page.on("dialog", (dialog) => warnings.push(dialog.type()));
  await room.pull(0, 1);
  await page.close({ runBeforeUnload: true });
  await expect.poll(() => warnings).toEqual(["beforeunload"]);
  await room.undo.click();
  await expect(room.unsaved).toHaveCount(0);
  await page.close({ runBeforeUnload: true });
  await expect.poll(() => page.isClosed()).toBe(true);
  expect(warnings).toHaveLength(1);
});

test("saving works while a size is being typed", async ({ page }) => {
  const room = await open(page);
  await page.evaluate(() => {
    window.addEventListener("keydown", (event) => window.desk.asked.push(`${event.key} ${event.defaultPrevented}`));
  });
  await page.locator(".size text").first().click({ force: true });
  await expect(page.getByRole("form", { name: "Size" })).toBeVisible();
  await page.keyboard.press("ControlOrMeta+s");
  await expect.poll(async () => (await room.asked()).at(-1)).toBe("s true");
});

test.describe("without file access, as in Safari and Firefox", () => {
  test("saving downloads a copy that opens again", async ({ page, context }, info) => {
    await page.addInitScript(() => {
      window.showOpenFilePicker = undefined;
      window.showSaveFilePicker = undefined;
    });
    const room = await openRoom(page);
    const name = page.locator(".project-name");
    const unsaved = page.getByRole("img", { name: "Unsaved changes" });
    await context.setOffline(true);
    await room.grab(-150, 3_000);
    await room.move(850, 3_000);
    await room.drop();
    for (const [kind, x, y] of [["Door", 3_000, 100], ["Window", 7_000, -150], ["Opening", 10_150, 4_000]] as const) await room.place(kind, x, y);
    await expect(unsaved).toHaveCount(1);
    const signs = await room.signs();
    expect(signs).toHaveLength(3);
    // Compared with itself, because WebKit rounds the pointer to whole pixels, so the wall can land 1 cm further.
    const [walls, area] = [await room.walls(), await room.total.textContent()];
    expect(area).toMatch(/^72\.[01] m²$/);
    const [download] = await Promise.all([page.waitForEvent("download"), page.keyboard.press("ControlOrMeta+s")]);
    expect(download.suggestedFilename()).toBe("Untitled.archi");
    await expect(unsaved).toHaveCount(0);
    const copy = info.outputPath("House.archi");
    await download.saveAs(copy);

    await name.click();
    await page.getByRole("menuitem", { name: "New" }).click();
    await expect(room.total).toHaveText("80.0 m²");
    await expect(page.locator(".opening")).toHaveCount(0);
    const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.keyboard.press("ControlOrMeta+o")]);
    await chooser.setFiles(copy);
    await expect(name).toHaveText("House");
    expect(await room.walls()).toEqual(walls);
    expect(await room.signs()).toEqual(signs);
    await expect(room.total).toHaveText(area ?? "");
    room.expectNoSurprise();
  });
});

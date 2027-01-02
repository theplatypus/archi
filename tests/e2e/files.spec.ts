// The acceptance scenarios of story 4. Tests can't click the system's file windows, so in Chrome and Edge those
// windows give a real file of the browser's private storage. Writing, reading and failing are all real.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { type Page, expect, test } from "@playwright/test";
import { FURNITURE_BY_ROOM, PIECE_KINDS } from "../../src/core/plan/kinds";
import { writeProject } from "../../src/core";
import { startingPlan } from "../../src/core/plan/model";
import { homeWith, partitioned, rectangle, withLock, withOpening, withPiece } from "../core/build";
import { centreOf, listenForFileWindows, openRoom } from "./plan-on-screen";

/** Every kind of opening, along three walls. */
const everyOpening = withOpening(withOpening(withOpening(rectangle, "o1", "w1", 3_000), "o2", "w3", 3_000, "door"), "o3", "w4", 4_000, "plain");

const EXAMPLE = resolve(import.meta.dirname, "../../specs/008-several-levels/part-b/contracts/example.archi");
const example = readFileSync(EXAMPLE, "utf8");
/** A project in format 5. */
const floorsOnly = readFileSync(resolve(import.meta.dirname, "../../specs/008-several-levels/contracts/example.archi"), "utf8");
/** Saved before floors. */
const windows = readFileSync(resolve(import.meta.dirname, "../../specs/007-window-openings/contracts/example.archi"), "utf8");
/** Saved before the ways windows open. */
const furnished = readFileSync(resolve(import.meta.dirname, "../../specs/005-furniture/contracts/example.archi"), "utf8");
/** Saved before furniture. */
const openingsOnly = readFileSync(resolve(import.meta.dirname, "../../specs/002-doors-and-windows/contracts/example.archi"), "utf8");
/** Saved before doors and windows. */
const earlier = readFileSync(resolve(import.meta.dirname, "../../specs/001-draw-and-reshape/contracts/example.archi"), "utf8");

/** What the page's stand-in for the file windows uses. */
interface Desk {
  pick: string | undefined;
  asked: string[];
  isFull: boolean;
  /** How many times a file was written to its end. */
  written: number;
}
declare global {
  interface Window {
    desk: Desk;
  }
}

function replaceFileWindows() {
  const desk: Desk = { pick: undefined, asked: [], isFull: false, written: 0 };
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
      const close = copy.close.bind(copy);
      copy.close = async () => {
        await close();
        desk.written += 1;
      };
      return copy;
    };
    return handle;
  };
  window.showOpenFilePicker = async () => [await pick("open")];
  window.showSaveFilePicker = ({ suggestedName }) => pick(`save ${suggestedName}`);
}

/** Everything drawn for the furniture, with its names and marks, to compare two moments. */
async function furniture(page: Page) {
  const pieces = await page.locator(".piece").evaluateAll((all) =>
    all.map((piece) => [piece.getAttribute("data-kind"), piece.getAttribute("aria-label"), piece.getAttribute("transform"), piece.querySelector(".body")?.outerHTML, piece.classList.contains("hung")].join(" ")),
  );
  const marks = await page.locator(".covering").evaluateAll((all) => all.map((mark) => mark.getAttribute("data-covering")));
  return { pieces: pieces.sort((a, b) => a.localeCompare(b)), marks: marks.sort((a, b) => (a ?? "").localeCompare(b ?? "")) };
}

/** Takes the first size of a kind from the list, and leaves the piece selected. */
async function put(page: Page, room: Pick<Awaited<ReturnType<typeof openRoom>>, "move" | "click">, type: string, kind: keyof typeof PIECE_KINDS, x: number, y: number) {
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  if ((await button("Furnish").getAttribute("aria-pressed")) !== "true") await button("Furnish").click();
  if (await button("All rooms").count()) await button("All rooms").click();
  await button(type).click();
  await page.locator(".kind").getByRole("button", { name: PIECE_KINDS[kind].name }).first().click();
  await room.move(x, y);
  await room.click(x, y);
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
    written: () => page.evaluate(() => window.desk.written),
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
    expect(JSON.parse(first)).toMatchObject({ format: "archi", version: 6, unit: "mm" });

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
    // Nothing on screen tells when it is done.
    await expect.poll(room.written).toBe(1);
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

  test("floors 6. a home with three floors reopens as it was, offline", async ({ page, context }) => {
    const room = await open(page);
    await context.setOffline(true);
    const home = homeWith([withPiece(withOpening(withLock(partitioned(), "w2"), "o1", "w1", 2_000), "f1", 7_000, 4_000), everyOpening, startingPlan("blank")], { ground: "s2" });
    const [first, second, third] = home.floors;
    if (!first || !second || !third) throw new Error("There are three floors.");
    const text = writeProject({ ...home, floors: [{ ...first, ceiling: 2_200 }, second, { ...third, name: "Attic", thickness: 0 }] });
    await room.put("House.archi", text);
    await room.pick("House.archi");
    await page.keyboard.press("ControlOrMeta+o");
    const floor = page.locator(".floor-name");
    const show = async (name: string) => {
      await floor.click();
      await page.locator(".floor-row").filter({ hasText: name }).click();
    };
    await expect(floor).toHaveText("Ground floor");
    await expect(page.locator(".opening")).toHaveCount(everyOpening.openings.size);
    await floor.click();
    await expect(page.locator(".floor-row span")).toHaveText(["Attic", "Ground floor", "Basement", "Settings of Ground floor"]);
    await page.keyboard.press("Escape");
    await show("Basement");
    await expect(page.locator(".piece")).toHaveCount(1);
    await room.pick("Copy.archi");
    await page.keyboard.press("ControlOrMeta+Shift+s");
    await expect(room.name).toHaveText("Copy");
    expect(await room.read("Copy.archi")).toBe(text);
    room.expectNoSurprise();
  });

  // The 3D view: what is looked at is never written down.
  test("a project that was looked at in 3D is the same file, offline", async ({ page, context }) => {
    const room = await open(page);
    await context.setOffline(true);
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    await room.put("Example.archi", example);
    await room.pick("Example.archi");
    await button("3D").click();
    await page.keyboard.press("ControlOrMeta+o");
    await expect(room.name).toHaveText("Example");
    await expect(page.locator(".solid-marks")).toContainText("Bedroom");
    await page.mouse.move(600, 400);
    await page.mouse.down();
    await page.mouse.move(700, 380, { steps: 4 });
    await page.mouse.up();
    await page.keyboard.press("+");
    await expect(room.unsaved).toHaveCount(0);
    await room.pick("Copy.archi");
    await page.keyboard.press("ControlOrMeta+Shift+s");
    await expect(room.name).toHaveText("Copy");
    expect(await room.read("Copy.archi")).toBe(await room.read("Example.archi"));
    await button("2D").click();
    await expect(room.unsaved).toHaveCount(0);
    await expect(room.undo).toBeDisabled();
    room.expectNoSurprise();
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
      [example.replace('"version": 6', '"version": 99'), "This project uses format 99. This version of Archi opens format 6."],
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
    expect((JSON.parse(text) as { floors: { openings: object[] }[] }).floors[0]?.openings).toMatchObject([
      { wall: "w1", kind: "door", width: 900, height: 2_100, type: "single", hinges: "start", opensTo: "right" },
      { wall: "w2", kind: "plain", width: 900, height: 2_100 },
      { wall: "w1", kind: "window", width: 1_435, height: 1_200, bottom: 900 },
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
    await expect(page.locator(".opening")).toHaveCount(10);
    await room.pick("Copy.archi");
    await page.keyboard.press("ControlOrMeta+Shift+s");
    await expect(room.name).toHaveText("Copy");
    expect(JSON.parse(await room.read("Copy.archi"))).toEqual(JSON.parse(text));
  });

  test("windows. each way of opening stays in the file, and looks the same", async ({ page, context }) => {
    const room = await open(page);
    await context.setOffline(true);
    await room.put("House.archi", example);
    await room.pick("House.archi");
    await page.keyboard.press("ControlOrMeta+o");
    await expect(page.locator(".opening.window")).toHaveCount(6);
    const signs = await room.signs();
    // Two leaves that also tilt, sliding, a French window, one leaf, tilting and fixed.
    const parts = await page.locator(".opening.window").evaluateAll((all) => all.map((sign) => ["leaf", "pane", "arc", "dashed"].map((name) => sign.getElementsByClassName(name).length)));
    expect(parts).toEqual([[2, 2, 2, 1], [0, 2, 1, 0], [2, 2, 2, 0], [1, 1, 1, 0], [0, 0, 0, 1], [0, 0, 0, 0]]);
    await room.pick("Copy.archi");
    await page.keyboard.press("ControlOrMeta+Shift+s");
    await expect(room.name).toHaveText("Copy");
    expect(await room.read("Copy.archi")).toBe(example);
    await room.choose("New");
    await expect(page.locator(".opening")).toHaveCount(0);
    await room.pick("Copy.archi");
    await page.keyboard.press("ControlOrMeta+o");
    await expect(room.name).toHaveText("Copy");
    expect(await room.signs()).toEqual(signs);
    room.expectNoSurprise();
  });

  test("openings 2 and 3. an impossible opening and an earlier project are refused, and nothing changes", async ({ page }) => {
    const room = await open(page);
    await room.place("Door", 3_000, 100);
    const [walls, signs] = [await room.walls(), await room.signs()];
    const damaged = "This project is damaged and can't be opened.";
    for (const [text, reason] of [
      [example.replace('"wall": "w1", "at": 2000', '"wall": "w1", "at": 9500'), damaged],
      [example.replace('"wall": "w5", "at": 2000', '"wall": "w5", "at": 5500'), damaged],
      [earlier, "This project uses format 1. This version of Archi opens format 6."],
      [openingsOnly, "This project uses format 2. This version of Archi opens format 6."],
      [furnished, "This project uses format 3. This version of Archi opens format 6."],
      [windows, "This project uses format 4. This version of Archi opens format 6."],
      [floorsOnly, "This project uses format 5. This version of Archi opens format 6."],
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

  test("furniture 1. one piece of each kind reopens as it was, with the same marks, offline", async ({ page, context }) => {
    test.slow();
    const room = await open(page);
    await context.setOffline(true);
    await room.place("Window", 5_000, -150);
    await page.keyboard.press("Escape");
    const kinds = Object.keys(PIECE_KINDS) as (keyof typeof PIECE_KINDS)[];
    for (const [i, kind] of kinds.entries()) {
      const type = FURNITURE_BY_ROOM.find((list) => list.kinds.includes(kind))?.room ?? "";
      await put(page, room, type, kind, 1_300 + (i % 8) * 1_050, 1_300 + Math.floor(i / 8) * 1_300);
      await expect(page.locator(".piece")).toHaveCount(i + 1);
    }
    // The last one gets other values in all its settings, and stands in front of the window.
    await page.getByRole("toolbar", { name: "Selected other" }).getByRole("button", { name: "Settings" }).click();
    const settings = { Width: "123.4", Depth: "56.7", Height: "215.5", "Above the floor": "10.1" };
    for (const [name, text] of Object.entries(settings)) await page.getByRole("textbox", { name: `${name} in centimetres` }).fill(text);
    await page.getByRole("textbox", { name: "Angle in degrees" }).fill("12.5");
    await page.getByRole("textbox", { name: "Name", exact: true }).fill('Léa\'s "tower" — 棚');
    await page.keyboard.press("Enter");
    const tower = page.getByRole("img", { name: /^Léa's "tower" — 棚/ });
    const { x, y } = await centreOf(tower);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await room.move(5_000, 500);
    await room.drop();
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await expect(page.locator(".piece.selected")).toHaveCount(0);
    const before = await furniture(page);
    expect(before.marks).toContain("o1");
    await room.pick("House.archi");
    await page.keyboard.press("ControlOrMeta+s");
    await expect(room.unsaved).toHaveCount(0);
    const text = await room.read("House.archi");
    const [floor] = (JSON.parse(text) as { floors: { pieces: { kind: string }[] }[] }).floors;
    const pieces = floor?.pieces ?? [];
    expect(pieces.map(({ kind }) => kind)).toEqual(kinds);
    expect(pieces.at(-1)).toMatchObject({ name: 'Léa\'s "tower" — 棚', angle: 12.5, width: 1_234, depth: 567, height: 2_155, aboveFloor: 101 });

    await room.choose("New");
    await expect(page.locator(".piece")).toHaveCount(0);
    await expect(page.locator(".covering")).toHaveCount(0);
    await page.keyboard.press("ControlOrMeta+o");
    await expect(room.name).toHaveText("House");
    expect(await furniture(page)).toEqual(before);
    await expect(room.unsaved).toHaveCount(0);
    await expect(room.undo).toBeDisabled();
    await room.pick("Copy.archi");
    await page.keyboard.press("ControlOrMeta+Shift+s");
    await expect(room.name).toHaveText("Copy");
    expect(await room.read("Copy.archi")).toBe(text);

    // Any change to a piece counts, and undoing it doesn't any more.
    const again = await centreOf(tower);
    await page.mouse.click(again.x, again.y);
    await page.keyboard.press("Delete");
    await expect(page.locator(".piece")).toHaveCount(kinds.length - 1);
    await expect(room.unsaved).toHaveCount(1);
    await room.undo.click();
    await expect(room.unsaved).toHaveCount(0);
    room.expectNoSurprise();
  });

  test("furniture 2 and 3. an impossible piece and an earlier project are refused, and nothing changes", async ({ page }) => {
    const room = await open(page);
    await room.place("Window", 5_000, -150);
    await put(page, room, "Bedroom", "wardrobe", 5_000, 300);
    await page.getByRole("toolbar", { name: "Selected wardrobe" }).getByRole("button", { name: "Settings" }).click();
    const [walls, signs, pieces] = [await room.walls(), await room.signs(), await furniture(page)];
    expect(pieces.marks).toHaveLength(2);
    const damaged = "This project is damaged and can't be opened.";
    for (const [text, reason] of [
      [example.replace('"x": 1700, "y": 300', '"x": 1700, "y": 200'), damaged],
      [example.replace('"kind": "wardrobe"', '"kind": "throne"'), damaged],
      [example.replace('"height": 2000', '"height": 200000'), damaged],
      [earlier, "This project uses format 1. This version of Archi opens format 6."],
      [openingsOnly, "This project uses format 2. This version of Archi opens format 6."],
      [furnished, "This project uses format 3. This version of Archi opens format 6."],
      [windows, "This project uses format 4. This version of Archi opens format 6."],
      [floorsOnly, "This project uses format 5. This version of Archi opens format 6."],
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
      expect(await furniture(page)).toEqual(pieces);
      expect(await room.read("Bad.archi")).toBe(text);
      // Still selected with its settings, and still to be saved.
      await expect(page.locator(".piece.selected")).toHaveCount(1);
      await expect(page.getByRole("complementary", { name: "Wardrobe" })).toBeVisible();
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
    listenForFileWindows(page);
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
    await put(page, room, "Bedroom", "wardrobe", 7_000, 300);
    await page.keyboard.press("Escape");
    const pieces = await furniture(page);
    expect(pieces.marks).toHaveLength(2);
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
    expect(await furniture(page)).toEqual(pieces);
    await expect(room.total).toHaveText(area ?? "");
    room.expectNoSurprise();
  });
});

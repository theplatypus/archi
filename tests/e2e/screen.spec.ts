// The screen as a whole: zones that stay in place, the mockup, the smallest window, the keyboard and screen readers.
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { type Page, expect, test } from "@playwright/test";
import { FURNITURE_BY_ROOM } from "../../src/core";
import { centreOf, openRoom } from "./plan-on-screen";
import { type Look, expectNames, looksOf, outOfReach, zones } from "./whole-screen";

const SMALLEST = { width: 760, height: 600 };

const WALLS = [
  ["top", 5_000, -150],
  ["right", 10_150, 3_000],
  ["bottom", 5_000, 8_150],
  ["left", -150, 6_500],
] as const;

/** The page for the web has another Assistant panel. */
const isOnline = () => test.info().project.use.baseURL === "http://localhost:4181/";

async function open(page: Page) {
  const room = await openRoom(page);
  const button = (name: string | RegExp) => page.getByRole("button", { name, exact: true });
  const click = async (x: number, y: number) => {
    await room.grab(x, y);
    await room.drop();
  };
  return { ...room, button, click, toolbar: page.getByRole("toolbar", { name: "Selected wall" }) };
}

for (const size of [{ width: 1280, height: 800 }, SMALLEST]) {
  test(`no zone moves in a window of ${size.width} pixels, whatever is selected or edited`, async ({ page }) => {
    await page.setViewportSize(size);
    const room = await open(page);
    const before = await zones(page);
    for (const [, x, y] of WALLS) {
      await room.click(x, y);
      await expect(room.toolbar).toBeVisible();
      expect(await zones(page)).toEqual(before);
    }
    await room.button("Wall settings").click();
    expect(await zones(page)).toEqual(before);
    await room.button("Delete").click();
    await expect(room.toolbar).toHaveCount(0);
    // With an unsaved change, undo available, and an area of zero.
    await expect(room.total).toHaveText("0.0 m²");
    expect(await zones(page)).toEqual(before);
    room.expectNoSurprise();
  });
}

for (const size of [{ width: 1280, height: 800 }, SMALLEST]) {
  test(`no zone moves in a window of ${size.width} pixels when an opening is placed, selected or edited`, async ({ page }) => {
    await page.setViewportSize(size);
    const room = await open(page);
    const before = await zones(page);
    const same = async (when: string) => expect(await zones(page), when).toEqual(before);
    for (const name of ["Door", "Window", "Opening"] as const) {
      await room.take(name);
      await same("a tool is taken");
      await room.move(5_000, -150);
      await expect(page.locator(".opening.selected")).toHaveCount(1);
      await same("it follows the pointer");
      await room.click(5_000, -150);
      await same("it is placed and selected");
      await room.button(`${name} settings`).click();
      await same("its settings are open");
      const height = page.getByRole("textbox", { name: "Height in centimetres", exact: true });
      await height.fill("5");
      await expect(page.getByRole("alert")).toBeVisible();
      await same("a value is refused");
      await height.fill("150");
      await page.keyboard.press("Enter");
      await room.grab(5_000, -150);
      await room.move(3_000, -150);
      await same("it slides");
      await room.drop();
      await page.keyboard.press("Delete");
      await same("it is deleted");
    }
    room.expectNoSurprise();
  });
}

const MOCKUP = pathToFileURL(resolve(import.meta.dirname, "../../design/mockup/index.html")).href;

/**
 * What the mockup and Archi call the same thing. Not compared, because they differ on purpose: the width of the bars, which hold the menu
 * of the project here and controls of later features there, and where the usual size is beside the name of a piece. Where the pages are built
 * in another way, only what a person sees is compared.
 */
const SAME = {
  rail: ["#rail button:nth-child(-n+2)", ".rail button"],
  "title of the panel": ["#panel h2", ".panel h2"],
  "close button": ["#panel header button", ".panel header button"],
  "types of room or pieces": ["#panel .choice", ".panel .choice"],
  signs: ["#panel .choice svg", ".panel .choice svg"],
  "usual sizes": ["#panel .usual button", ".panel .usual button"],
  subtitles: ["#panel h3", ".panel h3"],
  settings: ["#panel .two label", ".panel .settings label", ["words", "place"]],
  "names of settings": ["#panel .two label > span", ".panel .settings label", ["fontSize", "fontWeight", "color"]],
  fields: ["#panel .field", ".panel .field", ["words", "place", "borderColor", "borderRadius"]],
  units: ["#panel .field > span", ".panel .two .field", ["fontSize", "fontWeight", "color"]],
  values: ["#panel input", ".panel input"],
  reasons: ["#panel .covers p", ".panel .reasons p"],
  "ways of opening": ["#panel .ways button", ".panel .ways button"],
  "signs of the ways": ["#panel .ways svg", ".panel .ways svg"],
  "also tilts": ["#panel .check, #panel .check input", ".panel .keep, .panel .keep input"],
  "fields of a window": ["#panel .field", ".panel .field", ["words", "place", "borderColor", "borderRadius"]],
} as const satisfies Record<string, readonly [mockup: string, archi: string, only?: readonly Look[]]>;

for (const width of [1_440, 1_000]) {
  test(`in a window of ${width} pixels, everything for furniture is where the mockup has it, and looks the same`, async ({ page, context }) => {
    test.slow();
    const mockup = await context.newPage();
    for (const each of [page, mockup]) await each.setViewportSize({ width, height: 900 });
    const room = await openRoom(page);
    await mockup.goto(MOCKUP);
    const both = [mockup, page];
    const press = async (name: RegExp) => {
      for (const each of both) await each.getByRole("button", { name }).first().click();
    };
    const compare = async (when: string, parts: readonly (keyof typeof SAME)[]) => {
      // So that nothing looks pointed at.
      for (const each of both) await each.mouse.move(2, 2);
      for (const part of parts) {
        const [inMockup, inArchi, only] = SAME[part] as (typeof SAME)[typeof part] & { readonly 2?: readonly Look[] };
        const [there, here] = await Promise.all([looksOf(mockup.locator(inMockup), only), looksOf(page.locator(inArchi), only)]);
        expect(there.length, `${part}, ${when}, in the mockup`).toBeGreaterThan(0);
        expect(here, `${part}, ${when}`).toEqual(there);
      }
    };
    /** In centimetres in the plan of the mockup, whose scale can be another one. */
    const placeInMockup = (x: number, y: number) => mockup.evaluate(`toS({ x: ${x}, y: ${y} })`) as Promise<{ x: number; y: number }>;
    const click = async (x: number, y: number) => {
      await room.move(x, y);
      await room.click(x, y);
      const at = await placeInMockup(x / 10, y / 10);
      await mockup.mouse.move(at.x, at.y, { steps: 8 });
      await mockup.mouse.click(at.x, at.y);
    };

    await press(/^Build$/);
    await compare("in Build", ["rail", "title of the panel", "close button"]);
    await press(/^Furnish$/);
    await compare("in Furnish", ["rail", "title of the panel", "close button", "types of room or pieces", "signs"]);
    for (const { room: type, kinds } of FURNITURE_BY_ROOM) {
      await press(new RegExp(`^${type}$`));
      await expect(page.locator(".kind")).toHaveCount(kinds.length);
      await compare(type, ["title of the panel", "close button", "types of room or pieces", "signs", ...(type === "Other" ? [] : (["usual sizes"] as const))]);
      await press(/All rooms$/);
    }

    await press(/^Bedroom$/);
    await press(/^Wardrobe/);
    await click(5_000, 5_500);
    await press(/^Settings$/);
    const settings = ["title of the panel", "close button", "subtitles", "usual sizes", "settings", "names of settings", "fields", "units", "values"] as const;
    await compare("with the settings of a piece", settings);

    // A window behind it, which it is too high for.
    await press(/^Delete$/);
    await press(/^Build$/);
    await press(/^Window/);
    await click(5_000, -150);
    await press(/^Furnish$/);
    if ((await page.locator(".kind").count()) === 0) await press(/^Bedroom$/);
    await press(/^Wardrobe/);
    await click(5_000, 350);
    await press(/^Settings$/);
    await expect(page.locator(".reasons p")).toHaveCount(1);
    await compare("with the settings of a piece that is too high", ["reasons", ...settings]);
    room.expectNoSurprise();
  });
}

/** What the mockup and Archi call the same thing in the list of floors, in the settings of a floor and in the message. */
const FLOORS = {
  "adding a floor": ["#floors .new > *", ".floors .new-floor > *"],
  "why there is nothing to copy": ["#floors .why", ".floors .why"],
  floors: ["#floors .floor-row", ".floors .floor-row"],
  "names and areas": ["#floors .floor-row > :is(span, small)", ".floors .floor-row > :is(span, small)"],
  "the whole home": ["#floors .sum > *", ".floors .sum > *"],
  "the switch": ["#floors label > *", ".floors .others > *"],
  title: ["#panel h2", ".panel h2"],
  "close button": ["#panel header button", ".panel header button"],
  "names of settings": ["#panel h3", ".panel .floor-settings .setting", ["fontSize", "fontWeight", "color"]],
  fields: ["#panel .field", ".panel .field", ["place", "borderColor", "borderRadius"]],
  values: ["#panel input", ".panel input", ["words", "fontSize", "fontWeight", "color"]],
  "where it lies": ["#panel .lies > *", ".panel .lies > *"],
  "delete button": ["#panel [data-act=nofloor]", ".panel .wide"],
  "why it can't be deleted": ["#panel [data-act=nofloor] + p", ".panel .why"],
} as const satisfies Record<string, readonly [mockup: string, archi: string, only?: readonly Look[]]>;

for (const width of [1_440, 1_000]) {
  test(`in a window of ${width} pixels, the list and the settings of floors look as in the mockup`, async ({ page, context }) => {
    const mockup = await context.newPage();
    for (const each of [page, mockup]) await each.setViewportSize({ width, height: 900 });
    const room = await openRoom(page);
    await mockup.goto(MOCKUP);
    const both = [mockup, page];
    /** In the mockup, the bar and its list are elsewhere on purpose, as it has no menu of the project. So places in the list are from its corner. */
    const compare = async (when: string, parts: readonly (keyof typeof FLOORS)[]) => {
      for (const each of both) await each.mouse.move(2, 2);
      const corners = await Promise.all([mockup.locator("#floors"), page.locator(".floors")].map(async (list) => ((await list.isVisible()) ? await list.boundingBox() : null)));
      expect(corners[1]?.y, `the list, ${when}`).toBe(corners[0]?.y);
      expect(corners[1]?.width, `the list, ${when}`).toBe(corners[0]?.width);
      for (const part of parts) {
        const [inMockup, inArchi, only] = FLOORS[part] as readonly [string, string, (readonly Look[])?];
        const [there, here] = await Promise.all([looksOf(mockup.locator(inMockup), only), looksOf(page.locator(inArchi), only)]);
        expect(there.length, `${part}, ${when}, in the mockup`).toBeGreaterThan(0);
        // The lists start at parts of a pixel, so what is in them can be rounded to the next one.
        for (const [at, look] of here.entries()) {
          const [mine, its] = [look["place"], there[at]?.["place"]] as [number[]?, number[]?];
          if (!corners[0] || !corners[1] || !mine || !its) continue;
          const aside = (mine[0] ?? NaN) - corners[1].x - ((its[0] ?? NaN) - corners[0].x);
          if (Math.abs(aside) <= 1) mine[0] = its[0] ?? NaN;
        }
        expect.soft(here, `${part}, ${when}`).toEqual(there);
      }
    };
    const list = async () => {
      await mockup.locator("#storey").click();
      await page.locator(".floor-name").click();
    };
    const add = async (where: "above" | "below", walls: "Same outside walls" | "Blank") => {
      await list();
      await mockup.locator(`#floors [data-new=${where}]`).filter({ hasText: walls }).click();
      await page.getByRole("group", { name: `Add ${where}` }).getByRole("button", { name: walls }).click();
    };
    const settings = async () => {
      for (const each of both) await each.getByRole("button", { name: /^Settings of / }).click();
    };
    const panel = ["title", "close button", "names of settings", "fields", "values", "where it lies", "delete button"] as const;

    await list();
    await compare("with one floor", ["adding a floor", "floors", "names and areas"]);
    await settings();
    await compare("with one floor", [...panel, "why it can't be deleted"]);
    await add("above", "Same outside walls");
    await compare("of Floor 1", panel);
    await list();
    await compare("with two floors", ["adding a floor", "floors", "names and areas", "the whole home", "the switch"]);
    for (const each of both) await each.keyboard.press("Escape");
    await add("below", "Blank");
    await compare("of the basement", panel);
    await list();
    await compare("with a blank floor", ["adding a floor", "why there is nothing to copy", "floors", "names and areas", "the whole home", "the switch"]);
    for (const each of both) await each.keyboard.press("Escape");

    for (const each of both) await each.getByRole("button", { name: "Delete this floor" }).click();
    const [there, here] = await Promise.all([mockup.locator("#news"), page.locator(".news")].map((news) => looksOf(news)));
    expect(here).toEqual(there);
    const [undoThere, undoHere] = await Promise.all([mockup.locator("#news button"), page.locator(".news button")].map((undo) => looksOf(undo)));
    expect(undoHere).toEqual(undoThere);
    room.expectNoSurprise();
  });
}

/** The same for levels. Names and fields are built in another way, and the mockup has a button to try levels. */
const LEVELS = {
  tools: ["#panel .choice", ".panel .choice"],
  title: ["#panel h2", ".panel h2"],
  "close button": ["#panel header button", ".panel header button"],
  fields: ["#panel .field", ".panel .field", ["words", "place", "borderColor", "borderRadius"]],
  values: ["#panel input", ".panel input"],
  "what the height counts from": ["#panel .field + p:not(.error)", ".panel .level-settings > p:not(.error)"],
  "same ceiling": ["#panel .check", ".panel .keep"],
  "what follows": ["#panel .lies > *", ".panel .lies > *"],
} as const satisfies Record<string, readonly [mockup: string, archi: string, only?: readonly Look[]]>;

for (const width of [1_440, 1_000]) {
  test(`in a window of ${width} pixels, a level, its label, a door and a plain opening look as in the mockup`, async ({ page, context }) => {
    test.slow();
    const mockup = await context.newPage();
    for (const each of [page, mockup]) await each.setViewportSize({ width, height: 900 });
    const room = await openRoom(page);
    await mockup.goto(MOCKUP);
    const both = [mockup, page];
    const press = async (name: RegExp) => {
      for (const each of both) await each.getByRole("button", { name }).first().click();
    };
    const click = async (x: number, y: number) => {
      await room.move(x, y);
      await room.click(x, y);
      const at = (await mockup.evaluate(`toS({ x: ${x / 10}, y: ${y / 10} })`)) as { x: number; y: number };
      await mockup.mouse.move(at.x, at.y, { steps: 8 });
      await mockup.mouse.click(at.x, at.y);
    };
    const compare = async (when: string, parts: readonly (keyof typeof LEVELS)[]) => {
      for (const each of both) await each.mouse.move(2, 2);
      for (const part of parts) {
        const [inMockup, inArchi, only] = LEVELS[part] as readonly [string, string, (readonly Look[])?];
        const [there, here] = await Promise.all([looksOf(mockup.locator(inMockup), only), looksOf(page.locator(inArchi), only)]);
        expect(there.length, `${part}, ${when}, in the mockup`).toBeGreaterThan(0);
        expect.soft(here, `${part}, ${when}`).toEqual(there);
      }
    };
    /** Where a label is depends on the scale, so only its own shape and its colours are compared. */
    const labels = (each: Page) =>
      each.locator(".level").evaluateAll((all) =>
        all.map((label) => {
          const [text, box] = [label.querySelector("text"), label.querySelector("rect")];
          if (!text || !box) throw new Error("A label has a text in a box.");
          const [inside, around] = [text.getBoundingClientRect(), box.getBoundingClientRect()];
          const { fontSize, fontWeight, fill } = getComputedStyle(text);
          const back = getComputedStyle(box);
          return [text.textContent, around.width, around.height, inside.x - around.x, inside.y - around.y].map((value) => (typeof value === "number" ? Math.round(value) : value)).concat(fontSize, fontWeight, fill, back.fill, back.stroke);
        }),
      );

    await press(/^Build$/);
    await compare("in Build", ["tools", "title", "close button"]);
    await press(/^Level step/);
    await click(3_000, 0);
    await click(3_000, 8_000);
    const settings = ["title", "close button", "fields", "values", "what the height counts from", "same ceiling", "what follows"] as const;
    await compare("of a new step", settings);
    expect(await labels(page)).toEqual(await labels(mockup));
    for (const each of both) await each.keyboard.type("-30");
    await compare("while typing", settings);
    for (const each of both) await each.keyboard.press("Enter");
    expect(await labels(page)).toEqual(await labels(mockup));
    for (const each of both) await each.getByLabel("Same ceiling as the floor").click();
    await compare("with its own ceiling", settings);

    await press(/^Build$/);
    await press(/^Door/);
    await click(1_500, -150);
    await press(/^Door settings$/);
    await compare("of a door beside it", ["title", "close button", "fields", "values"]);

    for (const each of both) await each.keyboard.press("Escape");
    await press(/^Build$/);
    await press(/^Opening/);
    await click(7_000, -150);
    await press(/^Opening settings$/);
    await compare("of a plain opening", ["title", "close button", "fields", "values"]);
    room.expectNoSurprise();
  });
}

/** The parts of the sign of the selected window, in centimetres from the middle of its wall, with their lines. And its toolbar, in pixels from there. */
const signOf = (page: Page, sign: string, toolbar: string) =>
  page.locator(sign).evaluate((group, selector) => {
    const glass = group.querySelector<SVGGraphicsElement>(".glass");
    const bar = document.querySelector(selector);
    if (!glass || !bar) throw new Error("No window is selected.");
    // The glass fills the hole, which is 120 cm wide.
    const hole = glass.getBBox();
    const [middleX, middleY, scale] = [hole.x + hole.width / 2, hole.y + hole.height / 2, 120 / hole.width];
    const parts = [".glass", ".pane", ".arc", ".dash, .dashed"].flatMap((part) =>
      [...group.querySelectorAll<SVGGraphicsElement>(part)].slice(0, part === ".glass" ? 1 : undefined).map((shape) => {
        const { x, y, width, height } = shape.getBBox();
        const { stroke, strokeWidth, strokeDasharray } = getComputedStyle(shape);
        return { place: [x - middleX, y - middleY, width, height].map((value) => value * scale), look: [part, stroke, strokeWidth, strokeDasharray] };
      }),
    );
    const [wall, box] = [glass.getBoundingClientRect(), bar.getBoundingClientRect()];
    const names = [...bar.querySelectorAll("button")].map((button) => button.getAttribute("aria-label"));
    // What opens takes more pixels when the plan is larger, so only the distance across the wall depends on it.
    return { parts, names, size: [box.width, box.height].map(Math.round), along: box.x + box.width / 2 - (wall.x + wall.width / 2), perCentimetre: wall.width / 120, across: box.y - wall.bottom };
  }, toolbar);

for (const width of [1_440, 1_000]) {
  test(`in a window of ${width} pixels, each way a window opens looks as in the mockup, with its settings and its toolbar`, async ({ page, context }) => {
    test.slow();
    const mockup = await context.newPage();
    for (const each of [page, mockup]) await each.setViewportSize({ width, height: 900 });
    const room = await openRoom(page);
    await mockup.goto(MOCKUP);
    const both = [mockup, page];
    const press = async (name: RegExp) => {
      for (const each of both) await each.getByRole("button", { name }).first().click();
    };
    await press(/^Build$/);
    await press(/^Window/);
    await room.move(5_000, -150);
    await room.click(5_000, -150);
    const at = (await mockup.evaluate("toS({ x: 500, y: -15 })")) as { x: number; y: number };
    await mockup.mouse.move(at.x, at.y, { steps: 8 });
    await mockup.mouse.click(at.x, at.y);
    await press(/^Window settings$/);

    const compare = async (when: string, hasTilt: boolean) => {
      for (const each of both) await each.mouse.move(2, 2);
      for (const part of ["title of the panel", "close button", "ways of opening", "signs of the ways", "fields of a window", "values", ...(hasTilt ? (["also tilts"] as const) : [])] as const) {
        const [inMockup, inArchi, only] = SAME[part] as readonly [string, string, (readonly Look[])?];
        const [there, here] = await Promise.all([looksOf(mockup.locator(inMockup), only), looksOf(page.locator(inArchi), only)]);
        expect(there.length, `${part}, ${when}, in the mockup`).toBeGreaterThan(0);
        expect(here, `${part}, ${when}`).toEqual(there);
      }
      const [there, here] = [await signOf(mockup, ".op.on", "#actions"), await signOf(page, ".opening.selected", ".selection-toolbar")];
      expect(here.parts.map(({ look }) => look), `lines, ${when}`).toEqual(there.parts.map(({ look }) => look));
      for (const [i, { place, look }] of there.parts.entries()) {
        // The point of an arrow is in pixels in the mockup, and grows with the plan in Archi, as for doors.
        const most = when.startsWith("Sliding") && look[0] === ".arc" ? 2.5 : 0.5;
        for (const [j, value] of place.entries()) expect(Math.abs((here.parts[i]?.place[j] ?? NaN) - value), `part ${i + 1} of the sign, ${when}`).toBeLessThan(most);
      }
      expect([here.names, here.size], `toolbar, ${when}`).toEqual([there.names, there.size]);
      expect(Math.abs(here.along - there.along), `toolbar along the wall, ${when}`).toBeLessThan(1.5);
      // The plan may be larger in one of them. Archi also keeps clear of the point of the arrow, which is 4 cm wide.
      const reach = { "One leaf": 120, "Two leaves": 60, Sliding: 14, Tilting: 15, Fixed: 0 }[when.split(",")[0] ?? ""] ?? NaN;
      const gaps = [there, here].map(({ across, perCentimetre }) => across - reach * perCentimetre);
      const more = when.startsWith("Sliding") ? 4 * here.perCentimetre : 0;
      expect(Math.abs((gaps[1] ?? NaN) - (gaps[0] ?? NaN) - more), `toolbar across the wall, ${when}`).toBeLessThan(1.5);
    };
    for (const [way, hasTilt] of [["One leaf", true], ["Two leaves", true], ["Sliding", false], ["Tilting", false], ["Fixed", false]] as const) {
      await mockup.locator("#panel .ways button").filter({ hasText: way }).click();
      await page.locator(".panel .ways button").filter({ hasText: way }).click();
      await compare(way, hasTilt);
      if (!hasTilt) continue;
      for (const each of both) await each.getByLabel("Also tilts").click();
      await compare(`${way}, which also tilts`, hasTilt);
      for (const each of both) await each.getByLabel("Also tilts").click();
    }
    room.expectNoSurprise();
  });
}

// The chat leaves 480 pixels in the smallest window. See tests/e2e/chat-room.spec.ts, which also opens it.
test("the top bar fits beside the chat in the smallest window, whatever the name of the floor", async ({ page }) => {
  test.skip(isOnline(), "There, Archi has no chat, and asks for a larger window.");
  await page.setViewportSize({ width: 480, height: 600 });
  const room = await open(page);
  const fits = async (when: string) => {
    const bar = await page.locator(".top-bar").boundingBox();
    expect((bar?.x ?? -1) >= 0 && (bar?.x ?? 0) + (bar?.width ?? NaN) <= 480, `the bar, ${when}`).toBe(true);
    const places = await page.locator(".top-bar").locator("button, .total").evaluateAll((parts) => parts.map((part) => part.getBoundingClientRect()).map(({ left, right }) => [left, right]));
    for (const [i, [left = NaN]] of places.entries()) expect(left, `part ${i + 1}, ${when}`).toBeGreaterThanOrEqual(places[i - 1]?.[1] ?? 0);
    expect((await outOfReach(page)).filter((name) => !name.startsWith("Zoom")), when).toEqual([]);
  };
  await fits("with the ground floor");
  await page.locator(".floor-name").click();
  const list = await page.locator(".floors").boundingBox();
  expect((list?.x ?? -1) >= 0 && (list?.x ?? 0) + (list?.width ?? NaN) <= 480).toBe(true);
  await page.getByRole("button", { name: /^Settings of / }).click();
  await page.getByRole("textbox", { name: "Name", exact: true }).fill("The floor under the roof, for guests and grandparents");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await expect(page.locator(".floor-name")).toContainText("The floor under the roof");
  await fits("with a long name");
  room.expectNoSurprise();
});

// Linux and Windows have other fonts. Verdana is as wide as that of GitHub's computers.
for (const font of ["", "Verdana"]) {
  test(`the top bar fits at every width with ${font || "the usual font"}, and only the names get shorter`, async ({ page }) => {
    test.skip(isOnline(), "There, Archi asks for a larger window.");
    await page.setViewportSize({ width: 1_440, height: 600 });
    const room = await open(page);
    if (font) await page.addStyleTag({ content: `:root { --font: ${font} }` });
    const names = page.locator(".top-bar .name");
    for (const text of ["", "The house of our grandparents by the sea"]) {
      if (text) await names.evaluateAll((all, long) => { for (const name of all) name.textContent = long; }, text);
      for (const width of [480, 540, 541, 640, 641, 740, 741, 760, 800, 960, 1_440]) {
        await page.setViewportSize({ width, height: 600 });
        const bar = await page.locator(".top-bar").boundingBox();
        expect(bar?.x, `${width}, ${text}`).toBeGreaterThanOrEqual(0);
        expect((bar?.x ?? 0) + (bar?.width ?? NaN), `${width}, ${text}`).toBeLessThanOrEqual(width);
        // Nothing is over its neighbour, and each name can still be recognised.
        const places = await page.locator(".top-bar").locator("button, .total").evaluateAll((parts) => parts.map((part) => part.getBoundingClientRect()).map(({ left, right }) => [left, right]));
        for (const [i, [left = NaN]] of places.entries()) expect(left, `part ${i + 1}, ${width}, ${text}`).toBeGreaterThanOrEqual(places[i - 1]?.[1] ?? 0);
        for (const name of await names.all()) expect((await name.boundingBox())?.width, `${width}, ${text}`).toBeGreaterThan(40);
      }
    }
    room.expectNoSurprise();
  });
}

/** The same for what 3D adds to the screen. */
const SOLID = {
  "the view bar": ["#view", ".view-bar", ["place", "backgroundColor", "borderRadius"]],
  "its buttons": ["#view button", ".view-bar button"],
  "its slider": ["#view input", ".view-bar input", ["place"]],
  hint: ["#hint", ".hint"],
  dialog: ["#prefs", ".preferences", ["backgroundColor", "borderRadius"]],
  // Its weight is that of all titles of Archi.
  "title of the dialog": ["#prefs h2", ".preferences h2", ["words", "place", "fontSize", "color"]],
  "directions of turning": ["#prefs :is(legend, label, b, small, p)", ".preferences :is(legend, label, b, small, p)"],
  "radio buttons": ["#prefs input", ".preferences input", ["place"]],
  "button of the dialog": ["#prefs button", ".preferences button"],
  "buttons beside a piece": ["#actions button", ".selection-toolbar button", ["words", "fontSize", "color", "backgroundColor", "borderRadius"]],
} as const satisfies Record<string, readonly [mockup: string, archi: string, only?: readonly Look[]]>;

for (const width of [1_440, 1_000, 760]) {
  test(`in a window of ${width} pixels, 3D has its controls where the mockup has them`, async ({ page, context }) => {
    // Two pages in 3D. Without a graphics card, as on GitHub's computers, that takes about 30 seconds.
    test.slow();
    test.skip(isOnline() && width < 800, "There, Archi asks for a larger window.");
    const mockup = await context.newPage();
    const both = [mockup, page];
    for (const each of both) {
      await each.setViewportSize({ width, height: width === 760 ? 600 : 900 });
      await each.emulateMedia({ reducedMotion: "reduce" });
    }
    const room = await openRoom(page);
    await mockup.goto(MOCKUP);
    const press = async (name: RegExp) => {
      for (const each of both) await each.getByRole("button", { name }).first().click();
    };
    const compare = async (when: string, parts: readonly (keyof typeof SOLID)[], rest = true) => {
      if (rest) for (const each of both) await each.mouse.move(2, 2);
      for (const part of parts) {
        const [inMockup, inArchi, only] = SOLID[part] as readonly [string, string, (readonly Look[])?];
        const [there, here] = await Promise.all([looksOf(mockup.locator(inMockup), only), looksOf(page.locator(inArchi), only)]);
        expect(there.length, `${part}, ${when}, in the mockup`).toBeGreaterThan(0);
        expect.soft(here, `${part}, ${when}`).toEqual(there);
      }
      expect.soft(await outOfReach(page), when).toEqual([]);
    };
    const bar = ["the view bar", "its buttons", "its slider"] as const;

    await press(/^3D$/);
    await compare("in 3D", bar);
    await press(/^Go inside$/);
    await compare("while choosing where to stand", bar);
    // A little under the middle of the window is the floor of a room in both.
    for (const each of both) await each.mouse.move(width / 2, width === 760 ? 300 : 500);
    await expect(page.getByText("Click to stand here")).toBeVisible();
    await compare("over a floor", ["hint"], false);
    for (const each of both) {
      await each.mouse.down();
      await each.mouse.up();
    }
    await compare("inside", bar);
    await press(/^Go out$/);
    await compare("outside again", bar);

    if (width > 800) {
      // What was selected on the plan stays so, with its toolbar.
      await press(/^Furnish$/);
      await press(/^Bedroom$/);
      await press(/^Wardrobe/);
      await expect(page.locator(".view-bar").getByRole("button", { name: "2D" })).toHaveAttribute("aria-pressed", "true");
      await room.move(5_000, 5_500);
      await room.click(5_000, 5_500);
      const at = (await mockup.evaluate("toS({ x: 500, y: 550 })")) as { x: number; y: number };
      await mockup.mouse.move(at.x, at.y, { steps: 8 });
      await mockup.mouse.click(at.x, at.y);
      await press(/^Close$/);
      await press(/^3D$/);
      await compare("with a piece that is selected", [...bar, "buttons beside a piece"]);
    }

    await mockup.locator("[data-menu=settings]").evaluate((item: HTMLElement) => item.click());
    await page.locator(".project-name").click();
    await page.getByRole("menuitem", { name: "Settings…" }).click();
    for (const part of ["dialog", "title of the dialog", "directions of turning", "radio buttons", "button of the dialog"] as const) {
      const [inMockup, inArchi, only] = SOLID[part] as readonly [string, string, (readonly Look[])?];
      const [there, here] = await Promise.all([looksOf(mockup.locator(inMockup), only), looksOf(page.locator(inArchi), only)]);
      expect.soft(here, part).toEqual(there);
    }
    room.expectNoSurprise();
  });
}

test.describe("in the smallest window", () => {
  test.use({ viewport: SMALLEST });

  test("every control can be reached, and nothing covers another", async ({ page }) => {
    const room = await open(page);
    expect(await outOfReach(page)).toEqual([]);
    await room.button("Build").click();
    expect(await outOfReach(page)).toEqual([]);
    await room.button("Close").click();
    await room.button("Connect an AI assistant to this plan").click();
    expect(await outOfReach(page)).toEqual([]);
    if (isOnline()) {
      for (const name of ["Claude", "ChatGPT", "Mistral", "Another"]) {
        await room.button(name).click();
        // Too long for this window, so it scrolls. Each control can then be reached.
        for (const control of await page.getByRole("complementary", { name: "Assistant" }).getByRole("button").all()) {
          await control.scrollIntoViewIfNeeded();
          const text = (await control.getAttribute("aria-label")) ?? (await control.textContent()) ?? "";
          expect((await outOfReach(page)).filter((found) => found.startsWith(`${text}:`))).toEqual([]);
        }
      }
    } else {
      await page.getByRole("button", { name: "In my assistant’s app" }).click();
      await page.getByText("First time?").click();
      expect(await outOfReach(page)).toEqual([]);
    }
    await room.button("Close").click();
    for (const [, x, y] of WALLS) {
      await room.click(x, y);
      expect(await outOfReach(page)).toEqual([]);
      await room.button("Wall settings").click();
      await expect(room.button("Close")).toBeVisible();
      expect(await outOfReach(page)).toEqual([]);
      await room.button("Close").click();
    }
    await page.keyboard.press("Escape");
    await page.locator(".project-name").click();
    await expect(page.getByRole("menuitem")).toHaveCount(6);
    expect(await page.locator(".menu").evaluate((menu) => menu.getBoundingClientRect().right <= innerWidth)).toBe(true);
    room.expectNoSurprise();
  });

  test("every control of an opening can be reached, on every wall", async ({ page }) => {
    const room = await open(page);
    const toolbar = page.getByRole("toolbar", { name: /^Selected (door|window)$/ });
    const check = async (what: string) => {
      await expect(toolbar).toBeVisible();
      expect(await outOfReach(page), what).toEqual([]);
    };
    for (const [wall, x, y] of WALLS) {
      for (const name of ["Door", "Window"] as const) {
        await room.place(name, x, y);
        await check(`${name}, ${wall}, with the Build panel`);
        await room.button("Close").click();
        await check(`${name}, ${wall}`);
        const { x: left, y: top } = await centreOf(page.locator(".opening-size text").nth(1));
        await page.mouse.click(left, top);
        await expect(page.getByRole("form", { name: "Size" })).toBeVisible();
        expect(await outOfReach(page), `${name}, ${wall}, its width`).toEqual([]);
        await page.keyboard.press("Escape");
        await room.button(`${name} settings`).click();
        await check(`${name}, ${wall}, with its settings`);
        if (name === "Door") {
          for (const type of ["Double", "Sliding"]) {
            await page.getByRole("radio", { name: type }).click();
            await check(`${type} door, ${wall}, with its settings`);
          }
        } else {
          for (const type of ["One leaf", "Sliding", "Tilting", "Fixed", "Two leaves"]) {
            await page.getByRole("radio", { name: type }).click();
            await check(`${type} window, ${wall}, with its settings`);
          }
          await page.getByRole("textbox", { name: "Height above the floor in centimetres" }).fill("5000");
          await expect(page.getByRole("alert")).toBeVisible();
          expect(await outOfReach(page), `${wall}, with a refused value`).toEqual([]);
          await page.keyboard.press("Escape");
        }
        await room.button("Delete").click();
        await expect(page.locator(".opening")).toHaveCount(0);
      }
    }
    room.expectNoSurprise();
  });

  test("the size field stays off the panel, and its own controls can be reached", async ({ page }) => {
    const room = await open(page);
    await room.click(-150, 6_500);
    await room.button("Wall settings").click();
    for (const size of await page.locator(".size:visible").all()) {
      const box = await size.locator("rect").boundingBox();
      if (!box) throw new Error("A size isn't on screen.");
      const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      // Sizes under the panel can't be clicked while it is open.
      if (!(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest(".size") !== null, at))) continue;
      await page.mouse.click(at.x, at.y);
      const field = page.getByRole("form", { name: "Size" });
      await expect(field).toBeVisible();
      const [form, panel] = [await field.boundingBox(), await page.locator(".panel").boundingBox()];
      if (!form || !panel) throw new Error("Not on screen.");
      expect(form.x).toBeGreaterThanOrEqual(panel.x + panel.width);
      expect(form.x + form.width).toBeLessThanOrEqual(SMALLEST.width);
      expect(form.y + form.height).toBeLessThanOrEqual(SMALLEST.height);
      await page.keyboard.press("Escape");
    }
  });

  test("dragging and drawing work, and the panel makes room for the plan", async ({ page }) => {
    const room = await open(page);
    await room.grab(10_150, 3_000);
    await room.move(9_150, 3_000);
    await room.drop();
    await expect(room.total).toHaveText("72.0 m²");
    await room.button("Build").click();
    await page.getByRole("button", { name: "Partition" }).click();
    await expect(page.locator(".panel")).toHaveCount(0);
    await room.click(4_000, -150);
    await room.click(4_000, 8_150);
    for (let i = 0; i < 2; i++) await page.keyboard.press("Escape");
    await expect(page.locator(".room .area")).toHaveCount(2);
    room.expectNoSurprise();
  });
});

test.describe("with the keyboard", () => {
  const focused = (page: Page) =>
    page.evaluate(() => {
      const element = document.activeElement;
      if (!element || element === document.body) return undefined;
      // A field shows its focus on the frame around it.
      const frame = element.closest(".field") ?? element;
      const { outlineStyle, borderColor } = getComputedStyle(frame);
      const name = element.getAttribute("aria-label") ?? element.closest("label")?.textContent ?? element.textContent ?? "";
      return { name: name.trim(), isVisible: outlineStyle !== "none" || (frame !== element && borderColor === "rgb(38, 50, 74)") };
    });
  /** Presses Tab until the control has the focus, which has to show at every step. */
  const tabTo = async (page: Page, name: string) => {
    const passed: string[] = [];
    for (let i = 0; i < 25; i++) {
      await page.keyboard.press("Tab");
      const now = await focused(page);
      if (!now) continue;
      expect(now, `after ${passed.join(", ")}`).toMatchObject({ isVisible: true });
      if (now.name === name || now.name.startsWith(`${name}Stay in`)) return;
      passed.push(now.name);
    }
    throw new Error(`Tab never reaches ${name}, only ${passed.join(", ")}.`);
  };

  /** The focus follows just after the key. */
  const arrowTo = async (page: Page, name: string | RegExp, key = "ArrowRight") => {
    await page.keyboard.press(key);
    await expect.poll(async () => (await focused(page))?.name).toEqual(typeof name === "string" ? name : expect.stringMatching(name));
  };

  test("the bars, the Build panel and the menu", async ({ page }) => {
    const room = await open(page);
    await expectNames(page);
    await tabTo(page, "Build");
    await page.keyboard.press("Enter");
    await expectNames(page);
    await tabTo(page, "L-shape");
    await page.keyboard.press("Space");
    await expect(room.total).not.toHaveText("80.0 m²");

    // In a bar, arrows go from one control to the next.
    await tabTo(page, "Untitled");
    await arrowTo(page, "Floor: Ground floor");
    await arrowTo(page, /^Undo: /);
    await page.keyboard.press("Enter");
    await expect(room.total).toHaveText("80.0 m²");
    await expect(room.undo).toBeDisabled();
    // The focus was on Undo, which can't hold it any more.
    await room.redo.focus();
    await arrowTo(page, "Snap");
    await page.keyboard.press("Space");
    await expect(room.button("Snap")).toHaveAttribute("aria-pressed", "false");
    await arrowTo(page, "Sizes");
    await page.keyboard.press("Space");
    await expect(room.button("Sizes")).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator(".size")).toHaveCount(0);

    const wide = async () => (await page.locator(".floor").boundingBox())?.width ?? 0;
    await tabTo(page, "Fit");
    await page.keyboard.press("Enter");
    const before = await wide();
    await tabTo(page, "Zoom in");
    await page.keyboard.press("Enter");
    expect(await wide()).toBeGreaterThan(before);
    await tabTo(page, "Fit");
    await page.keyboard.press("Enter");
    expect(await wide()).toBeCloseTo(before, 3);

    // Tab comes back to the last control used in a bar, and Home goes to its first one.
    await tabTo(page, "Sizes");
    await arrowTo(page, "Untitled", "Home");
    await page.keyboard.press("Enter");
    await expectNames(page, ".menu");
    await page.keyboard.press("ArrowDown");
    await expect(page.getByRole("menuitem", { name: "Open…" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.locator(".project-name")).toBeFocused();

    await arrowTo(page, "Connect an AI assistant to this plan", "End");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("complementary", { name: "Assistant" })).toBeVisible();
    await expectNames(page);
    if (isOnline()) {
      for (const name of ["ChatGPT", "Copy the address", "Show the code", "What happens to my plan?", "Rather without a server?"]) {
        await tabTo(page, name);
        if (name === "ChatGPT") await page.keyboard.press("Enter");
      }
      return room.expectNoSurprise();
    }
    await tabTo(page, "In my assistant’s app");
    await page.keyboard.press("Enter");
    await expectNames(page);
    await tabTo(page, "First time?");
    room.expectNoSurprise();
  });

  test("the wall's toolbar and settings, and the size field", async ({ page }) => {
    const room = await open(page);
    await room.click(-150, 6_500);
    await expectNames(page);
    await tabTo(page, "Wall settings");
    await page.keyboard.press("Enter");
    await expectNames(page);
    await tabTo(page, "Thickness in centimetres");
    await page.keyboard.type("20");
    await page.keyboard.press("Enter");
    await expect.poll(room.sizes).toContain("1050 cm");
    await tabTo(page, "Wall settings");
    await arrowTo(page, "Split this wall");
    await arrowTo(page, "Lock in place");
    await page.keyboard.press("Enter");
    await expect(page.locator(".lock")).toHaveCount(1);
    // The same button, which now unlocks, keeps the focus.
    await expect(room.button("Unlock")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator(".lock")).toHaveCount(0);

    await page.locator(".size", { hasText: "1 000" }).first().click();
    await expectNames(page);
    await page.keyboard.type("900");
    await tabTo(page, "Right");
    await arrowTo(page, "Both", "ArrowLeft");
    await page.keyboard.press("Space");
    await expect(page.getByRole("radio", { name: "Both" })).toBeChecked();
    await tabTo(page, "Keep the angles");
    await tabTo(page, "Apply");
    await page.keyboard.press("Enter");
    await expect(room.total).toHaveText("72.0 m²");
    room.expectNoSurprise();
  });

  test("the toolbar and settings of an opening, and its size field", async ({ page }) => {
    const room = await open(page);
    const radio = (name: string) => page.getByRole("radio", { name });
    await room.place("Door", 5_000, 100);
    await room.button("Close").click();
    await expectNames(page);
    const was = await room.signs();
    await tabTo(page, "Door settings");
    await arrowTo(page, "Hinges on the other side");
    await page.keyboard.press("Enter");
    expect(await room.signs()).not.toEqual(was);
    await expect(room.button("Hinges on the other side")).toBeFocused();
    await arrowTo(page, "Open to the other side");
    await page.keyboard.press("Space");
    await expect(room.button("Open to the other side")).toBeFocused();
    await arrowTo(page, "Door settings", "Home");
    await page.keyboard.press("Enter");
    await expectNames(page);
    await tabTo(page, "Single");
    await arrowTo(page, "Double");
    await page.keyboard.press("Space");
    await expect(radio("Double")).toBeChecked();
    await arrowTo(page, "Sliding");
    await page.keyboard.press("Space");
    await expect(radio("Sliding")).toBeChecked();
    await expectNames(page);
    await tabTo(page, "Width in centimetres");
    await page.keyboard.type("100");
    await tabTo(page, "Height in centimetres");
    await page.keyboard.type("200");
    await page.keyboard.press("Enter");
    // Leaving the first field kept its value too.
    await expect(page.getByRole("textbox", { name: "Width in centimetres" })).toHaveValue("100");
    await expect(page.getByRole("textbox", { name: "Height in centimetres" })).toHaveValue("200");
    await tabTo(page, "Door settings");
    await arrowTo(page, "Slide the other way");
    await arrowTo(page, "Put it on the other side");

    const { x, y } = await centreOf(page.locator(".opening-size text").nth(1));
    await page.mouse.click(x, y);
    await expectNames(page);
    await page.keyboard.type("120");
    await tabTo(page, "Apply");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("textbox", { name: "Width in centimetres" })).toHaveValue("120");
    await tabTo(page, "Door settings");
    await arrowTo(page, "Delete", "End");
    await page.keyboard.press("Enter");
    await expect(page.locator(".opening")).toHaveCount(0);
    room.expectNoSurprise();
  });

  test("how a window opens", async ({ page }) => {
    const room = await open(page);
    const radio = (name: string) => page.getByRole("radio", { name });
    await room.place("Window", 5_000, 100);
    await tabTo(page, "Window settings");
    await page.keyboard.press("Enter");
    await expectNames(page);
    await tabTo(page, "Two leaves");
    await arrowTo(page, "One leaf", "ArrowLeft");
    await page.keyboard.press("Space");
    await expect(radio("One leaf")).toBeChecked();
    await tabTo(page, "Also tilts");
    await page.keyboard.press("Space");
    const tilts = page.getByRole("checkbox", { name: "Also tilts" });
    await expect(tilts).toBeChecked();
    await expect(tilts).toBeFocused();
    await tabTo(page, "Window settings");
    await arrowTo(page, "Hinges on the other side");
    const was = await room.signs();
    await page.keyboard.press("Enter");
    expect(await room.signs()).not.toEqual(was);
    await expect(room.button("Hinges on the other side")).toBeFocused();
    await arrowTo(page, "Open to the other side");
    await tabTo(page, "One leaf");
    await arrowTo(page, "Two leaves");
    await arrowTo(page, "Sliding");
    await arrowTo(page, "Tilting");
    await arrowTo(page, "Fixed");
    await page.keyboard.press("Enter");
    await expect(radio("Fixed")).toBeFocused();
    await expect(page.locator(".opening .leaf")).toHaveCount(0);
    await expectNames(page);
    room.expectNoSurprise();
  });

  test("a question about unsaved work", async ({ page }) => {
    const room = await open(page);
    await room.click(-150, 6_500);
    await page.keyboard.press("Delete");
    await tabTo(page, "Untitled");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("menuitem", { name: "New" })).toBeFocused();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("alertdialog", { name: "Save the changes to Untitled?" });
    await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
    await expectNames(page, ".dialog");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await expect(dialog).toHaveCount(0);
    await expect(room.total).toHaveText("80.0 m²");
  });

  test("Escape leaves the gesture or field, then the tool, then the panel, then the selection", async ({ page }) => {
    const room = await open(page);
    const before = await room.walls();
    await room.button("Build").click();
    await room.click(-150, 6_500);
    const panel = page.getByRole("complementary", { name: "Build" });
    await room.grab(-150, 6_500);
    await room.move(1_000, 6_500);
    await page.keyboard.press("Escape");
    expect(await room.walls()).toEqual(before);
    await room.drop();
    await room.button("Split this wall").click();
    await page.keyboard.press("Escape");
    await expect(room.toolbar).toBeVisible();
    await expect(panel).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(panel).toHaveCount(0);
    await expect(room.selected).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(room.selected).toHaveCount(0);
    expect(await room.walls()).toEqual(before);
  });
});

// User story 4 of the chat: keep room for the plan.
import { type Page, expect } from "@playwright/test";
import { openChat, test } from "./chat";
import { expectNames, outOfReach, zones } from "./whole-screen";

// One after the other: every page finds the same helper.
test.describe.configure({ mode: "default" });

const WINDOWS = [
  { width: 760, height: 600 },
  { width: 900, height: 700 },
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
] as const;

const USUAL = 360;
/** The limits of contracts/editor.md. */
const widest = (width: number) => Math.min(900, Math.max(280, width - 480));

async function open(page: Page) {
  const archi = await openChat(page);
  const edge = archi.chat.getByRole("separator", { name: "Width of the chat" });
  const canvas = page.locator(".canvas");
  const wide = async (of: typeof canvas) => (await of.boundingBox())?.width;
  /** Drags the edge to this place in the window. */
  const pull = async (to: number) => {
    const box = await edge.boundingBox();
    if (!box) throw new Error("The chat has no edge");
    await page.mouse.move(box.x + box.width / 2, 300);
    await page.mouse.down();
    await page.mouse.move(to, 300, { steps: 5 });
    await page.mouse.up();
  };
  /** The chat is this wide, and the workspace has exactly the rest. */
  const expectWidth = async (width: number) => {
    const all = page.viewportSize()?.width ?? 0;
    await expect.poll(() => wide(archi.chat)).toBe(width);
    await expect.poll(() => wide(canvas)).toBe(all - width);
    await expect(edge).toHaveAttribute("aria-valuenow", String(width));
  };
  return { ...archi, edge, canvas, pull, expectWidth };
}

/** The zones of the workspace stay in it, apart from each other. */
async function expectRoom(page: Page) {
  const places = Object.entries(await zones(page)) as [string, { x: number; y: number; width: number; height: number }][];
  const space = (await page.locator(".canvas").boundingBox())?.width ?? 0;
  for (const [name, one] of places) {
    expect(one.x, name).toBeGreaterThanOrEqual(0);
    expect(one.x + one.width, name).toBeLessThanOrEqual(space);
    for (const [other, two] of places) {
      if (name === other) continue;
      const isApart = one.x + one.width <= two.x || two.x + two.width <= one.x || one.y + one.height <= two.y || two.y + two.height <= one.y;
      expect(isApart, `${name} and ${other}`).toBe(true);
    }
  }
  expect(await outOfReach(page)).toEqual([]);
}

/** Drags the right wall of the room, and takes it back. */
async function expectDrag(page: Page) {
  const total = page.getByTitle("Total area");
  const before = (await total.textContent()) ?? "";
  const floor = await page.locator(".floor").first().boundingBox();
  if (!floor) throw new Error("There is no floor on screen");
  const [x, y] = [floor.x + floor.width + 3, floor.y + floor.height * 0.3];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 40, y, { steps: 5 });
  await page.mouse.up();
  await expect(total).not.toHaveText(before);
  await page.getByRole("button", { name: /^Undo/ }).click();
  await expect(total).toHaveText(before);
}

for (const size of WINDOWS) {
  test(`in a window of ${size.width} pixels, the chat covers nothing at any width, and a wall can be dragged`, async ({ page, helper }) => {
    await page.setViewportSize(size);
    helper();
    const { talk, press, pull, expectWidth, errors } = await open(page);
    const before = await zones(page);
    await talk();
    const max = widest(size.width);
    await expectWidth(Math.min(USUAL, max));
    // Too far to either side, where it stops.
    for (const [to, width] of [
      [5, max],
      [size.width - 5, 280],
    ] as const) {
      await pull(to);
      await expectWidth(width);
      await expectRoom(page);
      await expectDrag(page);
    }
    await expectNames(page);
    await press("Close the chat");
    await expect.poll(() => zones(page)).toEqual(before);
    expect(errors).toEqual([]);
  });

  test(`in a window of ${size.width} pixels, the keyboard changes the width too, and a double click gives the usual one`, async ({ page, helper }) => {
    await page.setViewportSize(size);
    helper();
    const { talk, edge, expectWidth } = await open(page);
    await talk();
    const max = widest(size.width);
    const usual = Math.min(USUAL, max);
    await edge.focus();
    await page.keyboard.press("ArrowRight");
    await expectWidth(Math.max(280, usual - 20));
    for (let i = 0; i < 40; i++) await page.keyboard.press("ArrowRight");
    await expectWidth(280);
    for (let i = 0; i < 40; i++) await page.keyboard.press("ArrowLeft");
    await expectWidth(max);
    await expect(edge).toHaveAttribute("aria-valuemax", String(max));
    await edge.dblclick();
    await expectWidth(usual);
  });
}

test("the words of the bars go when the workspace is narrow, their names stay, and closing the chat brings them back", async ({ page, helper }) => {
  await page.setViewportSize({ width: 1100, height: 768 });
  helper();
  const { talk, button, press, pull } = await open(page);
  const snap = page.getByRole("button", { name: "Snap", exact: true });
  const words = [snap.getByText("Snap"), page.getByRole("button", { name: "Sizes", exact: true }).getByText("Sizes"), button.locator("span")];
  const arrows = page.locator(".project-name .icon, .floor-name .icon");
  const shown = () => Promise.all([...words, arrows.first(), arrows.last()].map((part) => part.isVisible()));
  expect(await shown()).toEqual([true, true, true, true, true]);
  await talk();
  await pull(760);
  await expect.poll(shown).toEqual([true, true, true, true, true]);
  await pull(700);
  await expect.poll(shown).toEqual([false, false, true, true, true]);
  await pull(600);
  await expect.poll(shown).toEqual([false, false, false, true, true]);
  await pull(500);
  await expect.poll(shown).toEqual([false, false, false, false, false]);
  await expect(button).toHaveAccessibleName("Codex is connected and can look and change");
  // They still work.
  await snap.click();
  await expect(snap).toHaveAttribute("aria-pressed", "false");
  await press("Close the chat");
  await expect.poll(shown).toEqual([true, true, true, true, true]);
});

test("with a long name of the floor, the bar still fits beside the chat in the smallest window", async ({ page, helper }) => {
  await page.setViewportSize({ width: 760, height: 600 });
  helper();
  const { talk, errors } = await open(page);
  await page.locator(".floor-name").click();
  await page.getByRole("button", { name: /^Settings of / }).click();
  await page.getByRole("textbox", { name: "Name", exact: true }).fill("The floor under the roof, for guests and grandparents");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await talk();
  await expectRoom(page);
  await page.locator(".floor-name").click();
  const list = await page.locator(".floors").boundingBox();
  const space = (await page.locator(".canvas").boundingBox())?.width ?? 0;
  expect((list?.x ?? -1) >= 0 && (list?.x ?? 0) + (list?.width ?? Number.NaN) <= space).toBe(true);
  expect(errors).toEqual([]);
});

test("a fitted plan stays fitted, and a view that the user has chosen stays as it is", async ({ page, helper }) => {
  helper();
  const { talk, press, pull, canvas } = await open(page);
  const view = () => page.locator(".canvas > g").first().getAttribute("transform");
  const isCentred = async () => {
    const [floor, space] = [await page.locator(".floor").first().boundingBox(), await canvas.boundingBox()];
    if (!floor || !space) return false;
    return floor.x > 0 && floor.x + floor.width < space.width;
  };
  const before = await view();
  await talk();
  const beside = await view();
  expect(beside).not.toBe(before);
  await pull(500);
  await expect.poll(view).not.toBe(beside);
  expect(await isCentred()).toBe(true);
  await press("Close the chat");
  await expect.poll(view).toBe(before);

  await page.getByRole("button", { name: "Zoom in" }).click();
  const chosen = await view();
  await talk();
  await pull(700);
  expect(await view()).toBe(chosen);
  await press("Close the chat");
  expect(await view()).toBe(chosen);
});

test("a smaller window limits the chat, and a larger one gives its width back, also to the next chat", async ({ page, helper }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  helper();
  const { talk, press, pull, expectWidth } = await open(page);
  await talk();
  await pull(840);
  await expectWidth(600);
  await page.setViewportSize({ width: 900, height: 700 });
  await expectWidth(420);
  await expectRoom(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await expectWidth(600);
  await press("Close the chat");
  await talk();
  await expectWidth(600);
});

test("the keyboard stays in the chat when the field goes or its text is clicked, so that no wall is deleted", async ({ page, helper }) => {
  const running = helper();
  const { talk, field, chat, say } = await open(page);
  await talk();
  await page.locator(".wall").first().click({ force: true });
  await expect(page.locator(".wall.selected")).toHaveCount(1);
  const walls = await page.locator(".wall").count();
  const expectSafe = async () => {
    for (const key of ["Backspace", "Delete"]) await page.keyboard.press(key);
    await expect(page.locator(".wall.selected")).toHaveCount(1);
    await expect(page.locator(".wall")).toHaveCount(walls);
  };
  await say("What is the area?");
  await expect(chat.locator(".mine")).toHaveCount(1);
  await chat.locator(".mine").click();
  await expectSafe();
  await field.focus();
  await running.end();
  await expect(chat).toContainText("Codex has stopped.");
  await expect(chat).toBeFocused();
  await expectSafe();
  await page.keyboard.press("Tab");
  await expect(chat.getByRole("separator")).toBeFocused();
});

for (const size of WINDOWS) {
  test(`3D makes room for the chat in a window of ${size.width} pixels, and nothing lies over anything else`, async ({ page, helper }) => {
    helper();
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize(size);
    const { edge, chat, talk, errors } = await open(page);
    await talk();
    await page.getByRole("button", { name: "3D", exact: true }).click();
    const solid = page.getByRole("application", { name: /^3D view/ });
    const picture = solid.locator("canvas");
    const expectBeside = async () => {
      await expect
        .poll(async () => {
          const [space, all, its] = await Promise.all([solid, picture, chat].map((part) => part.boundingBox()));
          return [space?.width, all?.width, (space?.x ?? NaN) + (space?.width ?? NaN)].map((value) => (value ?? NaN) - (its?.x ?? NaN));
        })
        .toEqual([0, 0, 0]);
      for (const bar of [".top-bar", ".rail", ".view-bar"]) {
        const [one, its] = await Promise.all([page.locator(bar).boundingBox(), chat.boundingBox()]);
        expect((one?.x ?? NaN) + (one?.width ?? NaN), bar).toBeLessThanOrEqual(its?.x ?? NaN);
        expect(one?.x, bar).toBeGreaterThanOrEqual(0);
      }
      expect(await outOfReach(page)).toEqual([]);
    };
    await expectBeside();
    await edge.focus();
    for (const key of ["ArrowLeft", "ArrowRight"]) {
      for (let i = 0; i < 40; i++) await page.keyboard.press(key);
      await expectBeside();
    }
    expect(errors).toEqual([]);
  });
}

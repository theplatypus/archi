// The screen as a whole: zones that stay in place, the smallest window, the keyboard and screen readers.
import { type Page, expect, test } from "@playwright/test";
import { centreOf, openRoom } from "./plan-on-screen";

const SMALLEST = { width: 760, height: 600 };
const CONTROLS = "button, input, [role=menuitem]";
const ZONES = { "top bar": ".top-bar", rail: ".rail", "view bar": ".view-bar", scale: ".scale" };

const WALLS = [
  ["top", 5_000, -150],
  ["right", 10_150, 3_000],
  ["bottom", 5_000, 8_150],
  ["left", -150, 6_500],
] as const;

async function open(page: Page) {
  const room = await openRoom(page);
  const button = (name: string | RegExp) => page.getByRole("button", { name, exact: true });
  const click = async (x: number, y: number) => {
    await room.grab(x, y);
    await room.drop();
  };
  return { ...room, button, click, toolbar: page.getByRole("toolbar", { name: "Selected wall" }) };
}

async function zones(page: Page) {
  const places: Record<string, unknown> = {};
  for (const [name, selector] of Object.entries(ZONES)) places[name] = await page.locator(selector).boundingBox();
  return places;
}

/** Controls that are partly outside the window, or under something else. */
const outOfReach = (page: Page) =>
  page.locator(CONTROLS).evaluateAll((controls) =>
    controls.flatMap((control) => {
      // The whole field, with its frame. Corners are round, so only their inside counts.
      const shown = control.closest(".field") ?? control;
      const { left, top, right, bottom } = shown.getBoundingClientRect();
      const name = control.getAttribute("aria-label") ?? control.textContent;
      if (left < 0 || top < 0 || right > innerWidth || bottom > innerHeight) return [`${name}: outside the window`];
      const parts = [0.08, 0.5, 0.92];
      const places = parts.flatMap((x) => parts.map((y) => document.elementFromPoint(left + (right - left) * x, top + (bottom - top) * y)));
      return places.every((found) => shown.contains(found)) ? [] : [`${name}: covered`];
    }),
  );

/** Fails when a screen reader has no name for a control. An open question or menu hides the rest of the page from it. */
async function expectNames(page: Page, within = "body") {
  const roles = ["button", "textbox", "slider", "checkbox", "radio", "menuitem"] as const;
  const counts = await Promise.all(roles.map((role) => page.locator(within).getByRole(role, { name: /\S/ }).count()));
  expect(counts.reduce((sum, count) => sum + count, 0)).toBe(await page.locator(within).locator(CONTROLS).count());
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

test.describe("in the smallest window", () => {
  test.use({ viewport: SMALLEST });

  test("every control can be reached, and nothing covers another", async ({ page }) => {
    const room = await open(page);
    expect(await outOfReach(page)).toEqual([]);
    await room.button("Build").click();
    expect(await outOfReach(page)).toEqual([]);
    await room.button("Close").click();
    await room.button("Connect an AI assistant to this plan").click();
    await page.getByText("First time?").click();
    expect(await outOfReach(page)).toEqual([]);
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
    await expect(page.getByRole("menuitem")).toHaveCount(5);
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
      if (now.name === name) return;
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

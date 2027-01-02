// The 3D view, as it is drawn: that the browsers of these tests can draw in 3D at all, and that a home looks as its parts say.
import { type Page, expect, test } from "@playwright/test";
import { COLOURS } from "../../src/editor/solid/colours";
import { type Outside, movedBy, rotated, turnedBy, zoomedTo } from "../../src/editor/solid/viewpoint";
import type { Plan } from "../../src/core";
import { BOTTOM, LEFT, TOP, homeWith, partitioned, rectangle, without, withLevels, withOpening, withPiece, withStep } from "../core/build";
import { openRoom } from "./plan-on-screen";
import { colourOnScreen, expectColour, looksSame, openSolid, settledAfter, rgb } from "./solid-on-screen";
import type {} from "./solid-page";

const BEHIND = [255, 255, 255];
const TRIANGLE = [51, 102, 204];

/** Draws one triangle over the lower left half of a canvas in the corner of the page. Gives two colours as WebGL has them, or why there are none. */
function drawTriangle([red = 0, green = 0, blue = 0]: number[]) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 100;
  canvas.style.cssText = "position: fixed; z-index: 1000; top: 0; left: 0; width: 100px; height: 100px";
  document.body.append(canvas);
  const gl = canvas.getContext("webgl2");
  if (!gl) return "This browser has no WebGL 2";

  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, "#version 300 es\nin vec2 place; void main() { gl_Position = vec4(place, 0, 1); }"],
    [gl.FRAGMENT_SHADER, "#version 300 es\nprecision highp float; uniform vec3 fill; out vec4 colour; void main() { colour = vec4(fill, 1); }"],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return "No shader";
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return `Not linked: ${gl.getProgramInfoLog(program)}`;
  gl.useProgram(program);
  gl.uniform3f(gl.getUniformLocation(program, "fill"), red / 255, green / 255, blue / 255);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1]), gl.STATIC_DRAW);
  const place = gl.getAttribLocation(program, "place");
  gl.enableVertexAttribArray(place);
  gl.vertexAttribPointer(place, 2, gl.FLOAT, false, 0, 0);
  gl.clearColor(1, 1, 1, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.drawArrays(gl.TRIANGLES, 0, 3);

  // WebGL counts from the bottom.
  const colourAt = (x: number, y: number) => {
    const colour = new Uint8Array(4);
    gl.readPixels(x, 99 - y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, colour);
    return Array.from(colour).slice(0, 3);
  };
  return { inside: colourAt(20, 80), outside: colourAt(80, 20) };
}

test("this browser draws with WebGL 2, and tests can look at the picture", async ({ page }) => {
  await page.goto("");
  const drawn = await page.evaluate(drawTriangle, TRIANGLE);
  if (typeof drawn === "string") throw new Error(drawn);
  expectColour(drawn.inside, TRIANGLE);
  expectColour(drawn.outside, BEHIND);
  expectColour(await colourOnScreen(page, 20, 80), TRIANGLE);
  expectColour(await colourOnScreen(page, 80, 20), BEHIND);
});

const PAGE = "http://localhost:4180/tests/e2e/solid.html";

async function openPage(page: Page, wanted = "") {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error" || message.type() === "warning") errors.push(message.text());
  });
  await page.goto(`${PAGE}${wanted}`);
  await expect(page).toHaveTitle("Drawn");
  return errors;
}

const placeOf = (page: Page, place: readonly [number, number, number]) => page.evaluate((at) => globalThis.solid?.at(at) ?? { x: 0, y: 0 }, place);
async function expectAt(page: Page, place: readonly [number, number, number], colour: `#${string}`) {
  const { x, y } = await placeOf(page, place);
  expectColour(await colourOnScreen(page, Math.floor(x), Math.floor(y)), rgb(colour));
}
/** Straight from above, where nothing hides the floor. */
const FROM_ABOVE = { turn: 0, tilt: 89.5 };
/** In the middle of the top of the outer wall at the bottom, where no other wall meets it. */
const TOP_OF_WALL = [5_700, 2_500, 8_150] as const;

test("a home is drawn in the colours of its parts", async ({ page }) => {
  const errors = await openPage(page);
  await page.evaluate((outside) => globalThis.solid?.draw({ outside }), FROM_ABOVE);
  await expectAt(page, TOP_OF_WALL, COLOURS.cut);
  // A place on the floor that no piece or open door is over.
  const free = await page.evaluate((): [number, number, number] => {
    const scene = globalThis.solid?.scene();
    const others = scene?.parts.filter(({ is }) => ["piece", "opening", "wall"].includes(is)).map(({ box }) => box) ?? [];
    for (let y = 300; y < 7_800; y += 100)
      for (let x = 300; x < 9_800; x += 100) if (!others.some(({ from, to }) => x > from[0] - 250 && x < to[0] + 250 && y > from[2] - 250 && y < to[2] + 250)) return [x, 0, y];
    throw new Error("No free place");
  });
  await expectAt(page, free, COLOURS.floor);
  expect(errors).toEqual([]);
});

test("a wall that is selected is drawn again, and one in the way is seen through", async ({ page }) => {
  const errors = await openPage(page);
  const wall = await page.evaluate(() => globalThis.solid?.scene().parts.find(({ is, box }) => is === "wall" && box.from[2] >= 7_999 && box.to[0] - box.from[0] > 5_000)?.selects?.id ?? "none");
  await expectAt(page, TOP_OF_WALL, COLOURS.cut);
  await page.evaluate((id) => globalThis.solid?.draw({ shown: { walls: [id] } }), wall);
  await expectAt(page, TOP_OF_WALL, COLOURS.chosen.ink);
  await page.evaluate((id) => globalThis.solid?.draw({ faded: [id] }), wall);
  const { x, y } = await placeOf(page, TOP_OF_WALL);
  // Nearly all of what is behind comes through: nothing there is as dark.
  expect(Math.min(...(await colourOnScreen(page, Math.floor(x), Math.floor(y))))).toBeGreaterThan(120);
  // Its foot stays, behind what is left of the wall.
  const foot = await placeOf(page, [5_700, 35, 8_300]);
  expect(Math.max(...(await colourOnScreen(page, Math.floor(foot.x), Math.floor(foot.y))))).toBeLessThan(100);
  await page.evaluate(() => globalThis.solid?.draw());
  await expectAt(page, TOP_OF_WALL, COLOURS.cut);
  expect(errors).toEqual([]);
});

test("steps and floors below are drawn without errors, from every side", async ({ page }) => {
  for (const wanted of ["?levels", "?floors"]) {
    const errors = await openPage(page, wanted);
    for (const turn of [0, 90, 180, 270]) await page.evaluate((outside) => globalThis.solid?.draw({ outside }), { turn, tilt: 30 });
    expect(errors).toEqual([]);
  }
});

test("without WebGL 2, the renderer says so instead of failing", async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto(PAGE);
  await expect(page).toHaveTitle("No 3D");
});

// From here on, all of Archi.

/** Every kind of opening, and furniture at different heights. */
const furnished = [
  [(p: typeof rectangle) => withOpening(p, "w", TOP, 2_000)],
  [(p: typeof rectangle) => withOpening(p, "d", "p", 4_000, "door")],
  [(p: typeof rectangle) => withOpening(p, "o", LEFT, 4_000, "plain")],
  [(p: typeof rectangle) => withPiece(p, "base", 7_000, 300, { kind: "base-cabinet" })],
  [(p: typeof rectangle) => withPiece(p, "high", 7_000, 200, { kind: "wall-cabinet" })],
].reduce((plan, [add]) => add?.(plan) ?? plan, partitioned());

test.describe("the home in 3D", () => {
  test("3D shows the whole floor from above at an angle, and 2D the plan as it was", async ({ page }) => {
    const solid = await openSolid(page, furnished);
    await expect(solid.button("3D")).toHaveAttribute("aria-pressed", "true");
    await expect(solid.button("2D")).toHaveAttribute("aria-pressed", "false");
    await expect(solid.view).toBeFocused();
    await solid.expectSeen(solid.first);
    for (const gone of [".canvas", ".scale", ".size", ".handle"]) await expect(page.locator(gone)).toHaveCount(0);
    await expect(solid.button("Sizes")).toBeDisabled();
    await solid.button("2D").click();
    await expect(page.locator(".canvas")).toBeVisible();
    await expect(solid.view).toHaveCount(0);
    await expect(page.locator(".scale")).toBeVisible();
    await expect(solid.button("Sizes")).toBeEnabled();
    await expect(solid.room.undo).toBeDisabled();
    solid.expectNoSurprise();
  });

  test("dragging turns, and moves with Shift or another button", async ({ page }) => {
    const solid = await openSolid(page, partitioned());
    const drag = async (by: { x: number; y: number }, button: "left" | "right" | "middle" = "left") => {
      await page.mouse.move(700, 300);
      await page.mouse.down({ button });
      await page.mouse.move(700 + by.x, 300 + by.y, { steps: 6 });
      await page.mouse.up({ button });
    };
    let from = solid.first;
    await drag({ x: 120, y: -30 });
    from = turnedBy(from, { x: 120, y: -30 }, "home-follows", solid.box());
    await solid.expectSeen(from);
    await page.keyboard.down("Shift");
    await drag({ x: -60, y: 20 });
    await page.keyboard.up("Shift");
    from = movedBy(from, { x: -60, y: 20 }, solid.box());
    await solid.expectSeen(from);
    for (const button of ["right", "middle"] as const) {
      await drag({ x: 40, y: 10 }, button);
      from = movedBy(from, { x: 40, y: 10 }, solid.box());
      await solid.expectSeen(from);
    }
    // Going to the plan and back keeps it.
    await solid.button("2D").click();
    await solid.button("3D").click();
    await solid.expectSeen(from);
    await solid.button("Fit").click();
    await solid.expectSeen(solid.first);
    await expect(solid.room.undo).toBeDisabled();
    solid.expectNoSurprise();
  });

  test("the wheel, a pinch, two fingers, the buttons and the slider", async ({ page }) => {
    const solid = await openSolid(page, partitioned());
    const at = { x: 620, y: 420 };
    await page.mouse.move(at.x, at.y);
    let from = solid.first;
    const zoomed = (factor: number, about?: typeof at) => (from = zoomedTo(from, from.scale * factor, solid.size, solid.box(), about));
    await page.mouse.wheel(0, 120);
    await solid.expectSeen(zoomed(Math.exp(-0.24), at));
    await page.mouse.wheel(0, -120);
    await solid.expectSeen(zoomed(Math.exp(0.24), at));
    await page.mouse.wheel(30, 12);
    from = movedBy(from, { x: -30, y: -12 }, solid.box());
    await solid.expectSeen(from);
    await page.keyboard.down("Control");
    await page.mouse.wheel(0, 10);
    await page.keyboard.up("Control");
    await solid.expectSeen(zoomed(Math.exp(-0.1), at));
    await solid.button("Zoom out").click();
    await solid.expectSeen(zoomed(1 / 1.25));
    await solid.button("Zoom in").click();
    await solid.expectSeen(zoomed(1.25));
    // As far as it goes, and not further.
    const slider = page.getByRole("slider", { name: "Zoom" });
    await slider.focus();
    await page.keyboard.press("Home");
    await expect(slider).toHaveAttribute("aria-valuetext", "5 pixels per metre");
    await expect(solid.button("Zoom out")).toBeDisabled();
    await page.keyboard.press("End");
    await expect(slider).toHaveAttribute("aria-valuetext", "300 pixels per metre");
    await expect(solid.button("Zoom in")).toBeDisabled();
    solid.expectNoSurprise();
  });

  test("the keyboard turns, tilts, moves and zooms", async ({ page }) => {
    const solid = await openSolid(page, partitioned());
    const slider = page.getByRole("slider", { name: "Zoom" });
    await page.keyboard.press("+");
    await expect(slider).toHaveAttribute("aria-valuetext", `${Math.round(solid.first.scale * 1_250)} pixels per metre`);
    await page.keyboard.press("-");
    await expect(slider).toHaveAttribute("aria-valuetext", `${Math.round(solid.first.scale * 1_000)} pixels per metre`);
    const picture = () => page.screenshot({ clip: { x: 300, y: 100, width: 700, height: 500 } });
    let before = await picture();
    for (const key of ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Shift+ArrowLeft", "Shift+ArrowUp"]) {
      await page.keyboard.press(key, { delay: 150 });
      const now = await picture();
      expect(before.equals(now), key).toBe(false);
      before = now;
      // It stops when the key is let go.
      expect((await picture()).equals(now), key).toBe(true);
    }
    // As far down as it goes: straight from above. Left alone, turning is exact.
    await solid.button("Fit").click();
    await solid.view.focus();
    await page.keyboard.press("ArrowUp", { delay: 1_500 });
    await solid.expectSeen(rotated(solid.first, { turn: 0, tilt: 90 }, solid.box()));
    solid.expectNoSurprise();
  });

  test("turns the other way when the user prefers that, also after reloading", async ({ page }) => {
    const solid = await openSolid(page, partitioned());
    await page.locator(".project-name").click();
    await page.getByRole("menuitem", { name: "Settings…" }).click();
    const dialog = page.getByRole("dialog", { name: "Settings" });
    await expect(dialog.getByRole("radio", { name: /^The home follows/ })).toBeChecked();
    await dialog.getByRole("radio", { name: /^The viewpoint follows/ }).check();
    await dialog.getByRole("button", { name: "Close" }).click();
    await expect(page.locator(".project-name")).toBeFocused();
    const drag = async () => {
      await page.mouse.move(700, 300);
      await page.mouse.down();
      await page.mouse.move(790, 280, { steps: 4 });
      await page.mouse.up();
    };
    await drag();
    const other = turnedBy(solid.first, { x: 90, y: -20 }, "viewpoint-follows", solid.box());
    expect(other.turn).toBeLessThan(solid.first.turn);
    await solid.expectSeen(other);
    await page.reload();
    await page.locator(".project-name").click();
    await page.getByRole("menuitem", { name: "Settings…" }).click();
    await expect(dialog.getByRole("radio", { name: /^The viewpoint follows/ })).toBeChecked();
    for (const close of [() => page.keyboard.press("Escape"), () => page.mouse.click(20, 600)]) {
      await expect(dialog.getByRole("button", { name: "Close" })).toBeInViewport();
      await close();
      await expect(dialog).toHaveCount(0);
      await page.locator(".project-name").click();
      await page.getByRole("menuitem", { name: "Settings…" }).click();
    }
    await page.keyboard.press("Escape");
    solid.expectNoSurprise();
  });

  test("walls have real holes, and levels lie at their height", async ({ page }) => {
    const stepped = withLevels(withStep(withOpening(rectangle, "w", TOP, 3_000), "t", [[5_000, 0], [5_000, 8_000]], TOP, BOTTOM), [7_000, 4_000, 300]);
    const solid = await openSolid(page, stepped);
    // The sides of the wall around the window have one colour, and glass another.
    const at = (x: number, up: number) => solid.at(solid.first, [x, up, 0]);
    const [beside, glass, above, under] = await Promise.all([at(1_500, 1_500), at(2_700, 1_500), at(3_000, 2_300), at(3_000, 500)].map(async ({ x, y }) => ({ x, y }))).then(async (places) => {
      const colours: number[][] = [];
      for (const { x, y } of places) colours.push(await colourOnScreen(page, x, y));
      return colours;
    });
    if (!beside || !glass || !above || !under) throw new Error("Nothing was seen.");
    expectColour(above, beside);
    expectColour(under, beside);
    expect(Math.abs((glass[0] ?? 0) - (beside[0] ?? 0))).toBeGreaterThan(20);
    await solid.expectAt(solid.first, [2_000, 0, 5_500], COLOURS.floor);
    await solid.expectAt(solid.first, [8_000, 300, 5_500], COLOURS.floor);
    solid.expectNoSurprise();
  });

  test("rooms have their names, where nothing hides them", async ({ page }) => {
    const solid = await openSolid(page, { ...partitioned(), rooms: [{ x: 7_000, y: 4_000, name: "Kitchen" }] });
    const names = page.locator(".solid-marks .room");
    await expect(names).toHaveCount(2);
    await expect(names.filter({ hasText: "Kitchen" })).toContainText("m²");
    // From nearly the height of the floor, there are none.
    await solid.view.focus();
    await page.keyboard.press("ArrowDown", { delay: 900 });
    await expect(names).toHaveCount(0);
    solid.expectNoSurprise();
  });

  test("an empty floor says so, and leads back", async ({ page }) => {
    const nothing = [TOP, "w2", BOTTOM, LEFT].reduce((plan, wall) => without(plan, wall), rectangle);
    const solid = await openSolid(page, { ...nothing, corners: new Map() });
    await expect(page.getByText("There is nothing to see in 3D yet.")).toBeVisible();
    await solid.button("Back to the plan").click();
    await expect(page.locator(".canvas")).toBeVisible();
    solid.expectNoSurprise();
  });

  test("tilts out of the plan, and then stands still", async ({ page }) => {
    const solid = await openSolid(page, partitioned(), { isStill: false });
    await expect(page.locator(".solid-marks")).toBeVisible();
    await solid.expectSeen(solid.first);
    solid.expectNoSurprise();
  });
});

test.describe("a home with several floors", () => {
  /** The left half of the usual floor, so that the one below sticks out on the right. */
  const half: Plan = { ...rectangle, corners: new Map([...rectangle.corners].map(([id, corner]) => [id, { ...corner, x: corner.x / 2 }])) };
  const heights = { s1: 2_200, s2: 2_700, s3: 2_500 } as Record<string, number>;
  const usual = homeWith([partitioned(), withPiece(rectangle, "r", 8_000, 4_000, { kind: "wardrobe" }), half], { ground: "s2" });
  const house = { ...usual, floors: usual.floors.map((floor, i) => ({ ...floor, name: ["Basement", "Ground floor", "Upstairs"][i] ?? "", ceiling: heights[floor.id] ?? 0 })) };

  async function open(page: Page) {
    const solid = await openSolid(page, house);
    const name = page.locator(".floor-name");
    const list = page.getByRole("dialog", { name: "Floors of this home" });
    return {
      ...solid,
      /** That the ground floor is closed by its slab beside the upper one, and its front wall ends at this height. */
      expectUnder: async (outside: Outside, lies: number) => {
        await solid.expectAt(outside, [7_000, -6, 4_000], COLOURS.slab);
        const colourAt = async (up: number) => {
          const { x, y } = solid.at(outside, [7_000, up, 8_151]);
          return (await colourOnScreen(page, x, y)).join();
        };
        const wall = await colourAt(lies + 1_200);
        expect(await colourAt(lies + 120)).toBe(wall);
        expect(await colourAt(lies - 250)).not.toBe(wall);
      },
      choose: async (floor: string) => {
        await name.click();
        await list.locator(".floor-row").filter({ hasText: floor }).first().click();
        await expect(name).toHaveAttribute("aria-label", `Floor: ${floor}`);
        // Otherwise it can lie over what is looked at.
        await page.keyboard.press("Escape");
        await expect(list).toHaveCount(0);
      },
    };
  }

  test("1 and 2. the upper floor stands on the ground floor, which alone is open from above", async ({ page }) => {
    const solid = await open(page);
    await solid.expectAt(solid.first, [7_000, 0, 6_000], COLOURS.floor);
    await solid.choose("Upstairs");
    const above = solid.show("s3");
    await solid.expectAt(above, [3_500, 0, 5_000], COLOURS.floor);
    // Its floor lies as high as the settings of the ground floor say, which sticks out on the right.
    const lies = -2_700 - (house.floors[1]?.thickness ?? 0);
    await solid.expectUnder(above, lies);
    // Fit shows both.
    expect(solid.box().from[1]).toBe(lies);
    await solid.button("Zoom in").click();
    await solid.button("Fit").click();
    await solid.expectUnder(above, lies);
    await solid.choose("Ground floor");
    await solid.expectAt(solid.show("s2"), [3_500, 0, 5_000], COLOURS.floor);
    await solid.expectAt(solid.show("s2"), [7_000, 0, 6_000], COLOURS.floor);
    solid.expectNoSurprise();
  });

  test("3. another ceiling height moves the floors above", async ({ page }) => {
    const solid = await open(page);
    await page.locator(".floor-name").click();
    await page.getByRole("button", { name: "Settings of Ground floor" }).click();
    const field = page.getByRole("textbox", { name: "Ceiling height in centimetres", exact: true });
    await field.fill("350");
    await field.press("Enter");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await solid.choose("Upstairs");
    const now = { ...house, floors: house.floors.map((floor) => (floor.id === "s2" ? { ...floor, ceiling: 3_500 } : floor)) };
    const above = solid.show("s3", now);
    await solid.expectUnder(above, -3_500 - (house.floors[1]?.thickness ?? 0));
    solid.expectNoSurprise();
  });

  test("4. nothing hides a basement, and it is hidden from the ground floor", async ({ page }) => {
    const solid = await open(page);
    expect(solid.box().from[1]).toBe(0);
    await solid.choose("Basement");
    const under = solid.show("s1");
    await solid.expectAt(under, [7_000, 0, 5_500], COLOURS.floor);
    await solid.expectAt(under, [2_000, 0, 5_500], COLOURS.floor);
    solid.expectNoSurprise();
  });

  test("nothing of the floors below can be selected, and clicking there selects nothing", async ({ page }) => {
    const solid = await open(page);
    await solid.choose("Upstairs");
    const above = solid.show("s3");
    const click = async (place: readonly [number, number, number]) => {
      const { x, y } = solid.at(above, place);
      await page.mouse.click(x, y);
    };
    const toolbar = page.locator(".selection-toolbar");
    const lies = -2_700 - (house.floors[1]?.thickness ?? 0);
    // The wall at the back, first here and then below.
    await click([1_500, 1_500, 35]);
    await expect(toolbar).toHaveCount(1);
    for (const place of [[7_000, -6, 4_000], [8_000, lies + 1_200, 8_151]] as const) {
      await click(place);
      await expect(toolbar, place.join()).toHaveCount(0);
      await click([1_500, 1_500, 35]);
      await expect(toolbar).toHaveCount(1);
    }
    solid.expectNoSurprise();
  });

  test("from far away, floors and the slabs under them don't mix", async ({ page }) => {
    const solid = await open(page);
    await solid.choose("Upstairs");
    let now = solid.show("s3");
    for (let i = 0; i < 8; i++) await solid.button("Zoom out").click();
    for (let i = 0; i < 8; i++) now = zoomedTo(now, now.scale / 1.25, solid.size, solid.box());
    // Away from the walls that are seen through.
    for (let i = 0; i < 4; i++) {
      for (const x of [3_000, 3_500, 4_000]) for (const y of [2_500, 4_000, 5_500]) await solid.expectAt(now, [x, 0, y], COLOURS.floor, 6);
      await page.mouse.move(300, 300);
      await page.mouse.down();
      await page.mouse.move(360, 310, { steps: 2 });
      await page.mouse.up();
      now = turnedBy(now, { x: 60, y: 10 }, "home-follows", solid.box());
    }
    solid.expectNoSurprise();
  });

  test("an empty floor over others shows those", async ({ page }) => {
    const empty: Plan = { ...rectangle, walls: new Map(), corners: new Map() };
    const solid = await openSolid(page, homeWith([rectangle, empty]));
    await page.locator(".floor-name").click();
    await page.locator(".floor-row").filter({ hasText: "Floor 1" }).first().click();
    await solid.expectAt(solid.show("s2"), [5_000, -6, 3_000], COLOURS.slab);
    await expect(page.getByText("There is nothing to see in 3D yet.")).toHaveCount(0);
    solid.expectNoSurprise();
  });
});

test.describe("changing something in 3D", () => {
  const given = withLevels(
    withStep(withPiece(withPiece(withOpening(withOpening(rectangle, "w", TOP, 2_500), "d", LEFT, 5_000, "door"), "tall", 5_500, 300, { height: 2_600 }), "cover", 2_500, 320, { kind: "wardrobe", width: 1_000, height: 1_200 }), "t", [[7_500, 0], [7_500, 8_000]], TOP, BOTTOM),
    [9_000, 4_000, 300],
  );

  async function open(page: Page) {
    const solid = await openSolid(page, given);
    const field = (name: string) => page.getByRole("textbox", { name: `${name} in centimetres`, exact: true });
    return {
      ...solid,
      toolbar: page.locator(".selection-toolbar"),
      field,
      click: async (place: readonly [number, number, number]) => {
        const { x, y } = solid.at(solid.first, place);
        await page.mouse.click(x, y);
      },
      /** Without the toolbar, which changes its colours under the pointer, and the shadow of the top bar, which is rounded in different ways. */
      picture: () => page.screenshot({ clip: { x: 360, y: 110, width: 600, height: 530 }, style: ".selection-toolbar { visibility: hidden }" }),
    };
  }

  test("1, 2 and 3. a piece follows its height while it is typed, and one undo takes it back", async ({ page }) => {
    const solid = await open(page);
    await solid.click([5_500, 1_500, 600]);
    await expect(solid.toolbar).toHaveAccessibleName("Selected wardrobe");
    await expect(page.locator(".size, .handle, .size-field")).toHaveCount(0);
    await solid.toolbar.getByRole("button", { name: "Settings" }).click();
    const before = await solid.picture();
    await solid.field("Height").fill("100");
    const typed = await settledAfter(page, before, solid.picture);
    await solid.field("Height").press("Enter");
    expect(await looksSame(page, await solid.picture(), typed)).toBe(true);
    await solid.room.undo.click();
    await expect.poll(async () => looksSame(page, await solid.picture(), before)).toBe(true);
    await expect(solid.room.undo).toBeDisabled();
    // What isn't possible is refused as on the plan.
    await solid.field("Height").fill("0");
    await expect(solid.field("Height")).toHaveAttribute("aria-invalid", "true");
    await page.keyboard.press("Escape");
    await expect(solid.room.undo).toBeDisabled();
    solid.expectNoSurprise();
  });

  test("walls, openings and floors are set in 3D, and dragging them only turns the view", async ({ page }) => {
    const solid = await open(page);
    await solid.click([1_000, 2_500, 0]);
    await expect(solid.toolbar).toHaveAccessibleName("Selected wall");
    await solid.expectAt(solid.first, [1_000, 2_500, 0], COLOURS.chosen.ink);
    await solid.click([2_750, 1_700, 0]);
    await expect(solid.toolbar).toHaveAccessibleName("Selected window");
    await expect(page.locator(".solid-marks .chosen")).toHaveCount(1);
    await solid.toolbar.getByRole("button", { name: "Settings" }).click();
    await solid.field("Height above the floor").fill("50");
    await solid.field("Height above the floor").press("Enter");
    await expect(solid.room.undo).toBeEnabled();
    await solid.room.undo.click();
    await expect(solid.room.undo).toBeDisabled();
    await page.locator(".floor-name").click();
    await page.getByText("Settings of Ground floor").click();
    await solid.field("Ceiling height").fill("300");
    await solid.field("Ceiling height").press("Enter");
    await expect(solid.room.undo).toBeEnabled();
    await solid.room.undo.click();
    for (const place of [[1_000, 2_500, 0], [2_750, 1_700, 0], [5_500, 1_500, 600]] as const) {
      await solid.button("Fit").click();
      const { x, y } = solid.at(solid.first, place);
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + 60, y + 10, { steps: 4 });
      await page.mouse.up();
      await solid.expectSeen(turnedBy(solid.first, { x: 60, y: 10 }, "home-follows", solid.box()), given);
    }
    await expect(solid.room.undo).toBeDisabled();
    solid.expectNoSurprise();
  });

  test("4. what is selected stays so in both views", async ({ page }) => {
    const solid = await open(page);
    await solid.click([5_500, 1_500, 600]);
    await solid.button("2D").click();
    await expect(page.locator(".piece.selected")).toHaveCount(1);
    // A level can only be selected on the plan, and is outlined in 3D.
    await page.keyboard.press("Escape");
    await solid.room.click(8_700, 6_500);
    await expect(solid.toolbar).toHaveCount(0);
    await page.locator(".level").last().click();
    await solid.button("3D").click();
    await expect(page.locator(".solid-marks .chosen")).toHaveCount(1);
    await expect(solid.field("Height")).toBeVisible();
    solid.expectNoSurprise();
  });

  test("5. what covers a window or is too tall has its sign", async ({ page }) => {
    const solid = await open(page);
    const signs = () => page.locator(".solid-marks .covering-sign").evaluateAll((all) => all.map((sign) => sign.getAttribute("data-sign") ?? "").toSorted((a, b) => a.localeCompare(b)));
    expect(await signs()).toEqual(["cover", "tall", "w"]);
    solid.expectNoSurprise();
  });

  test("6. a tool shows the plan, ready to place something", async ({ page }) => {
    const solid = await open(page);
    await solid.button("Build").click();
    await expect(solid.view).toBeVisible();
    await page.getByRole("button", { name: /^Door(?! settings)/ }).click();
    await expect(page.locator(".canvas")).toBeVisible();
    await solid.room.click(8_000, 100);
    await expect(page.locator(".opening")).toHaveCount(3);
    solid.expectNoSurprise();
  });
});

test.describe("without 3D", () => {
  const noMore = "3D stopped working in this browser. Your plan is still here";

  test("a browser that can't show it says so, and everything else works", async ({ page }) => {
    await page.addInitScript(() => {
      const usual = Reflect.get(HTMLCanvasElement.prototype, "getContext") as (...given: unknown[]) => unknown;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...more: unknown[]) {
        return kind.startsWith("webgl") ? null : Reflect.apply(usual, this, [kind, ...more]);
      } as HTMLCanvasElement["getContext"];
    });
    const room = await openRoom(page);
    await page.getByRole("button", { name: "3D", exact: true }).click();
    await expect(page.locator(".news")).toHaveText("This browser can’t show 3D. Everything else works");
    await expect(page.getByRole("button", { name: "2D", exact: true })).toHaveAttribute("aria-pressed", "true");
    await room.click(5_000, -150);
    await expect(room.selected).toHaveCount(1);
    room.expectNoSurprise();
  });

  test("graphics that are lost lead back to the plan, and the next click tries again", async ({ page }) => {
    const solid = await openSolid(page, partitioned());
    const lose = () => page.locator(".solid canvas").evaluate((canvas: HTMLCanvasElement) => canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext());
    await lose();
    await expect(page.locator(".news")).toHaveText(noMore);
    await expect(page.locator(".canvas")).toBeVisible();
    await solid.button("3D").click();
    await solid.expectSeen(solid.first);
    await solid.button("2D").click();
    solid.room.expectNoSurprise();
  });
});

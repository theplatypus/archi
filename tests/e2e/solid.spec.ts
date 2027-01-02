// The 3D view, as it is drawn: that the browsers of these tests can draw in 3D at all, and that a home looks as its parts say.
import { type Page, expect, test } from "@playwright/test";
import { COLOURS, partsOfColour } from "../../src/editor/solid/colours";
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

/** The colour of a point as it is on screen. */
async function colourOnScreen(page: Page, x: number, y: number): Promise<number[]> {
  const picture = await page.screenshot({ clip: { x, y, width: 1, height: 1 } });
  return page.evaluate(async (source) => {
    const image = new Image();
    image.src = source;
    await image.decode();
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    context?.drawImage(image, 0, 0);
    return Array.from(context?.getImageData(0, 0, 1, 1).data ?? []).slice(0, 3);
  }, `data:image/png;base64,${picture.toString("base64")}`);
}

/** Computers round colours a little differently. */
function expectColour(found: number[], wanted: number[]) {
  expect(found).toHaveLength(3);
  for (const [index, value] of found.entries()) expect(Math.abs(value - (wanted[index] ?? NaN)), `${found.join()} instead of ${wanted.join()}`).toBeLessThanOrEqual(3);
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
const rgb = (colour: `#${string}`) => partsOfColour(colour).map((part) => part * 255);

async function openSolid(page: Page, wanted = "") {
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
  const errors = await openSolid(page);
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
  const errors = await openSolid(page);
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
    const errors = await openSolid(page, wanted);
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

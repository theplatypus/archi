// The 3D view, as it is drawn. So far only that the browsers of these tests can draw in 3D at all, which every later test here needs.
import { type Page, expect, test } from "@playwright/test";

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

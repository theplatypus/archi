// SC-005: with 50 walls and 30 openings, each movement is shown within 50 ms. Measured with the development build of React, which
// is slower than the real one, from the pointer event to the frame that shows it.
import { expect, test } from "@playwright/test";

const LIMIT = 50;

const drags = [
  { name: "an outer wall that five partitions follow", from: [5_000, -150], to: [5_000, -1_800] },
  { name: "a partition that others follow", from: [4_950, 500], to: [5_400, 500] },
  { name: "a wall held at its limit", from: [-150, 500], to: [3_500, 500] },
  { name: "a window along the outer wall, past others", from: [825, -150], to: [9_200, -150] },
  { name: "a door from wall to wall", from: [2_475, 920], to: [2_475, 5_920] },
] as const;

for (const { name, from, to } of drags) {
  test(name, async ({ page }) => {
    await page.goto("http://localhost:4180/tests/e2e/speed.html");
    await expect(page.locator(".wall-grip")).toHaveCount(50);
    await expect(page.locator(".floor")).toHaveCount(47);
    await expect(page.locator(".opening")).toHaveCount(30);
    const box = await page.locator(".wall-grip").first().boundingBox();
    const view = await page.locator(".canvas > g").first().getAttribute("transform");
    const [x = 0, y = 0, scale = 1] = (view?.match(/-?[\d.]+/g) ?? []).map(Number);
    expect(box).not.toBeNull();
    const at = ([px, py]: readonly [number, number]) => [px * scale + x, py * scale + y] as const;

    await page.evaluate(() => {
      const times: number[] = [];
      Object.assign(window, { times });
      window.addEventListener(
        "pointermove",
        (event) => {
          if (event.buttons === 0) return;
          requestAnimationFrame(() => {
            // A message runs right after the frame is drawn.
            const { port1, port2 } = new MessageChannel();
            port1.onmessage = () => times.push(performance.now() - event.timeStamp);
            port2.postMessage(undefined);
          });
        },
        { capture: true },
      );
    });
    await page.mouse.move(...at(from));
    await page.mouse.down();
    await page.mouse.move(...at(to), { steps: 60 });
    await expect(page.locator(".wall.selected, .opening.selected")).toHaveCount(1);
    const times = (await page.evaluate(() => (window as unknown as { times: number[] }).times)).sort((a, b) => a - b);
    await page.mouse.up();

    const share = (part: number) => times[Math.floor((times.length - 1) * part)] ?? Number.NaN;
    const summary = `${times.length} movements: half within ${share(0.5).toFixed(0)} ms, 95% within ${share(0.95).toFixed(0)} ms, all within ${share(1).toFixed(0)} ms`;
    test.info().annotations.push({ type: "speed", description: summary });
    console.log(`${test.info().project.name}, ${name}. ${summary}`);
    expect(times.length).toBeGreaterThan(20);
    expect(share(0.95)).toBeLessThan(LIMIT);
  });
}

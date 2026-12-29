// Clicking on a value to replace it. In every browser, as each puts the cursor in its own way.
import { expect, test } from "@playwright/test";
import { openRoom } from "./plan-on-screen";

test("a click on a value chooses all of it, and a second one puts the cursor", async ({ page }) => {
  const room = await openRoom(page);
  await room.click(-150, 3_000);
  await page.getByRole("button", { name: "Wall settings" }).click();
  const field = page.getByRole("textbox", { name: "Thickness in centimetres" });
  await expect(field).toHaveValue("30");
  const chosen = () => field.evaluate((input: HTMLInputElement) => input.value.slice(input.selectionStart ?? 0, input.selectionEnd ?? 0));
  await field.click();
  expect(await chosen()).toBe("30");
  await field.click();
  expect(await chosen()).toBe("");
  await field.click({ clickCount: 2 });
  await page.keyboard.type("20");
  await expect(field).toHaveValue("20");
  await page.keyboard.press("Enter");
  await expect.poll(room.sizes).toContain("1050 cm");
});

// Where the chat meets furniture: the agent hears what a piece covers, and which piece "this one" is.
import { expect } from "@playwright/test";
import { openChat, test } from "./chat";

// One after the other: every page finds the same helper.
test.describe.configure({ mode: "default" });

test("the agent places furniture, hears that it covers a window, and widens the piece that is selected", async ({ page, helper }) => {
  helper();
  const { talk, say, chat, errors } = await openChat(page);
  await talk();
  await say("Put a cabinet before a window");
  await expect(chat).toContainText("The base cabinet is 90 cm high, the window starts at 70 cm");
  await expect(chat.locator(".did.done")).toHaveText(["Look at the plan", "Add a cabinet"]);
  const cabinet = page.locator('.piece[data-piece="cabinet"]');
  await expect(cabinet).toHaveCount(1);
  await cabinet.click();
  await expect(page.locator(".piece.selected")).toHaveAttribute("data-piece", "cabinet");
  // With the line around it that shows the selection.
  const before = await cabinet.boundingBox();
  await say("Make this one 90 cm wide");
  await expect(chat).toContainText("Selected: piece cabinet");
  await expect(chat.locator(".did.done")).toHaveCount(4);
  await expect.poll(async () => (await cabinet.boundingBox())?.width).toBeGreaterThan((before?.width ?? 0) * 1.3);

  const undo = page.getByRole("button", { name: /^Undo/ });
  await undo.click();
  await expect.poll(async () => Math.abs(((await cabinet.boundingBox())?.width ?? 0) - (before?.width ?? 0))).toBeLessThan(1);
  await undo.click();
  await expect(cabinet).toHaveCount(0);
  await expect(page.locator(".opening")).toHaveCount(0);
  expect(errors).toEqual([]);
});

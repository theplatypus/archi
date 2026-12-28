// User story 6 of the chat: show a picture or a file.
import { type Page, expect } from "@playwright/test";
import { openChat, test } from "./chat";

// One after the other: every page finds the same helper.
test.describe.configure({ mode: "default" });

const PHOTO = { name: "Sketch.jpg", mimeType: "image/jpeg" };
const LIST = { name: "Rooms.csv", mimeType: "text/csv", buffer: Buffer.from("Room;Size\nEntrée;2 × 3") };
const PDF = { name: "Plan.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.7") };

/** What a phone writes into a photo: that it has to be turned, and where it was taken. */
function withHiddenData(jpeg: Buffer): Buffer {
  const turned = [0x49, 0x49, 42, 0, 8, 0, 0, 0, 1, 0, 0x12, 0x01, 3, 0, 1, 0, 0, 0, 6, 0, 0, 0, 0, 0, 0, 0];
  const data = Buffer.concat([Buffer.from("Exif\0\0"), Buffer.from(turned), Buffer.from("taken at 48.1173 N")]);
  const size = data.length + 2;
  return Buffer.concat([jpeg.subarray(0, 2), Buffer.from([0xff, 0xe1, size >> 8, size & 0xff]), data, jpeg.subarray(2)]);
}

/** A photo as a phone saves it, made by the browser: red on the left, blue on the right. */
async function photo(page: Page, width = 3_000, height = 1_500) {
  const data = await page.evaluate(
    ([w, h]) => {
      const canvas = document.createElement("canvas");
      Object.assign(canvas, { width: w, height: h });
      const context = canvas.getContext("2d");
      if (!context) throw new Error("No canvas");
      context.fillStyle = "red";
      context.fillRect(0, 0, w, h);
      context.fillStyle = "blue";
      context.fillRect(w / 2, 0, w / 2, h);
      return canvas.toDataURL("image/jpeg").split(",")[1] ?? "";
    },
    [width, height] as const,
  );
  return { ...PHOTO, buffer: withHiddenData(Buffer.from(data, "base64")) };
}

interface Given {
  readonly name: string;
  readonly mimeType: string;
  readonly buffer: Buffer;
}

async function open(page: Page) {
  const archi = await openChat(page);
  const { chat } = archi;
  const waiting = chat.getByRole("list", { name: "Files to send" }).getByRole("listitem");
  /** With the paper clip. */
  const pick = async (...files: Given[]) => {
    const chooser = page.waitForEvent("filechooser");
    await chat.getByRole("button", { name: "Add pictures or text files" }).click();
    await (await chooser).setFiles(files);
  };
  /** Gives files to what is found, as the system does. Tells whether the browser would have acted on them itself. */
  const give = (selector: string, kind: "dragover" | "dragleave" | "drop" | "paste", files: readonly Given[], texts: Record<string, string> = {}) =>
    page.locator(selector).evaluate(
      (element, given) => {
        const data = new DataTransfer();
        for (const { name, type, bytes } of given.files) data.items.add(new File([Uint8Array.from(atob(bytes), (one) => one.charCodeAt(0))], name, { type }));
        for (const [type, text] of Object.entries(given.texts)) data.setData(type, text);
        const settings = { bubbles: true, cancelable: true };
        const event = given.kind === "paste" ? new ClipboardEvent("paste", { ...settings, clipboardData: data }) : new DragEvent(given.kind, { ...settings, dataTransfer: data });
        return element.dispatchEvent(event);
      },
      { kind, texts, files: files.map(({ name, mimeType: type, buffer }) => ({ name, type, bytes: buffer.toString("base64") })) },
    );
  /** What the agent got with the last message. */
  const heard = async () => {
    const answer = chat.locator(".log p", { hasText: '{"heard"' }).last();
    await expect(answer).toBeVisible();
    return (JSON.parse(await answer.innerText()) as { heard: string[] }).heard;
  };
  return { ...archi, waiting, pick, give, heard };
}

test("a photo and a list are picked, shown and sent with the message", async ({ page, helper }) => {
  helper();
  const { talk, chat, field, say, pick, waiting, heard, errors } = await open(page);
  await talk();
  await pick(await photo(page), LIST);
  await expect(waiting).toHaveText(["Sketch.jpg", "Rooms.csv"]);
  await expect(waiting.first().locator("img")).toBeVisible();
  await expect(field).toBeFocused();
  await say("Draw these");
  await expect(waiting).toHaveCount(0);
  await expect(chat.locator(".mine")).toHaveText("Draw these");
  await expect(chat.locator(".sent").getByRole("img", { name: "Sketch.jpg" })).toBeVisible();
  await expect(chat.locator(".sent")).toContainText("Rooms.csv");

  const parts = await heard();
  expect(parts).toEqual([
    "The user added the picture “Sketch.jpg”:",
    expect.stringMatching(/^image\/jpeg /),
    "The user added the file “Rooms.csv”. Its text, up to the end of this part:\nRoom;Size\nEntrée;2 × 3",
    "Draw these",
  ]);
  // Drawn again: smaller, the right way up, and without what the phone had written into it.
  const [, data = ""] = (parts[1] ?? "").split(" ");
  const bytes = Buffer.from(data, "base64").toString("latin1");
  expect(bytes).not.toMatch(/Exif|48\.1173/);
  const seen = await page.evaluate(async (source) => {
    const image = new Image();
    image.src = `data:image/jpeg;base64,${source}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    Object.assign(canvas, { width: image.width, height: image.height });
    const context = canvas.getContext("2d");
    context?.drawImage(image, 0, 0);
    const [red = 0, , blue = 0] = context?.getImageData(image.width / 2, 100, 1, 1).data ?? [];
    return { width: image.width, height: image.height, top: red > blue ? "red" : "blue" };
  }, data);
  expect(seen).toEqual({ width: 1_024, height: 2_048, top: "red" });
  expect(errors).toEqual([]);
});

test("files are dropped on the chat, which says so, and nowhere else", async ({ page, helper }) => {
  helper();
  const { talk, chat, waiting, give, errors } = await open(page);
  await talk();
  const here = page.url();
  for (const kind of ["dragover", "drop"] as const) {
    // False: Archi keeps the browser from opening the file.
    expect(await give(".canvas", kind, [LIST])).toBe(false);
    expect(await give(".top-bar", kind, [LIST])).toBe(false);
  }
  await expect(waiting).toHaveCount(0);
  await expect(chat.locator(".drop")).toHaveCount(0);

  await give(".chat .log", "dragover", [LIST]);
  await expect(chat.locator(".drop")).toHaveText("Drop pictures or text files to add them to your message");
  await give(".chat", "dragleave", [LIST]);
  await expect(chat.locator(".drop")).toHaveCount(0);
  await give(".chat .log", "dragover", [LIST]);
  await give(".chat .log", "drop", [LIST]);
  await expect(chat.locator(".drop")).toHaveCount(0);
  await expect(waiting).toHaveText(["Rooms.csv"]);
  expect(page.url()).toBe(here);
  expect(errors).toEqual([]);
});

test("without the chat, a dropped file changes nothing", async ({ page }) => {
  const { give } = await open(page);
  const plan = () => page.locator(".canvas > g").first().innerHTML();
  const [here, before] = [page.url(), await plan()];
  expect(await give(".canvas", "drop", [LIST])).toBe(false);
  expect(page.url()).toBe(here);
  expect(await plan()).toBe(before);
});

test("pictures are pasted, but copied cells stay words", async ({ page, helper }) => {
  helper();
  const { talk, waiting, give } = await open(page);
  await talk();
  const picture = { ...(await photo(page, 200, 100)), name: "image.png" };
  expect(await give(".chat .writing input[type=text]", "paste", [picture])).toBe(false);
  await expect(waiting).toHaveText(["image.png"]);
  // Excel gives a picture of the cells too. The browser puts the words into the field.
  expect(await give(".chat .writing input[type=text]", "paste", [picture], { "text/html": "<b>2 x 3</b>", "text/plain": "2 x 3" })).toBe(true);
  await expect(waiting).toHaveCount(1);
});

test("a file can be removed before it is sent, with the keyboard too", async ({ page, helper }) => {
  helper();
  const { talk, chat, field, say, pick, waiting, heard } = await open(page);
  await talk();
  await pick(LIST, { ...LIST, name: "Wishes.txt" });
  await chat.getByRole("button", { name: "Remove Rooms.csv" }).focus();
  await page.keyboard.press("Enter");
  await expect(waiting).toHaveText(["Wishes.txt"]);
  await expect(field).toBeFocused();
  await say("Read this");
  expect(await heard()).toEqual([expect.stringContaining("“Wishes.txt”"), "Read this"]);
});

test("what can't be read is refused at once, with what to do instead, and the message stays", async ({ page, helper }) => {
  helper();
  const { talk, chat, field, pick, waiting } = await open(page);
  await talk();
  await field.fill("Draw this");
  const problem = chat.getByRole("alert");
  await pick(PDF);
  await expect(problem).toHaveText("A PDF can’t be read here. Take a picture of the page, and add that.");
  await pick({ name: "Plan.dwg", mimeType: "", buffer: Buffer.from("AC1032\0\0") });
  await expect(problem).toHaveText("“Plan.dwg” can’t be read here. Add a picture or a text file.");
  await pick({ ...PHOTO, buffer: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]) });
  await expect(problem).toHaveText("“Sketch.jpg” is damaged. Add another picture.");
  await expect(waiting).toHaveCount(0);
  await pick(...Array.from({ length: 6 }, (_, index) => ({ ...LIST, name: `${index}.txt` })));
  await expect(waiting).toHaveCount(5);
  await expect(problem).toContainText("A message can have 5 files.");
  await expect(field).toHaveValue("Draw this");
  // All of it still fits.
  await expect(field).toBeInViewport({ ratio: 1 });
  await expect(chat.getByRole("button", { name: "Send" })).toBeInViewport({ ratio: 1 });
});

test("files that couldn't be sent are back with the text", async ({ page, helper }) => {
  helper();
  const { talk, chat, field, say, pick, waiting } = await open(page);
  await talk();
  await pick(await photo(page, 200, 100), LIST);
  await say("Lose the connection");
  await expect(chat).toContainText("Your request is back in the field below.");
  await expect(waiting).toHaveText(["Sketch.jpg", "Rooms.csv"]);
  await expect(field).toHaveValue("Lose the connection");
});

test("five large photos go in one message", async ({ page, helper }) => {
  helper();
  const { talk, say, pick, waiting, heard } = await open(page);
  await talk();
  // Like a real photo, with something different everywhere.
  const data = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    Object.assign(canvas, { width: 4_000, height: 3_000 });
    const context = canvas.getContext("2d");
    if (!context) throw new Error("No canvas");
    for (let x = 0; x < 4_000; x += 8)
      for (let y = 0; y < 3_000; y += 8) {
        context.fillStyle = `hsl(${(x * y) % 360} 60% ${30 + ((x + y) % 50)}%)`;
        context.fillRect(x, y, 8, 8);
      }
    return canvas.toDataURL("image/jpeg", 0.8).split(",")[1] ?? "";
  });
  const large = { ...PHOTO, buffer: Buffer.from(data, "base64") };
  await pick(...Array.from({ length: 5 }, (_, index) => ({ ...large, name: `${index}.jpg` })));
  // Sent before they are ready, so it waits for them.
  await say("Repeat all are here");
  await expect(page.locator(".chat .mine")).toHaveText("Repeat all are here", { timeout: 10_000 });
  await expect(waiting).toHaveCount(0);
  await expect(page.locator(".chat .sent img")).toHaveCount(5);
  await expect(page.locator(".chat .log")).toContainText(/^.*all are here.*all are here/s);
  await expect(page.getByRole("button", { name: "Send" })).toBeVisible();
  await say("And without");
  expect(await heard()).toEqual(["And without"]);
});

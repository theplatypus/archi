// User story 2 of the MCP server: ask for a change and see it happen.
import { type Page, expect } from "@playwright/test";
import { connect, openArchi, test } from "./assistant";

// One after the other: there are only ten ports, and every page finds the tools of every test.
test.describe.configure({ mode: "default" });

type Command = { name: string; input: object };
type Start = Parameters<Parameters<typeof test>[2]>[0]["start"];

async function begin(page: Page, start: Start) {
  const archi = await openArchi(page);
  const assistant = await start("Claude");
  await connect(archi, assistant);
  await archi.panel.getByRole("button", { name: "Close" }).click();
  const read = async () => JSON.parse((await assistant.ask("describe-plan")).text) as { version: string; totalArea: number; walls: { id: string; locked: boolean }[]; pieces: object[] };
  const change = async (label: string, commands: Command[]) => assistant.ask("change-plan", { version: (await read()).version, label, commands });
  /** Everything that is drawn, without the highlight that fades. */
  const drawn = async () => (await page.locator(".canvas").innerHTML()).replaceAll(/<path class="fresh"[^>]*><\/path>/g, "");
  const undo = page.getByRole("button", { name: /^Undo/ });
  return { ...archi, assistant, read, change, drawn, undo, total: page.getByTitle("Total area"), room: (name: string) => page.locator(".room").filter({ hasText: name }) };
}

/** A room of 3 by 2 metres in the top left corner, with a door. */
const BATHROOM: Command[] = [
  { name: "add-wall", input: { from: { wall: "w1", distance: 3_000 }, to: { x: 3_000, y: 2_000, newCorner: "corner" }, kind: "partition", newWall: "right" } },
  { name: "add-wall", input: { from: { corner: "corner" }, to: { wall: "w4", distance: 6_000 }, kind: "partition", newWall: "below" } },
  { name: "place-opening", input: { wall: "right", at: 1_000, kind: "door", newOpening: "door" } },
  { name: "name-room", input: { x: 1_500, y: 1_000, name: "Bathroom" } },
];

test("a change shows at once, with its sizes, areas and names, and one undo takes all of it back", async ({ page, start }) => {
  const { change, drawn, undo, room, total, read } = await begin(page, start);
  const before = await drawn();
  const { text, failed } = await change("Add a bathroom", BATHROOM);
  expect(failed, text).toBe(false);
  await expect(room("Bathroom")).toContainText("5.8 m²");
  await expect(page.locator(".opening")).toHaveCount(1);
  await expect(total).toHaveText(`${(await read()).totalArea.toFixed(1)} m²`);
  expect(await drawn()).not.toBe(before);
  await undo.click();
  expect(await drawn()).toBe(before);
  await expect(undo).toBeDisabled();
});

test("one impossible command leaves everything as it was, and is explained", async ({ page, start }) => {
  const { change, drawn, undo } = await begin(page, start);
  const before = await drawn();
  const across = { name: "add-wall", input: { from: { x: 1_000, y: 1_000 }, to: { x: 5_000, y: 1_000 }, kind: "partition" } };
  const { text, failed } = await change("Add a bathroom", [...BATHROOM, across]);
  expect(failed).toBe(true);
  expect(text).toMatch(/^Command 5 of 5, add-wall, was refused, and nothing has changed: Walls can't cross\. The cause is wall right\.\n/);
  expect(await drawn()).toBe(before);
  await expect(undo).toBeDisabled();
});

test("trying gives the full result, and nothing changes", async ({ page, start }) => {
  const { assistant, read, drawn, undo } = await begin(page, start);
  const before = await drawn();
  const { version } = await read();
  const { text, failed } = await assistant.ask("try-change", { version, commands: BATHROOM });
  expect(failed, text).toBe(false);
  expect(JSON.parse(text)).toMatchObject({ created: expect.arrayContaining(["right", "below", "door"]), plan: { rooms: expect.arrayContaining([expect.objectContaining({ name: "Bathroom" })]) } });
  expect(await drawn()).toBe(before);
  await expect(undo).toBeDisabled();
  expect((await read()).version).toBe(version);
});

test("a change is saved with the project, and is there when it is opened again", async ({ page, start }) => {
  let saved = "";
  await page.exposeFunction("keep", (text: string) => void (saved = text));
  // The page is on disk, where the browser's private storage doesn't exist: a file that only lives in this test.
  await page.addInitScript(() => {
    const handle = (text: string) => ({
      kind: "file",
      name: "House.archi",
      getFile: () => Promise.resolve(new File([text], "House.archi")),
      createWritable: () => Promise.resolve({ write: (given: string) => (window as unknown as { keep: (text: string) => Promise<void> }).keep(given), close: () => Promise.resolve(), abort: () => Promise.resolve() }),
    });
    window.showSaveFilePicker = () => Promise.resolve(handle("") as unknown as FileSystemFileHandle);
    window.showOpenFilePicker = () => Promise.resolve([handle(sessionStorage.getItem("saved") ?? "") as unknown as FileSystemFileHandle]);
  });
  const { change, room } = await begin(page, start);
  await change("Add a bathroom", BATHROOM);
  await expect(room("Bathroom")).toHaveCount(1);
  await page.keyboard.press("ControlOrMeta+s");
  await expect(page.locator(".project-name")).toContainText("House");
  await expect(page.locator(".unsaved[role]")).toHaveCount(0);
  await page.evaluate((text) => sessionStorage.setItem("saved", text), saved);

  await page.reload();
  await expect(room("Bathroom")).toHaveCount(0);
  await page.keyboard.press("ControlOrMeta+o");
  await expect(room("Bathroom")).toContainText("5.8 m²");
  await expect(page.locator(".opening")).toHaveCount(1);
});

test("what the assistant adds isn't locked, and can be dragged", async ({ page, start }) => {
  const { change, read } = await begin(page, start);
  await change("Add a bathroom", BATHROOM);
  expect((await read()).walls.filter(({ locked }) => locked)).toEqual([]);
  const wall = page.locator('.wall-grip[data-id="below"]');
  const [before, box] = [await wall.getAttribute("d"), await wall.boundingBox()];
  if (!box) throw new Error("Not on screen");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 60, { steps: 6 });
  await page.mouse.up();
  expect(await wall.getAttribute("d")).not.toBe(before);
  await expect(page.locator(".room").filter({ hasText: "Bathroom" })).not.toContainText("5.8 m²");
});

test("a change needs the latest version, also after the user has changed something", async ({ page, start }) => {
  const { assistant, read, drawn, total } = await begin(page, start);
  const { version } = await read();
  await page.getByRole("button", { name: "Build", exact: true }).click();
  await page.getByRole("button", { name: "L-shape" }).click();
  await expect(total).not.toHaveText("80.0 m²");
  const before = await drawn();
  const { text, failed } = await assistant.ask("change-plan", { version, label: "Add a bathroom", commands: BATHROOM });
  expect(failed).toBe(true);
  expect(text).toContain("The plan has changed since you read it");
  expect(await drawn()).toBe(before);
});

/** For each tool, what is possible in the plan below, and what isn't. */
const CALLS: Record<string, [possible: object, impossible: object]> = {
  "start-plan": [{ shape: "blank" }, { shape: "castle" }],
  "add-wall": [
    { from: { corner: "end" }, to: { wall: "w3", distance: 6_000 }, kind: "partition" },
    { from: { x: 2_000, y: 3_000 }, to: { x: 6_000, y: 3_000 }, kind: "partition" },
  ],
  "move-wall": [{ wall: "w2", distance: -500 }, { wall: "w2", distance: 9_000 }],
  "move-corner": [{ corner: "end", x: 4_500, y: 5_000 }, { corner: "c9", x: 0, y: 0 }],
  "attach-end": [{ corner: "end", to: { wall: "w3", distance: 6_000 } }, { corner: "c1", to: { corner: "c3" } }],
  "set-size": [
    { wall: "w2", side: "right", from: "c2", to: "c3", length: 7_000, moves: "to", keepAngles: true },
    { wall: "w2", side: "right", from: "c2", to: "c3", length: 100, moves: "to", keepAngles: true },
  ],
  "split-wall": [{ wall: "w2", distance: 4_000 }, { wall: "w1", distance: 7_000 }],
  "set-thickness": [{ wall: "w2", thickness: 200 }, { wall: "w2", thickness: 5 }],
  "set-locked": [{ walls: ["w2"], locked: true }, { walls: [], locked: true }],
  "delete-walls": [{ walls: ["p"] }, { walls: ["w9"] }],
  "place-opening": [{ wall: "w2", at: 4_000, kind: "door" }, { wall: "w1", at: 7_000, kind: "door" }],
  "move-opening": [{ opening: "o", at: 8_000 }, { opening: "o", at: 100 }],
  "set-opening": [{ opening: "o", width: 1_500 }, { opening: "o", width: 9_000 }],
  "delete-openings": [{ openings: ["o"] }, { openings: ["o9"] }],
  "place-piece": [
    { kind: "sofa", place: { wall: "w3", side: "right", at: 3_000 } },
    { kind: "sofa", place: { x: 4_000, y: 2_000 } },
  ],
  "move-piece": [{ piece: "f", place: { x: 8_000, y: 6_000, angle: 30 } }, { piece: "f", place: { x: 0, y: 6_000 } }],
  "set-piece": [{ piece: "f", width: 2_000 }, { piece: "f", width: 50 }],
  "delete-pieces": [{ pieces: ["f"] }, { pieces: ["f9"] }],
  "name-room": [{ x: 5_000, y: 7_000, name: "Living room" }, { x: -5_000, y: 0, name: "Garden" }],
};

test("every tool that changes the plan works on screen, can be undone, and refuses what isn't possible", async ({ page, start }) => {
  const { assistant, read, change, drawn, undo } = await begin(page, start);
  const { tools } = await assistant.client.listTools();
  const together = ["change-plan", "undo-change"];
  const writing = tools.filter(({ name, annotations }) => !annotations?.readOnlyHint && !together.includes(name)).map(({ name }) => name);
  expect(writing.toSorted()).toEqual(Object.keys(CALLS).toSorted());

  const { failed, text } = await change("Prepare", [
    { name: "add-wall", input: { from: { wall: "w1", distance: 4_000 }, to: { x: 4_000, y: 5_000, newCorner: "end" }, kind: "partition", newWall: "p" } },
    { name: "place-opening", input: { wall: "w1", at: 7_000, kind: "window", newOpening: "o" } },
    { name: "place-piece", input: { kind: "table", place: { x: 7_000, y: 5_000 }, newPiece: "f" } },
  ]);
  expect(failed, text).toBe(false);
  await expect(page.locator(".opening")).toHaveCount(1);
  /** Furniture isn't drawn yet, so it comes from what the assistant reads. */
  const seen = async () => `${await drawn()} ${JSON.stringify((await read()).pieces)}`;
  const before = await seen();
  for (const [name, [possible, impossible]] of Object.entries(CALLS)) {
    const refused = await assistant.ask(name, { ...impossible, version: (await read()).version });
    expect(refused, name).toMatchObject({ failed: true, text: expect.stringContaining(`${name} was refused, and nothing has changed: `) });
    expect(await seen(), `${name}, refused`).toBe(before);

    const accepted = await assistant.ask(name, { ...possible, version: (await read()).version });
    expect(accepted.failed, `${name}: ${accepted.text}`).toBe(false);
    await expect.poll(seen, `${name}, accepted`).not.toBe(before);
    await undo.click();
    await expect.poll(seen, `${name}, undone`).toBe(before);
  }
});

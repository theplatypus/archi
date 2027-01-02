// User story 2 of the MCP server: ask for a change and see it happen.
import { type Page, expect } from "@playwright/test";
import { connect, openArchi, test, readOneFloor } from "./assistant";

// One after the other: there are only ten ports, and every page finds the tools of every test.
test.describe.configure({ mode: "default" });

type Command = { name: string; input: object };
type Start = Parameters<Parameters<typeof test>[2]>[0]["start"];

async function begin(page: Page, start: Start) {
  const archi = await openArchi(page);
  const assistant = await start("Claude");
  await connect(archi, assistant);
  await archi.panel.getByRole("button", { name: "Close" }).click();
  const read = async () => readOneFloor((await assistant.ask("describe-plan")).text) as { version: string; totalArea: number; walls: { id: string; locked: boolean }[]; pieces: { id: string }[]; coverings: object[]; pieceKinds: { kind: string; sizes: number[][] }[] };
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
  expect(text).toMatch(/^Command 5 of 5, add-wall, was refused, and nothing has changed: Walls can't cross\. The cause is wall right on floor s1\.\n/);
  expect(await drawn()).toBe(before);
  await expect(undo).toBeDisabled();
});

test("trying gives the full result, and nothing changes", async ({ page, start }) => {
  const { assistant, read, drawn, undo } = await begin(page, start);
  const before = await drawn();
  const { version } = await read();
  const { text, failed } = await assistant.ask("try-change", { version, commands: BATHROOM });
  expect(failed, text).toBe(false);
  expect(JSON.parse(text)).toMatchObject({ floors: [{ floor: "s1", created: expect.arrayContaining(["right", "below", "door"]) }], plan: { floors: [{ rooms: expect.arrayContaining([expect.objectContaining({ name: "Bathroom" })]) }] } });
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

/** Starts at 70 cm above the floor, in the middle of the wall at the top. */
const LOW_WINDOW: Command = { name: "place-opening", input: { wall: "w1", at: 5_000, kind: "window", aboveFloor: 700, newOpening: "low" } };
const against = (kind: string, newPiece: string, more: object = {}): Command => ({ name: "place-piece", input: { kind, place: { wall: "w1", side: "right", at: 5_000 }, newPiece, ...more } });

test("furniture 1. a piece is placed, moved, changed and deleted, each shown at once, named and taken back by one undo", async ({ page, start }) => {
  const { change, drawn, undo } = await begin(page, start);
  const [pieces, fresh, news] = [page.locator(".piece"), page.locator(".fresh"), page.locator(".news")];
  const steps: [label: string, command: Command, count: number][] = [
    ["Add a sofa", { name: "place-piece", input: { kind: "sofa", place: { x: 5_000, y: 4_000 }, newPiece: "s" } }, 1],
    ["Turn the sofa", { name: "move-piece", input: { piece: "s", place: { x: 5_000, y: 4_500, angle: 90 } } }, 1],
    ["A wider sofa", { name: "set-piece", input: { piece: "s", width: 2_400 } }, 1],
    ["Remove the sofa", { name: "delete-pieces", input: { pieces: ["s"] } }, 0],
  ];
  const looks: string[] = [];
  for (const [label, command, count] of steps) {
    looks.push(await drawn());
    const { failed, text } = await change(label, [command]);
    expect(failed, text).toBe(false);
    await expect(news).toContainText(`Claude: ${label}`);
    await expect(pieces).toHaveCount(count);
    // What has changed is pointed out, for as long as it is there.
    await expect(fresh).toHaveCount(count);
  }
  for (const look of looks.toReversed()) {
    await undo.click();
    await expect.poll(drawn).toBe(look);
  }
  await expect(undo).toBeDisabled();
});

test("furniture 2. a low piece under a window is fine, a high one is placed with a warning, and one undo takes back each", async ({ page, start }) => {
  const { assistant, read, change, undo } = await begin(page, start);
  await change("Add a window", [LOW_WINDOW]);
  const marked = page.locator(".covering");
  const low = await change("A TV unit", [against("tv-unit", "tv")]);
  expect(JSON.parse(low.text)).toMatchObject({ floors: [{ floor: "s1", created: ["tv"], removed: [] }], warnings: [] });
  await expect(marked).toHaveCount(0);

  const warnings = [{ floor: "s1", piece: "cabinet", opening: "low", message: "The base cabinet is 90 cm high, the window starts at 70 cm" }];
  const commands = [{ name: "delete-pieces", input: { pieces: ["tv"] } }, against("base-cabinet", "cabinet")];
  const tried = await assistant.ask("try-change", { version: (await read()).version, commands });
  expect(JSON.parse(tried.text)).toMatchObject({ warnings });
  await expect(marked).toHaveCount(0);
  const high = await change("A base cabinet", commands);
  expect(high.failed, high.text).toBe(false);
  expect(JSON.parse(high.text)).toMatchObject({ warnings });
  // Both are marked.
  await expect(marked).toHaveCount(2);
  for (const id of ["cabinet", "low"]) await expect(page.locator(`.covering[data-covering="${id}"]`)).toHaveCount(1);

  await undo.click();
  await expect(marked).toHaveCount(0);
  await expect(page.locator('.piece[data-piece="tv"]')).toHaveCount(1);
  await undo.click();
  await expect(page.locator(".piece")).toHaveCount(0);
  await expect(page.locator(".opening")).toHaveCount(1);
});

test("furniture 3. reading gives every piece, what covers what, and the kinds that can be added", async ({ page, start }) => {
  const { change, read } = await begin(page, start);
  const sofa = { name: "place-piece", input: { kind: "sofa", name: "Old sofa", place: { x: 1_500, y: 6_000, angle: 90 }, newPiece: "s" } };
  await change("Furnish", [...BATHROOM, LOW_WINDOW, against("wardrobe", "w"), { name: "place-piece", input: { kind: "toilet", place: { x: 500, y: 1_000 }, newPiece: "t" } }, sofa]);
  const { pieces, coverings, pieceKinds } = await read();
  expect(pieces).toEqual([
    { id: "w", kind: "wardrobe", room: "Room", x: 5_000, y: 300, angle: 0, width: 1_500, depth: 600, height: 2_000, aboveFloor: 0 },
    expect.objectContaining({ id: "t", kind: "toilet", room: "Bathroom" }),
    { id: "s", kind: "sofa", name: "Old sofa", room: "Room", x: 1_500, y: 6_000, angle: 90, width: 2_000, depth: 900, height: 850, aboveFloor: 0 },
  ]);
  expect(coverings).toEqual([{ piece: "w", opening: "low", message: "The wardrobe is 200 cm high, the window starts at 70 cm" }]);
  expect(pieceKinds).toHaveLength(39);
  for (const { sizes } of pieceKinds) expect(sizes.length).toBeGreaterThan(0);
});

/** Two windows of the starting room, which an assistant reads as it placed them. */
const WINDOWS: Command[] = [
  { name: "place-opening", input: { wall: "w1", at: 2_500, kind: "window", type: "single", hinges: "end", opensTo: "left", alsoTilts: true, newOpening: "first" } },
  { name: "place-opening", input: { wall: "w1", at: 7_000, kind: "window", newOpening: "second" } },
];

test("windows 1. reading gives how each window opens, and the side that faces the room", async ({ page, start }) => {
  const { change, read } = await begin(page, start);
  const { failed, text } = await change("Two windows", WINDOWS);
  expect(failed, text).toBe(false);
  const { openings, rooms } = (await read()) as unknown as { openings: object[]; rooms: { sizes: { wall: string; side: string }[] }[] };
  expect(openings).toEqual([
    expect.objectContaining({ id: "first", type: "single", hinges: "end", opensTo: "left", alsoTilts: true }),
    expect.objectContaining({ id: "second", type: "double", opensTo: "right", alsoTilts: false }),
  ]);
  expect(rooms[0]?.sizes.find(({ wall }) => wall === "w1")?.side).toBe("right");
});

test("windows 2. how they open changes at once, and one undo takes it back", async ({ page, start }) => {
  const { change, drawn, undo, read } = await begin(page, start);
  await change("Two windows", WINDOWS);
  const before = await drawn();
  const both = ["first", "second"].map((opening) => ({ name: "set-opening", input: { opening, type: "double", opensTo: "right", alsoTilts: false } }));
  const { failed, text } = await change("Open into the room", both);
  expect(failed, text).toBe(false);
  await expect(page.locator(".news")).toContainText("Claude: Open into the room");
  // Only the first one was different.
  await expect(page.locator(".fresh")).toHaveCount(1);
  await expect.poll(drawn).not.toBe(before);
  const { openings } = (await read()) as unknown as { openings: object[] };
  for (const opening of openings) expect(opening).toMatchObject({ type: "double", opensTo: "right", alsoTilts: false });
  await undo.click();
  await expect.poll(drawn).toBe(before);
});

test("windows 3. a way of opening that only the other kind has is refused, with the reason", async ({ page, start }) => {
  const { change, drawn } = await begin(page, start);
  await change("A door and a window", [...WINDOWS, { name: "place-opening", input: { wall: "w3", at: 5_000, kind: "door", newOpening: "front" } }]);
  const before = await drawn();
  for (const [input, reason] of [[{ type: "tilting" }, "type: tilting is only for a window"], [{ alsoTilts: true }, "alsoTilts: only for a window"]] as const) {
    const { failed, text } = await change("Make the door tilt", [{ name: "set-opening", input: { opening: "first", type: "fixed" } }, { name: "set-opening", input: { opening: "front", ...input } }]);
    expect(failed).toBe(true);
    expect(text).toContain(`Command 2 of 2, set-opening, was refused, and nothing has changed: A door has no such setting. ${reason}`);
    expect(await drawn()).toBe(before);
  }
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
  expect(writing.toSorted()).toEqual([...Object.keys(CALLS), ...Object.keys(FLOOR_CALLS), ...Object.keys(STEP_CALLS)].toSorted());

  const { failed, text } = await change("Prepare", [
    { name: "add-wall", input: { from: { wall: "w1", distance: 4_000 }, to: { x: 4_000, y: 5_000, newCorner: "end" }, kind: "partition", newWall: "p" } },
    { name: "place-opening", input: { wall: "w1", at: 7_000, kind: "window", newOpening: "o" } },
    { name: "place-piece", input: { kind: "table", place: { x: 7_000, y: 5_000 }, newPiece: "f" } },
  ]);
  expect(failed, text).toBe(false);
  await expect(page.locator(".opening")).toHaveCount(1);
  const before = await drawn();
  for (const [name, [possible, impossible]] of Object.entries(CALLS)) {
    const refused = await assistant.ask(name, { ...impossible, version: (await read()).version });
    expect(refused, name).toMatchObject({ failed: true, text: expect.stringContaining(`${name} was refused, and nothing has changed: `) });
    expect(await drawn(), `${name}, refused`).toBe(before);

    const accepted = await assistant.ask(name, { ...possible, version: (await read()).version });
    expect(accepted.failed, `${name}: ${accepted.text}`).toBe(false);
    await expect.poll(drawn, `${name}, accepted`).not.toBe(before);
    await undo.click();
    await expect.poll(drawn, `${name}, undone`).toBe(before);
  }
});

/** The same for the floors of a home that has two. The user stays on theirs, so the plan on screen doesn't tell. */
const FLOOR_CALLS: Record<string, [possible: object, impossible: object]> = {
  "add-floor": [{ where: "above", walls: "same" }, { where: "above", walls: "none", ceiling: 50 }],
  "set-floor": [{ floor: "s2", name: "Attic", ceiling: 2_200 }, { floor: "s2", thickness: 5_000 }],
  "delete-floor": [{ floor: "s2" }, { floor: "s9" }],
};

/** The same for steps and levels. */
const STEP_CALLS: typeof FLOOR_CALLS = {
  "add-step": [
    { points: [{ wall: "w1", distance: 7_000 }, { wall: "w3", distance: 3_000 }] },
    { points: [{ wall: "w1", distance: 7_000 }, { wall: "w4", distance: 4_000 }] },
  ],
  "move-step-line": [{ step: "t", line: 1, distance: 500 }, { step: "t", line: 2, distance: 500 }],
  "move-step-point": [{ step: "t", point: 1, to: { x: 4_000, y: 0 } }, { step: "t", point: 1, to: { x: -500, y: 0 } }],
  "delete-steps": [{ steps: ["t"] }, { steps: ["t9"] }],
  "set-level": [{ x: 1_000, y: 1_000, height: -300 }, { x: 1_000, y: 1_000, height: 2_500 }],
};

const UPPER_FLOOR: Command = { name: "add-floor", input: { where: "above", walls: "same", newFloor: "s2" } };
const STEP: Command = { name: "add-step", input: { points: [{ wall: "w1", distance: 3_000 }, { wall: "w3", distance: 7_000 }], newStep: "t" } };
for (const [what, first, calls] of [["the floors", UPPER_FLOOR, FLOOR_CALLS], ["steps and levels", STEP, STEP_CALLS]] as const)
test(`every tool that changes ${what} works, can be undone, and refuses what isn't possible`, async ({ page, start }) => {
  const { assistant, change, undo } = await begin(page, start);
  const look = async () => {
    // The user goes where their undo changes something.
    const { version, shown: _, ...home } = JSON.parse((await assistant.ask("describe-plan")).text) as { version: string; shown: string };
    return { version, home };
  };
  const { failed, text } = await change("Prepare", [first]);
  expect(failed, text).toBe(false);
  const { home: before } = await look();
  for (const [name, [possible, impossible]] of Object.entries(calls)) {
    const refused = await assistant.ask(name, { ...impossible, version: (await look()).version });
    expect(refused, name).toMatchObject({ failed: true, text: expect.stringContaining(`${name} was refused, and nothing has changed: `) });
    expect((await look()).home, `${name}, refused`).toEqual(before);

    const accepted = await assistant.ask(name, { ...possible, version: (await look()).version });
    expect(accepted.failed, `${name}: ${accepted.text}`).toBe(false);
    expect((await look()).home, `${name}, accepted`).not.toEqual(before);
    await undo.click();
    expect((await look()).home, `${name}, undone`).toEqual(before);
  }
});

/** With an upper floor, and the user on the ground floor. Reads all floors. */
async function beginWithFloors(page: Page, start: Start) {
  const all = await begin(page, start);
  const { assistant } = all;
  const read = async (floor?: string) =>
    JSON.parse((await assistant.ask("describe-plan", floor === undefined ? {} : { floor })).text) as { version: string; shown: string; floors: Record<string, unknown>[]; totalArea: number };
  const change = async (label: string, commands: Command[]) => assistant.ask("change-plan", { version: (await read()).version, label, commands });
  const floor = page.locator(".floor-name");
  const show = async (name: string) => {
    await floor.click();
    await page.getByRole("dialog", { name: "Floors of this home" }).locator(".floor-row").filter({ hasText: name }).click();
    await expect(floor).toHaveText(name);
  };
  return { ...all, read, change, floor, show, news: page.locator(".news") };
}

/** An upper floor with two bedrooms, in one change. */
const UPSTAIRS: Command[] = [
  { name: "add-floor", input: { where: "above", walls: "same", newFloor: "up" } },
  { name: "add-wall", input: { floor: "up", from: { wall: "w1", distance: 5_000 }, to: { wall: "w3", distance: 5_000 }, kind: "partition", newWall: "between" } },
  { name: "name-room", input: { floor: "up", x: 2_000, y: 4_000, name: "Bedroom 1" } },
  { name: "name-room", input: { floor: "up", x: 8_000, y: 4_000, name: "Bedroom 2" } },
];

test("floors 1. reading gives every floor with its name, order, heights and content, and the one that the user sees", async ({ page, start }) => {
  const { read, change, show } = await beginWithFloors(page, start);
  const { failed, text } = await change("Three floors", [...UPSTAIRS, { name: "add-floor", input: { where: "below", walls: "none", ceiling: 2_200, newFloor: "down" } }]);
  expect(failed, text).toBe(false);
  const home = await read();
  const [, , up] = home.floors as { rooms: { name: string }[] }[];
  expect(home.shown).toBe("s1");
  expect(home.floors).toMatchObject([
    { id: "down", name: "Basement", liesAt: -2_400, ceiling: 2_200, walls: [] },
    { id: "s1", name: "Ground floor", isGround: true, liesAt: 0, ceiling: 2_500, thickness: 200 },
    { id: "up", name: "Floor 1", liesAt: 2_700 },
  ]);
  expect(up?.rooms.map(({ name }) => name).toSorted()).toEqual(["Bedroom 1", "Bedroom 2"]);
  await show("Floor 1");
  const one = await read("up");
  expect(one.shown).toBe("up");
  expect(one.floors.map((floor) => "walls" in floor)).toEqual([false, false, true]);
});

test("floors 2. a change on another floor leaves the user where they are, and the message says where it is", async ({ page, start }) => {
  const { change, drawn, floor, show, news } = await beginWithFloors(page, start);
  await change("Add an upper floor", UPSTAIRS);
  const before = await page.locator(".wall").evaluateAll((walls) => walls.map((wall) => wall.outerHTML));
  const { text } = await change("Add a wardrobe", [{ name: "place-piece", input: { floor: "up", kind: "wardrobe", place: { x: 2_000, y: 4_000 }, newPiece: "closet" } }]);
  expect(JSON.parse(text)).toMatchObject({ floors: [{ floor: "up", created: ["closet"], removed: [] }], warnings: [] });
  await expect(news).toHaveText("Claude: Add a wardrobe, on Floor 1");
  await expect(floor).toHaveText("Ground floor");
  await expect(page.locator(".fresh")).toHaveCount(0);
  await expect(page.locator(".piece")).toHaveCount(0);
  expect(await page.locator(".wall").evaluateAll((walls) => walls.map((wall) => wall.outerHTML))).toEqual(before);
  // A low ceiling is a warning, which is marked there.
  const low = await change("Lower the ceiling", [{ name: "set-floor", input: { floor: "up", ceiling: 1_900 } }]);
  expect(JSON.parse(low.text)).toMatchObject({ warnings: [{ floor: "up", piece: "closet", message: expect.stringContaining("the ceiling is at 190 cm") }] });
  await show("Floor 1");
  await expect(page.locator(".piece")).toHaveCount(1);
  expect(await drawn()).toContain("the ceiling is at 190 cm");
});

test("floors 3. a floor and its rooms come in one change, and go with one undo", async ({ page, start }) => {
  const { read, change, floor, show, news, undo } = await beginWithFloors(page, start);
  const { version, ...before } = await read();
  const { text } = await change("Add two bedrooms", UPSTAIRS);
  expect(JSON.parse(text)).toMatchObject({ floors: [{ floor: "up", isNew: true, removed: [], created: expect.arrayContaining(["w1", "between"]) }] });
  await expect(news).toHaveText("Claude: Add two bedrooms, on Floor 1");
  await expect(floor).toHaveText("Ground floor");
  await show("Floor 1");
  await expect(page.locator(".room").filter({ hasText: "Bedroom" })).toHaveCount(2);
  await undo.click();
  await expect(floor).toHaveText("Ground floor");
  const { version: later, ...after } = await read();
  expect(after).toEqual(before);
  expect(later).not.toBe(version);
  await expect(undo).toBeDisabled();
});

test("floors 4. the only floor can't be deleted, and the shown one can: the nearest one is then shown, and the message says so", async ({ page, start }) => {
  const { assistant, read, change, drawn, floor, show, news, undo } = await beginWithFloors(page, start);
  const before = await drawn();
  const refused = await assistant.ask("delete-floor", { version: (await read()).version, floor: "s1" });
  expect(refused).toMatchObject({ failed: true, text: expect.stringContaining("delete-floor was refused, and nothing has changed: A home needs at least one floor.") });
  expect(await drawn()).toBe(before);
  await expect(undo).toBeDisabled();

  await change("Add an upper floor", UPSTAIRS);
  await show("Floor 1");
  const gone = await assistant.ask("delete-floor", { version: (await read()).version, floor: "up" });
  expect(JSON.parse(gone.text)).toMatchObject({ floors: [{ floor: "up", isGone: true }] });
  await expect(news).toHaveText("Claude: Delete floor. Floor 1 is gone, this is Ground floor");
  await expect(floor).toHaveText("Ground floor");
  await undo.click();
  await expect(floor).toHaveText("Floor 1");
  await expect(page.locator(".room").filter({ hasText: "Bedroom" })).toHaveCount(2);
});

/** A platform of 3 by 2 metres in the top left corner, 20 cm high, and everything drawn for steps and heights. */
const PLATFORM: Command = { name: "add-step", input: { points: [{ wall: "w1", distance: 3_000 }, { x: 3_000, y: 2_000 }, { wall: "w4", distance: 6_000 }], height: 200, newStep: "edge" } };
const heightsOf = (page: Page) => page.locator(".level").evaluateAll((labels) => labels.map((label) => label.getAttribute("aria-label") ?? "").sort((a, b) => a.localeCompare(b)));

test("levels 1. a whole room is lowered without a step, and one undo brings it back", async ({ page, start }) => {
  const { change, read, undo, total } = await begin(page, start);
  const { failed, text } = await change("Lower the room", [{ name: "set-level", input: { x: 5_000, y: 4_000, height: -300 } }]);
  expect(failed, text).toBe(false);
  expect(JSON.parse(text)).toMatchObject({ floors: [{ floor: "s1", created: [], removed: [] }], warnings: [] });
  await expect(page.locator(".news")).toHaveText("Claude: Lower the room");
  // The whole level is highlighted, and no step.
  await expect(page.locator(".fresh")).toHaveCount(1);
  expect(await heightsOf(page)).toEqual(["Room, 30 cm lower"]);
  await expect(page.locator(".step-sign")).toHaveCount(0);
  await expect(total).toHaveText("80.0 m²");
  expect(await read()).toMatchObject({ rooms: [{ levels: [{ height: -300 }] }] });
  await undo.click();
  await expect(page.locator(".level")).toHaveCount(0);
});

test("levels 2. a platform comes with the point of its raised side, and is highlighted with its step", async ({ page, start }) => {
  const { change, read, undo } = await begin(page, start);
  const { text } = await change("Add a platform", [PLATFORM]);
  const answer = JSON.parse(text) as { floors: { created: string[]; raised: { step: string; x: number; y: number }[] }[] };
  expect(answer).toMatchObject({ floors: [{ created: ["edge"], raised: [{ step: "edge" }] }] });
  await expect(page.locator(".fresh")).toHaveCount(2);
  expect(await heightsOf(page)).toEqual(["Room, 20 cm higher", "Room, at the main height"]);
  // That point is all that is needed to change the same side.
  const { x = 0, y = 0 } = answer.floors[0]?.raised[0] ?? {};
  expect(x < 3_000 && y < 2_000).toBe(true);
  await change("Higher", [{ name: "set-level", input: { x, y, height: 400 } }]);
  expect(await heightsOf(page)).toEqual(["Room, 40 cm higher", "Room, at the main height"]);
  expect(await read()).toMatchObject({ steps: [{ id: "edge", lines: [{ difference: 400 }, { difference: 400 }] }] });
  await undo.click();
  await undo.click();
  await expect(page.locator(".step-sign")).toHaveCount(0);
});

test("levels 3. a tall wardrobe on a platform that goes up is a warning, and a door stays where it is in the wall", async ({ page, start }) => {
  const { change, read } = await begin(page, start);
  const wardrobe = { kind: "wardrobe", place: { x: 1_500, y: 800 }, newPiece: "closet" };
  await change("Furnish a platform", [PLATFORM, { name: "place-piece", input: wardrobe }, { name: "set-piece", input: { piece: "closet", height: 2_150 } }]);
  const { failed, text } = await change("Raise it", [{ name: "set-level", input: { x: 1_000, y: 1_000, height: 600 } }]);
  expect(failed).toBe(false);
  expect(JSON.parse(text)).toMatchObject({ warnings: [{ floor: "s1", piece: "closet", message: expect.stringContaining("the ceiling is at 190 cm") }] });
  await expect(page.locator(".covering")).not.toHaveCount(0);

  const door = { wall: "w3", at: 3_000, kind: "door", newOpening: "door" };
  const lower = await change("Lower the rest", [{ name: "place-opening", input: door }, { name: "set-level", input: { x: 8_000, y: 6_000, height: -300 } }]);
  expect(JSON.parse(lower.text)).toMatchObject({ warnings: [] });
  expect(await read()).toMatchObject({ openings: [{ id: "door", aboveFloor: 300, standsAt: -300 }] });
  await change("Put the door on the floor", [{ name: "set-opening", input: { opening: "door", aboveFloor: 0 } }]);
  expect(((await read()) as unknown as { openings: object[] }).openings[0]).not.toHaveProperty("aboveFloor");
});

test("levels 4. “this one” is the step or the level that the user has selected", async ({ page, start }) => {
  const { change, read } = await begin(page, start);
  await change("Add a platform", [PLATFORM]);
  await page.getByRole("button", { name: "Room, 20 cm higher" }).click();
  const { selected } = (await read()) as unknown as { selected: { kind: string; x: number; y: number }[] };
  expect(selected).toMatchObject([{ kind: "level" }]);
  await change("Lower this one", [{ name: "set-level", input: { x: selected[0]?.x, y: selected[0]?.y, height: 100 } }]);
  expect(await heightsOf(page)).toEqual(["Room, 10 cm higher", "Room, at the main height"]);
  // Its settings are still open, and follow.
  await expect(page.getByLabel("Height in centimetres")).toHaveValue("10");
});

test("levels 5. a room on a floor that isn't shown is lowered, and the message says where", async ({ page, start }) => {
  const { change, read, news, floor, show } = await beginWithFloors(page, start);
  await change("Add an upper floor", UPSTAIRS);
  const { text } = await change("Lower Bedroom 1", [{ name: "set-level", input: { floor: "up", x: 2_000, y: 4_000, height: -200 } }]);
  expect(JSON.parse(text)).toMatchObject({ floors: [{ floor: "up", created: [], removed: [] }], warnings: [] });
  await expect(news).toHaveText("Claude: Lower Bedroom 1, on Floor 1");
  await expect(floor).toHaveText("Ground floor");
  await expect(page.locator(".level, .fresh")).toHaveCount(0);
  const refused = await change("Too high", [{ name: "set-level", input: { floor: "up", x: 8_000, y: 4_000, height: 2_500 } }]);
  expect(refused).toMatchObject({ failed: true, text: expect.stringContaining("Bedroom 2 at +250 cm would reach the ceiling.") });
  await show("Floor 1");
  expect(await heightsOf(page)).toContain("Bedroom 1, 20 cm lower");
  expect((await read("up")).shown).toBe("up");
});

/** With the 3D view open, and how it looks without the message and the outlines. */
async function beginInSolid(page: Page, start: Start) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const room = await begin(page, start);
  const shown = (name: "2D" | "3D") => page.getByRole("button", { name, exact: true });
  await shown("3D").click();
  await expect(page.locator(".solid canvas")).toBeVisible();
  const picture = () => page.screenshot({ clip: { x: 200, y: 130, width: 850, height: 500 }, style: ".news, .fresh, .solid-marks { visibility: hidden }" });
  return { ...room, shown, picture, fresh: page.locator(".solid-marks .fresh"), news: page.locator(".news"), view: page.getByRole("application", { name: /^3D view/ }) };
}

test("3D 1 and 2. a change shows at once and is outlined as long as on the plan, the viewpoint stays, and undo takes it out of both views", async ({ page, start }) => {
  const { change, picture, fresh, news, shown, undo, view } = await beginInSolid(page, start);
  // Another viewpoint than the first one, to see that it stays.
  await page.mouse.move(700, 600);
  await page.mouse.down();
  await page.mouse.move(800, 580, { steps: 4 });
  await page.mouse.up();
  const before = await picture();
  expect((await change("Add a sofa", [{ name: "place-piece", input: { kind: "sofa", place: { x: 5_000, y: 4_000 }, newPiece: "sofa" } }])).failed).toBe(false);
  await expect(news).toContainText("Claude: Add a sofa");
  await expect(fresh).toHaveCount(1);
  await expect(view).toBeVisible();
  await expect.poll(async () => (await picture()).equals(before)).toBe(false);
  // It goes with the message.
  await expect(news.locator("p")).toHaveCount(0, { timeout: 10_000 });
  await expect(fresh).toHaveCount(0);
  await undo.click();
  await expect.poll(async () => (await picture()).equals(before)).toBe(true);
  await shown("2D").click();
  await expect(page.locator(".piece")).toHaveCount(0);

  // A wall that goes isn't there any more, and nothing is left to outline.
  await shown("3D").click();
  await change("Add a partition", [{ name: "add-wall", input: { from: { wall: "w1", distance: 5_000 }, to: { wall: "w3", distance: 5_000 }, kind: "partition", newWall: "middle" } }]);
  await expect(fresh).toHaveCount(1);
  const closed = await picture();
  const { failed, text } = await change("Delete the partition", [{ name: "delete-walls", input: { walls: ["middle"] } }]);
  expect(failed, text).toBe(false);
  await expect.poll(async () => (await picture()).equals(closed)).toBe(false);
  await expect(fresh).toHaveCount(0);
});

test("3D 3. a refusal changes nothing, and a change waits for the end of a pull", async ({ page, start }) => {
  const { change, picture, fresh, view } = await beginInSolid(page, start);
  const before = await picture();
  expect((await change("Delete what isn't there", [{ name: "delete-walls", input: { walls: ["none"] } }])).failed).toBe(true);
  expect((await picture()).equals(before)).toBe(true);
  await expect(fresh).toHaveCount(0);

  await change("Add a sofa", [{ name: "place-piece", input: { kind: "sofa", place: { x: 5_000, y: 4_000 }, newPiece: "sofa" } }]);
  const outline = /M([\d.-]+) ([\d.-]+)L[\d.-]+ [\d.-]+L([\d.-]+) ([\d.-]+)/.exec((await fresh.getAttribute("d")) ?? "")?.slice(1).map(Number) ?? [];
  const [x1 = 0, y1 = 0, x2 = 0, y2 = 0] = outline;
  await page.mouse.click((x1 + x2) / 2, (y1 + y2) / 2);
  const arrow = page.locator('[data-arrow="depth"]');
  const tipOf = async () => (/M([\d.-]+) ([\d.-]+)/.exec((await arrow.locator(".head").getAttribute("d")) ?? "") ?? []).slice(1).map(Number);
  const [x = 0, y = 0] = await tipOf();
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 10, y + 30, { steps: 4 });
  await expect(arrow.locator("text")).toBeVisible();
  let isDone = false;
  const answer = change("Add a table", [{ name: "place-piece", input: { kind: "table", place: { x: 2_000, y: 2_000 }, newPiece: "table" } }]).finally(() => (isDone = true));
  await page.waitForTimeout(700);
  expect(isDone).toBe(false);
  await expect(arrow.locator("text")).toBeVisible();
  await page.mouse.up();
  // The pull has changed the home since it was read, so the assistant is told to look again.
  const { text, failed } = await answer;
  expect(failed, text).toBe(true);
  expect((await change("Add a table", [{ name: "place-piece", input: { kind: "table", place: { x: 2_000, y: 2_000 }, newPiece: "table" } }])).failed).toBe(false);
  await expect(fresh).toHaveCount(1);
  await expect(view).toBeVisible();
});

test("3D 4. a change on another floor leaves the picture as it is", async ({ page, start }) => {
  const { change, picture, fresh, news } = await beginInSolid(page, start);
  const before = await picture();
  expect((await change("Add an upper floor", [{ name: "add-floor", input: { where: "above", walls: "same", newFloor: "up" } }])).failed).toBe(false);
  await expect(news).toContainText("on Floor 1");
  await expect(fresh).toHaveCount(0);
  expect((await picture()).equals(before)).toBe(true);
});

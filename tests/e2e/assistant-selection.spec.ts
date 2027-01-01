// User story 5 of the MCP server: point at something, and say "this one".
import { type Page, expect } from "@playwright/test";
import { connect, openArchi, test, readOneFloor } from "./assistant";

// One after the other: there are only ten ports, and every page finds the tools of every test.
test.describe.configure({ mode: "default" });

type Command = { name: string; input: object };
interface Read {
  readonly version: string;
  readonly selected: { readonly id: string; readonly kind: string }[];
  readonly openings: { readonly id: string; readonly wall: string }[];
  readonly pieces: { readonly id: string; readonly width: number }[];
}

async function begin(page: Page, start: Parameters<Parameters<typeof test>[2]>[0]["start"]) {
  const archi = await openArchi(page);
  const assistant = await start("Claude");
  await connect(archi, assistant);
  const read = async () => readOneFloor((await assistant.ask("describe-plan")).text) as Read;
  const change = async (...commands: Command[]) => {
    const { failed, text } = await assistant.ask("change-plan", { version: (await read()).version, label: "By Claude", commands });
    expect(failed, text).toBe(false);
  };
  await change({ name: "add-wall", input: { from: { wall: "w1", distance: 4_000 }, to: { wall: "w3", distance: 6_000 }, kind: "partition", newWall: "p" } });
  return { ...archi, read, change, grip: (wall: string) => page.locator(`.wall-grip[data-id="${wall}"]`), marked: page.locator(".wall.selected") };
}

test("the assistant knows which partition is selected, puts a door in it, and it stays selected", async ({ page, start }) => {
  const { read, change, grip, marked, panel } = await begin(page, start);
  await expect(panel).toContainText("Select a wall, a door, a window or a piece of furniture to talk about “this one”.");
  await grip("p").click();
  const { selected } = await read();
  expect(selected).toEqual([{ id: "p", kind: "partition" }]);
  await change({ name: "place-opening", input: { wall: selected[0]?.id, at: 2_000, kind: "door" } });
  await expect(page.locator(".opening.door")).toHaveCount(1);
  await expect(marked).toHaveCount(1);
  const after = await read();
  expect(after.openings).toEqual([expect.objectContaining({ wall: "p" })]);
  expect(after.selected).toEqual(selected);

  // Then the door itself.
  await page.locator(".opening-grip").click();
  expect((await read()).selected).toEqual([{ id: after.openings[0]?.id, kind: "door" }]);
});

test("the assistant knows that nothing is selected, or something else than before", async ({ page, start }) => {
  const { read, grip } = await begin(page, start);
  const first = await read();
  expect(first.selected).toEqual([]);
  await grip("p").click();
  expect((await read()).selected).toEqual([{ id: "p", kind: "partition" }]);
  await grip("w2").click();
  const last = await read();
  expect(last.selected).toEqual([{ id: "w2", kind: "wall" }]);
  expect(last.version).toBe(first.version);
  await page.mouse.click(1_240, 400);
  expect((await read()).selected).toEqual([]);
});

test("the selection stays when something else changes, unless it is gone", async ({ page, start }) => {
  const { read, change, grip, marked } = await begin(page, start);
  await grip("p").click();
  await change({ name: "move-wall", input: { wall: "w3", distance: 500 } });
  await expect(marked).toHaveCount(1);
  await expect(marked).toHaveAttribute("d", (await grip("p").getAttribute("d")) ?? "");
  await change({ name: "delete-walls", input: { walls: ["p"] } });
  await expect(marked).toHaveCount(0);
  expect((await read()).selected).toEqual([]);
});

test("the assistant knows which piece of furniture is selected, and makes this one wider", async ({ page, start }) => {
  const { read, change } = await begin(page, start);
  const place = (newPiece: string, x: number) => ({ name: "place-piece", input: { kind: "sofa", place: { x, y: 5_000 }, newPiece } });
  await change(place("s1", 1_500), place("s2", 8_000));
  await page.locator('.piece[data-piece="s2"]').click();
  await expect(page.locator(".piece.selected")).toHaveAttribute("data-piece", "s2");
  const { selected } = await read();
  expect(selected).toEqual([{ id: "s2", kind: "piece" }]);
  await change({ name: "set-piece", input: { piece: selected[0]?.id, width: 2_200 } });
  const after = await read();
  expect(after.selected).toEqual(selected);
  expect(after.pieces.map(({ id, width }) => [id, width])).toEqual([["s1", 2_000], ["s2", 2_200]]);
  await change({ name: "delete-pieces", input: { pieces: ["s2"] } });
  expect((await read()).selected).toEqual([]);
});

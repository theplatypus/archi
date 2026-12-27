// The list of furniture against "Pieces by Room" in the spec, which is where the project owner reads it.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "vitest";
import { FURNITURE_BY_ROOM, PIECE_KINDS, type PieceKind } from "../../src/core";
import { LIMITS } from "../../src/core/plan/model";

interface Row {
  readonly room: string;
  readonly name: string;
  readonly sizes: readonly (readonly [number, number])[];
  readonly first: readonly [number, number] | undefined;
  readonly height: number;
  readonly aboveFloor: number;
}

const spec = readFileSync(resolve(import.meta.dirname, "../../specs/005-furniture/spec.md"), "utf8");

/** Rows such as "| Base cabinet | 30, 40, **60** × 60 | 90 | 0 |", in centimetres. */
function rowsOf(text: string): Row[] {
  let room = "";
  return text.split("\n").flatMap((line) => {
    room = /^\*\*(.+)\*\*$/.exec(line)?.[1] ?? room;
    const [, name = "", listed = "", height, aboveFloor] = /^\| ([A-Z][^|]+?) \| ([^|]+?) \| (\d+) \| (\d+) \|/.exec(line) ?? [];
    if (height === undefined) return [];
    const depth = Number(listed.replaceAll("*", "").split(" × ").at(-1)) * 10;
    const read = (item: string) => {
      const [width = 0, own] = (item.match(/\d+/g) ?? []).map((value) => Number(value) * 10);
      return [width, own ?? depth] as const;
    };
    const items = listed.split(",");
    const first = items.find((item) => item.includes("**"));
    return [{ room, name, sizes: items.map(read), first: first === undefined ? undefined : read(first), height: Number(height) * 10, aboveFloor: Number(aboveFloor) * 10 }];
  });
}

const rows = rowsOf(spec.slice(spec.indexOf("### Pieces by Room"), spec.indexOf("### Key Entities")));
const idOf = (name: string) => name.toLowerCase().replaceAll(" ", "-") as PieceKind;

test("the spec has 39 kinds in 47 rows, for 8 types of room", () => {
  expect(rows).toHaveLength(47);
  expect(new Set(rows.map(({ name }) => name)).size).toBe(39);
  expect(new Set(rows.map(({ room }) => room)).size).toBe(8);
});

test.each(rows)("$name in $room is as in the spec", ({ name, sizes, first, height, aboveFloor }) => {
  expect(PIECE_KINDS[idOf(name)]).toEqual({ name, sizes, first, height, aboveFloor });
});

test("nothing else is in the list, and types of room are in the order of the spec", () => {
  expect(Object.keys(PIECE_KINDS).toSorted()).toEqual([...new Set(rows.map(({ name }) => idOf(name)))].toSorted());
  const rooms = [...new Set(rows.map(({ room }) => room))];
  expect(FURNITURE_BY_ROOM).toEqual(rooms.map((room) => ({ room, kinds: rows.filter((row) => row.room === room).map(({ name }) => idOf(name)) })));
});

test("every usual size is possible, and the first choice is one of them", () => {
  for (const { sizes, first, height, aboveFloor } of Object.values(PIECE_KINDS)) {
    expect(sizes).toContainEqual(first);
    for (const size of sizes.flat()) expect(size >= LIMITS.piece.min && size <= LIMITS.piece.max).toBe(true);
    expect(height >= LIMITS.pieceHeight.min && aboveFloor >= 0).toBe(true);
  }
});

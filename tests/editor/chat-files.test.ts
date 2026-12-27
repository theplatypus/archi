import { describe, expect, test } from "vitest";
import { type ChatFile, LIMITS } from "../../src/bridge/chat";
import { addFiles } from "../../src/editor/chat-files";

const drawn = { type: "image/jpeg", data: "AAAA" } as const;
const draw = () => Promise.resolve(drawn);
const add = (files: File[], before: ChatFile[] = []) => addFiles(before, files, draw);
const file = (name: string, content: BlobPart, type = "") => new File([content], name, { type });
const bytes = (text: string) => Uint8Array.from(text, (character) => character.charCodeAt(0));

const pictures: [string, string][] = [
  ["PNG", "\x89PNG\r\n\x1a\nrest"],
  ["JPEG", "\xff\xd8\xff\xe0rest"],
  ["GIF", "GIF89arest"],
  ["WebP", "RIFF\x01\x0a\x0d\x04WEBPrest"],
];

describe("pictures", () => {
  test.each(pictures)("a %s is found by its content, whatever its name, and drawn again", async (_kind, content) => {
    expect(await add([file("Sketch.txt", bytes(content))])).toEqual({ files: [{ kind: "picture", name: "Sketch.txt", ...drawn }] });
  });

  test("one that can't be drawn is refused", async () => {
    const answer = await addFiles([], [file("a.png", bytes(pictures[0]?.[1] ?? ""))], () => Promise.reject(new Error("damaged")));
    expect(answer).toEqual({ files: [], refusal: "“a.png” is damaged. Add another picture." });
  });

  test("a photo of an iPhone gets its own advice", async () => {
    expect((await add([file("IMG_1.HEIC", bytes("\0\0\0\x18ftypheic"))])).refusal).toMatch(/Save it as a JPEG/);
  });
});

describe("texts", () => {
  test.each(["a.txt", "a.CSV", "a.md", "a.markdown"])("%s is read", async (name) => {
    expect((await add([file(name, "Entrée 2 × 3")])).files).toEqual([{ kind: "text", name, text: "Entrée 2 × 3" }]);
  });

  test.each<[string, Uint8Array<ArrayBuffer>]>([
    ["Windows", bytes("Entr\xe9e")],
    ["UTF-16", Uint8Array.from([0xff, 0xfe, ...Array.from("Entrée", (letter) => [letter.charCodeAt(0), 0]).flat()])],
    ["UTF-8 with a mark", Uint8Array.from([0xef, 0xbb, 0xbf, ...new TextEncoder().encode("Entrée")])],
  ])("as saved by Excel in %s", async (_name, content) => {
    expect((await add([file("a.csv", content)])).files).toMatchObject([{ text: "Entrée" }]);
  });

  test("something else with the name of a text isn't one", async () => {
    expect((await add([file("a.txt", bytes("PK\x03\x04\0\0"))])).refusal).toBe("“a.txt” can't be read here. Add a picture or a text file.");
  });
});

describe("refusals", () => {
  test("a PDF, by its content", async () => {
    expect(await add([file("a.txt", "%PDF-1.7")])).toEqual({ files: [], refusal: "A PDF can't be read here. Take a picture of the page, and add that." });
  });

  test.each(["run.exe", "plan.archi", "page.html", "drawing.svg"])("%s", async (name) => {
    expect((await add([file(name, "text")])).refusal).toMatch(/Add a picture or a text file/);
  });

  test("more than 10 MB, without reading it", async () => {
    const big = file("a.txt", "");
    Object.defineProperty(big, "size", { value: LIMITS.file + 1 });
    expect((await add([big])).refusal).toBe("“a.txt” is too big. The limit is 10 MB.");
  });

  test("a sixth file. The others stay", async () => {
    const answer = await add(Array.from({ length: 6 }, (_, index) => file(`${index}.txt`, "a")));
    expect(answer.files).toHaveLength(5);
    expect(answer.refusal).toMatch(/5 files/);
    expect((await add([file("7.txt", "a")], [...answer.files])).files).toEqual(answer.files);
  });

  test("texts that are too long together, not one by one", async () => {
    const half = "a".repeat(LIMITS.texts / 2);
    const two = await add([file("1.txt", half), file("2.txt", half)]);
    expect(two).toMatchObject({ files: [{}, {}] });
    expect("refusal" in two).toBe(false);
    const three = await add([file("3.txt", "a")], [...two.files]);
    expect(three).toMatchObject({ files: [{}, {}], refusal: "“3.txt” is too long. Add only the part that matters." });
  });

  test("a refused file doesn't keep out the next one, and the first reason counts", async () => {
    const answer = await add([file("a.exe", "a"), file("b.pdf", "%PDF"), file("c.txt", "c")]);
    expect(answer.files).toMatchObject([{ name: "c.txt" }]);
    expect(answer.refusal).toMatch(/a\.exe/);
  });
});

test("a name has no folder, no hidden characters and at most 100", async () => {
  const names = ["/Users/me/Plans/a.txt", "C:\\Plans\\b.txt", "c\u202E.txt", `${"d".repeat(200)}.txt`];
  const { files } = await add(names.map((name) => {
    const one = file("x.txt", "a");
    Object.defineProperty(one, "name", { value: name });
    return one;
  }));
  expect(files.slice(0, 3).map(({ name }) => name)).toEqual(["a.txt", "b.txt", "c.txt"]);
  expect(files.every(({ name }) => name.length <= 100)).toBe(true);
});

import { createHmac } from "node:crypto";
import { describe, expect, test } from "vitest";
import { type Facts, isProof, makeCode, makeNonce, prove, readCode } from "../../src/bridge/proof";

const facts: Facts = { code: "K7QF2M9XPD4R", role: "tools", pageNonce: "aa".repeat(16), toolsNonce: "bb".repeat(16), port: 47_100 };

describe("codes", () => {
  test("have 12 characters that can't be mistaken for one another, and don't repeat", () => {
    const codes = Array.from({ length: 2_000 }, makeCode);
    for (const code of codes) expect(code).toMatch(/^([2-9A-HJ-NP-Z]{4}-){2}[2-9A-HJ-NP-Z]{4}$/);
    expect(new Set(codes).size).toBe(codes.length);
  });

  test("use every character about as often", () => {
    const seen = new Map<string, number>();
    for (const character of Array.from({ length: 4_000 }, makeCode).join("").replaceAll("-", "")) {
      seen.set(character, (seen.get(character) ?? 0) + 1);
    }
    expect(seen.size).toBe(32);
    // 1,500 each on average.
    for (const times of seen.values()) expect(Math.abs(times - 1_500)).toBeLessThan(300);
  });

  test.each(["K7QF-2M9X-PD4R", "k7qf-2m9x-pd4r", " K7QF 2M9X PD4R ", "K7QF2M9XPD4R", "“K7QF–2M9X–PD4R”."])("%s is read the same", (text) => {
    expect(readCode(text)).toBe("K7QF2M9XPD4R");
  });

  test.each(["", "K7QF-2M9X", "K7QF-2M9X-PD4R-AAAA", "K7QF-2M9X-PD40", "K7QF-2M9X-PD4é"])("%s isn't a code", (text) => {
    expect(readCode(text)).toBeUndefined();
  });

  test("a new code is read as it was made", () => {
    const code = makeCode();
    expect(readCode(code)).toBe(code.replaceAll("-", ""));
  });
});

test("random numbers have 16 bytes and don't repeat", () => {
  const all = Array.from({ length: 1_000 }, makeNonce);
  for (const nonce of all) expect(nonce).toMatch(/^[0-9a-f]{32}$/);
  expect(new Set(all).size).toBe(all.length);
});

describe("a proof", () => {
  test("is the keyed hash of the contract", async () => {
    const lines = ["archi", "tools", facts.pageNonce, facts.toolsNonce, "47100"].join("\n");
    expect(await prove(facts)).toBe(createHmac("sha256", facts.code).update(lines).digest("hex"));
  });

  test("is accepted for the same facts", async () => {
    expect(await isProof(await prove(facts), facts)).toBe(true);
  });

  test.each<[string, Partial<Facts>]>([
    ["code", { code: "K7QF2M9XPD4S" }],
    ["role", { role: "page" }],
    ["program", { program: "archi-chat" }],
    ["number of the page", { pageNonce: "ab".repeat(16) }],
    ["number of the tools", { toolsNonce: "ab".repeat(16) }],
    ["port", { port: 47_101 }],
  ])("is refused with another %s", async (_name, other) => {
    expect(await isProof(await prove({ ...facts, ...other }), facts)).toBe(false);
  });

  test("is refused when the two numbers are swapped", async () => {
    expect(await isProof(await prove({ ...facts, pageNonce: facts.toolsNonce, toolsNonce: facts.pageNonce }), facts)).toBe(false);
  });

  test.each(["", "zz", "ab", "00".repeat(32), "00".repeat(33)])("is refused when it is %s", async (text) => {
    expect(await isProof(text, facts)).toBe(false);
  });
});

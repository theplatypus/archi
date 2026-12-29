import { expect, test } from "vitest";
import { LIMITS, Rates } from "../../src/relay/limits";

test("the limits are those of the data model", () => {
  expect(LIMITS).toEqual({ requests: 120, atOnce: 4, messages: 240, permissions: 20, pages: 20, wrongCodes: 60 });
});

test("so many a minute, and again in the next one", () => {
  const rates = new Rates(3);
  expect([0, 1, 59_999].map((now) => rates.allows("a", now))).toEqual([true, true, true]);
  expect(rates.allows("a", 59_999)).toBe(false);
  expect(rates.allows("a", 60_000)).toBe(true);
});

test("trying again and again while it is over doesn't make it longer", () => {
  const rates = new Rates(1);
  for (let now = 0; now < 60_000; now += 1_000) expect(rates.allows("a", now)).toBe(now === 0);
  expect(rates.allows("a", 60_000)).toBe(true);
});

test("one visitor doesn't hold back another", () => {
  const rates = new Rates(1);
  expect(rates.allows("a", 0)).toBe(true);
  expect(rates.allows("a", 0)).toBe(false);
  expect(rates.allows("b", 0)).toBe(true);
});

test("looking doesn't count, so that only failures can be counted", () => {
  const rates = new Rates(1);
  for (let index = 0; index < 5; index++) expect(rates.isOver("a", 0)).toBe(false);
  rates.count("a", 0);
  expect(rates.isOver("a", 0)).toBe(true);
  expect(rates.isOver("a", 60_000)).toBe(false);
});

test("visitors are forgotten after their minute, and there are never too many in memory", () => {
  const rates = new Rates(1, 100);
  for (let index = 0; index < 1_000; index++) rates.count(`visitor ${index}`, 0);
  expect(rates.size).toBe(100);
  // The latest are still there.
  expect(rates.isOver("visitor 999", 0)).toBe(true);
  rates.count("another", 60_000);
  expect(rates.size).toBe(1);
});

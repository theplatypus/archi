// Checks of the whole screen: its zones, and that every control can be reached and has a name.
import { type Locator, type Page, expect } from "@playwright/test";

/** Not the hidden field behind the paper clip. */
export const CONTROLS = "button, input:not([hidden]), [role=menuitem]";
const ZONES = { "top bar": ".top-bar", rail: ".rail", "view bar": ".view-bar", scale: ".scale" };

/** Where the zones are that never move. */
export async function zones(page: Page) {
  const places: Record<string, unknown> = {};
  for (const [name, selector] of Object.entries(ZONES)) places[name] = await page.locator(selector).boundingBox();
  return places;
}

const LOOKS = ["words", "place", "fontSize", "fontWeight", "color", "backgroundColor", "borderColor", "borderRadius"] as const;
export type Look = (typeof LOOKS)[number];

/** What a person sees of each element: its words, its place in whole pixels, its letters and its colours. */
export const looksOf = (locator: Locator, only: readonly Look[] = LOOKS) =>
  locator.filter({ visible: true }).evaluateAll((elements, wanted) => {
    const lookOf = (element: Element) => {
      const { x, y, width, height } = element.getBoundingClientRect();
      const { fontSize, fontWeight, color, backgroundColor, borderColor, borderRadius } = getComputedStyle(element);
      const words = element instanceof HTMLInputElement ? `${element.value} ${element.placeholder}` : (element.textContent ?? "");
      return { words: words.trim(), place: [x, y, width, height].map(Math.round), fontSize, fontWeight, color, backgroundColor, borderColor, borderRadius };
    };
    return elements.map((element) => {
      const look = lookOf(element);
      return Object.fromEntries(wanted.map((key) => [key, look[key]]));
    });
  }, only);

/** Controls that are partly outside the window, or under something else. */
export const outOfReach = (page: Page) =>
  page.locator(CONTROLS).evaluateAll((controls) =>
    controls.flatMap((control) => {
      // The whole field, with its frame. Corners are round, so only their inside counts.
      const shown = control.closest(".field") ?? control;
      const { left, top, right, bottom } = shown.getBoundingClientRect();
      const name = control.getAttribute("aria-label") ?? control.textContent;
      if (left < 0 || top < 0 || right > innerWidth || bottom > innerHeight) return [`${name}: outside the window`];
      const parts = [0.08, 0.5, 0.92];
      const places = parts.flatMap((x) => parts.map((y) => document.elementFromPoint(left + (right - left) * x, top + (bottom - top) * y)));
      return places.every((found) => shown.contains(found)) ? [] : [`${name}: covered`];
    }),
  );

/** Fails when a screen reader has no name for a control. An open question or menu hides the rest of the page from it. */
export async function expectNames(page: Page, within = "body") {
  const roles = ["button", "textbox", "slider", "checkbox", "radio", "menuitem"] as const;
  const counts = await Promise.all(roles.map((role) => page.locator(within).getByRole(role, { name: /\S/ }).count()));
  expect(counts.reduce((sum, count) => sum + count, 0)).toBe(await page.locator(within).locator(CONTROLS).count());
}

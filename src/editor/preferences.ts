// What a user prefers in every project, kept in the browser and never in a project. See "User settings" in data-model.md of the 3D view.
import { z } from "zod";

const KEPT = "archi.preferences";

const shape = z.object({
  /** What follows the pointer when the 3D view is turned. */
  turning: z.enum(["home-follows", "viewpoint-follows"]),
});

export type Preferences = Readonly<z.infer<typeof shape>>;

const USUAL: Preferences = { turning: "home-follows" };

/** What can't be read counts as not there. */
export function readPreferences(): Preferences {
  try {
    return shape.safeParse(JSON.parse(localStorage.getItem(KEPT) ?? "")).data ?? USUAL;
  } catch {
    return USUAL;
  }
}

/** When the browser refuses, they hold until the page is closed. */
export function keepPreferences(preferences: Preferences): void {
  try {
    localStorage.setItem(KEPT, JSON.stringify(preferences));
  } catch {
    // Nothing else depends on it.
  }
}

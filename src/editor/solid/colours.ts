// Every colour of the 3D view, and nowhere else, because users will be able to choose them in a later feature. See contracts/shapes.md.

/** Written as in CSS. */
export type Colour = `#${string}`;

export const COLOURS = {
  /** Behind everything. */
  sky: "#e5eaf0",
  /** The lines of the ground, which fade into the sky. */
  ground: "#f3f6f9",

  wall: "#ffffff",
  /** The top and the foot of a wall, as dark as on the plan. */
  cut: "#26324a",
  edge: "#8b97ab",
  floor: "#f3ece0",
  /** The side of a step. */
  riser: "#e0d5c1",
  ceiling: "#eef2f6",
  slab: "#d3dae4",
  /** Walls and furniture of the floors below, and furniture without a shape of its own. */
  plain: "#dfe6ee",

  frame: "#f8fafc",
  glass: "#9fc4d8",
  leaf: "#dcc7a6",
  handle: "#56637a",

  /** Of furniture, besides `plain`. */
  pale: "#f8fafc",
  wood: "#dcc7a6",
  soft: "#a9bdd0",
  cloth: "#eef2f6",
  dark: "#56637a",
  metal: "#b6c0cd",
  /** Mirrors and the bottom of basins too. */
  water: "#9fc4d8",

  chosen: { fill: "#ffd9cb", ink: "#c8401a" },
  /** Covers an opening, or is too tall. */
  marked: { fill: "#ffe08a", ink: "#a86a00" },
} as const satisfies Record<string, Colour | { readonly fill: Colour; readonly ink: Colour }>;

/** What is selected or marked has colours of its own. */
export type Tone = "usual" | "chosen" | "marked";

const inkOf = { usual: COLOURS.edge, chosen: COLOURS.chosen.ink, marked: COLOURS.marked.ink };

/** The colour of something in this tone, which is this one as usual, and that of its edges. */
export const inTone = (tone: Tone, usual: Colour): { readonly fill: Colour; readonly ink: Colour } => ({ fill: tone === "usual" ? usual : COLOURS[tone].fill, ink: inkOf[tone] });

const known = new Map<Colour, readonly [number, number, number]>();

/** Red, green and blue, from 0 to 1. */
export function partsOfColour(colour: Colour): readonly [number, number, number] {
  let parts = known.get(colour);
  if (!parts) {
    const part = (at: number) => Number.parseInt(colour.slice(at, at + 2), 16) / 255;
    known.set(colour, (parts = [part(1), part(3), part(5)]));
  }
  return parts;
}

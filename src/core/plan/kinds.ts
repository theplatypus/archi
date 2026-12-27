// The furniture that comes with Archi, in millimetres. See "Pieces by Room" in spec.md of furniture.

/** Width and depth. */
export type PieceSize = readonly [width: number, depth: number];

export interface PieceKindInfo {
  readonly name: string;
  /** Usual sizes. Any other one is possible. */
  readonly sizes: readonly PieceSize[];
  /** The size of a new piece, unless another one is asked for. */
  readonly first: PieceSize;
  readonly height: number;
  readonly aboveFloor: number;
}

const withDepth = (depth: number, ...widths: number[]): PieceSize[] => widths.map((width) => [width, depth]);

const kind = (name: string, sizes: readonly PieceSize[], first: PieceSize, height: number, aboveFloor = 0): PieceKindInfo => ({ name, sizes, first, height, aboveFloor });

export const PIECE_KINDS = {
  "base-cabinet": kind("Base cabinet", withDepth(600, 300, 400, 450, 500, 600, 800, 900, 1_000, 1_200), [600, 600], 900),
  "drawer-unit": kind("Drawer unit", withDepth(600, 400, 600, 800, 900, 1_000, 1_200), [600, 600], 900),
  "sink-unit": kind("Sink unit", withDepth(600, 600, 800, 1_000, 1_200), [800, 600], 900),
  "wall-cabinet": kind("Wall cabinet", withDepth(350, 300, 400, 450, 500, 600, 800, 900, 1_000, 1_200), [600, 350], 700, 1_450),
  "tall-cabinet": kind("Tall cabinet", withDepth(600, 300, 400, 450, 600), [600, 600], 2_150),
  cooker: kind("Cooker", withDepth(600, 500, 600, 900), [600, 600], 900),
  "extractor-hood": kind("Extractor hood", withDepth(500, 600, 900, 1_200), [600, 500], 600, 1_550),
  dishwasher: kind("Dishwasher", withDepth(600, 450, 600), [600, 600], 850),
  fridge: kind("Fridge", withDepth(650, 550, 600, 700, 900), [600, 650], 1_850),
  "kitchen-island": kind("Kitchen island", withDepth(900, 1_200, 1_500, 1_800, 2_000, 2_400), [1_800, 900], 900),
  "washing-machine": kind("Washing machine", withDepth(600, 600), [600, 600], 850),
  sofa: kind("Sofa", withDepth(900, 1_400, 1_600, 1_800, 2_000, 2_200, 2_400), [2_000, 900], 850),
  armchair: kind("Armchair", withDepth(850, 700, 800, 900, 1_000), [800, 850], 850),
  "coffee-table": kind("Coffee table", [[600, 600], [900, 500], [1_100, 600], [1_200, 700]], [1_100, 600], 400),
  "tv-unit": kind("TV unit", withDepth(400, 1_200, 1_400, 1_600, 1_800, 2_000), [1_600, 400], 500),
  bookcase: kind("Bookcase", withDepth(300, 400, 600, 800, 1_000, 1_200), [800, 300], 2_000),
  sideboard: kind("Sideboard", withDepth(450, 1_200, 1_600, 1_800, 2_000), [1_600, 450], 800),
  table: kind("Table", [[800, 800], [1_200, 800], [1_400, 900], [1_600, 900], [1_800, 900], [2_000, 1_000], [2_400, 1_000]], [1_600, 900], 750),
  chair: kind("Chair", withDepth(500, 450), [450, 500], 900),
  bench: kind("Bench", withDepth(350, 1_000, 1_200, 1_400, 1_600), [1_200, 350], 450),
  "double-bed": kind("Double bed", [[1_400, 1_900], [1_400, 2_000], [1_600, 2_000], [1_800, 2_000], [2_000, 2_000]], [1_600, 2_000], 500),
  "single-bed": kind("Single bed", [[800, 2_000], [900, 1_900], [900, 2_000], [1_200, 2_000]], [900, 2_000], 500),
  cot: kind("Cot", withDepth(1_200, 600), [600, 1_200], 900),
  "bedside-table": kind("Bedside table", withDepth(400, 400, 450, 500, 600), [450, 400], 500),
  wardrobe: kind("Wardrobe", withDepth(600, 800, 1_000, 1_200, 1_500, 2_000, 2_500), [1_500, 600], 2_000),
  "chest-of-drawers": kind("Chest of drawers", withDepth(500, 600, 800, 1_000, 1_200, 1_600), [1_000, 500], 900),
  desk: kind("Desk", withDepth(700, 1_000, 1_200, 1_400, 1_600, 1_800), [1_400, 700], 750),
  washbasin: kind("Washbasin", withDepth(500, 400, 500, 600), [600, 500], 850),
  "vanity-unit": kind("Vanity unit", withDepth(500, 600, 800, 1_000, 1_200, 1_400), [800, 500], 850),
  "mirror-cabinet": kind("Mirror cabinet", withDepth(150, 600, 800, 1_000, 1_200), [800, 150], 700, 1_200),
  bath: kind("Bath", [[1_500, 700], [1_600, 700], [1_700, 700], [1_700, 750], [1_800, 800]], [1_700, 750], 600),
  shower: kind("Shower", [[800, 800], [900, 900], [1_000, 800], [1_200, 800], [1_200, 900], [1_400, 900], [1_600, 900]], [900, 900], 2_000),
  toilet: kind("Toilet", withDepth(700, 400), [400, 700], 800),
  "bathroom-tall-cabinet": kind("Bathroom tall cabinet", withDepth(350, 300, 400), [400, 350], 1_700),
  "tumble-dryer": kind("Tumble dryer", withDepth(600, 600), [600, 600], 850),
  "office-chair": kind("Office chair", withDepth(600, 600), [600, 600], 1_000),
  "filing-cabinet": kind("Filing cabinet", withDepth(600, 400), [400, 600], 700),
  "shoe-cabinet": kind("Shoe cabinet", withDepth(300, 600, 800, 1_000), [800, 300], 1_000),
  other: kind("Other", withDepth(500, 1_000), [1_000, 500], 900),
} as const satisfies Record<string, PieceKindInfo>;

export type PieceKind = keyof typeof PIECE_KINDS;

export const pieceKinds = Object.keys(PIECE_KINDS) as PieceKind[];

/** The types of room only sort the list. A piece that is usual in several rooms is in each of them. */
export const FURNITURE_BY_ROOM: readonly { readonly room: string; readonly kinds: readonly PieceKind[] }[] = [
  { room: "Kitchen", kinds: ["base-cabinet", "drawer-unit", "sink-unit", "wall-cabinet", "tall-cabinet", "cooker", "extractor-hood", "dishwasher", "fridge", "kitchen-island", "washing-machine"] },
  { room: "Living room", kinds: ["sofa", "armchair", "coffee-table", "tv-unit", "bookcase", "sideboard"] },
  { room: "Dining room", kinds: ["table", "chair", "bench", "sideboard"] },
  { room: "Bedroom", kinds: ["double-bed", "single-bed", "cot", "bedside-table", "wardrobe", "chest-of-drawers", "desk"] },
  { room: "Bathroom", kinds: ["washbasin", "vanity-unit", "mirror-cabinet", "bath", "shower", "toilet", "bathroom-tall-cabinet", "washing-machine", "tumble-dryer"] },
  { room: "Office", kinds: ["desk", "office-chair", "bookcase", "filing-cabinet"] },
  { room: "Entrance and laundry", kinds: ["shoe-cabinet", "bench", "wardrobe", "washing-machine", "tumble-dryer"] },
  { room: "Other", kinds: ["other"] },
];

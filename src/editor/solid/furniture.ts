// A simple shape for each kind of furniture, as in the approved mockup. Each fills its width, depth and height exactly, with its back where that of
// the sign on the plan is. See "Furniture" in contracts/shapes.md of the 3D view.
import { type Piece, type PieceKind, type Point, add, directionsOf, scale } from "../../core";
import { COLOURS, type Colour, type Tone, inTone } from "./colours";
import type { Place, Shaper } from "./shapes";

const { plain: BODY, pale: PALE, wood: WOOD, soft: SOFT, cloth: CLOTH, dark: DARK, metal: METAL, water: WATER } = COLOURS;

type Span = readonly [from: number, to: number];

/** Nothing thinner than this is drawn, in millimetres. */
const THINNEST = 1;
/** How far doors and drawers stand out of what they close, and their handles. */
const DOOR = 30;
const HANDLE = 10;
const ROUND = { block: 20, disc: 24 };

/** Draws in millimetres from the middle of the piece: across to the right, back to front, and up from its lower side. */
class Maker {
  readonly right: number;
  readonly front: number;
  readonly width: number;
  readonly depth: number;
  readonly high: number;
  readonly #into: Shaper;
  readonly #middle: Point;
  readonly #low: number;
  readonly #directions: { readonly across: Point; readonly front: Point };
  readonly #tone: Tone;

  constructor(into: Shaper, piece: Piece, stands: number, tone: Tone) {
    this.width = piece.width;
    this.depth = piece.depth;
    this.high = piece.height;
    this.right = piece.width / 2;
    this.front = piece.depth / 2;
    this.#into = into;
    this.#middle = piece;
    this.#low = stands + piece.aboveFloor;
    this.#directions = directionsOf(piece);
    this.#tone = tone;
  }

  #on(x: number, z: number): Point {
    return add(this.#middle, add(scale(this.#directions.across, x), scale(this.#directions.front, z)));
  }

  #look(colour: Colour) {
    return inTone(this.#tone, colour);
  }

  /** What would reach out of the piece ends at its side. */
  box([x0, x1]: Span, [z0, z1]: Span, [y0, y1]: Span, colour: Colour, isGlass = false): void {
    const { right, front, high } = this;
    const [left, rightmost] = [Math.max(-right, x0), Math.min(right, x1)];
    const [back, foremost] = [Math.max(-front, z0), Math.min(front, z1)];
    const [low, top] = [Math.max(0, y0), Math.min(high, y1)];
    if (Math.min(rightmost - left, foremost - back, top - low) < THINNEST) return;
    const outline = [this.#on(left, back), this.#on(rightmost, back), this.#on(rightmost, foremost), this.#on(left, foremost)];
    const { fill, ink } = this.#look(colour);
    if (isGlass) this.#into.block(outline, this.#low + low, this.#low + top, colour, { isGlass, lines: "none" });
    else this.#into.block(outline, this.#low + low, this.#low + top, fill, { ink });
  }

  /** From side to side and from back to front. */
  layer(up: Span, colour: Colour): void {
    this.box(this.across, this.along, up, colour);
  }

  get across(): Span {
    return [-this.right, this.right];
  }

  get along(): Span {
    return [-this.front, this.front];
  }

  /** An upright cylinder. */
  round(x: number, z: number, [rx, rz]: readonly [number, number], [y0, y1]: Span, colour: Colour): void {
    const { fill, ink } = this.#look(colour);
    const outline = Array.from({ length: ROUND.block }, (_, i) => {
      const turn = (i * 2 * Math.PI) / ROUND.block;
      return this.#on(x + rx * Math.cos(turn), z + rz * Math.sin(turn));
    });
    this.#into.block(outline, this.#low + y0, this.#low + y1, fill, { ink, lines: "level" });
  }

  /** An upright circle that looks to the front. */
  disc(x: number, y: number, radius: number, z: number, colour: Colour): void {
    const { fill, ink } = this.#look(colour);
    const corners = Array.from({ length: ROUND.disc }, (_, i): Place => {
      const turn = (i * 2 * Math.PI) / ROUND.disc;
      const { x: px, y: py } = this.#on(x + radius * Math.cos(turn), z);
      return [px, this.#low + y + radius * Math.sin(turn), py];
    });
    this.#into.face(corners, fill);
    this.#into.around(corners, ink);
  }

  legs(top: number, wide = 40, colour: Colour = WOOD): void {
    const { right, front } = this;
    for (const x of [-right, right - wide]) for (const z of [-front, front - wide]) this.box([x, x + wide], [z, z + wide], [0, top], colour);
  }

  /** Doors or drawers on the front, in rows from the top with these heights beside each other. */
  fronts(columns: number, rows: readonly number[], [low, high]: Span, colour: Colour, handle: "bar" | "side" | "none" = "bar"): void {
    const { right, front, width } = this;
    const all = rows.reduce((sum, row) => sum + row, 0);
    const reaches = handle === "none" ? front : front - HANDLE;
    let top = high;
    for (const row of rows) {
      const tall = ((high - low) * row) / all;
      const bottom = top - tall;
      for (let i = 0; i < columns; i++) {
        const [from, to] = [-right + (width * i) / columns + 8, -right + (width * (i + 1)) / columns - 8];
        this.box([from, to], [front - DOOR, reaches], [bottom + 8, top - 8], colour);
        const middle = (from + to) / 2;
        const half = Math.min(80, (to - from) / 4);
        if (handle === "bar") this.box([middle - half, middle + half], [reaches, front], [top - Math.min(60, tall * 0.5), top - Math.min(45, tall * 0.3)], DARK);
        if (handle === "side") {
          const x = columns === 1 || i % 2 === 1 ? from + 30 : to - 45;
          const long = Math.min(90, tall / 4);
          this.box([x, x + 15], [reaches, front], [bottom + tall / 2 - long, bottom + tall / 2 + long], DARK);
        }
      }
      top = bottom;
    }
  }

  /** How many parts of about this size there are beside each other. */
  many(size: number, least = 1): number {
    return Math.max(least, Math.round(this.width / size));
  }

  /** Under what stands on the floor of a kitchen. */
  plinth(): void {
    this.box([-this.right + 10, this.right - 10], [-this.front, this.front - 60], [0, 80], DARK);
  }

  cabinet(): void {
    const { front, high } = this;
    this.plinth();
    this.box(this.across, [-front, front - DOOR], [80, high - 30], PALE);
    this.layer([high - 30, high], WOOD);
  }

  /** What holds water: edges all around, and its bottom further down. */
  rim(wide: number, back: number, [low, bottom]: Span, colour: Colour, inside: Colour): void {
    const { right, front, high } = this;
    const up: Span = [low, high];
    const between: Span = [-front + back, front - wide];
    this.box(this.across, [-front, -front + back], up, colour);
    this.box(this.across, [front - wide, front], up, colour);
    this.box([-right, -right + wide], between, up, colour);
    this.box([right - wide, right], between, up, colour);
    this.box([-right + wide, right - wide], between, [low, bottom], inside);
  }
}

type Make = (maker: Maker) => void;

const upholstered = (seats: (maker: Maker) => number): Make => (m) => {
  const { right, front, width, depth, high } = m;
  const [arm, back] = [Math.min(180, width / 6), depth * 0.24];
  const seat: Span = [high * 0.3, high * 0.5];
  const before: Span = [-front + back, front];
  m.layer([60, high * 0.3], SOFT);
  m.box(m.across, [-front, -front + back], [high * 0.3, high], SOFT);
  m.box([-right, -right + arm], before, [high * 0.3, high * 0.7], SOFT);
  m.box([right - arm, right], before, [high * 0.3, high * 0.7], SOFT);
  const count = seats(m);
  const wide = (width - 2 * arm) / count;
  for (let i = 0; i < count; i++) m.box([-right + arm + i * wide + 5, -right + arm + (i + 1) * wide - 5], [-front + back, front - 10], seat, CLOTH);
  for (const x of [-right + 40, right - 90]) for (const z of [-front + 40, front - 90]) m.box([x, x + 50], [z, z + 50], [0, 60], DARK);
};

const bed = (sleepers: number): Make => (m) => {
  const { right, front, width, high } = m;
  m.box(m.across, [-front, -front + 50], [0, high], WOOD);
  m.box(m.across, [-front + 50, front], [high * 0.16, high * 0.5], WOOD);
  for (const x of [-right, right - 60]) m.box([x, x + 60], [front - 60, front], [0, high * 0.16], WOOD);
  m.box([-right + 20, right - 20], [-front + 50, front - 20], [high * 0.5, high * 0.84], CLOTH);
  m.box([-right + 10, right - 10], [-front + 620, front - 10], [high * 0.5, high * 0.9], SOFT);
  const own = width / sleepers;
  for (let i = 0; i < sleepers; i++) m.box([-right + i * own + 70, -right + (i + 1) * own - 70], [-front + 100, -front + 500], [high * 0.84, high * 0.98], PALE);
};

const drum = (door: Colour): Make => (m) => {
  const { right, front, width, high } = m;
  m.box(m.across, [-front, front - HANDLE], [0, high], PALE);
  m.box([-right + 20, right - 20], [front - HANDLE, front - 5], [high - Math.min(140, high * 0.2), high - 20], BODY);
  const size = Math.min(width, high);
  m.disc(0, high * 0.42, size * 0.3, front - 5, BODY);
  m.disc(0, high * 0.42, size * 0.21, front, door);
};

/** How full each shelf is, and the colours of the books, so that it always looks the same. */
const FULL = [0.7, 0.45, 0.9, 0.6, 0.8];
const BOOKS = [SOFT, BODY, DARK, CLOTH];
const BOOK = { wide: 46, every: 50, tall: 200 };

const bookcase: Make = (m) => {
  const { right, front, width, high } = m;
  const [board, count] = [25, Math.max(2, Math.round(high / 360))];
  m.box(m.across, [-front, -front + 15], [0, high], WOOD);
  const before: Span = [-front + 15, front];
  m.box([-right, -right + board], before, [0, high], WOOD);
  m.box([right - board, right], before, [0, high], WOOD);
  for (let i = 0; i <= count; i++) {
    const at = (i * (high - board)) / count;
    m.box([-right + board, right - board], before, [at, at + board], WOOD);
    if (i === count) continue;
    const places = Math.floor((width - 2 * board - 10) / BOOK.every);
    for (let k = 0; k < Math.floor(places * (FULL[i % FULL.length] ?? 1)); k++) {
      const x = -right + board + 5 + k * BOOK.every;
      const tall = Math.min((high / count) * 0.75, BOOK.tall + ((k * 7) % 9) * 10);
      m.box([x, x + BOOK.wide], [-front + 30, front - 40], [at + board, at + board + tall], BOOKS[(k + i) % BOOKS.length] ?? SOFT);
    }
  }
};

const cot: Make = (m) => {
  const { right, front, high } = m;
  m.legs(high);
  m.box([-right + 20, right - 20], [-front + 20, front - 20], [high * 0.3, high * 0.45], CLOTH);
  m.box([-right + 70, right - 70], [-front + 60, -front + 260], [high * 0.45, high * 0.5], PALE);
  const [bars, rail]: [Span, Span] = [[high * 0.25, high - 40], [high - 40, high - 10]];
  for (const x of [-right + 10, right - 30]) {
    m.box([x, x + 20], [-front + 40, front - 40], rail, WOOD);
    for (let z = -front + 110; z < front - 60; z += 90) m.box([x, x + 20], [z, z + 20], bars, WOOD);
  }
  for (const z of [-front + 10, front - 30]) {
    m.box([-right + 40, right - 40], [z, z + 20], rail, WOOD);
    for (let x = -right + 110; x < right - 60; x += 90) m.box([x, x + 20], [z, z + 20], bars, WOOD);
  }
};

const shower: Make = (m) => {
  const { right, front, high } = m;
  m.layer([0, 60], PALE);
  m.box([-right + 60, right - 60], [-front + 60, front - 60], [60, 66], BODY);
  m.box([-20, 20], [-front, -front + 30], [high * 0.45, high], METAL);
  m.round(0, -front + 160, [100, 100], [high - 40, high - 20], METAL);
  m.box([-15, 15], [-front + 30, -front + 160], [high - 20, high], METAL);
  // Open on the right of the front.
  m.box([-right, right * 0.25], [front - 10, front], [60, high], WATER, true);
  m.box([right - 10, right], [-front, front], [60, high], WATER, true);
};

const officeChair: Make = (m) => {
  const { right, front, high } = m;
  m.box(m.across, [-30, 30], [30, 80], DARK);
  m.box([-30, 30], m.along, [30, 80], DARK);
  for (const x of [-right, right - 50]) m.box([x, x + 50], [-25, 25], [0, 30], DARK);
  for (const z of [-front, front - 50]) m.box([-25, 25], [z, z + 50], [0, 30], DARK);
  m.round(0, 0, [30, 30], [80, high * 0.44], METAL);
  m.box([-right * 0.8, right * 0.8], [-front * 0.7, front * 0.85], [high * 0.44, high * 0.52], SOFT);
  m.box([-20, 20], [-front * 0.85, -front * 0.7], [high * 0.44, high * 0.6], METAL);
  m.box([-right * 0.7, right * 0.7], [-front * 0.85, -front * 0.6], [high * 0.58, high], SOFT);
  for (const x of [-right, right - 50]) m.box([x, x + 50], [-front * 0.4, front * 0.5], [high * 0.64, high * 0.67], DARK);
};

const other: Make = (m) => m.layer([0, m.high], BODY);

/** One for each kind, so that a new kind can't be forgotten, with the smallest width, depth and height in which its details fit. Smaller ones are plain boxes. */
const SHAPES: Readonly<Record<PieceKind, { readonly least: readonly [number, number, number]; readonly make: Make }>> = {
  "base-cabinet": { least: [200, 200, 300], make: (m) => { m.cabinet(); m.fronts(m.many(500), [1], [90, m.high - 40], PALE, "side"); } },
  "drawer-unit": { least: [200, 200, 300], make: (m) => { m.cabinet(); m.fronts(1, [1, 1.4, 1.6], [90, m.high - 40], PALE); } },
  "sink-unit": {
    least: [450, 400, 500],
    make: (m) => {
      const { right, front, high } = m;
      m.plinth();
      m.box(m.across, [-front, front - DOOR], [80, high - 180], PALE);
      m.fronts(m.many(450), [1], [90, high - 190], PALE, "side");
      m.rim(60, 120, [high - 180, high - 170], WOOD, METAL);
      // The draining board beside the bowl.
      m.box([0, right - 60], [-front + 120, front - 60], [high - 170, high - 10], METAL);
    },
  },
  "wall-cabinet": { least: [200, 100, 200], make: (m) => { m.box(m.across, [-m.front, m.front - DOOR], [0, m.high], PALE); m.fronts(m.many(500), [1], [0, m.high], PALE, "side"); } },
  "tall-cabinet": { least: [200, 200, 500], make: (m) => { m.plinth(); m.box(m.across, [-m.front, m.front - DOOR], [80, m.high], PALE); m.fronts(1, [1, 1.6], [90, m.high], PALE, "side"); } },
  cooker: {
    least: [300, 300, 400],
    make: (m) => {
      const { right, front, width, depth, high } = m;
      m.box(m.across, [-front, front - DOOR], [0, high - 10], PALE);
      m.box([-right + 10, right - 10], [front - DOOR, front - HANDLE], [high - 120, high - 20], DARK);
      m.box([-right + 30, right - 30], [front - DOOR, front - HANDLE], [high * 0.2, high - 150], DARK);
      m.box([-right + 80, right - 80], [front - HANDLE, front], [high - 200, high - 180], METAL);
      const size = Math.min(width, depth);
      for (const [x, z, r] of [[-0.24, -0.22, 0.15], [0.24, -0.22, 0.12], [-0.24, 0.2, 0.12], [0.24, 0.2, 0.15]] as const) m.round(x * width, z * depth, [r * size, r * size], [high - 10, high], DARK);
    },
  },
  "extractor-hood": { least: [200, 200, 200], make: (m) => { m.layer([0, 90], METAL); m.box([-m.right * 0.4, m.right * 0.4], [-m.front, 0], [90, m.high], METAL); } },
  dishwasher: {
    least: [300, 200, 400],
    make: (m) => {
      const { right, front, high } = m;
      const inside: Span = [-right + 10, right - 10];
      m.box(m.across, [-front, front - DOOR], [0, high], PALE);
      m.box(inside, [front - DOOR, front - HANDLE], [high - 120, high - 10], DARK);
      m.box(inside, [front - DOOR, front - HANDLE], [80, high - 130], PALE);
      m.box([-right + 100, right - 100], [front - HANDLE, front], [high - 200, high - 180], METAL);
    },
  },
  fridge: { least: [200, 200, 300], make: (m) => { m.box(m.across, [-m.front, m.front - DOOR], [0, m.high], BODY); m.fronts(1, [1.7, 1], [30, m.high], BODY, "side"); } },
  "kitchen-island": {
    least: [400, 400, 300],
    make: (m) => {
      const { right, front, high } = m;
      m.box([-right + 40, right - 40], [-front + 140, front - 60], [0, 80], DARK);
      m.box([-right + 20, right - 20], [-front + 140, front - DOOR], [80, high - 40], PALE);
      m.fronts(m.many(600), [1], [90, high - 50], PALE, "side");
      m.layer([high - 40, high], WOOD);
    },
  },
  "washing-machine": { least: [200, 100, 300], make: drum(DARK) },
  "tumble-dryer": { least: [200, 100, 300], make: drum(WATER) },
  sofa: { least: [500, 400, 350], make: upholstered((m) => m.many(750)) },
  armchair: { least: [400, 400, 350], make: upholstered(() => 1) },
  "coffee-table": { least: [200, 200, 150], make: (m) => { m.legs(m.high - 40); m.layer([m.high - 40, m.high], WOOD); m.box([-m.right + 40, m.right - 40], [-m.front + 40, m.front - 40], [m.high * 0.3, m.high * 0.3 + 20], WOOD); } },
  "tv-unit": { least: [400, 200, 200], make: (m) => { m.legs(60, 40, DARK); m.box(m.across, [-m.front, m.front - DOOR], [60, m.high], WOOD); m.fronts(m.many(550, 2), [1], [70, m.high], PALE, "none"); } },
  bookcase: { least: [200, 120, 300], make: bookcase },
  sideboard: { least: [300, 200, 350], make: (m) => { m.legs(140, 40, DARK); m.box(m.across, [-m.front, m.front - DOOR], [140, m.high], WOOD); m.fronts(m.many(550), [1], [150, m.high - 10], WOOD, "side"); } },
  table: { least: [200, 200, 200], make: (m) => { m.legs(m.high - 40, 60); m.layer([m.high - 40, m.high], WOOD); } },
  chair: {
    least: [200, 200, 400],
    make: (m) => {
      const { right, front, high } = m;
      const [seat, post] = [high * 0.5, 35];
      m.legs(seat - 30, post);
      m.layer([seat - 30, seat], WOOD);
      for (const x of [-right, right - post]) m.box([x, x + post], [-front, -front + post], [seat, high], WOOD);
      m.box([-right + post, right - post], [-front + 5, -front + 30], [high * 0.72, high], WOOD);
    },
  },
  bench: {
    least: [300, 150, 150],
    make: (m) => {
      const { right, front, high } = m;
      for (const x of [-right + 60, right - 100]) m.box([x, x + 40], [-front + 20, front - 20], [0, high - 40], WOOD);
      m.layer([high - 40, high], WOOD);
    },
  },
  "double-bed": { least: [800, 1_000, 250], make: bed(2) },
  "single-bed": { least: [400, 1_000, 250], make: bed(1) },
  cot: { least: [350, 500, 400], make: cot },
  "bedside-table": { least: [200, 200, 250], make: (m) => { m.legs(80, 30, DARK); m.box(m.across, [-m.front, m.front - DOOR], [80, m.high], WOOD); m.fronts(1, [1, 1], [90, m.high - 10], PALE); } },
  wardrobe: { least: [200, 200, 500], make: (m) => { m.box(m.across, [-m.front, m.front - DOOR], [0, m.high], WOOD); m.fronts(m.many(500), [1], [40, m.high - 10], PALE, "side"); } },
  "chest-of-drawers": {
    least: [250, 200, 400],
    make: (m) => {
      m.box(m.across, [-m.front, m.front - DOOR], [0, m.high - 20], WOOD);
      m.layer([m.high - 20, m.high], WOOD);
      m.fronts(m.width > 900 ? 2 : 1, [1, 1, 1.2, 1.2], [40, m.high - 30], PALE);
    },
  },
  desk: {
    least: [600, 300, 350],
    make: (m) => {
      const { right, front, high } = m;
      m.layer([high - 30, high], WOOD);
      m.box([-right, -right + 30], [-front + 20, front - 20], [0, high - 30], WOOD);
      m.box([right - 380, right], [-front + 20, front - 50], [0, high - 30], PALE);
      const tall = (high - 100) / 3;
      for (let i = 0; i < 3; i++) m.box([right - 370, right - 10], [front - 50, front - 35], [60 + i * tall, 40 + (i + 1) * tall], WOOD);
    },
  },
  washbasin: { least: [250, 250, 400], make: (m) => { m.round(0, -m.front + m.depth * 0.35, [m.width * 0.14, m.depth * 0.2], [0, m.high - 160], PALE); m.rim(40, 100, [m.high - 160, m.high - 130], PALE, WATER); } },
  "vanity-unit": {
    least: [300, 250, 450],
    make: (m) => {
      const { front, high } = m;
      m.legs(140, 40, DARK);
      m.box(m.across, [-front, front - DOOR], [140, high - 140], WOOD);
      m.fronts(m.width > 900 ? 2 : 1, [1, 1], [150, high - 150], WOOD);
      m.rim(50, 120, [high - 140, high - 110], PALE, WATER);
    },
  },
  "mirror-cabinet": {
    least: [150, 50, 150],
    make: (m) => {
      const { right, front, width, high } = m;
      m.box(m.across, [-front, front - HANDLE], [0, high], PALE);
      const count = m.many(450);
      for (let i = 0; i < count; i++) m.box([-right + (width * i) / count + 10, -right + (width * (i + 1)) / count - 10], [front - HANDLE, front], [10, high - 10], WATER);
    },
  },
  bath: { least: [300, 300, 250], make: (m) => { m.layer([0, 140], PALE); m.rim(70, 70, [140, m.high * 0.6], PALE, WATER); } },
  shower: { least: [400, 400, 800], make: shower },
  toilet: {
    least: [200, 300, 300],
    make: (m) => {
      const { right, front, depth, high } = m;
      m.box(m.across, [-front, -front + depth * 0.26], [high * 0.42, high], PALE);
      m.box([-right * 0.5, right * 0.5], [-front, front * 0.3], [0, high * 0.38], PALE);
      m.round(0, depth * 0.13, [right * 0.95, depth * 0.37], [high * 0.38, high * 0.52], PALE);
      m.round(0, depth * 0.15, [right * 0.6, depth * 0.25], [high * 0.52, high * 0.53], WATER);
    },
  },
  "bathroom-tall-cabinet": { least: [200, 100, 400], make: (m) => { m.box(m.across, [-m.front, m.front - DOOR], [0, m.high], PALE); m.fronts(1, [1, 1.3], [20, m.high], PALE, "side"); } },
  "office-chair": { least: [300, 300, 450], make: officeChair },
  "filing-cabinet": { least: [200, 200, 250], make: (m) => { m.box(m.across, [-m.front, m.front - DOOR], [0, m.high], METAL); m.fronts(1, [1, 1], [20, m.high - 10], METAL); } },
  "shoe-cabinet": { least: [250, 100, 300], make: (m) => { m.box(m.across, [-m.front, m.front - DOOR], [0, m.high], WOOD); m.fronts(m.many(700), [1, 1], [50, m.high - 30], PALE); } },
  other: { least: [0, 0, 0], make: other },
};

/** A piece whose lower side is this high when it stands on what is under it. */
export function buildPiece(into: Shaper, piece: Piece, stands: number, tone: Tone): void {
  const { least: [width, depth, height], make } = SHAPES[piece.kind];
  const maker = new Maker(into, piece, stands, tone);
  const fits = piece.width >= width && piece.depth >= depth && piece.height >= height;
  (fits ? make : other)(maker);
}

/** On a floor below the shown one, where details are of no use. */
export const buildPlainPiece = (into: Shaper, piece: Piece, stands: number): void => other(new Maker(into, piece, stands, "usual"));

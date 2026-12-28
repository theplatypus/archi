// The usual sign of each kind of furniture on a floor plan, as in the approved mockup. Drawn in millimetres around the middle of
// the piece, for any size, with its back towards the top.
import { PIECE_KINDS, type PieceKind } from "../../core";

/** What a sign draws with. The corners of the piece are at (±right, ±front). */
class Pen {
  readonly right: number;
  readonly front: number;

  constructor(
    readonly width: number,
    readonly depth: number,
  ) {
    this.right = width / 2;
    this.front = depth / 2;
  }

  rect(x: number, y: number, width: number, height: number, round = 0): string {
    const [w, h] = [Math.max(10, width), Math.max(10, height)];
    const r = Math.min(round, w / 2, h / 2);
    const turn = (dx: number, dy: number) => (r > 0 ? `a${r} ${r} 0 0 1 ${dx} ${dy}` : "");
    return `M${x + r} ${y}h${w - 2 * r}${turn(r, r)}v${h - 2 * r}${turn(-r, r)}h${2 * r - w}${turn(-r, -r)}v${2 * r - h}${turn(r, -r)}z`;
  }

  oval(x: number, y: number, across: number, down = across): string {
    return `M${x - across} ${y}a${across} ${down} 0 1 0 ${2 * across} 0a${across} ${down} 0 1 0 ${-2 * across} 0z`;
  }

  /** From side to side, at a distance from the front, or from the back when it is negative. */
  level(away: number): string {
    return `M${-this.right} ${away < 0 ? -this.front - away : this.front - away}h${this.width}`;
  }

  /** Lines that cut it into equal parts, from `from` to `to`. */
  parts(count: number, from = -this.front, to = this.front): string {
    return list(count - 1, (i) => `M${-this.right + (this.width * (i + 1)) / count} ${from}V${to}`);
  }

  /** From corner to corner. */
  cross(): string {
    return `${this.diagonal()}M${-this.right} ${this.front}L${this.right} ${-this.front}`;
  }

  diagonal(): string {
    return `M${-this.right} ${-this.front}L${this.right} ${this.front}`;
  }
}

const list = (count: number, draw: (i: number) => string): string => Array.from({ length: Math.max(0, count) }, (_, i) => draw(i)).join("");

/** The edge of a door or of drawers, along the front. */
const DOOR = 50;
const DRAWER = 100;

const cabinet = (pen: Pen) => pen.level(DOOR);
const drawers = (pen: Pen) => pen.level(DOOR) + pen.level(DRAWER);
const crossed = (pen: Pen) => pen.cross();

function seats(pen: Pen): string {
  const [arm, back] = [150, 200];
  const count = Math.max(1, Math.round((pen.width - 2 * arm) / 750));
  const seat = (pen.width - 2 * arm) / count;
  return (
    pen.rect(-pen.right, -pen.front, pen.width, back, 60) +
    pen.rect(-pen.right, -pen.front, arm, pen.depth, 60) +
    pen.rect(pen.right - arm, -pen.front, arm, pen.depth, 60) +
    list(count, (i) => pen.rect(-pen.right + arm + i * seat, -pen.front + back, seat, pen.depth - back - 40, 50))
  );
}

const bed = (sleepers: number) => (pen: Pen) => {
  const own = pen.width / sleepers;
  const pillow = Math.min(400, pen.depth * 0.2);
  return list(sleepers, (i) => pen.rect(-pen.right + own * (i + 0.12), -pen.front + 100, own * 0.76, pillow, 60)) + pen.level(-pen.depth * 0.32) + pen.level(-pen.depth * 0.42);
};

function sink(pen: Pen): string {
  const bowl = Math.min(pen.width - 160, 500);
  const [left, middle] = [-pen.right + 80, -pen.right + 80 + bowl / 2];
  return `${cabinet(pen) + pen.rect(left, -pen.front + 140, bowl, pen.depth - 280, 60) + pen.oval(middle, 20, 30)}M${middle} ${-pen.front + 50}v160`;
}

const basin = (pen: Pen, across: number, down: number, y: number) => `${pen.oval(0, y, across, down) + pen.oval(0, y / 2, 20)}M0 ${-pen.front + 30}v90`;

const drum = (pen: Pen) => cabinet(pen) + pen.oval(0, -20, 200);

/** One for each kind, so that a new kind can't be forgotten. The top of a table or a bench has nothing on it. */
const SIGNS: Readonly<Record<PieceKind, (pen: Pen) => string>> = {
  "base-cabinet": cabinet,
  "drawer-unit": drawers,
  "sink-unit": sink,
  "wall-cabinet": crossed,
  "tall-cabinet": crossed,
  cooker: (pen) => cabinet(pen) + [-1, 1].flatMap((x) => [-1, 1].map((y) => pen.oval(x * pen.width * 0.23, y * 120 - 20, 80))).join(""),
  "extractor-hood": (pen) => pen.cross() + pen.oval(0, 0, 120),
  dishwasher: (pen) => `${cabinet(pen) + pen.oval(0, -20, 180)}M-130 -150L130 110M130 -150L-130 110`,
  fridge: (pen) => `${cabinet(pen)}M0 -180V120M-130 -105L130 45M130 -105L-130 45`,
  "kitchen-island": (pen) => pen.rect(-pen.right + 60, -pen.front + 60, pen.width - 120, pen.depth - 120),
  "washing-machine": (pen) => drum(pen) + pen.oval(0, -20, 130),
  sofa: seats,
  armchair: seats,
  "coffee-table": (pen) => pen.rect(-pen.right + 50, -pen.front + 50, pen.width - 100, pen.depth - 100, 40),
  "tv-unit": (pen) => `M${-pen.right * 0.7} ${-pen.front + 120}H${pen.right * 0.7}M-100 ${-pen.front + 180}H100`,
  bookcase: (pen) => pen.parts(Math.max(2, Math.round(pen.width / 250))),
  sideboard: (pen) => cabinet(pen) + pen.parts(Math.round(pen.width / 500), pen.front - DOOR),
  table: () => "",
  chair: (pen) => pen.rect(-pen.right, -pen.front, pen.width, 80, 30),
  bench: () => "",
  "double-bed": bed(2),
  "single-bed": bed(1),
  cot: bed(1),
  "bedside-table": (pen) => pen.oval(0, 0, Math.min(pen.width, pen.depth) * 0.25) + pen.oval(0, 0, 20),
  wardrobe: (pen) => `M${-pen.right} 0h${pen.width}${list(Math.floor(pen.width / 140), (i) => `M${-pen.right + 100 + i * 140} -200l30 400`)}`,
  "chest-of-drawers": drawers,
  desk: (pen) => `${pen.rect(-200, -pen.front + 180, 400, 260, 20)}M-260 200H260`,
  washbasin: (pen) => basin(pen, pen.width * 0.36, pen.depth * 0.32, 40),
  "vanity-unit": (pen) => cabinet(pen) + basin(pen, Math.min(250, pen.width * 0.36), pen.depth * 0.3, 0),
  "mirror-cabinet": (pen) => pen.level(40),
  bath: (pen) => pen.rect(-pen.right + 70, -pen.front + 70, pen.width - 140, pen.depth - 140, Math.min(240, pen.depth * 0.3)) + pen.oval(-pen.right + 240, 0, 30),
  shower: (pen) => pen.cross() + pen.oval(0, 0, 50),
  toilet: (pen) => pen.rect(-pen.right, -pen.front, pen.width, 180, 30) + pen.oval(0, 90, pen.width * 0.42, Math.max(10, (pen.depth - 180) / 2)),
  "bathroom-tall-cabinet": crossed,
  "tumble-dryer": (pen) => `${drum(pen)}M-100 -60q50 -60 100 0t100 0M-100 40q50 -60 100 0t100 0`,
  "office-chair": (pen) => `${pen.oval(0, 40, pen.width * 0.36)}M${-pen.right + 80} ${-pen.front + 160}Q0 ${-pen.front - 40} ${pen.right - 80} ${-pen.front + 160}`,
  "filing-cabinet": drawers,
  "shoe-cabinet": (pen) => cabinet(pen) + pen.parts(2),
  other: (pen) => pen.diagonal(),
};

export const signOf = (kind: PieceKind, width: number, depth: number): string => SIGNS[kind](new Pen(width, depth));

/** The sign in a list, in its first size. */
export function SmallSign({ kind }: { kind: PieceKind }) {
  const [width, depth] = PIECE_KINDS[kind].first;
  const half = Math.max(width, depth) / 2 + 40;
  return (
    <svg className="small-sign" viewBox={`${-half} ${-half} ${2 * half} ${2 * half}`} aria-hidden="true">
      <rect x={-width / 2} y={-depth / 2} width={width} height={depth} rx={20} />
      <path d={signOf(kind, width, depth)} />
    </svg>
  );
}

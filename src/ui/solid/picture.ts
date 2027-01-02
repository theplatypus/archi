// The picture of the home in 3D: when it is drawn, the way from one viewpoint to another, and walls that fade. Kept while the page is open, because
// browsers only allow a few. See research.md of the 3D view, sections 5 and 10.
import type { Point } from "../../core";
import { type Editor, type EditorState, shownCeiling, shownPlan } from "../../editor/store";
import { COLOURS, partsOfColour } from "../../editor/solid/colours";
import { type Sight, opacityOf, wallsInTheWay } from "../../editor/solid/looking";
import type { Part, Scene } from "../../editor/solid/scene";
import { type Camera, type Pose, between, cameraFrom, matricesOf, poseInside, poseOutside, poseOverPlan } from "../../editor/solid/viewpoint";
import type { PullAxis } from "../../editor/pulling";
import { eyesAt } from "../../editor/solid/walking";
import { type Renderer, createRenderer } from "./renderer";

/** Milliseconds. */
const FLIGHT = 520;
const FADE = 180;
/** At most this much of a movement goes by in one image, so that a slow one doesn't skip it. */
const SLOWEST = 200;
const USUAL = 16;

/** What changes while nothing in the editor does. */
export interface Progress {
  /** The walls that are mostly faded. */
  readonly faded: ReadonlySet<string>;
  /** On the way to another viewpoint, which no mark follows. */
  readonly isFlying: boolean;
  /** The arrow under the pointer. */
  readonly arrow?: PullAxis | undefined;
  /** The pointer, while the user chooses where to stand. */
  readonly pointer?: Point | undefined;
}

const NONE: ReadonlySet<string> = new Set();
const AT_REST: Progress = { faded: new Set(), isFlying: false };
const isSame = (a: ReadonlySet<string>, b: ReadonlySet<string>) => a.size === b.size && [...a].every((id) => b.has(id));

/** The viewpoint as the editor has it. */
function poseIn(state: EditorState): Pose | undefined {
  const { outside, inside, size } = state;
  if (inside) return poseInside(inside, eyesAt(shownPlan(state), shownCeiling(state), inside.at), size);
  return outside && poseOutside(outside, size);
}

export const cameraIn = (state: EditorState): Camera | undefined => {
  const pose = poseIn(state);
  return pose && cameraFrom(pose, state.size);
};

/** What is seen there. */
export const sightIn = (editor: Editor, { faded }: Progress): Sight | undefined => {
  const state = editor.getState();
  const camera = cameraIn(state);
  return camera && { scene: editor.scene, plan: shownPlan(state), ceiling: shownCeiling(state), camera, faded, hasCeiling: state.inside !== undefined };
};

export class Picture {
  readonly canvas = document.createElement("canvas");
  readonly #editor: Editor;
  readonly #renderer: Renderer<Part> | undefined;
  readonly #listeners = new Set<() => void>();
  #stop: (() => void) | undefined;
  #flight: { readonly from: Pose; readonly since: number } | undefined;
  #pose: Pose | undefined;
  /** How much is left of each wall, and the ones in the way. */
  readonly #left = new Map<string, number>();
  #inTheWay: ReadonlySet<string> = new Set();
  #scene: Scene | undefined;
  #frame = 0;
  #last = 0;
  #isMoving = false;
  #progress = AT_REST;

  constructor(editor: Editor) {
    this.#editor = editor;
    this.#renderer = createRenderer<Part>(this.canvas, partsOfColour(COLOURS.sky));
  }

  /** Whether this browser draws in 3D, and hasn't stopped. */
  get works(): boolean {
    return this.#renderer !== undefined && !(this.canvas.getContext("webgl2")?.isContextLost() ?? true);
  }

  // Arrow functions, because React keeps and calls these two on their own.
  readonly progress = (): Progress => this.#progress;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  /** Starts with the plan as it was on screen, and follows the editor until it is stopped. */
  start(): void {
    let before = this.#editor.getState();
    this.#left.clear();
    this.#inTheWay = new Set();
    this.#pose = poseOverPlan(before.view, before.size);
    this.#fly();
    const stop = this.#editor.subscribe(() => {
      const state = this.#editor.getState();
      // Fit shows the whole home again from wherever one was.
      if ((state.inside === undefined) !== (before.inside === undefined)) this.#fly();
      else if (state.outside !== before.outside && state.outside?.fitted && state.size === before.size && state.floor === before.floor) this.#fly();
      before = state;
      this.#draw();
    });
    const again = matchMedia(`(resolution: ${devicePixelRatio}dppx)`);
    const draw = () => this.#draw();
    again.addEventListener("change", draw);
    this.#stop = () => {
      stop();
      again.removeEventListener("change", draw);
    };
    this.#paint(performance.now());
  }

  stop(): void {
    this.#stop?.();
    this.#stop = undefined;
    cancelAnimationFrame(this.#frame);
    this.#frame = 0;
    this.#flight = undefined;
    this.#tell(AT_REST);
  }

  /** Lights the arrow under the pointer, or moves the words beside it. */
  point(to: Pick<Progress, "arrow" | "pointer">): void {
    this.#tell({ ...this.#progress, arrow: undefined, pointer: undefined, ...to });
  }

  /** Ends the way to another viewpoint at once, when the user takes over. */
  land(): void {
    if (!this.#flight) return;
    this.#flight = undefined;
    this.#paint(performance.now());
  }

  close(): void {
    this.stop();
    this.#renderer?.close();
  }

  #fly(): void {
    if (this.#pose && !isCalm()) this.#flight = { from: this.#pose, since: performance.now() };
  }

  #draw(): void {
    if (this.#frame === 0 && this.#stop) this.#frame = requestAnimationFrame((now) => this.#paint(now));
  }

  #paint(now: number): void {
    cancelAnimationFrame(this.#frame);
    this.#frame = 0;
    const state = this.#editor.getState();
    const goal = poseIn(state);
    const { size } = state;
    if (!goal || !this.#renderer || size.width === 0 || size.height === 0) return;
    const passed = Math.max(0, Math.min(this.#isMoving ? SLOWEST : USUAL, now - this.#last));
    this.#last = now;

    const part = this.#flight ? Math.max(0, now - this.#flight.since) / FLIGHT : 1;
    if (part >= 1) this.#flight = undefined;
    const pose = this.#flight ? between(this.#flight.from, goal, part) : goal;
    this.#pose = pose;
    const camera = cameraFrom(pose, size);
    // Inside, all walls are there, and the ceiling once the eyes are under it.
    const isInside = state.inside !== undefined;
    const isUnder = isInside && (!this.#flight || camera.eye[1] < shownCeiling(state));
    const isFading = this.#goOnFading(isInside ? NONE : wallsInTheWay(shownPlan(state), camera.eye, this.#inTheWay), isCalm() ? 1 : passed / FADE);

    const { scene } = this.#editor;
    if (scene !== this.#scene) this.#renderer.show(scene.parts);
    this.#scene = scene;
    this.#renderer.draw({ ...matricesOf(camera, scene.box, scene.ground), ...size, density: devicePixelRatio }, (each) => opacityOf(each, (wall) => this.#left.get(wall) ?? 1, isUnder));

    const faded = new Set([...this.#left].filter(([, left]) => left <= 0.5).map(([wall]) => wall));
    this.#tell({ ...this.#progress, faded: isSame(faded, this.#progress.faded) ? this.#progress.faded : faded, isFlying: this.#flight !== undefined });
    this.#isMoving = isFading || this.#flight !== undefined;
    if (this.#isMoving) this.#draw();
  }

  /** Goes on by one step, and tells whether there are more. */
  #goOnFading(inTheWay: ReadonlySet<string>, step: number): boolean {
    this.#inTheWay = inTheWay;
    let isOver = true;
    for (const wall of new Set([...this.#left.keys(), ...inTheWay])) {
      const left = this.#left.get(wall) ?? 1;
      const next = inTheWay.has(wall) ? Math.max(0, left - step) : Math.min(1, left + step);
      if (next === 1) this.#left.delete(wall);
      else this.#left.set(wall, next);
      if (next !== (inTheWay.has(wall) ? 0 : 1)) isOver = false;
    }
    return !isOver;
  }

  #tell(progress: Progress): void {
    if (progress.faded === this.#progress.faded && progress.isFlying === this.#progress.isFlying && progress.arrow === this.#progress.arrow && progress.pointer === this.#progress.pointer) return;
    this.#progress = progress;
    for (const listener of this.#listeners) listener();
  }
}

const isCalm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

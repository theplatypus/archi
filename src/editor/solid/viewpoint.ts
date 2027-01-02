// The viewpoint from outside: what it may be, how it moves, and where the home is on screen. See "Viewpoint" in data-model.md of the 3D view.
import type { Point } from "../../core";
import { type Size, type View, toPlan } from "../view";
import type { Box, Place } from "./shapes";
import { INSIDE_LIMITS, type Inside } from "./walking";

export interface Outside {
  /** Direction in which it looks, in degrees. 0 is towards the top of the plan, and it grows when turning right. */
  readonly turn: number;
  /** How far it looks down, in degrees. */
  readonly tilt: number;
  /** What stays in the middle. */
  readonly about: Place;
  /** Pixels per millimetre there. */
  readonly scale: number;
  /** Until the user moves it. It then follows the size of the workspace. */
  readonly fitted: boolean;
}

export const FIRST = { turn: 24, tilt: 48 } as const;
export const OUTSIDE_LIMITS = { tilt: { min: 6, max: 89.5 }, scale: { min: 0.005, max: 0.3 }, /** Millimetres around the home. */ about: 1_000 } as const;

/** What users choose about turning. */
export type Turning = "home-follows" | "viewpoint-follows";

/** What is needed to draw: where the eye is, and where it looks. */
export interface Camera {
  readonly eye: Place;
  readonly ahead: Place;
  readonly right: Place;
  readonly up: Place;
  /** Pixels for something as wide as it is far away. */
  readonly focal: number;
  /** The place on screen of what is straight ahead. The panels are beside it, so it isn't the middle of the canvas. */
  readonly middle: Point;
  readonly size: Size;
}

/** The focal length, for each pixel of the height of the canvas. */
const FOCAL = 1.7;
/** Inside, one sees much more at once. */
const FOCAL_INSIDE = 0.72;
const FITTED_SCALE_MAX = 0.2;
/** Kept free around the home, in pixels, for the bars, and for the left panel when there is room for it. */
const MARGIN = { left: 360, leftWhenNarrow: 120, right: 260, rightWhenNarrow: 60, top: 90, bottom: 100, narrow: 1_100 };
/** Degrees for each pixel of a drag. */
const PER_PIXEL = { turn: 0.35, tilt: 0.3, inside: 0.14 };
/** How far around the home the ground is drawn. */
export const GROUND = 30_000;
const NEAREST = 40;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const radians = (degrees: number) => (degrees * Math.PI) / 180;
export const times = ([x, up, y]: Place, k: number): Place => [x * k, up * k, y * k];
export const plus = (a: Place, b: Place): Place => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const minus = (a: Place, b: Place): Place => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a: Place, b: Place) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** What is free for the home, from the edges of the canvas. */
function freeIn({ width, height }: Size) {
  const isNarrow = width <= MARGIN.narrow;
  const left = isNarrow ? MARGIN.leftWhenNarrow : MARGIN.left;
  const right = width - (isNarrow ? MARGIN.rightWhenNarrow : MARGIN.right);
  const [top, bottom] = [MARGIN.top, height - MARGIN.bottom];
  // In the smallest workspaces, at least something.
  return { left, top, width: Math.max(50, right - left), height: Math.max(50, bottom - top), middle: { x: (left + right) / 2, y: (top + bottom) / 2 } };
}

/** Where someone looks who turns and tilts like this. */
export function directionsOf(turn: number, tilt: number): Pick<Camera, "ahead" | "right" | "up"> {
  const [a, t] = [radians(turn), radians(tilt)];
  return {
    ahead: [Math.sin(a) * Math.cos(t), -Math.sin(t), -Math.cos(a) * Math.cos(t)],
    right: [Math.cos(a), 0, Math.sin(a)],
    up: [Math.sin(a) * Math.sin(t), Math.cos(t), -Math.cos(a) * Math.sin(t)],
  };
}

/** A camera by its angles, so that there is something between two of them. */
export interface Pose extends Pick<Camera, "eye" | "focal" | "middle">, Pick<Outside, "turn" | "tilt"> {}

export const cameraFrom = ({ turn, tilt, eye, focal, middle }: Pose, size: Size): Camera => ({ ...directionsOf(turn, tilt), eye, focal, middle, size });

export function poseOutside({ turn, tilt, about, scale }: Outside, size: Size): Pose {
  const focal = FOCAL * size.height;
  return { turn, tilt, eye: plus(about, times(directionsOf(turn, tilt).ahead, -focal / scale)), focal, middle: freeIn(size).middle };
}

/** From where a person stands, with their eyes at this height. */
export const poseInside = ({ at, turn, tilt }: Inside, eyes: number, size: Size): Pose => ({
  turn,
  tilt,
  eye: [at.x, eyes, at.y],
  focal: FOCAL_INSIDE * size.height,
  middle: { x: size.width / 2, y: size.height / 2 },
});

/** Straight above what the plan shows, and as large. */
export function poseOverPlan(view: View, size: Size): Pose {
  const { middle } = freeIn(size);
  const { x, y } = toPlan(view, middle);
  const focal = FOCAL * size.height;
  return { turn: 0, tilt: 89.9, eye: [x, focal / view.scale, y], focal, middle };
}

/** On the way from one to the other, by `part` from 0 to 1. Starts and ends slowly, and turns the shorter way. */
export function between(from: Pose, to: Pose, part: number): Pose {
  const k = part * part * (3 - 2 * part);
  const mixed = (a: number, b: number) => a + (b - a) * k;
  const turn = ((((to.turn - from.turn) % 360) + 540) % 360) - 180;
  return {
    turn: from.turn + turn * k,
    tilt: mixed(from.tilt, to.tilt),
    eye: [mixed(from.eye[0], to.eye[0]), mixed(from.eye[1], to.eye[1]), mixed(from.eye[2], to.eye[2])],
    focal: mixed(from.focal, to.focal),
    middle: { x: mixed(from.middle.x, to.middle.x), y: mixed(from.middle.y, to.middle.y) },
  };
}

export const cameraOutside = (outside: Outside, size: Size): Camera => cameraFrom(poseOutside(outside, size), size);

/** On screen, in pixels, and how far ahead it is. Behind the eye, that is below 0. */
export function toScreen({ eye, ahead, right, up, focal, middle }: Camera, place: Place): Point & { readonly far: number } {
  const from = minus(place, eye);
  const far = dot(from, ahead);
  return { x: middle.x + (focal * dot(from, right)) / far, y: middle.y - (focal * dot(from, up)) / far, far };
}

/** In millimetres in front of the eye, where lines are cut off. */
const CUT = 200;

/** Both ends of a line on screen, without what is behind the eye. */
export function lineOnScreen(camera: Camera, from: Place, to: Place): readonly [Point, Point] | undefined {
  const [a, b] = [from, to].map((place) => dot(minus(place, camera.eye), camera.ahead) - CUT) as [number, number];
  if (a < 0 && b < 0) return undefined;
  const cut = plus(from, times(minus(to, from), a / (a - b)));
  return [toScreen(camera, a < 0 ? cut : from), toScreen(camera, b < 0 ? cut : to)];
}

/** The direction of what is under a point of the screen. It is 1 long straight ahead. */
export function rayAt({ ahead, right, up, focal, middle }: Camera, { x, y }: Point): Place {
  return plus(ahead, plus(times(right, (x - middle.x) / focal), times(up, (middle.y - y) / focal)));
}

/** Where a point of the screen is at a height, unless it is above the horizon there. */
export function atHeight(camera: Camera, p: Point, height: number): Point | undefined {
  const ray = rayAt(camera, p);
  const far = (height - camera.eye[1]) / ray[1];
  return far > 0 && Number.isFinite(far) ? { x: camera.eye[0] + ray[0] * far, y: camera.eye[2] + ray[2] * far } : undefined;
}

/** Inside its limits, which keep the home in sight and the eye above its lowest floor. */
export function within(outside: Outside, { from, to }: Box): Outside {
  const { about: around, tilt, scale } = OUTSIDE_LIMITS;
  const [x, up, y] = outside.about;
  return {
    ...outside,
    tilt: clamp(outside.tilt, tilt.min, tilt.max),
    scale: clamp(outside.scale, scale.min, scale.max),
    about: [clamp(x, from[0] - around, to[0] + around), clamp(up, from[1], Math.max(from[1], to[1])), clamp(y, from[2] - around, to[2] + around)],
  };
}

const cornersOf = ({ from, to }: Box): Place[] => [from[0], to[0]].flatMap((x) => [from[1], to[1]].flatMap((up) => [from[2], to[2]].map((y): Place => [x, up, y])));

/** The whole home as large as possible, from above at an angle, with the bottom of the plan nearest. */
export function fitOutside(home: Box, size: Size): Outside {
  const { from, to } = home;
  const free = freeIn(size);
  // A little under the middle, because one looks down on the floor and not at the ceiling.
  let outside: Outside = { ...FIRST, about: [(from[0] + to[0]) / 2, from[1] * 0.5 + to[1] * 0.35, (from[2] + to[2]) / 2], scale: 0.05, fitted: true };
  for (let i = 0; i < 20; i++) {
    const camera = cameraOutside(outside, size);
    const corners = cornersOf(home).map((corner) => toScreen(camera, corner));
    const [left, right] = [Math.min(...corners.map(({ x }) => x)), Math.max(...corners.map(({ x }) => x))];
    const [top, bottom] = [Math.min(...corners.map(({ y }) => y)), Math.max(...corners.map(({ y }) => y))];
    const moved = shifted(outside, { x: free.middle.x - (left + right) / 2, y: free.middle.y - (top + bottom) / 2 }, 0);
    const larger = Math.min(free.width / (right - left), free.height / (bottom - top)) ** 0.8;
    outside = { ...moved, scale: clamp(outside.scale * larger, OUTSIDE_LIMITS.scale.min, FITTED_SCALE_MAX) };
  }
  return within(outside, home);
}

/** With another size of the workspace or another home: fitted again, or the same inside its limits. */
export const followed = (outside: Outside, home: Box, size: Size): Outside => (outside.fitted ? fitOutside(home, size) : within(outside, home));

/** Turned and tilted by a drag of so many pixels. The near side of the home goes along with the pointer, or the other way. */
export function turnedBy(outside: Outside, by: Point, turning: Turning, home: Box): Outside {
  const way = turning === "home-follows" ? 1 : -1;
  return rotated(outside, { turn: way * by.x * PER_PIXEL.turn, tilt: way * by.y * PER_PIXEL.tilt }, home);
}

/** Looking around by a drag of so many pixels. What is seen goes along with the pointer, or the other way. */
export function lookedAround(inside: Inside, by: Point, turning: Turning): Inside {
  const way = turning === "home-follows" ? -1 : 1;
  const { min, max } = INSIDE_LIMITS.tilt;
  return { ...inside, turn: inside.turn + way * by.x * PER_PIXEL.inside, tilt: clamp(inside.tilt + way * by.y * PER_PIXEL.inside, min, max) };
}

/** Turned and tilted by so many degrees. */
export const rotated = (outside: Outside, by: Pick<Outside, "turn" | "tilt">, home: Box): Outside =>
  within({ ...outside, turn: outside.turn + by.turn, tilt: outside.tilt + by.tilt, fitted: false }, home);

/** The home goes along with the pointer, by so many pixels. */
export const movedBy = (outside: Outside, by: Point, home: Box): Outside => within({ ...shifted(outside, by, 0.3), fitted: false }, home);

/** Seen at a small angle, a few pixels are a long way. `least` keeps that from going too fast. */
function shifted({ about: [x, up, y], ...outside }: Outside, by: Point, least: number): Outside {
  const a = radians(outside.turn);
  const [across, along] = [by.x / outside.scale, by.y / outside.scale / Math.max(least, Math.sin(radians(outside.tilt)))];
  return { ...outside, about: [x - Math.cos(a) * across + Math.sin(a) * along, up, y - Math.sin(a) * across - Math.cos(a) * along] };
}

/** Closer or further away, while the floor under `at`, in pixels, stays where it is. */
export function zoomedTo(outside: Outside, scale: number, size: Size, home: Box, at?: Point): Outside {
  const wanted: Outside = { ...outside, scale: clamp(scale, OUTSIDE_LIMITS.scale.min, OUTSIDE_LIMITS.scale.max), fitted: false };
  const was = at && atHeight(cameraOutside(outside, size), at, 0);
  const now = at && atHeight(cameraOutside(wanted, size), at, 0);
  if (!was || !now) return within(wanted, home);
  const [x, up, y] = wanted.about;
  return within({ ...wanted, about: [x + was.x - now.x, up, y + was.y - now.y] }, home);
}

/** From a place in the home to one in the picture, in two steps, as lists of columns. */
export interface Matrices {
  /** To a place as seen by the eye. */
  readonly view: readonly number[];
  readonly projection: readonly number[];
}

/**
 * `home` is all that is drawn except the ground. What is nearer than it isn't drawn: the further away the eye, the more exactly is told what stands in
 * front of what, so that a floor and the slab under it don't mix.
 */
export function matricesOf(camera: Camera, home: Box, ground: number): Matrices {
  const { eye, ahead, right, up, focal, middle, size } = camera;
  const distances = cornersOf(home).map((corner) => dot(minus(corner, eye), ahead));
  const below = rayAt(camera, { x: middle.x, y: size.height });
  const toGround = (ground - eye[1]) / below[1];
  const near = Math.max(NEAREST, 0.9 * Math.min(...distances, ...(toGround > 0 ? [toGround] : [])));
  const far = Math.max(near * 2, ...distances.map((distance) => distance + 2 * GROUND));
  const shift = { x: (2 * middle.x) / size.width - 1, y: 1 - (2 * middle.y) / size.height };
  return {
    view: [right[0], up[0], -ahead[0], 0, right[1], up[1], -ahead[1], 0, right[2], up[2], -ahead[2], 0, -dot(right, eye), -dot(up, eye), dot(ahead, eye), 1],
    projection: [(2 * focal) / size.width, 0, 0, 0, 0, (2 * focal) / size.height, 0, 0, -shift.x, -shift.y, -(far + near) / (far - near), -1, 0, 0, (-2 * far * near) / (far - near), 0],
  };
}

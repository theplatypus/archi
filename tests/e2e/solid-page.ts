// A home in 3D without the rest of Archi, for solid.spec.ts. With ?levels, steps too. With ?floors, the highest of five floors. Only served to the tests.
import { type Home, homeOf } from "../../src/core";
import { COLOURS, partsOfColour } from "../../src/editor/solid/colours";
import { type Part, type Scene, type Shown, sceneOf } from "../../src/editor/solid/scene";
import type { Place } from "../../src/editor/solid/shapes";
import { type Outside, cameraOutside, fitOutside, matricesOf, toScreen } from "../../src/editor/solid/viewpoint";
import { createRenderer } from "../../src/ui/solid/renderer";
import { fiveFloors, furnished, withTenSteps } from "../core/fifty-walls";

export interface SolidPage {
  /** Draws it, and says how many milliseconds that took, without what the graphics card does afterwards. */
  readonly draw: (given?: { shown?: Partial<Shown>; outside?: Partial<Outside>; faded?: readonly string[] }) => { scene: number; drawing: number };
  readonly shown: Shown;
  readonly scene: () => Scene;
  /** Where a place of the home is, in pixels. */
  readonly at: (place: Place) => { x: number; y: number };
}

declare global {
  var solid: SolidPage | undefined;
}

const wanted = new URLSearchParams(location.search);
const home: Home = wanted.has("floors") ? fiveFloors : homeOf(wanted.has("levels") ? withTenSteps(furnished) : furnished);
const floor = home.floors.at(-1);
const canvas = document.querySelector("canvas");
const renderer = canvas && createRenderer<Part>(canvas, partsOfColour(COLOURS.sky));
if (!floor || !renderer) document.title = "No 3D";
else {
  const shown: Shown = { home, floor: floor.id, plan: floor.plan, ceiling: floor.ceiling, walls: [] };
  const size = { width: innerWidth, height: innerHeight };
  let scene = sceneOf(shown);
  let outside = fitOutside(scene.box, size);
  const draw: SolidPage["draw"] = ({ shown: other, outside: from, faded = [] } = {}) => {
    const start = performance.now();
    scene = sceneOf({ ...shown, ...other }, scene);
    const between = performance.now();
    outside = { ...outside, ...from };
    renderer.show(scene.parts);
    const opacityOf = ({ is, walls }: Part) => {
      const isFaded = walls?.length ? walls.every((id) => faded.includes(id)) : false;
      if (is === "ceiling" || (is === "foot" && !isFaded)) return undefined;
      return isFaded && is !== "foot" ? { faces: 0.05, lines: 0.6, glass: 0.12 } : { faces: 1, lines: 1, glass: 0.34 };
    };
    renderer.draw({ ...matricesOf(cameraOutside(outside, size), scene.box, scene.ground), ...size, density: devicePixelRatio }, opacityOf);
    return { scene: between - start, drawing: performance.now() - between };
  };
  draw();
  globalThis.solid = { draw, shown, scene: () => scene, at: (place) => toScreen(cameraOutside(outside, size), place) };
  document.title = "Drawn";
}

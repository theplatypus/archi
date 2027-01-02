// Draws shapes with Three.js. The only file that uses it, and it knows nothing of homes. See research.md of the 3D view, section 1.
import { BufferAttribute, BufferGeometry, Camera, Color, DoubleSide, LineBasicMaterial, LineSegments, LinearSRGBColorSpace, Mesh, MeshBasicMaterial, Scene, WebGLRenderer } from "three";
import type { Corners, Shape } from "../../editor/solid/shapes";

/** How much is seen of each, from 0 for nothing to 1. */
export interface Opacity {
  readonly faces: number;
  readonly lines: number;
  readonly glass: number;
}

export interface Picture {
  /** Lists of columns: to a place as the eye sees it, and from there into the picture. */
  readonly view: readonly number[];
  readonly projection: readonly number[];
  /** Of the canvas on the page, and how many points the screen has for each of its pixels. */
  readonly width: number;
  readonly height: number;
  readonly density: number;
}

export interface Renderer<Part extends Shape> {
  /** Sends what is new to the graphics card, and takes away what is gone. A part that is the same object stays. */
  readonly show: (parts: readonly Part[]) => void;
  /** Without an opacity, a part isn't drawn. */
  readonly draw: (picture: Picture, opacityOf: (part: Part) => Opacity | undefined) => void;
  readonly close: () => void;
}

type Thing = Mesh<BufferGeometry, MeshBasicMaterial> | LineSegments<BufferGeometry, LineBasicMaterial>;
type Kind = keyof Opacity;

/** What is seen through comes last: first faces, then their lines, then glass. */
const ORDER: Readonly<Record<Kind, number>> = { faces: 1, lines: 2, glass: 3 };

/** Nothing when this browser can't draw in 3D. Nothing is made before the first call. */
export function createRenderer<Part extends Shape>(canvas: HTMLCanvasElement, background: readonly [number, number, number]): Renderer<Part> | undefined {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: true });
  } catch {
    return undefined;
  }
  // The colours already hold the light, and are those of the screen.
  renderer.outputColorSpace = LinearSRGBColorSpace;
  const scene = new Scene();
  scene.background = new Color().setRGB(...background);
  const camera = new Camera();
  camera.matrixAutoUpdate = camera.matrixWorldAutoUpdate = false;
  let size = { width: 0, height: 0, density: 0 };
  const shown = new Map<Part, Partial<Record<Kind, Thing>>>();

  const remove = (things: Partial<Record<Kind, Thing>>) => {
    for (const thing of Object.values(things)) {
      scene.remove(thing);
      thing.geometry.dispose();
      thing.material.dispose();
    }
  };
  const add = (part: Part) => {
    const things: Partial<Record<Kind, Thing>> = {};
    for (const kind of ["faces", "lines", "glass"] as const) {
      if (part[kind].places.length === 0) continue;
      const thing = makeThing(kind, part[kind]);
      thing.position.set(...part.origin);
      thing.updateMatrix();
      thing.matrixAutoUpdate = false;
      // The home is nearly always seen as a whole.
      thing.frustumCulled = false;
      things[kind] = thing;
      scene.add(thing);
    }
    shown.set(part, things);
  };

  return {
    show(parts) {
      const wanted = new Set(parts);
      for (const [part, things] of shown) {
        if (wanted.has(part)) continue;
        remove(things);
        shown.delete(part);
      }
      for (const part of parts) if (!shown.has(part)) add(part);
    },
    draw({ view, projection, width, height, density }, opacityOf) {
      // Setting the same size again would make a new picture each time.
      if (width !== size.width || height !== size.height || density !== size.density) {
        size = { width, height, density };
        renderer.setPixelRatio(density);
        renderer.setSize(width, height, false);
      }
      camera.matrixWorldInverse.fromArray(view);
      camera.projectionMatrix.fromArray(projection);
      for (const [part, things] of shown) {
        const opacity = opacityOf(part);
        for (const kind of ["faces", "lines", "glass"] as const) {
          const thing = things[kind];
          if (!thing) continue;
          const seen = opacity?.[kind] ?? 0;
          thing.visible = seen > 0;
          if (!thing.visible) continue;
          const { material } = thing;
          material.opacity = seen;
          if (material.transparent !== seen < 1) {
            material.transparent = seen < 1;
            // Three.js draws both with different programs.
            material.needsUpdate = true;
          }
          // What is seen through doesn't hide what is behind it.
          material.depthWrite = seen === 1;
          thing.renderOrder = seen === 1 ? 0 : ORDER[kind];
        }
      }
      renderer.render(scene, camera);
    },
    close() {
      for (const things of shown.values()) remove(things);
      shown.clear();
      renderer.dispose();
    },
  };
}

function makeThing(kind: Kind, { places, colours }: Corners): Thing {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(places, 3));
  geometry.setAttribute("color", new BufferAttribute(colours, 3));
  if (kind === "lines") return new LineSegments(geometry, new LineBasicMaterial({ vertexColors: true }));
  // Faces are pushed back a little, so that their lines stay in front of them.
  const pushed = kind === "faces" ? { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 } : {};
  return new Mesh(geometry, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, ...pushed }));
}

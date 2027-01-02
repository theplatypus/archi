# Research: 3D View

**Date**: 2027-01-02 | **Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md)

"Measured" means tried that day on the project owner's computer (Apple M3 Pro, Chrome 159, 1440 × 900 at double resolution), with the approved mockup. "The code" is that of the branch of
[several levels](../008-several-levels/plan.md), which this feature needs. The choices of the earlier features still apply unless this page says otherwise.

## 1. What draws the 3D view

**Decision**: [Three.js](https://threejs.org) 0.188.0 (MIT), chosen by the project owner on 2027-01-02 after a trial of both. This is what the [first research](../001-draw-and-reshape/research.md) expected. Only one file, `renderer.ts`, uses it. That file knows
nothing about homes: it gets parts made of triangles and lines with their colours, a viewpoint, and how see-through each part is.

**Rationale**:
- It is well known and looked after by many people. What is hard to get right, such as the order of see-through faces, comes with it.
- It is ready for what may come later: materials, lamps, shadows, furniture from files.
- It meets every target that was measured, see [the trial](#trial-with-both) below, and gives the approved look.
- It works in one file, offline, and under the content policy of the online page.

**Price**: the compressed page grows from 230 to 363 kB for everyone, also for those who never open 3D. It can't be loaded later, because Archi is a single file that has to work from disk. Opening the page took 40 ms longer on a processor slowed down 4 times. At 5 Mbit/s, the online page
takes about 0.2 s longer to arrive, far within the 3 s of SC-009.

**How it is used**, as tried:
- Shapes come from `src/editor/solid/`, not from the ready-made ones of Three.js, so that they can be checked without a screen. One mesh or set of lines for each part and kind.
- No lamps yet. The light on each face is worked out once and put into its colours, and the output isn't converted to another colour space. Only so are the colours those of the mockup.
- Meshes that are see-through don't write depth, and are drawn after all others: fading walls, their lines, then glass. Three.js draws the faces that look away first, and that setting stays.
- What is taken out of the scene is also disposed of, or the graphics card keeps it.

**Alternatives considered**:
- *A small WebGL renderer of our own*: 1 kB instead of 133 kB, and less work for each image. But about 110 lines of WebGL to look after, and everything beyond flat colours would have to be written. It can still take the place of `renderer.ts`.
- *React Three Fiber on top of Three.js*: a second way to describe the screen, and one more dependency.
- *SVG or CSS in 3D*: no correct order for what stands behind what, and too slow for thousands of faces.
- *Babylon Lite*, a smaller relative of Babylon.js: smaller and faster, but it only draws in browsers with WebGPU. See [below](#babylon-lite).
- *Babylon.js*: its basic parts alone are 216 kB when compressed, against 132 kB for Three.js. Only its size was measured.
- *WebGPU without a library*: not in all browsers that Archi supports, for a need we don't have.

### Trial with both

Both were written behind the same functions, in throwaway code outside the project, and built into real copies of Archi. They got the same triangles, viewpoints and opacities, recorded from the mockup, with the home of 5 floors described below.

| | Our own | Three.js |
| --- | --- | --- |
| Downloaded page, 733 kB today | 735 kB | 1,279 kB |
| The same, compressed with gzip, 230 kB today | 231 kB | 363 kB |
| Online page, compressed with gzip, 216 kB today | 217 kB | 349 kB |
| Page opens, processor slowed down 4 times (272 ms today) | 264 ms | 312 ms |
| First 3D picture, processor slowed down 4 times | 37 ms | 213 ms |
| Work of the page for each image, slowed down 4 times | 0.1 ms, 95% within 0.7 ms | 8.6 ms, 95% within 10.6 ms |
| A piece is pulled, until drawn, slowed down 4 times | 5.8 ms, 95% within 7.7 ms | 15 ms, 95% within 17.2 ms |
| Images per second while turning | 60 | 60 |
| Without a graphics card | 11 per second | 11 per second |
| Same picture after the browser takes the graphics away and gives them back | Yes | Yes |
| Needs what the online page forbids, such as `eval` | No | No |
| Our code for it | 108 lines | 79 lines |

The slowed down runs still used the fast graphics of this computer. So they say little about the graphics of an ordinary laptop, which is the same work for both.

The pictures differ visibly in less than 1% of their points, once two things were put right that the trial brought up. Both matter for the real one:

- **Fading walls**: for a fading wall, the faces that look away have to be drawn first. Three.js does this by itself. Ours and the mockup showed the top of such a wall grey for a moment.
- **Large homes seen from far away**: the floor of a room and the slab 3 mm under it mixed into patches, with both. The nearest distance that is drawn has to grow with the distance of the viewpoint.

### Babylon Lite

[Babylon Lite](https://github.com/BabylonJS/Babylon-Lite) 1.48.0 (Apache 2.0) went through the same trial on the same day, at the wish of the project owner, who then **kept Three.js**. Times are from new runs of both, so they differ a little from the table above.

| | Three.js | Babylon Lite |
| --- | --- | --- |
| Downloaded page, compressed with gzip | 363 kB | 311 kB |
| Online page, compressed with gzip | 349 kB | 298 kB |
| Library and our code, with shadows, materials and export of 3D files added | 145 kB | 117 kB |
| First 3D picture, slowed down 4 times. Varies a lot | About 0.3 s | About 0.5 s |
| Work of the page for each image, slowed down 4 times | 8.5 ms | 5.1 ms |
| Images per second while turning | 60 | 60 |
| Content policy, without internet, after lost graphics | Works | Works |
| Chrome without a graphics card | Draws slowly | Draws nothing |
| Patches between a floor and the slab under it, seen from far away | Yes, unless the nearest distance grows | No |

The pictures differ visibly in 1 to 3% of their points. What decided against it:

- It needs WebGPU and has nothing to fall back on. Firefox on Linux doesn't have it switched on, and Chrome on Linux only with some graphics cards.
- It is from June 2026, and 25 of its releases since 1.0 are marked as breaking what was there.
- Its camera can't put the middle of the view beside the middle of the canvas, which the approved view does. The trial had to work around it.

Worth another look once every browser has WebGPU. Only `renderer.ts` would change.

### Measurements of the mockup

A home with 5 floors, each with 50 walls, 30 openings and 60 pieces, seen from the top floor. It has 239,000 points to draw.

| What | Result | Target |
| --- | --- | --- |
| From the click on 3D until everything is worked out | 71 ms | 1 s (SC-005) |
| One change, when **all** floors are worked out again | 43 ms, 95% within 86 ms | 100 ms, and 50 ms for a drag (SC-005) |
| Turning: work for each movement | 3.4 ms, 95% within 3.9 ms | |
| Turning: time between images | 16.7 ms, 95% within 17.4 ms: about 60 a second | 30 a second (SC-006) |
| Turning **without a graphics card** | 174 ms: about 6 a second, and 11 in the trial, which drew nothing but the 3D picture | None. It works, but isn't smooth |

Two consequences: a drag may not work out everything again (see 3), and an ordinary laptop still has to be measured, because this one is faster.

## 2. Where the code goes

**Decision**: All that can be worked out without a screen is in `src/editor/solid/`: shapes, viewpoint, picking, walking. Drawing and pointers are in `src/ui/solid/`. **The core doesn't change.**

**Rationale**: The 3D view adds no rule and no command, and assistants get nothing new. What it needs from the core is there already: outlines of walls with their joints, rooms, how high a floor lies, what covers a window, what is too tall. In plain functions, it can be
tested without a browser.

**Alternatives considered**: *in the core*: the tools for assistants would carry it along without using it.

## 3. Working out the shapes

**Decision**: A scene is a list of **parts**: one for each wall, joint, opening, floor of a room and piece, and a single one for each floor below. A part is kept as long as what it was made from is the same object, and only new parts are sent to the graphics card.

**Rationale**: Plans are never changed in place, so an unchanged piece is the same object in the next plan. During a drag of a piece, one part is new. Of 239,000 points, 190,000 belong to the floors below, which don't change while working on another one. In the mockup, all of them are
made again for every movement.

A wall also depends on its neighbours and its openings, so its part is compared by outline, openings and ceiling. SC-007 checks that the kept parts are always the same as fresh ones, with random edits.

**Alternatives considered**: *everything at each change*, as in the mockup: 86 ms in the slowest 5%, over the 50 ms of a drag.

## 4. Holes in walls

**Decision**: A wall is cut along its length at the edges of its openings. Each stretch gets a block from the floor to the ceiling, or one below and one above the opening. Ends keep the slanted outline that the plan has. Heights are cut off at the ceiling.

**Rationale**: Openings are upright rectangles that never overlap, so nothing more general is needed. Joints stay the same as on the plan (FR-004).

**Alternatives considered**: *subtracting shapes from each other*: slow, and a large piece of code for a case that doesn't occur.

## 5. Walls in the way

**Decision**: As in the approved mockup. A wall fades when it stands between the viewpoint and a room that it belongs to. Its outline, its openings and its dark foot stay. It takes 180 ms, or none when the user prefers less motion. A wall at the limit keeps its state within a small margin, so that
it doesn't flicker.

**Rationale**: Approved on 2027-01-02. It is worked out from the side of the wall on which the room lies, which `computed(plan).rooms` gives.

Faded walls are drawn after everything else, without hiding what is behind them, and don't take clicks. Their openings do.

## 6. Finding what is under the pointer

**Decision**: A ray from the viewpoint through the pointer, against the triangles of the parts. A box around each part rules out most of them first.

**Rationale**: It gives the same answer as what is seen, and works without a screen in tests. In the mockup it runs at every pointer movement without boxes.

**Alternatives considered**: *the `Raycaster` of Three.js*: it needs the objects of the scene, so that what a click selects could only be tested with Three.js, and the editor would depend on it. *Drawing each part in its own colour and reading the pixel*: makes the page wait for the graphics card, and can't be tested without one.

## 7. Moving furniture with arrows

**Decision**: One new gesture in the editor, `pulling-piece`, beside `moving-piece`. It gets an axis and how far the pointer has gone along it, in millimetres. It tries the existing commands, as every gesture does: `move-piece` along the floor, `set-piece` with `aboveFloor` for the height.

- The screen turns the pointer into a distance: the point of the axis that is nearest to the ray under the pointer. The gesture doesn't know about 3D, so it is tested without it.
- Lining up uses the same lines as on the plan. `linesAcross` and `nearestLine` of `piece-snapping.ts` are shared. Turning to walls is left out, because an arrow never turns a piece (FR-020).
- When there is no space, it goes to the nearest place on the line where there is, and says why if that is far from the pointer. A piece in a room only gets places in rooms (FR-021).
- Heights stop at 0 and at the ceiling, and are attracted by both, by the tops and bottoms of pieces nearby and by the bottoms of windows (FR-035).

**Rationale**: Commands, checks, undo, marks and waiting assistants come with the gesture (FR-018). The place stays exactly on the line, because the core keeps a millionth of a millimetre.

**Alternatives considered**: *feeding `moving-piece` with points on the line*: it turns pieces to walls and moves them off the line. *Arrows inside the 3D scene*: they would get smaller with distance and hide behind walls. They are drawn over it, on SVG, like the handles of the plan.

## 8. Where the viewpoint lives

**Decision**: In the state of the editor, beside the view of the plan: which view is shown, the viewpoint from outside, and the place inside if there is one. Transitions and fading are only in the drawing, not in the state.

**Rationale**: The toolbar, the view bar, the settings and the shortcuts all depend on it, and the plan already does so. It isn't part of the home, so it is neither saved nor undone (FR-015). Both views keep theirs when switching (FR-002).

## 9. Settings of the user

**Decision**: One small file, `preferences.ts`, that reads and writes one entry of `localStorage`. What can't be read or is unknown counts as the usual choice. When writing fails, the choice holds until the page is closed.

**Rationale**: The chat already remembers two things this way. Nothing is sent (FR-030, FR-034).

**Good to know**: For a page opened from disk, browsers decide what shares this storage. Another copy of `archi.html` may not have the setting. Online and downloaded Archi each have their own.

## 10. When 3D isn't possible

**Decision**: The graphics context is made at the first click on 3D, and kept until the page closes. If there is none, or it is lost, Archi shows the plan with one sentence. The next click on 3D tries again with a new canvas.

**Rationale**: FR-031. The home isn't in the graphics card, so nothing can be lost. Keeping one context avoids the limit that browsers have for them. Making it late leaves the start of the page as fast as it is (SC-009).

Chrome [is giving up](https://groups.google.com/a/chromium.org/g/blink-dev/c/yhFguWS_3pM) drawing WebGL without a graphics card by itself. On such computers, people will see that sentence. Tests on GitHub's computers have no graphics card. Playwright's Chrome still
draws there when started without one on this computer, but Linux has to be tried in the first step. Otherwise it needs `--enable-unsafe-swiftshader`.

## 11. Testing what is drawn

**Decision**: Three levels:

1. **Shapes without a screen**: the corners of every part are compared with the project, to within 1 mm, in random homes (SC-003, SC-007).
2. **Real gestures in Chrome and Edge**: tests work out where something is on screen with the same viewpoint functions, as tests of the plan do with its scale. What they check is the plan, the undo history and what is drawn in SVG.
3. **A few points of the picture**: the colour of a pixel where there has to be floor, wall, glass or nothing. Whole pictures aren't compared, because they differ a little between computers.

**Rationale**: The same approach as before, and no door for tests in the product.

## Dependencies

| Package | Version | For | In the page |
| --- | --- | --- | --- |
| `three` | 0.188.0, MIT | Drawing | Yes. The build puts its licence in by itself, as tried |
| `@types/three` | 0.188.0, MIT | Its types, only while building | No. It brings six small packages along, none of which ends up in the page |

Both are pinned exactly, like the others, and always updated together. Three.js changes things between versions, so an update is a change of its own, with the pictures compared. Nothing else changes.

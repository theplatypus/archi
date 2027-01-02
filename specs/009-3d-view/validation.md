# Validation: 3D View

What was checked, and what it gave. The checks are those of [quickstart.md](quickstart.md).

## Before the feature (T007, 2027-01-02, unfinished)

On the code of commit `f981b34`: main with floors and levels finished, and the documents of this feature. The browser tests were put off at the wish of the project owner.
They have to be run on that commit, because later ones have Three.js in `package.json`.

| Check | Result |
| --- | --- |
| `npm run check` and `npm run build` | Passed |
| `npx vitest run` | 2,130 tests in 85 files, all passed |
| `npx playwright test` | **Not run yet** |
| Times of `tests/e2e/speed.spec.ts` | **Not measured yet** |

| Page | Size | Compressed with gzip |
| --- | --- | --- |
| Downloaded, `dist/archi.html` | 789 kB | 248 kB |
| Online, `dist/online/page/index.html` | 748 kB | 234 kB |

Both have grown by 18 kB when compressed since the trial in [research.md](research.md#trial-with-both), because of floors and levels. With the 133 kB that Three.js took there, the downloaded page comes to about 381 kB, of the 400 kB that T026 allows.

The descriptions of all 32 tools and the instructions for assistants are kept in `tests/mcp/tools-before-3d.json`, for T034.

The fingerprint for 0.7.0 in `tests/bridge/agreed.json` was a copy of the one for 0.6.0 at first, and wrong: the version is part of the messages. Corrected in phase 2. With 0.6.0 put back in the text, the old fingerprint comes out, so nothing else differs.

## Shapes, scene and drawing (phase 2, 2027-01-02)

| Check | Result |
| --- | --- |
| `npm run check` and `npm run build` | Passed |
| `npx vitest run` | 2,213 tests in 92 files. All passed, except one of `tests/core/random-edits.test.ts` in one of two runs, see below |
| `solid.spec.ts` and `build.spec.ts`, in Chrome and Edge | Passed |
| All other browser tests | **Not run yet**, as in phase 1 |
| 1,000 random homes | Every wall, opening, piece and level within 1 mm, and parts that are used again the same as new ones |

Drawing everything again after the ceiling changed, which makes all 50 walls new, took about 12 ms on a page with the furnished home of `tests/core/fifty-walls.ts`, without what the graphics card does afterwards. A single measurement: the limits of the spec are checked in T032 and T073.

Seen in pictures of that home, also with ten steps and with five floors: it looks like the mockup. One thing was corrected: lines of walls ran on across the walls they meet. They now follow the outline around all walls, as on the plan.

Where two walls meet at a very sharp angle, a room can lie inside one of them, with an area below zero. Its floor isn't drawn there.

### A rare failure in the plan, not from this feature

"Random edits keep the plan possible…" failed once in phase 2, which changes nothing in `src/core/`. Its example was lost. 12 more runs of it, and 120,000 random plans at once, all passed, and none of its counters is near its limit. So there is a case in about 300,000 plans that breaks a rule. A longer search was started.

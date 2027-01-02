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

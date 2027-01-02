# Validation: 3D View

What was checked, and what it gave. The checks are those of [quickstart.md](quickstart.md).

## Before the feature (T007, 2027-01-02)

On the code of commit `f981b34`: main with floors and levels finished, and the documents of this feature. The browser tests were put off at first, and then run on a copy of that commit.

| Check | Result |
| --- | --- |
| `npm run check` and `npm run build` | Passed |
| `npx vitest run` | 2,130 tests in 85 files, all passed |
| `npx playwright test` | 1,147 tests passed and 17 skipped in Chrome, Edge, the online page and WebKit, in 13.4 minutes. With those of speed: 1,179 |
| Times of `tests/e2e/speed.spec.ts` | 32 tests passed, alone on the computer. Dragging on the plan: half within 16 to 18 ms, 95% within 18 to 34 ms, all within 46 ms. Another floor: within 36 ms. A change by an assistant: within 46 ms |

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

Drawing everything again after the ceiling changed, which makes all 50 walls new, took about 12 ms on a page with the furnished home of `tests/core/fifty-walls.ts`, without what the graphics card does afterwards. A single measurement: the limits of the spec are checked in T033 and T073.

Seen in pictures of that home, also with ten steps and with five floors: it looks like the mockup. One thing was corrected: lines of walls ran on across the walls they meet. They now follow the outline around all walls, as on the plan.

Where two walls meet at a very sharp angle, a room can lie inside one of them, with an area below zero. Its floor isn't drawn there.

## Looking and changing in 3D (phases 3 and 4, 2027-01-02)

Both phases were built together, and are in one commit.

| Check | Result |
| --- | --- |
| `npm run check` and `npm run build` | Passed |
| `npx vitest run` | 2,334 tests, all passed |
| `solid.spec.ts`, `files.spec.ts` and `build.spec.ts`, in Chrome and Edge | Passed |
| All other browser tests | Run at the end, see below |
| A home with 50 walls, 30 openings, 60 pieces and 10 steps | There in 3D after 86 ms the first time, and within 18 ms in 95% of the next ones. The limit is 1 second |
| Turning that home | 95% of the movements on screen within 18 ms |
| Dragging on its plan | As before the feature: 95% within 26 to 33 ms |

**The downloaded page is larger than planned**: 401 kB when compressed, where the plan allowed 400. Before the feature it had 248. Three.js takes most of the difference. The page for the web has 384 kB. Its limit stays at 400 kB, because visitors wait for it.
The downloaded one is opened from disk, and its limit in `build.spec.ts` is 420 kB now. The project owner agreed to this on 2027-01-02.

### A rare failure in the plan, not from this feature

"Random edits keep the plan possible…" failed once in phase 2, which changes nothing in `src/core/`. Its example was lost. 12 more runs and 120,000 random plans passed, so a longer search was started. It found two cases, after 134,909 and 33,939 plans.
So the test is right, and there is a defect in the levels of `src/core/`, in about one of 170,000 random plans.

**What happens**: a wall is moved, or its thickness is changed. A level whose edges stay exactly the same then loses its height, and lies at 0 again: "A level with the same edges keeps its height".

| Edit | Height before | After | To see it again |
| --- | --- | --- | --- |
| `move-wall` by 17 cm | 15 cm | 0 | `seed: -1366563024, path: "134908:3:1:1:9:25:26:27:31:27:51:51:50:50:53:50:50:50:53:53:50:55:57:53:54:54:58:57:60:57:56:56:63:65:60:59:60:60:59:59:59:60:59:63:60:59:61:59:61:59:60:59:60:59:60:61:62:62:62:59:59:59:59:72:61:60:62:59:63:61:60:61:59:60:60:65:60:59:62:62:62:63:62:64:64:62:64:62:62:70:62:62:62:67:67:64:65:65:65:65"` |
| `set-thickness` to 84.9 cm | 30 cm, with a ceiling of its own | 0 | `seed: -572819562, path: "33938:3:1:3:12:12:23:19:13:13:13:13:25:23:23:23:23:39:47:49:45:45:40:40:40:40:40:40:40:40:40:40:40:40:40:40:40:40:40:40:40:40:40:40:40:40:40:40:40:40:40:40:40"` |

Both are replayed by giving seed and path to `fc.assert` in `tests/core/random-edits.test.ts`, as long as its actions don't change. This feature doesn't touch `src/core/`, so it was fixed by [a change of its own](https://github.com/theplatypus/archi/pull/3), which is merged into this branch since 2027-01-02.

## Pulling furniture (phase 5, 2027-01-02)

| Check | Result |
| --- | --- |
| `npm run check` and `npm run build` | Passed |
| `npx vitest run` | 2,359 tests, all passed. Two more, of an assistant that waits for a pull, were added after that and passed with their file |
| `solid-furniture.spec.ts`, `solid.spec.ts`, `files.spec.ts` and `build.spec.ts`, in Chrome and Edge | 106 tests passed |
| 300 random pulls | Only the chosen direction changes, and the plan accepts the same place |
| Pulling a piece in the full home | 95% of the movements on screen within 18 ms, all within 29 ms. The limit is 50 ms |
| The same, held where there is no place | 95% within 17 ms, all within 28 ms |

A pointer that can't reach the line, such as beyond the horizon, is tested without a screen only.

**The project owner hasn't tried how pulling feels yet (T070).** Work went on because they asked for the next steps while they were away. Stories 4 to 6 don't build on pulling.

## Several floors (phase 6, 2027-01-02)

The floors below, their slabs and the ground were built in phase 2, and Fit already used all of them. What was new here: tests, and one correction. On an empty floor over others, 3D said that there was nothing to see, although the others were shown.

| Check | Result |
| --- | --- |
| 1,000 random homes, with floors of different heights and any of them as the ground floor | The right floors are shown, each as high as the ceilings and slabs say |
| `solid.spec.ts` and `solid-furniture.spec.ts`, in Chrome and Edge | Passed, after one test of the keyboard was corrected: turning to the left and back sometimes led to exactly the first picture |
| Turning the highest of 5 floors with 50 walls, 30 openings and 60 pieces each | 95% of the movements on screen within 19 ms, all within 20 ms |
| Pulling a piece there, and against a wall | 95% within 18 ms, all within 30 ms |
| Typing the height of a piece there | All within 16 ms |

Nothing had to be left out for speed. This was measured on the computer of the project, and not yet on an ordinary laptop (T077).

## Changes by an assistant (phase 7, 2027-01-02)

| Check | Result |
| --- | --- |
| The acceptance scenarios with a real test assistant, in Chrome | Passed: outlined as long as the message is there, the viewpoint stays, a refusal changes nothing, a change waits for the end of a pull, one on another floor leaves the picture as it is |
| The same through the relay, on the online page, in Chrome and WebKit | Passed |

After a pull, an assistant that had read the home before it is told to read it again, as on the plan.

## Standing in a room (phase 8, 2027-01-02)

| Check | Result |
| --- | --- |
| `npm run check`, `npm run build` and `npx vitest run` | Passed |
| More than 1,000 random walks in random plans, half of them towards doors | None led through a wall. Checked in another way than the one that stops the user |
| The acceptance scenarios in `solid-inside.spec.ts`, in Chrome and Edge | Passed |
| Walking and turning in the full home, and on the highest of 5 such floors | 60 images per second, each within 17 ms. At least 30 are asked for (SC-006) |

The tests found one defect, which was corrected: the edge of a door or the end of a wall held the user, instead of letting them slide past.

Two things differ from the code of the mockup, not from how it feels. Corners are round for the one who walks, so that they slide around them, and a door narrower than a person still lets them through, as the mockup does.

## Finishing (phase 9, 2027-01-02)

| Check | Result |
| --- | --- |
| The view bar, the dialog and the toolbar in 3D beside the mockup, at 1,440, 1,000 and 760 pixels, in Chrome and Edge | The same. The dialog was a few pixels off before |
| 1,000 random edits, undos and switches in random homes, with more than 300 of each | The kept scene is the same as a fresh one, and switching alone changed nothing |
| Time until a first visitor can draw, with 5 Mbit/s and a processor slowed down 4 times | 1.53 s at most. The limit is 3 s. Nothing of 3D is made before the first click |
| 3D beside the open chat | The home stays in sight in the space that is left |

### The quickstart, from disk and without the internet

`dist/archi.html` was opened as a file in Chrome with the connection cut. The 39 tests of the 3D view that use the page of Archi passed there, in the same way as from a server, and so did one walk through a furnished home with a
basement, a ground floor and an upper floor. Its pictures were looked at too. The four tests of the renderer alone need their own page from a server, and were left out.

| Rows | Checked by |
| --- | --- |
| 1 to 4 | `solid.spec.ts`, "the home in 3D" |
| 5 | `screen.spec.ts` for the controls, and pictures of the home beside the mockup. The owner compares the look and the feel (T097) |
| 6, 7 | `solid.spec.ts`, "changing something in 3D", and the walk |
| 8 to 11 | `solid-furniture.spec.ts` |
| 12 | `solid.spec.ts`, "a tool shows the plan, ready to place something" |
| 13, 14 | `solid.spec.ts`, "a home with several floors", and the walk |
| 15 | `solid-inside.spec.ts`, and the walk |
| 16 | `solid.spec.ts`, "turns the other way when the user prefers that, also after reloading" |
| 17 | `solid-furniture.spec.ts`, "a project that was changed by pulling opens again as it was" |
| 18 | `solid.spec.ts`, "an empty floor says so, and leads back" |
| 19 | `screen.spec.ts`, in the smallest window and at 760 pixels |
| `--disable-3d-apis` | Chrome was started with it: one sentence, the plan, and a wall could be selected |

### All tests

| Check | Result |
| --- | --- |
| `npm run check`, `npm run build` | Passed |
| `npx vitest run` | 2,394 tests in 101 files, all passed |
| `npx playwright test` in Chrome, Edge, the online page and WebKit, with assistants and the chat | 1,306 tests passed and 19 skipped. In the first run, three tests failed, in seven places, because they didn't know "Settings…" in the menu, and those of Edge with assistants didn't start because of that. The tests were corrected, not Archi, and were run again with those that hadn't started |
| `npx playwright test --project=speed`, alone on the computer | 43 tests passed |
| Dragging on the plan | 95% within 18 to 34 ms, as before the feature. All within 45 ms, before 46 ms |
| 3D for the first time, and later | 85 ms, then within 18 ms in 95% |
| Turning and pulling in 3D, also with five floors | 95% within 19 ms, all within 32 ms |
| Walking | Each image within 17 ms |

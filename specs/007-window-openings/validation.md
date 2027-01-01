# Validation: Window Openings

What was checked, and what it gave. The checks are those of [quickstart.md](quickstart.md).

## Before the feature (T001, 2026-12-31)

On the unchanged code of commit `2d6ee80`. The computer was in use: its load went from 7.6 to 3.9 during the run, and the mockup was open in another browser for part of it.
The speed tests ran near the end, on their own.

| Check | Result |
| --- | --- |
| `npm run check` | Passed |
| `npm test` | 1,542 tests in 69 files, all passed |
| `npm run test:e2e` | 884 passed, 12 skipped, none failed, in 13.8 minutes |

Time to show each of 60 movements, in milliseconds. The limit is 50 for 95% of them:

| Drag | Half within | 95% within | All within |
| --- | --- | --- | --- |
| An outer wall that five partitions follow | 16 | 32 | 33 |
| A partition that others follow | 17 | 32 | 40 |
| A wall held at its limit | 17 | 32 | 32 |
| A window along the outer wall, past others | 16 | 31 | 34 |
| A door from wall to wall | 16 | 32 | 39 |
| An outer wall that five partitions follow, in a furnished home | 16 | 33 | 34 |
| A partition that others follow, in a furnished home | 17 | 32 | 42 |
| A wall held at its limit, in a furnished home | 32 | 35 | 45 |
| A window along the outer wall, past others, in a furnished home | 16 | 32 | 34 |
| A door from wall to wall, in a furnished home | 16 | 31 | 36 |
| The outer wall at the bottom, up to furniture in six rooms, in a furnished home | 16 | 33 | 40 |
| A piece through many rooms, in a furnished home | 16 | 31 | 34 |
| A piece held where there is no place for it, in a furnished home | 16 | 32 | 33 |
| An outer wall that five partitions follow, beside the narrowest chat | 16 | 32 | 40 |
| An outer wall that five partitions follow, beside the widest chat | 16 | 18 | 22 |
| An outer wall that five partitions follow, while an assistant works | 16 | 33 | 36 |
| A wall held at its limit, while an assistant works | 31 | 42 | 45 |

Besides: 30 changes by an assistant took 19, 27 and 50 ms, and 40 changes through the relay 9, 20 and 22 ms.

## Phase 2, the shared core and the file (2027-01-01)

`npm run check` and the 1,591 unit tests pass. In the browsers, 884 tests pass, 12 are skipped and none fails. In the speed tests, 95% of the movements of each drag
show within 49 ms. That one is a wall held at its limit in a furnished home, which took 35 ms before. The others stay within 38 ms.

## Phase 3, seeing how a window opens (2027-01-01)

`npm run check` and the 1,605 unit tests pass. In the browsers, 895 tests pass and one failed: a wall held at its limit in a furnished home, where 95% of the
movements showed within 50 ms, and the limit is less than 50. Another program was using the computer, with a load above 60. The same drag was then measured in turn on
the code before the feature and on this one, six times each, under that load:

| Code | 95% within, in milliseconds | Failed |
| --- | --- | --- |
| Before the feature | 47, 49, 50, 51, 51, 51 | 3 of 6 |
| Phase 3 | 46, 48, 49, 49, 49, 49 | None |

So the feature doesn't slow it down. This drag is the nearest to the limit, and is to be measured again on a quiet computer.

## Phase 4, choosing how a window opens (2027-01-01)

`npm run check` and the 1,609 unit tests pass. In the browsers, 914 tests pass, 13 are skipped and none fails. On a quieter computer, 95% of the movements of the
slow drag of phase 3, a wall held at its limit in a furnished home, show within 38 ms.

A first run found that the height above the floor had to be scrolled to in the smallest window of the browser. Up to 700 pixels high, the settings of a window are now
a little closer to each other than in the mockup, and all show at once, with an error too.

## Phase 5, a French window (2027-01-01)

`npm run check` and the 1,611 unit tests pass. In the browsers, 920 tests pass, 13 are skipped and none fails. 95% of the movements of every drag show within 38 ms.

The tests found nothing to correct in how French windows and their marks are drawn. They found a sentence that explained nothing: "The base cabinet is 0 cm above the
floor, the window goes up to 215 cm". When the piece and the window both start at the floor, it is now "The base cabinet is in front of the window".

## Phase 6, asking an assistant (2027-01-01)

`npm run check` and the 1,618 unit tests pass. In the browsers, the 165 tests of an assistant that changes the plan, on this computer and through the relay, and of those
they need first, pass. The whole suite runs in phase 7.

The descriptions of the three commands already said what the contract asks. That of the whole plan now explains each way of opening, and how to tell which room a window opens into.

## Phase 7, final checks (2027-01-01)

| Check | Result |
| --- | --- |
| `npm run check` | Passed |
| `npm test` | 1,618 tests in 69 files, all passed |
| `npm run test:e2e` | 935 passed, 13 skipped, none failed, in 12.5 minutes |

### The mockup (T043)

A new test compares each way of opening at 1,440 and 1,000 pixels: the settings, every part of the sign and the toolbar. It found two differences, which are corrected: the
arrow of a sliding window wasn't nearer to the pane that slides, and the fields of doors and windows were 2 pixels too close to each other. These stay, on purpose:

- The point of the arrow grows with the plan, as for doors. In the mockup it is always 5 pixels.
- The toolbar of a sliding window is 4 cm of the plan further away, to keep clear of that point.
- The settings button is dark while the settings are open, as for the rest of Archi.

### Speed (T044, SC-007)

The large home now has a window of each type, and a second one with one leaf. Time to show each of 60 movements, in milliseconds, with the limit at 50 for 95% of them:

| Drag | 95% before the feature | 95% now | All now |
| --- | --- | --- | --- |
| An outer wall that five partitions follow | 32 | 33 | 33 |
| A partition that others follow | 32 | 32 | 35 |
| A wall held at its limit | 32 | 33 | 44 |
| A window along the outer wall, past others | 31 | 32 | 34 |
| A door from wall to wall | 32 | 31 | 33 |
| An outer wall that five partitions follow, in a furnished home | 33 | 33 | 39 |
| A partition that others follow, in a furnished home | 32 | 32 | 41 |
| A wall held at its limit, in a furnished home | 35 | 36 | 45 |
| A window along the outer wall, past others, in a furnished home | 32 | 31 | 34 |
| A door from wall to wall, in a furnished home | 31 | 30 | 45 |
| The outer wall at the bottom, up to furniture in six rooms, in a furnished home | 33 | 33 | 40 |
| A piece through many rooms, in a furnished home | 31 | 32 | 33 |
| A piece held where there is no place for it, in a furnished home | 32 | 32 | 33 |
| An outer wall that five partitions follow, beside the narrowest chat | 32 | 33 | 41 |
| An outer wall that five partitions follow, beside the widest chat | 18 | 18 | 22 |
| An outer wall that five partitions follow, while an assistant works | 33 | 33 | 38 |
| A wall held at its limit, while an assistant works | 42 | 42 | 46 |

Besides: 30 changes by an assistant took 15, 23 and 43 ms (half, 95% and all within), and 40 changes through the relay 9, 20 and 21 ms.

### Random edits (T045, SC-006)

One run of the test asks for about 30,000 edits, of which about 15,000 change the plan. 60 runs with other seeds asked for 1,826,710, and no window opened in another way
without being asked to or going to another wall.

Before that, one run failed. A window had been moved to where two walls meet at 9°, and their thicknesses overlap. The check looks at a point on each side of the wall, and one was inside
the other wall, so it found another answer than Archi. The check now leaves out the side of a window in walls with such a sharp corner, as it already did for the place of openings. Archi hasn't
changed. In that place, which side is the inside isn't certain.

### The quickstart (T047)

Steps 1 to 16 were gone through by a script in `dist/archi.html`, from the disk, and the screenshots looked at. Steps 1, 2 and 4 to 14 were offline. All gave what was expected, and no dialog opened. Undoing back to step 2 took 11
steps, one for each change. In step 15 the wall was split and a room added on its other side. Moving the halves is left to the random edits.

The example opens with its six windows, and that of furniture is refused: "This project uses format 3. This version of Archi opens format 4." Saving and reopening offline is in
`tests/e2e/files.spec.ts`.

### A real assistant (T048, SC-008)

The project owner tried this version with an assistant other than Claude, and validated it on 2027-01-01. The number of successes out of 10 wasn't noted.

The project owner decided on the merge on the same day (T050). The checks with people (T049), and the comparison by eye with the mockup (T050), are still to do.

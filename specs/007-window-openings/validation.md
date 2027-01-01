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

# Validation: Several Levels, Part B

What was checked, and what it gave. The checks are those of [quickstart.md](quickstart.md).

## Before Part B (T103, 2027-01-02)

On the unchanged code of commit `a7b5433`, which holds Part A and everything in main. Archi Chat was in use on this computer. The tests that need its two ports couldn't run or failed, and wait until it is closed.

| Check | Result |
| --- | --- |
| `npm run check` | Passed |
| `npm test` | 1,862 tests in 79 files: 1,857 passed. The 5 that failed are those of `tests/chat/ending.test.ts`, which need the ports of Archi Chat |
| Browser tests without those of the chat and of speed | 921 passed, 15 skipped, none failed. 6 of them failed at first, because Chrome and Edge looked for assistants at the same time. They passed one browser after the other, as they are meant to run |
| Browser tests of the chat | Not run |

Time to show each of 60 movements, in milliseconds. The limit is 50 for 95% of them:

| Drag | Half within | 95% within | All within |
| --- | --- | --- | --- |
| An outer wall that five partitions follow | 16 | 32 | 38 |
| A partition that others follow | 17 | 31 | 35 |
| A wall held at its limit | 17 | 32 | 36 |
| A window along the outer wall, past others | 16 | 32 | 34 |
| A door from wall to wall | 16 | 32 | 43 |
| An outer wall that five partitions follow, in a furnished home | 16 | 31 | 34 |
| A partition that others follow, in a furnished home | 16 | 30 | 39 |
| A wall held at its limit, in a furnished home | 32 | 46 | 50 |
| A window along the outer wall, past others, in a furnished home | 16 | 30 | 34 |
| A door from wall to wall, in a furnished home | 16 | 27 | 45 |
| The outer wall at the bottom, up to furniture in six rooms, in a furnished home | 16 | 32 | 39 |
| A piece through many rooms, in a furnished home | 17 | 30 | 36 |
| A piece held where there is no place for it, in a furnished home | 16 | 32 | 40 |
| An outer wall that five partitions follow, with five floors | 16 | 28 | 34 |
| A partition that others follow, with five floors | 16 | 33 | 35 |
| A wall held at its limit, with five floors | 32 | 42 | 47 |
| Showing another floor, with five floors | 13 | 29 | 35 |
| An outer wall that five partitions follow, while an assistant works | 16 | 33 | 34 |
| A wall held at its limit, while an assistant works | 31 | 36 | 45 |

Besides: changes by an assistant took 15, 24 and 45 ms, and changes through the relay 9, 21 and 25 ms. The two drags beside the chat couldn't be measured.

The code was compared with what the plan assumes (T102): main was merged without conflict, and the files, format 5, Archi 0.5.0 and relay number 3 are as expected. Only the order of delivery had to be corrected: Part A isn't merged first.

## Phase 2 (T104 to T109, 2027-01-02)

The model, format 6, Archi 0.6.0 and relay number 4. Steps and levels can be stored, but no command makes them yet. Archi Chat 0.5.0 was in use on this computer, and answered on the two ports that its tests need.

| Check | Result |
| --- | --- |
| `npm run check` and `npm run build` | Passed |
| `npm test` | 1,899 tests in 79 files, all passed |
| 13 mistakes made on purpose | Each one made a test fail |
| Browser tests in Chrome, Edge and Safari's engine, and online | All passed, once 6 tests of furniture in front of doors were corrected: their door was written by hand without a place in the wall. Those 54 tests passed again in three browsers |
| Connection tests in Chrome and Edge | 74 of 77 passed in each. The same 3 failed in both, because Archi Chat answered in place of the test: its answer names version 0.5.0. They are to be run again once it is closed |
| Browser tests of the chat | Not run, for the same reason |

Time to show each movement, in milliseconds. The limit is 50 for 95% of them:

| Drag | Half within | 95% within | All within |
| --- | --- | --- | --- |
| An outer wall that five partitions follow | 16 | 31 | 36 |
| A partition that others follow | 17 | 32 | 34 |
| A wall held at its limit | 17 | 32 | 35 |
| A window along the outer wall, past others | 16 | 32 | 34 |
| A door from wall to wall | 16 | 31 | 34 |
| An outer wall that five partitions follow, in a furnished home | 16 | 30 | 35 |
| A partition that others follow, in a furnished home | 16 | 31 | 43 |
| A wall held at its limit, in a furnished home | 32 | 43 | 49 |
| A window along the outer wall, past others, in a furnished home | 16 | 31 | 33 |
| A door from wall to wall, in a furnished home | 16 | 28 | 46 |
| The outer wall at the bottom, up to furniture in six rooms, in a furnished home | 17 | 32 | 35 |
| A piece through many rooms, in a furnished home | 16 | 29 | 33 |
| A piece held where there is no place for it, in a furnished home | 16 | 30 | 34 |
| An outer wall that five partitions follow, with five floors | 16 | 29 | 32 |
| A partition that others follow, with five floors | 17 | 32 | 34 |
| A wall held at its limit, with five floors | 32 | 42 | 48 |
| Showing another floor, with five floors | 13 | 30 | 35 |
| An outer wall that five partitions follow, while an assistant works | 16 | 32 | 35 |
| A wall held at its limit, while an assistant works | 31 | 42 | 47 |

The two drags beside the chat couldn't be measured.

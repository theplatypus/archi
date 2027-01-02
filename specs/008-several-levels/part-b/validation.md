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

## Phase 3 (T110 to T127, 2027-01-02)

Levels in the core: steps, heights, the five commands and what an assistant reads. Nothing of them is drawn yet. Archi Chat 0.5.0 was still in use on this computer.

| Check | Result |
| --- | --- |
| `npm run check` and `npm run build` | Passed |
| `npm test` | 1,986 tests in 83 files, all passed, twice in a row |
| 20 mistakes made on purpose | Each one made a test fail. One did so only once its test was made harder |
| Random edits with steps and heights | 75,000 sequences with about 430,000 changes, none wrong. Before that, they had found two mistakes, which now have tests of their own: a step through two rooms mixed up their heights, and a wall that stands free across the edge of a platform divided the room wrongly |
| Browser tests without those of the chat and of speed | 843 passed, 15 skipped and 4 failed, and then 73 passed and 4 failed for connections in Edge. One of the 4 had an old list of tools. It was corrected, a test of the five new tools was added, and that file passed in both browsers. The other 3 are those of phase 2, where Archi Chat answers in place of the test |
| Browser tests of the chat | Not run, for the same reason |

Between walls at a very small angle, where they overlap, a room has no space to divide. It stays one level.

Levels in the core alone (T127), in the home with 50 walls, 30 openings and 60 pieces, with 10 steps at five heights. In milliseconds for one movement of a wall, with all that follows from it. Levels may take 1:

| Wall | Half within, without steps | With steps | 95% within, without steps | With steps |
| --- | --- | --- | --- | --- |
| Top, the slowest | 3.20 | 3.50 | 5.10 | 4.78 |
| Left | 1.50 | 1.90 | 2.17 | 2.75 |
| Right | 1.52 | 1.92 | 2.21 | 2.70 |
| A partition from top to bottom | 1.52 | 1.96 | 2.22 | 2.71 |
| The one beside it | 1.47 | 1.93 | 2.17 | 2.82 |
| A short partition | 1.60 | 1.94 | 2.35 | 2.70 |

On screen, without steps, in milliseconds. The limit is 50 for 95% of them:

| Drag | Half within | 95% within | All within |
| --- | --- | --- | --- |
| An outer wall that five partitions follow | 16 | 33 | 34 |
| A partition that others follow | 16 | 31 | 33 |
| A wall held at its limit | 18 | 33 | 44 |
| A window along the outer wall, past others | 16 | 33 | 34 |
| A door from wall to wall | 16 | 31 | 42 |
| An outer wall that five partitions follow, in a furnished home | 16 | 31 | 41 |
| A partition that others follow, in a furnished home | 16 | 32 | 41 |
| A wall held at its limit, in a furnished home | 32 | 41 | 50 |
| A window along the outer wall, past others, in a furnished home | 16 | 31 | 33 |
| A door from wall to wall, in a furnished home | 16 | 29 | 48 |
| The outer wall at the bottom, up to furniture in six rooms, in a furnished home | 17 | 30 | 35 |
| A piece through many rooms, in a furnished home | 16 | 29 | 33 |
| A piece held where there is no place for it, in a furnished home | 16 | 28 | 34 |
| An outer wall that five partitions follow, with five floors | 16 | 29 | 34 |
| A partition that others follow, with five floors | 17 | 31 | 36 |
| A wall held at its limit, with five floors | 32 | 44 | 50 |
| Showing another floor, with five floors | 14 | 29 | 36 |
| An outer wall that five partitions follow, while an assistant works | 16 | 31 | 45 |
| A wall held at its limit, while an assistant works | 32 | 37 | 46 |

The two drags beside the chat couldn't be measured.

## Phase 4 (T128 to T138, 2027-01-02)

Before the owner's trial (T139).

| Check | Result |
| --- | --- |
| `npm run check` and `npm run build` | Passed |
| `npm test` | 2,060 tests in 85 files, all passed. Earlier runs, while tests of another project kept the computer busy, went past the time limit of up to four tests. The commit before this phase did so too |
| 21 mistakes made on purpose | 12 made a test fail, and 6 more once tests were sharpened. Two change nothing that anyone could notice, because the rules of the plan refuse the result. The last one showed a comparison that wasn't needed, which is gone |
| Browser tests without those of the chat and of speed | 821 passed, 15 skipped and 3 failed: one test, in three browsers, which was wrong itself. It was corrected, and `levels.spec.ts` then passed in all three, 54 in total |
| Connections of assistants | 78 passed in Chrome and 78 in Edge, with the 3 that failed in phases 2 and 3 |
| Browser tests of the chat, and the two drags beside it | Not run. The owner asked to wait with them |

On screen, in milliseconds, in the home with 50 walls, 30 openings, 60 pieces and 10 steps. The limit is 50 for 95% of them:

| Drag | Half within | 95% within | All within |
| --- | --- | --- | --- |
| An outer wall that five partitions follow | 16 | 32 | 36 |
| A partition that others follow | 18 | 33 | 44 |
| A wall held at its limit | 31 | 43 | 50 |
| A window along the outer wall, past others | 15 | 32 | 35 |
| A door from wall to wall | 16 | 23 | 32 |
| The outer wall at the bottom, up to furniture in six rooms | 16 | 31 | 36 |
| A piece through many rooms | 15 | 32 | 33 |
| A piece held where there is no place for it | 16 | 32 | 39 |
| A step | 16 | 32 | 41 |

The other 20 measurements, without steps, stay under their limits too. The slowest is a wall held at its limit with five floors: 95% within 49, which leaves almost nothing. Another program was using the computer again by then, and phase 3 measured 44. Measure it again in phase 7.

## Phase 5 (T139 to T147, 2027-01-02)

The owner approved the feel of steps (T139), and asked to go on without stopping for T148.

| Check | Result |
| --- | --- |
| `npm run check` and `npm run build` | Passed |
| `npm test` | All 2,086 tests in 85 files passed, in two runs. In the first one, 5 tests of the chat failed because tests of another project used its ports. The second one was in a copy without git, where the 4 that build the pages couldn't run |
| 14 mistakes made on purpose | 12 made a test fail, and one more once a test was added. The last one showed a comparison that wasn't needed, which is gone |
| Browser tests without those of the chat and of speed | 863 passed and 15 skipped, in Chrome, Edge, WebKit and the online page |
| Connections of assistants | 78 passed in Chrome and 78 in Edge |
| Browser tests of the chat | Not run. They wait for the owner |

On screen, all 31 measurements stay under their limits, with the two drags beside the chat, which couldn't be measured before. The slowest is a wall held at its limit in
the home with 10 steps: 95% within 49 ms, with a limit of 50. With five floors it is 45, and a step 31.

## Phase 6 (T149 to T155, 2027-01-02)

The browser tests ran on phases 6 and 7 together.

| Check | Result |
| --- | --- |
| `npm run check` and `npm run build` | Passed |
| `npm test` | 2,129 tests in 85 files, all passed |
| 14 mistakes made on purpose | 12 made a test fail, and the other two once tests were added or sharpened |
| Found by the new tests, and corrected | The settings of a level stayed open when its step had been replaced by another one with the same id. The refusal of two steps that cross named the new one, which the assistant doesn't know yet, and not the one in the way |
| Browser tests without those of the chat and of speed | 875 passed and 15 skipped, in Chrome, Edge, WebKit and the online page |
| Connections of assistants, with five new tests of levels | 83 passed in Chrome and 83 in Edge |
| Browser tests of the chat, with a real or a pretended Codex | Not run. They wait for the owner |

## Phase 7 (T156 to T159, 2027-01-02)

**Beside the mockup (T156)**: at 1,440 and 1,000 pixels, a test compares the tools of Build, the settings of a level, a door and a plain opening, and the labels. Corrected: some
distances in the settings of a level, and the first field of a plain opening, which was 6 pixels too high.

**Random edits (T157)**: with a real run of the commands, each followed by a check of all rules, and by undo.

| | One floor | Several floors |
| --- | --- | --- |
| Edits asked for | 35,966 | 11,508 |
| That changed something | 16,112 | 4,922 |
| That were refused, with a reason | 15,454 | 5,935 |
| New steps, moved steps, and heights given | 695, 302 and 1,150 | 276, 85 and 423 |
| Edits that broke a rule, another floor, a lock or undo | 0 | 0 |

**Quickstart (T159)**

| Part | Result |
| --- | --- |
| Check the shared layer | Each row has its own tests in `tests/core`, and they pass |
| By hand, 1 to 8 and 16 to 19 | As expected, in the built `dist/archi.html` in Chrome, by a script that moves the mouse |
| By hand, 9 to 15 | As expected, in the tests 5.1 to 5.7 of `tests/e2e/levels.spec.ts`, in three browsers |
| By hand, 20, and everything with an assistant or with people | Left for the owner (T160 to T162) |

**Speed**: a wall held at its limit, in the home with 10 steps, took up to 50 ms for 95% of the movements, which is the limit. Phase 5 was as slow. The whole plan was drawn again at each
movement although nothing had changed, and the free parts of walls were worked out twice. Now, in milliseconds:

| A wall held at its limit | 95% before | 95% now |
| --- | --- | --- |
| With 50 walls and 30 openings | 33 | 32 |
| In a furnished home | 38 | 33 |
| In a furnished home with ten steps | 50 | 33 |
| With five floors | 46 | 31 |
| While an assistant works | 42 | 34 |

No other drag takes more than 32 ms for 95% of its movements, and another floor is shown within 29.

| Check | Result |
| --- | --- |
| `npm run check` and `npm run build` | Passed |
| `npm test` | 2,130 tests in 85 files, all passed |
| 6 mistakes made on purpose in the faster code | 5 made a test fail. The last one only makes it slower |
| Browser tests without those of the chat | 875 passed and 15 skipped, 83 in Chrome and 83 in Edge with assistants, and all 31 of speed. After that, only the place of the first field of a plain opening changed: the comparisons with the mockup, and the tests of levels and of settings, passed again |
| Browser tests of the chat | Not run. They wait for the owner |

## After phase 7 (2027-01-02)

| Check | Result |
| --- | --- |
| Browser tests of the chat, which had waited since phase 1 | 51 passed in Chrome and 51 in Edge, at commit `02c6195` |
| With an assistant (T160) | The owner tried it with Archi Chat, and said "Tested successfully". Results of single requests weren't noted, and the instructions needed no correction |

## On GitHub's computers (2027-01-02)

Floors and levels ran on Linux for the first time in the pull request. Three tests failed, in each browser:

- **The top bar was wider than its space** between 740 and 780 pixels, because the font there is wider. Long names did the same on a Mac, up to 960 pixels. Now the two names get shorter when there is no space. A new test checks 11 widths, with two fonts and with long names.
- **The comparison of levels with the mockup** takes more than 30 seconds there, and has the longer time that those of furniture and windows already had.

After that, on a Mac: 879 browser tests passed and 17 skipped, 30 in Chrome and 30 in Edge with assistants and beside the chat, and 2,130 unit tests passed.

# Validation: Several Levels, Part A

What was checked, and what it gave. The checks are those of [quickstart.md](quickstart.md).

## Before the feature (T005, 2027-01-01)

On the unchanged code of commit `1cd1884`, which is that of window openings with the documents of this feature. The computer was in use during the run: type checks, unit tests and short builds of the next phase ran beside it.
Nothing ran beside the speed tests from the second one on. The very first may have had a short build beside it.

| Check | Result |
| --- | --- |
| `npm run check` | Passed |
| `npm test` | 1,618 tests in 69 files, all passed |
| `npx playwright test`, after `npm run build` | 935 passed, 13 skipped, none failed, in 12.7 minutes |

Time to show each of 60 movements, in milliseconds. The limit is 50 for 95% of them:

| Drag | Half within | 95% within | All within |
| --- | --- | --- | --- |
| An outer wall that five partitions follow | 16 | 32 | 34 |
| A partition that others follow | 17 | 32 | 34 |
| A wall held at its limit | 17 | 33 | 44 |
| A window along the outer wall, past others | 16 | 32 | 34 |
| A door from wall to wall | 16 | 31 | 35 |
| An outer wall that five partitions follow, in a furnished home | 16 | 33 | 39 |
| A partition that others follow, in a furnished home | 16 | 32 | 42 |
| A wall held at its limit, in a furnished home | 32 | 45 | 50 |
| A window along the outer wall, past others, in a furnished home | 16 | 31 | 33 |
| A door from wall to wall, in a furnished home | 16 | 29 | 31 |
| The outer wall at the bottom, up to furniture in six rooms, in a furnished home | 16 | 32 | 40 |
| A piece through many rooms, in a furnished home | 16 | 30 | 34 |
| A piece held where there is no place for it, in a furnished home | 16 | 30 | 33 |
| An outer wall that five partitions follow, beside the narrowest chat | 16 | 33 | 34 |
| An outer wall that five partitions follow, beside the widest chat | 16 | 18 | 21 |
| An outer wall that five partitions follow, while an assistant works | 16 | 33 | 35 |
| A wall held at its limit, while an assistant works | 31 | 36 | 45 |

Besides: 30 changes by an assistant took 15, 24 and 45 ms, and 40 changes through the relay 15, 34 and 45 ms.

The code was compared with what the plan assumed (T004): same files, format 4, Archi 0.4.0 and relay number 2. Nothing had to be corrected but the branch.

## Phase 2: a home with one floor (2027-01-01)

Archi looks and behaves as before, and saves format 5.

| Check | Result |
| --- | --- |
| `npm run check` | Passed |
| `npm test` | 1,664 tests. All passed but `tests/relay/load.test.ts`, which ran on the page of an earlier build. It passes on the new one |
| `npx playwright test` in Chrome, Edge, WebKit and the page for the web | Passed but one, which met tests of another copy of Archi on the same ports. Repeated three times alone, it passed |
| The tests with assistants in Edge | 110 passed. 12 of the chat couldn't run: see below |
| Speed | 95% of the movements within 40 ms or less. 2 tests beside the chat couldn't run: see below |

An installed Archi Chat of an earlier version was in use on this computer from the middle of the run in Edge. It had the ports of the helper, so these 14 tests of the chat met it instead of theirs, and the page said that the
versions don't match, as it should. The same 12 passed in Chrome before that.

## Phase 3: several floors in the core (2027-01-01)

Assistants can add, change and delete floors. On screen, there is still one floor at a time and no way to choose it.

| Check | Result |
| --- | --- |
| `npm run check` | Passed |
| `npm test` | 1,723 tests in 76 files, all passed |
| `npx playwright test` in Chrome, Edge, WebKit and the page for the web, with assistants in Chrome and Edge | The test that tries every tool didn't know the three new ones. With them added, it passes in both browsers. The rest passed but those below |
| Speed | 17 drags and changes. 95% of the movements within 37 ms or less |

The same installed Archi Chat was still in use. Three tests about who may talk to Archi heard its greeting, "version 0.4.0", in both browsers, and one more in Edge. The tests of the chat weren't run. All of these run again in the next
phase in which the ports are free.

## Phase 4: add floors and go from one to the other (2027-01-01)

| Check | Result |
| --- | --- |
| `npm run check` | Passed |
| `npm test` | 1,740 tests in 77 files, all passed |
| `npx playwright test` in Chrome, Edge, WebKit and the page for the web, with assistants in Chrome and Edge | 790 passed, 14 skipped, none failed |
| Speed | 17 drags and changes. 95% of the movements within 44 ms or less |

Archi Chat was still in use, so the tests of the chat, and those of who may talk to Archi, weren't run in this phase.

## Phase 5: line up floors (2027-01-01)

| Check | Result |
| --- | --- |
| `npm run check` | Passed |
| `npm test` | 1,755 tests in 78 files, all passed |
| `npx playwright test` in Chrome, Edge, WebKit and the page for the web, with assistants in Chrome and Edge | 811 passed, 14 skipped, none failed |
| Speed | 21 drags and changes, all within their limits |

With 5 floors of 50 walls, 30 openings and 60 pieces, none of which line up (SC-003), in milliseconds:

| What | Half within | 95% within | All within | Limit for 95% |
| --- | --- | --- | --- | --- |
| An outer wall that five partitions follow | 16 | 30 | 33 | 50 |
| A partition that others follow | 17 | 32 | 33 | 50 |
| A wall held at its limit | 33 | 48 | 49 | 50 |
| Another floor is shown | 13 | 30 | 36 | 200 |

The wall held at its limit is close to it. That drag was already the slowest before this feature, with 45.

Archi Chat was still in use. The tests of the chat, and those of who may talk to Archi, have to run on this code once its ports are free.

## Phase 6: heights, names and deleting (2027-01-01)

Compared on screen with the mockup: the list, the settings and the message after deleting look the same.

| Check | Result |
| --- | --- |
| `npm run check` | Passed |
| `npm test` | 1,787 tests in 79 files, all passed |
| `npx playwright test` in Chrome, Edge, WebKit and the page for the web, with assistants in Chrome and Edge | 832 passed, 14 skipped. One test failed in three browsers, because it lists the rows of the list of floors, which has one more for the settings. Corrected, its whole file passes in all four |
| Speed | 21 drags and changes, all within their limits. The slowest: 95% of the movements within 49 ms, for a limit of 50 |

Furniture that hangs high can now be marked in plans from before: a cabinet of 70 cm at 190 cm is higher than the usual ceiling of 250 cm.

Archi Chat was still in use. The 166 tests of the chat, and of who may talk to Archi, haven't run since phase 2 or 3, and have to run on this code once its ports are free.

## Phase 7: assistants on any floor (2027-01-01)

| Check | Result |
| --- | --- |
| `npm run check` | Passed |
| `npm test` | 1,862 tests in 79 files, all passed |
| `npx playwright test` in Chrome, Edge, WebKit and the page for the web, with assistants in Chrome and Edge | 847 passed, 14 skipped. One test of the settings of a floor failed in Chrome and in Edge |
| Speed | 21 drags and changes, all within their limits |

The failing test had found a fault of phase 6: when the list of floors closed, it took the focus back a moment later, so a height that was being typed by then was applied. It failed in 7 of 40 runs. Corrected, it passed in 80 of 80, and all
177 tests of floors, of the screen and of the page for the web passed again.

The four scenarios of story 6, without levels, run with the local tools and through the relay. In 300 random series of changes by a user and an assistant on two to four floors, every answer named exactly the floors that changed, and the user
stayed on theirs as long as it was there.

Archi Chat was still in use. The 166 tests of the chat, and of who may talk to Archi, have to run on this code once its ports are free.

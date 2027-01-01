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

# Validation: A Chat in Archi

**Date**: 2026-12-27. **Guide**: [quickstart.md](quickstart.md)

**Status**: in progress. The foundations are built. Nothing of the chat is on screen yet.

## Before any change (T004)

799 core and editor tests and 375 browser tests passed, with 10 skipped.

Speed with 50 walls and 30 openings, 60 movements for each drag, in the full test run:

| Drag | Half within | 95% within | All within |
| --- | --- | --- | --- |
| An outer wall that five partitions follow | 16 ms | 30 ms | 36 ms |
| A partition that others follow | 16 ms | 36 ms | 38 ms |
| A wall held at its limit | 31 ms | 38 ms | 44 ms |
| A window along the outer wall, past others | 15 ms | 28 ms | 31 ms |
| A door from wall to wall | 15 ms | 21 ms | 24 ms |

## The browser's question (T005)

- Chrome, tried by the project owner on 2026-12-27 from a page opened from disk: it asked at each try whether to open the application, with a box to always allow it.
- Still open: whether Chrome remembers the box, and Edge.

## Foundations (T006 to T015)

901 core and editor tests and 381 browser tests passed, with 10 skipped. The browser tests ran in two parts: the assistant tests and the speed were run again after the
correction below. No source file changed in between.

- **Nothing moved**: 20 screens (four window sizes, five situations) compared pixel by pixel with the version before. 19 were equal at once. The other was equal in five
  repeated comparisons, and nothing on it had moved.
- **The tests notice mistakes**: 17 mistakes put into the new code on purpose were all caught.
- **A test corrected**: "an assistant that isn't approved learns nothing" failed once, on a busy computer. It asked the tools while they still checked the page's proof. With that check
  slowed down it fails in the same way on the version before. It now waits for the answer.

Speed, as above. Another project was running its tests on the computer shortly before:

| Drag | Half within | 95% within | All within |
| --- | --- | --- | --- |
| An outer wall that five partitions follow | 16 ms | 32 ms | 34 ms |
| A partition that others follow | 16 ms | 32 ms | 34 ms |
| A wall held at its limit | 32 ms | 34 ms | 43 ms |
| A window along the outer wall, past others | 15 ms | 32 ms | 33 ms |
| A door from wall to wall | 16 ms | 29 ms | 34 ms |

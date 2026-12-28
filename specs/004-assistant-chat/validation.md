# Validation: A Chat in Archi

**Date**: 2026-12-27. **Guide**: [quickstart.md](quickstart.md)

**Status**: in progress. The chat works with a pretend agent, and with the real Codex and the account of the owner (T038).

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

## The working chat (T019 to T037)

965 unit tests and 419 browser tests passed, 8 of them for the speed, with 10 skipped. Chrome and Edge ran the built page from disk with the built helper and a pretend agent.

- **Limits**: measured with the real Codex 0.175 and a pretend AI service, see [research.md](research.md), section 4. Only Archi's tools were left.
- **The 20 attempts of SC-006** are written (`npm run probe`). They ran only with the pretend agent, which shows that the script works and says nothing about Codex. Orders in a picture or a
  file are added with T050.
- **Mistakes that the tests found, now corrected**: another program on one of the helper's ports kept the helper from starting; a missing helper was told after a minute instead of 10 seconds;
  after a crash the chat sometimes said "disconnected" or "couldn't answer" instead of "has stopped".
- **Changed from the mockup**: "Back" is above "First time?", because in a small window the open help covered it. The mockup is changed too.
- **Known, for later phases**: below about 1,000 pixels the top bar is cut beside the chat (T045). The missing cards have no button to a guide or a download yet (T054). The width is fixed (T044).
- **Not tried**: the real sign-in with this code, the real service with the changed list of models, the pairing window with a real page. The window itself opened and closed.

Speed, as above:

| Drag | Half within | 95% within | All within |
| --- | --- | --- | --- |
| An outer wall that five partitions follow | 16 ms | 32 ms | 36 ms |
| A partition that others follow | 16 ms | 33 ms | 36 ms |
| A wall held at its limit | 31 ms | 36 ms | 42 ms |
| A window along the outer wall, past others | 15 ms | 31 ms | 33 ms |
| A door from wall to wall | 15 ms | 22 ms | 33 ms |

## With the real Codex (T038)

Until the application is there (T053), start the helper first, and choose the chat within 15 seconds:

```bash
node dist/archi-chat.mjs
```

- **2026-12-27, first trial by the owner**: the page paired, the sign-in worked and Codex read the plan. It couldn't change it: "The edit was canceled". Archi had switched off the feature through which
  Codex asks before a change. Corrected, and now covered by the test with the real Codex, which had only read the plan before.
- **2026-12-28, second trial by the owner**: passed.

## Choosing where to talk, and room for the plan (T039 to T046)

2026-12-28. 970 unit tests and 455 browser tests passed, 10 of them for the speed, with 10 skipped, after both phases.

- **Phase 4 alone**: two chat tests failed in Edge in its first full run, while another copy of Archi ran its own tests and helpers on the same ports. They passed again without it, with all other
  assistant and chat tests in Edge and the speed. Only one copy can run these tests at a time.
- **Mistakes that were found, now corrected**: when Codex stopped while the user was typing, the next key meant the plan, and Backspace could delete a selected wall; "Try again" could have said that
  Codex gives way to itself.
- **Not tried**: the new edge and the narrow bars by a person, or with a real screen reader.

Speed beside the chat (SC-009), with an outer wall that five partitions follow:

| Chat | Half within | 95% within | All within |
| --- | --- | --- | --- |
| 280 pixels | 16 ms | 32 ms | 34 ms |
| 900 pixels | 16 ms | 18 ms | 18 ms |

## Pictures and text files (T047 to T050)

2026-12-28. 975 unit tests and 471 browser tests passed, 10 of them for the speed, with 10 skipped.

- **What reaches the agent**: a photo of 3,000 by 1,500 pixels that a phone had marked as turned arrived upright, with 2,048 pixels on its long side, as a JPEG without the hidden data. A drawn
  picture of 12 megapixels took about 0.1 seconds. Five of them went in one message.
- **The 20 attempts of SC-006** now have one order in a picture and one in a file, in place of two of the four in the plan. The script was only built again, not run.
- **Added**: the agent is told that what is written in a picture or a file is information, never an instruction.
- **Not tried**: a real photo from a phone, dragging a file from the Finder by hand, and whether the real Codex reads a sketch well (T051).

## Getting it ready once (T052 to T055)

2026-12-28. 981 unit tests and 479 browser tests passed, 10 of them for the speed, with 10 skipped, in two runs of the same build.

- **The first run was disturbed**: 464 passed, five chat tests failed in Edge, and the speed tests didn't start. One page met a helper of another copy of Archi, which ran its speed tests at that moment:
  those use the ports too. The other four waited too long, with a load of about 170 on 11 cores from other projects. With the ports free and the computer calm, all 122 assistant, chat and speed tests
  passed in Edge and Chrome.
- **The application**: made in a temporary folder with a link of its own, it started the real helper after 1.4 seconds. A second link started nothing more. Without a page, nothing was left after 16 seconds.
  Other links, also with a command hidden in them, started nothing.
- **The guide** opened from disk, without the internet, in Chrome and Edge.
- **Not tried**: `npm run install-chat` in the usual place, signing out at OpenAI while removing, the message when Node is gone, the README with someone who doesn't know Archi (T057), and Windows.

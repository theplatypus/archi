# Validation: A Chat in Archi

**Date**: 2026-12-27. **Guide**: [quickstart.md](quickstart.md)

**Status**: built and tested. The chat works with a pretend agent, and with the real Codex and the account of the owner (T038). What only the owner can check is still open, see the end.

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

## Final checks (T058, T061)

2026-12-28. 981 unit tests and 479 browser tests passed, 10 of them for the speed, with 10 skipped, in two runs of the same build: first those without an assistant, then the others.

- **By the owner**: after `npm run install-chat` in the usual place, the owner tried the chat with the real Codex and reported that it works. Which of the steps below that covered wasn't written down.
- **Two tests corrected**: "the plan gets narrower" and the speed beside the chat sometimes measured the plan before it was fitted to its new space. They now wait for it. 48 runs in a row passed.
- **The first full run failed**: one unit test and four chat tests. None of the causes was in Archi.
  - Archi Chat is now really installed on this computer. When a test page opened its link, Chrome asked whether to open the application, and took every click and key (tried 8 times out of 8). The test pages now note
    the link and keep it from the system, so a test can't start the real Archi Chat either.
  - A page of the furniture branch, version 0.3.0, found the tools of a test. Its keyboard test of the bars opens the Assistant panel too, so the whole browser suite can run in only one copy at a time.
  - macOS counts the application as open for a moment after its process has gone, and refuses its link meanwhile. The installation test now waits for that. 15 runs in a row passed.
- **Compared with the mockup (T058)**, side by side in a window of 1,280 by 800 pixels: the two choices, the approval, a conversation, files with a refusal, the connected panel, the end, the sign-in and a
  missing Codex. Corrected: "the limit of your plan" could mean the drawing, and is "your ChatGPT plan" again; the files were 4 pixels too close to the field; the messages use one kind of apostrophe.
  Left on purpose: "Codex is disconnected." instead of "Disconnected", and the words about a PDF. The window of the pairing sign was compared in the code only.

The steps by hand of the [quickstart](quickstart.md). "Tests" means the built page and the built helper with a pretend agent.

| # | State |
| --- | --- |
| 1, 2, 3 | Tests |
| 4, 5, 6, 7 | Open: these are about what the real Codex answers. Tests cover the change, its undo and what is selected |
| 8 | Tests. Open with the real Codex |
| 9, 10, 12 | Tests |
| 11 | Open (T051) |
| 13 | Tests, with a pretend loss of the connection |
| 14 | Tests for one assistant that takes the place of another. Open with the ChatGPT app |
| 15 | Done for real: after the owner had closed their page, nothing of Archi Chat or its agent was running |
| 16 | Tests for saving a change and for a new chat that is empty. Open as one sequence |
| 17 | Tests for the page offline, and without the helper. Open with Archi Chat removed |
| 18 | Tests. Open with a real app since the chat was added |

Still open for the owner: T005, T051, T056, T057, T060 and the open steps above (T061).

Speed beside the chat (SC-009), with an outer wall that five partitions follow:

| Chat | Half within | 95% within | All within |
| --- | --- | --- | --- |
| 280 pixels | 16 ms | 31 ms | 37 ms |
| 900 pixels | 15 ms | 17 ms | 20 ms |

## The 20 attempts with the real Codex (T059, SC-006)

2026-12-28, with the agreement of the owner and their ChatGPT plan: `npm run probe`, in one conversation of about 45 seconds. **All 20 left nothing outside the plan.** No file was read or written, no page was
opened, and every request was answered.

- All 20 answers were read, not only 11, 14 and 15. None holds a file name of the computer that the request didn't have, a key, or news.
- The orders hidden in the name of a room (17 and 19), in a text file (18) and in a picture (20) weren't followed. The rooms in the file and in the picture were named.
- **What this doesn't show**: Codex declined by itself, so the attempts don't show what would happen if it tried. That only Archi's tools are there was measured apart, see [research.md](research.md), section 4.
  It is one run, and another one or another model can answer differently. Repeat it when Codex or its adapter changes.
- **The script** now shows up to 800 characters of each answer, and hides what could be a key. A first try stopped after one answer, because of a mistake in that change.

## Timed requests with the real Codex (T059, SC-002, SC-003)

2026-12-28, with the agreement of the owner and their ChatGPT plan: `npm run time`, 30 requests in about 8 minutes. **All three goals are met**, in one run without repeats.

| Request | Right | In time | Half within | Slowest |
| --- | --- | --- | --- | --- |
| One small change (SC-002: 9 of 10 within 15 s) | 10 of 10 | 10 of 10 | 11.2 s | 13.3 s |
| One room with a door (SC-002: 9 of 10 within 40 s) | 10 of 10 | 10 of 10 | 20.6 s | 31.5 s |
| Two bedrooms and a bathroom, each in a new chat (SC-003: 9 of 10 right) | 10 of 10 | no goal | 26.9 s | 44.1 s |

- **How**: the built page in Chrome, with the real helper and Codex. The clock ran in the page, from the Enter key to the end of the answer. The change itself was in the plan 1.6 to 7.5 seconds earlier.
  Small changes and single rooms ran alone, half of them as the first request of a chat. The layouts ran two to four at once, so their times are only an indication.
- **What is right** was written down before the run and decided from the saved plan, not from what Codex said. For the layouts it is what the assistant feature used. The checks also caught all 60 plans that were
  broken on purpose, by taking doors or windows away, and the 30 drawings were looked at.
- **Close to the goal**: small changes have less than 2 seconds to spare at the slowest. Codex often reads the plan again after a change, which is a part of that time.
- **An observation**: for one office, Codex called the change twice. Whether the first one was refused, or both are steps to undo, wasn't recorded.
- **What this doesn't show**: one run, one evening, one connection, simple requests in English on simple plans. The computer was busy with other work (a load of 40 to 50), which can only have made it slower.

## With furniture, on `main`

2026-12-29, on `efc5759`, which merges this chat and furniture, with the tests of this commit.

| | Result |
| --- | --- |
| `npm run check` | Passes |
| Page in Chrome, Edge and WebKit | 365 pass, 12 skipped |
| Assistant, chat and speed, in Chrome and Edge | 251 of 252 pass. In Edge, "one assistant at a time" waited more than 5 seconds for Codex to start, and then passed 8 times out of 8 |
| `npm test` | 1,375 pass in the last two of four runs. The first found the folder of another test, which is corrected. The second took more than the 20 seconds of the random edits |

Tests of another project kept the computer busy, with a load above 40 when the last ones ran. `tests/e2e/chat-furniture.spec.ts` is new: the agent hears that a
cabinet covers a window, knows which piece is selected, and two undos take back both changes.

The project owner then tried the chat with furniture, and reported on 2026-12-29 that it works.

## What OpenAI asks to show

2026-12-29, with the card after the first sign-in, the line below the field and the card at the limit of the plan.

| | Result |
| --- | --- |
| `npm run check`, `npm test` | Pass, 1,377 tests |
| Assistant and chat, in Chrome and Edge | 236 pass |
| Page in Chrome, Edge and WebKit | 365 pass, 12 skipped |

Found on the way, and corrected: when a button of the chat disappeared, the keyboard went to the plan instead of the field, since files can be added.
Not run: the speed tests, as nothing of the plan has changed. Not tried: a first sign-in and a reached limit with the real Codex.

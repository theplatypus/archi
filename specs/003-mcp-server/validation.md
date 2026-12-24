# Validation: MCP Server

**Date**: 2026-12-24. **Guide**: [quickstart.md](quickstart.md)

**Status**: in progress. Everything is built and tested, except the two checks that need the project owner (T065 and T066): an assistant can be connected to the open plan, answer questions about it and change it, and the user sees and undoes what it did.
The project owner approved phase 5 on 2026-12-24 (T042). Not reported, so still unknown: what ChatGPT answers about the plan of 50 walls,
which name Archi shows for it, and whether it asks for permission before each change.
The project owner tried connecting and asking with ChatGPT after phase 3: it works.

## Before any change (T001)

528 core and editor tests and 240 browser tests passed, with 10 skipped. `archi.html` was 516,764 bytes.

Speed with 50 walls and 30 openings, 60 movements for each drag, in the full test run:

| Drag | Half within | 95% within | All within |
| --- | --- | --- | --- |
| An outer wall that five partitions follow | 15 ms | 31 ms | 46 ms |
| A partition that others follow | 16 ms | 33 ms | 47 ms |
| A wall held at its limit | 31 ms | 41 ms | 54 ms |
| A window along the outer wall, past others | 16 ms | 31 ms | 37 ms |
| A door from wall to wall | 15 ms | 21 ms | 25 ms |

## Packages (T002, T003)

The project owner agreed to the five packages on 2026-12-24. They brought 12 others: `@modelcontextprotocol/core` and
`@opentelemetry/api` for the tools, and ten small ones for the tests. All have the licence Apache-2.0, MIT or ISC, none runs
a script when installed, and `npm audit` finds nothing.

## First contact (T005 to T008)

`archi.html` hasn't changed by a byte. The tools are one file of 1.1 MB, and 0.25 MB once packed for Claude Desktop.

Tried with `tests/manual/reach.html` opened from disk, in browsers driven by a test tool, and the built tools started by an
MCP client with Node 20.17, 22.17 and 24.11:

| Browser | Finds the tools | Connects in |
| --- | --- | --- |
| Chrome 159 | Yes, also when they start after the page | 2 ms |
| Edge 159 | Yes, the same | 3 ms |
| WebKit 27.2 | Yes, the same | 7 ms |

## By the project owner (T009)

| Where | Result |
| --- | --- |
| ChatGPT for Mac 26.1218 | Starts the tools, with Node 24.11.1, on port 47100 |
| Safari | Connects to the tools started by ChatGPT |
| Chrome | The same |
| Edge | The same |
| Firefox | Not on this computer |
| Claude Desktop | **Not tested**: the project owner can't install extensions there |

The project owner reported that all connected, and the list of open connections showed the three browsers at the same time.
They didn't mention a question from a browser or from ChatGPT, nor say that there was none: to note again in T042. Test pages in Chrome and Edge stayed connected for 40 seconds.

The tools were added to ChatGPT with `codex mcp add archi`, as in [quickstart.md](quickstart.md).

## Foundations (T010 to T017)

The tests play the part of the tools, which can send anything. Before approval and after the end, nothing is answered. With "Look
only", each of the 15 commands that change something is refused. To see that the tests can fail, 30 mistakes were made on purpose in
the proof, the messages, the undo and the checks, one at a time. Each was noticed.

## Connecting an assistant (T018 to T027)

695 core, editor and tools tests, and the browser tests in Chrome and Edge passed. The 17 tests of `tests/e2e/assistant.spec.ts` use the built
tools with a real MCP client, and `archi.html` opened from disk. Run once in WebKit, the browser engine of Safari, 16 of them passed.
**Copy** couldn't be tested there, because the test tool can't read the clipboard of WebKit.

- 41 mistakes were made on purpose, one at a time, in the tools, the way between them and the page, and the panel. 35 were noticed at once.
  Five showed a missing test, which was added: a code used after its time, a message that is too large, the name of the assistant with the
  newest protocol, refusing without saying so, and a goodbye without closing. The last mistake, a timer that goes on, can't be noticed
  from outside, because nothing is sent any more.
- `connect` looks for the page with the code for 10 seconds, then waits for the user for 40 more. The tests use shorter times instead of the
  fake clock of T019.
- The panel, the button and the menu were compared with the approved mockup on screenshots.
- `archi.html` is 535,150 bytes, 18 KB more than before.
- Drags stay within 50 ms: all within 45 (outer wall), 47 (partition), 42 (held at its limit), 33 (window) and 26 ms (door).
- The panel sends people who don't use Claude Desktop to the README, which has nothing about assistants before T056.

## Asking for a change (T028 to T033)

715 core, editor and tools tests passed, and 292 browser tests, with 10 skipped. In Chrome and Edge, each of the 15 tools that change the plan was used once
with success, seen on screen and undone to exactly the same drawing, and refused once without any change.

- 17 mistakes were made on purpose in the tools, the wording and the selection, one at a time. Each was noticed.
- Starting again gives new walls the ids of the old ones, so a selected wall became another one. Now nothing stays selected then.
- An assistant is given 19 tools, described in 23,000 characters.
- Drags stay within 50 ms: all within 45 (outer wall), 48 (partition), 33 (held at its limit), 41 (window) and 34 ms (door).

## Staying in control (T034 to T041)

733 core, editor and tools tests passed, and 314 browser tests, with 10 skipped.

- 16 mistakes were made on purpose in what is highlighted, the message and the assistant's undo. 14 were noticed at once. The other two, redo while a
  message shows and a change that alters nothing after an earlier step, now have tests that notice them.
- Compared with the mockup in Chrome: the same highlight, message, place and names in undo.
- The whole description of a plan of 50 walls and 30 openings (`fifty-walls.archi`) is 36,000 characters. Its room "Office" is described near the end, so an
  assistant that is given only the beginning can't tell its area, 1.5 m².
- Drags stay within 50 ms: all within 47 (outer wall), 46 (partition), 42 (held at its limit), 34 (window) and 33 ms (door).

## Working at the same time (T043 to T048)

777 core, editor and tools tests passed, and 332 browser tests, with 10 skipped.

- A change waits while a wall, a corner or an opening is held, and while a chain of walls is drawn. After 10 seconds the assistant is told that the user is busy.
- When the gesture has changed the plan, the change that waited is outdated, and the assistant has to read the plan again.
- A field closes only when what it measures is gone. This includes the size of a side that a new wall divides in two.
- 24 mistakes were made on purpose in the waiting and in what is kept. 20 were noticed at once. The other four now have tests that notice them, such as an
  old request answered after connecting again.
- Drags stay within 50 ms: all within 48 (outer wall), 50 (partition), 33 (held at its limit), 35 (window) and 39 ms (door).
- Not tried by the project owner with a real assistant yet.

## Talking about "this wall" (T049 to T052)

793 core, editor and tools tests passed, and 338 browser tests, with 10 skipped.

- Reading the selection and the advice in the panel were already there. The guidance for assistants now also says to read the plan again each time, because
  selecting doesn't change its version, and to ask the user to click when nothing is selected.
- 5 mistakes were made on purpose in the selection. Each was noticed.
- Drags stay within 50 ms: all within 48 (outer wall), 47 (partition), 34 (held at its limit), 33 (window) and 35 ms (door).
- Not tried by the project owner with a real assistant yet.

## Setting it up (T053 to T057)

798 core, editor and tools tests passed, and 352 browser tests, with 10 skipped.

- Decided by the project owner on 2026-12-24: ChatGPT users install Node.js first, and the README explains it. The other way was a separate program for each
  system, much larger and with a warning about an unknown program.
- The package for Claude Desktop holds the same program, an icon and a description that follows the published format. It also runs from a folder with a space and
  an accent. **Nobody has opened it in Claude Desktop yet.**
- Two assistants can have the tools at once, tools that find every port taken say what to do, and with another version both sides say which one to update.
- When the browser keeps Archi from this computer, Archi now says how to allow it. The specification asked for this, and no task mentioned it. Chrome and
  Edge 159 report the refusal but still let a page from disk through, so the test makes the connection fail by itself.
- 6 mistakes were made on purpose. 5 were noticed at once, and a stronger test now notices the other.
- Drags: all within 45 (outer wall), 45 (partition), 42 (held at its limit), 36 (window) and 34 ms (door). One movement took 52 ms in the run before.
- Not checked: the steps for ChatGPT on Windows and the names of the fields in its settings, which come from its documentation, and SC-001, a first answer in under
  5 minutes for someone new.

## Final checks (T058 to T063)

799 core, editor and tools tests passed, and 375 browser tests, with 10 skipped.

| Criterion | Result |
| --- | --- |
| SC-003, a change on screen within 500 ms, with 50 walls and 30 openings | 30 changes: half within 14 ms, all within 47 ms |
| SC-004, one undo each, exactly | Held in every random run, and for every tool on screen |
| SC-005, 10,000 random changes by two | Held: nothing lost, nothing applied to a plan its author hadn't seen, no lock unasked. Some were outdated, or sent during a drag |
| SC-006, no connection without approval | Websites, a website that hides where it comes from, programs with and without an origin, a program on a port of the tools, one that passes messages on, a code used twice, a code after its panel closed or after a refusal: all fail and learn nothing about the plan |
| SC-007, without the internet | The 16 steps of [quickstart.md](quickstart.md) work, with a test client in place of a real assistant. The tools could only reach this computer, and the browser found no website. Archi asked for nothing elsewhere |
| SC-008, drags within 50 ms while an assistant works | All within 47 ms (outer wall) and 45 ms (held at its limit), with 182 and 217 answers to the assistant meanwhile |

Drags without an assistant, to compare with T001: all within 37 (outer wall), 37 (partition), 43 (held at its limit), 34 (window) and 35 ms (door).

- Chrome and Edge 159 keep websites from this computer by themselves, until the user allows it. The tests allow it, so that they check the tools and not the browser.
- No zone of the screen moves in any state of the assistant. Every control can be reached and has a name, in windows of 1280 and 760 pixels, and the keyboard is enough.
- Mistakes made on purpose showed two weak tests, now stronger: the program that passes messages on lost only because the direct way was faster, and a drag of
  the user that got lost wasn't noticed. No fault was found in Archi itself.
- Not checked: the quickstart with the real internet connection off, and with a real assistant (T065).

## Ten conversations with a real AI (T064, SC-002)

**10 of 10 plans are good. SC-002 asks for 9.** The project owner agreed to use their ChatGPT account. Run on 2026-12-25 with `codex` 0.175.0 and the model
`gpt-6.2-sol` at medium effort, which is what the owner uses. Each conversation was new, in an empty folder, with Archi's tools and none of the owner's settings.

The user's only message was the sentence with the code, then: "Then make two bedrooms and a bathroom, with a door for each and a window in each bedroom."

Decided before the first one, a good plan has: two bedrooms of at least 7 m² and a bathroom of at least 2.5 m², named; a door for each; an outside window in each bedroom;
a way from every room to the rest. A script checked this from the geometry of the plans, and the ten drawings were looked at.

- Every conversation took the same way: connect, read, try, change, read again. No call was refused, and nothing was locked.
- Each plan was one undo step, "Add two bedrooms and a bathroom, by Codex". 29 to 35 seconds each, with the approval.
- Bedrooms of 12.6 to 13.7 m², bathrooms of 6.3 to 9.6 m². The descriptions of the tools didn't need a change.
- Limits: one model, one request, one starting plan. The `codex` command was used, not the ChatGPT app, and it was told not to ask before each tool. Whether the
  app asks is still unknown (T065).

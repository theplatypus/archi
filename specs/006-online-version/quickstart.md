# Quickstart: The Trial, and Checking That the Online Archi Works

**Spec**: [spec.md](spec.md) | **Messages**: [contracts/relay.md](contracts/relay.md) | **Hosting**: [contracts/hosting.md](contracts/hosting.md) | **Screen**: [contracts/editor.md](contracts/editor.md)

## The trial

Before anything is built. Throwaway code, outside the repository.

**What is put online**: a small server with Archi's real tools and a made-up flat of three rooms, one for each connection. There is no page: 14 codes made beforehand are accepted once each and no others, and "the user" approves after 30 seconds by itself.
The last code pretends, after two calls, that the day's requests are used up (T8).
It holds nothing of a real person. It notes the names of headers, where a request says it comes from (`Origin`), name and version of the assistant's program, versions of MCP, tools called, times and whether code and key were right.
Never a code, a key, an address or what was asked for.

**What the owner does**

1. Create a free account at Cloudflare, and sign in with `wrangler` in their own browser. Claude doesn't enter or see a password.
2. Say yes to putting the trial online, after a check on this computer.
3. In each assistant that they have, add the address, then say the sentence with a code, and the requests below. About 10 minutes for each.
4. Say yes to taking it off the web.

**Requests**: "Which rooms are there?", "Add a bathroom of 2 by 3 metres with a door", "Make it a bit wider", then, after ten other messages, "What is the largest room?".

| # | Question | Good enough | Otherwise |
| --- | --- | --- | --- |
| T1 | Can the address be added on the owner's plan, without a sign-in? | Claude, and one of the other two | **Stop**: the owner decides on a sign-in, or on fewer assistants |
| T2 | Does it connect from the sentence alone? | Yes, without explaining | Other words for the sentence and the tools |
| T3 | Is the key right in every call, also at the end? | Every time, or repaired by itself | A shorter key. **Stop** if that doesn't help |
| T4 | Does `connect` survive a wait of 30 seconds? | Yes | A shorter wait, and asking again |
| T5 | How often does the user have to confirm in the assistant? | Once for each tool, or less | Say so in the panel, and where to change it |
| T6 | Which headers, name and version of MCP come? | Noted | |
| T7 | Computing time at the host | Under 10 ms in 99 of 100 calls | Build the tools once. Then the paid plan |
| T8 | Does the host's own limit show as an understandable error in the assistant? | Yes | Say it in the panel |

Assistants that the owner has no account for are noted as not tried, and the panel doesn't promise them.

The answers go into [research.md](research.md), and change this plan where needed.

**On the owner's computer, 2026-12-29**: a test client connects, reads, changes, undoes and is refused where it should be, with four versions of MCP. A code works once, also while the first one still waits.
`connect` answers after 30 seconds, or after 40 with "not yet", and the same key works later. The plan and its undo survive a restart. This answers none of T1 to T8, which need the real assistants and the real host.

**With real assistants, from 2026-12-29** (from what the owner saw, and the notes of the server):

| # | ChatGPT, desktop app | ChatGPT, website | Claude, website | Mistral Vibe, website |
| --- | --- | --- | --- | --- |
| T1 | Added without a sign-in | The same, on a Plus plan, as a custom connector | The same | The same |
| T2 | Connected from the sentence. Its first `connect` was refused, most likely for a wrong or missing input, and it repaired that itself | **Not connected**: it was given a code that the app had used, and was refused as it should be | Connected at the first call | Connected at the first call |
| T3 | Right in all 9 calls | Not tried | Right in the only call | Right in all 3 calls |
| T4 | 30 seconds, twice | Not tried | 30 seconds | 30 seconds |
| T5 | Not noted | Not noted | Not noted | Not noted |
| T6 | `codex-mcp-client`, MCP 2025-06-18 | `openai-mcp`, 2026-07-28 | `Anthropic/ClaudeAI`, 2026-07-28 | `mistral-mcp-client`, 2026-07-28 |
| T8 | Says that it is limited for now and that nothing was changed, but not until when | Not tried | Not tried | Not tried |

- **What stops the work doesn't apply**: Claude and Mistral's assistant connect without a sign-in, and pass the key on. The owner considers the concept as validated.
- **Not shown by the trial**: a change to the plan by Claude (Mistral's assistant made one), a connection from ChatGPT's website, and a key after many messages.
  They are checked with the real relay, in the checks by hand 3 to 5, before the release.
- T7: not good enough at first, then at most 5 ms in the Worker, with the work moved into the Durable Object ([research](research.md#3-where-it-runs-fr-022-fr-031-fr-035-to-fr-037)).
- None of them sends an `Origin`. Mistral's asks what the server is and for the list of tools before each call, so a call costs three requests.
- **Mistral's sends the email address, first name and last name of its user** with each request, as headers. ChatGPT's website sends a number for the user and one for the conversation. The trial has noted the names of
  these headers, and not what was in them.

## Try it on this computer

`npm run online` builds everything and runs page and relay on this computer, with Cloudflare's own program. Nothing goes online. Open the address it says,
<http://127.0.0.1:8787>.

Only assistants that run on this computer reach that address, not those on the websites of Claude, ChatGPT or Mistral. For Claude Code:
`claude mcp add --transport http archi-here http://127.0.0.1:8787/mcp`, and afterwards `claude mcp remove archi-here`.

1. Connect, and ask for a bathroom with a door. Undo it in Archi.
2. Stop the program with Ctrl+C: the panel says that the connection is lost. Start it again within 2 minutes: it comes back by itself.
3. Read "What happens to my plan?".

## What the tests cover

`npm run check`, `npm test` and `npm run test:e2e` must pass first. `npm run test:e2e -- online` starts the built page and the built relay on this computer, with an MCP client as the assistant. Expect:

- everything that earlier features check with a pointer, on the online page, in Chrome, Edge and WebKit
- connecting, reading, a change, a refused change, "Look only", undo, saving and reopening
- the way lost for 5 seconds and for 3 minutes, the relay started again, the computer asleep, no change made twice
- a wrong, old and used code, another plan's key, another site's page: refused with the same words, 100,000 times (SC-007)
- 200 plans with one request a minute each (SC-006), and a visitor who sends too much beside one who doesn't
- marked plans, names and requests: no mark in what the relay has kept or written (SC-008)
- no request from the page before "Show the code", none to another address, and nothing of the chat in the file (SC-009)
- the relay off: everything but assistants goes on (SC-010)
- the project's files, opened in both pages in both directions (SC-011)
- the downloaded Archi unchanged, without the internet (SC-012)

## Check by hand

At the test address, with the owner's agreement to put it there.

| # | Do | Expect |
| --- | --- | --- |
| 1 | Open the address on a computer without Archi, draw, save, reopen | It works. Nothing is asked |
| 2 | Turn off the internet, draw, save | It works. The panel says that assistants need it |
| 3 | Add Archi to Claude, with only what the panel says | Under 5 minutes |
| 4 | Connect, ask for a bathroom | Approval in Archi first, then the change. One undo removes it |
| 5 | The same with ChatGPT and Mistral's assistant | The same, or the panel has said that the plan doesn't allow it |
| 6 | Connect in Safari | It works |
| 7 | Close the lid for a minute, and for five | It comes back, and the second time it says that it has ended |
| 8 | Disconnect, then ask the assistant for a change | It says that there is no connection |
| 9 | Give the same code to a second assistant | Refused |
| 10 | Open the page on a phone | It says what Archi is made for |
| 11 | Go back to the version before, then stop the relay alone | Under 10 minutes, and at once |
| 12 | Host page and relay on another computer, with only the README | It works without an account at Cloudflare |

## Check with people

- SC-001: ten people draw a room and save it.
- SC-003: five people who use an assistant, without technical knowledge, get a first change.

They use the test address and a made-up flat.

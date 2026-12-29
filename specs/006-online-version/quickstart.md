# Quickstart: The Trial, and Checking That the Online Archi Works

**Spec**: [spec.md](spec.md) | **Messages**: [contracts/relay.md](contracts/relay.md) | **Hosting**: [contracts/hosting.md](contracts/hosting.md) | **Screen**: [contracts/editor.md](contracts/editor.md)

## The trial

Before anything is built. Throwaway code, outside the repository.

**What is put online**: a small server with Archi's real tools and a made-up flat of three rooms, which it keeps in memory for each key. There is no page: a code is accepted once, and "the user" approves after 30 seconds by itself.
It holds nothing of a real person, and notes only the names of headers, versions of MCP, times and whether the key was right.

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

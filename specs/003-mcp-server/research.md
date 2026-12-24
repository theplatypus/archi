# Research: MCP Server

**Date**: 2026-12-24 | **Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md)

"Measured" means tried on the project owner's computer that day with throwaway code, which isn't kept. The choices of the
[first](../001-draw-and-reshape/research.md) and [second](../002-doors-and-windows/research.md) features still apply.

## 1. Where the plan lives while an assistant works on it

**Decision**: In the page, as today. The assistant starts a small local program, **the tools**, which passes requests to the
page and brings back answers. The page runs them on the session that the screen uses.

**Rationale**: There is one plan, one history and one set of checks without synchronising anything. Without an assistant, Archi
is the same single file as before (FR-006). The page decides what is allowed, so the tools don't have to be trusted.

**Alternatives considered**:
- *A session inside the tools, with the page as a view*: Archi would need a program running to draw a wall.
- *Two sessions kept in sync*: undo and conflicts would have to be solved twice.
- *Tools that change project files*: the user couldn't see or undo what happens. The specification excludes it.

## 2. How the page reaches the tools

**Decision**: The tools listen on `127.0.0.1`, on the first free port of ten (47100 to 47109). While its panel shows a code, the page
knocks on each port with a small web request every second, and opens a WebSocket to those that answer. It stops when the
panel closes or once connected.

**Rationale**: A page can't be called, so it has to be the one that connects. Ten ports let several assistants run their tools at
once (FR-027).

**Measured**, in ordinary Chrome 159 and Edge 159 with a new profile, not driven by a test tool, and a page opened from disk:
- The WebSocket opens in 2 to 40 ms, without a question from the browser. The permission stays at "prompt", so a later version of
  the browser may ask.
- Opening ten WebSockets again and again gets slower each time, up to 3.5 seconds, because the browser holds back repeated
  failures. Ten web requests take 3 to 39 ms, every time. This is why the page knocks first.
- The page has no origin to recognise it by: the tools see `null`, as from any other page without one.

WebKit 27.2 also connects, driven by a test tool, with ten web requests in 28 to 60 ms. Safari itself and Firefox remain to be checked by hand.

**Alternatives considered**:
- *A single port*: the tools of a second assistant would fail to start or have to share.
- *A browser extension, or Chrome's native messaging*: one more thing to install, for each browser.
- *Answers by long web requests instead of a WebSocket*: no dependency on `ws`, but more code of our own for order, loss and
  closing.

## 3. How both sides know that they talk to the right one

**Decision**: A code of 12 characters, such as `K7QF-2M9X-PD4R`, made by the page and passed by the user through the assistant. Each side
proves that it knows the code, without sending it, by a keyed hash (HMAC-SHA-256) of its role, a random number from each
side and the port. The user then approves in Archi. [contracts/bridge.md](contracts/bridge.md) has the details.

**Rationale**: Another web page or program can open the same connection, but has no way to know the code (FR-003). The code goes
where only the user can carry it, and copying one sentence is all they have to do. The port in the proof prevents a
program from standing in the middle and passing messages on.

**Why not the 6 digits of the mockup**: a proof can be tried offline against every code. A million of them take 1.2 seconds on one thread (measured).
12 characters out of 32 give about 10^18, which can't be tried during the few minutes that a code lives. The sentence is copied, so its
length costs the user nothing. The mockup now shows such a code.

**Measured**: the browser's own cryptography works in a page opened from disk, in the three browsers.

**Alternatives considered**:
- *Approval by a click alone*: any program could connect first under the name "Claude".
- *Checking the origin*: a page from disk has none, and any website can produce the same `null`.
- *A code shown by the assistant and typed in Archi*: as safe, but more typing.
- *A secret in a file, read by both*: a page can't read files by itself.
- *A password-based key exchange*, which is safe with 6 digits: far more cryptography to get right.

## 4. The MCP side

**Decision**: The official TypeScript SDK, `@modelcontextprotocol/server` 2.6.0, over standard input and output.

**Rationale**: It speaks the revision of 2026-07-28 and the older ones from the same code, which assistants still use. It accepts
the JSON Schemas that the registry already produces. Every local assistant supports standard input and output, and starts and
stops the program itself.

**Alternatives considered**: writing the protocol ourselves (two generations of it to follow), or the older single package
`@modelcontextprotocol/sdk` (replaced by this one).

## 5. Which tools the assistant sees

**Decision**: One tool per command, generated from the registry, plus four: `connect`, `change-plan` for several commands at once,
`try-change`, and `undo-change`. `change-plan` refers to the other tools for the inputs of each command.

**Rationale**: A command added later appears by itself (FR-008). `try-change` is a tool of its own because it can then be marked as
only reading, so that assistants don't ask the user for it.

**Measured**: the 16 commands with their descriptions take 14,000 characters. Repeating them inside `change-plan` would double
that in every conversation, so it isn't done.

**Alternatives considered**: a single tool that takes any command (assistants handle tools with clear inputs better, and
allowing one by one wouldn't be possible), or tools for whole rooms (new rules outside the shared commands).

## 6. How the assistant knows that the plan has changed

**Decision**: Every answer about the plan carries its **version**, one short text made of the session and the revision. Each change must
give the version it is based on.

**Rationale**: Two conversations of the same assistant can share one program. If the program remembered what "the assistant" has
seen, one conversation could change a plan that only the other has read (FR-017).

**Alternatives considered**: remembering it in the tools, as above; or the two separate values of the session contract
(twice as much to copy for nothing).

## 7. How much an assistant has to read

**Decision**: `describe-plan` stays a single answer, as text, plus the version, the project's name, the selection and what the assistant may do.

**Measured**: 1,300 characters for the starting room, 2,200 with a partition and a door, and 36,000 with 50 walls and 30 openings,
computed in 19 ms. Claude Code keeps answers up to 50,000 characters and 25,000 tokens in the conversation.
The number of tokens wasn't measured, only the characters.

**To check with ChatGPT**: it cuts long answers at a limit that depends on the model, which its documentation doesn't give. The
project owner's try (T042) includes a large plan.

**If plans get larger, or are cut**: add a way to read one room. Not needed for the sizes in the specification.

## 8. Changes while the user is busy

**Decision**: Changes wait while something is held with the mouse, or while a wall has its start and not its end. After 10 seconds they
are dropped, and the assistant is told. At any other time they apply at once: a text field keeps its text and is checked again
on the new plan, and a tool shows its preview again.

**Rationale**: A gesture is computed from the plan at its start, so a change in the middle would be lost or would move things under
the pointer. A field can stay open for minutes, so waiting for it would make the assistant look broken. Today a change
closes the field, which loses the text (FR-024): this has to change.

**Reading and trying** never wait. They use the plan as it is without the gesture.

## 9. What is highlighted

**Decision**: Walls that are new or no longer on the same line, and openings that are new, resized or on another place. The editor compares
the plan before and after the step.

**Rationale**: Neighbours that only stretched would light up half of the plan. It works for any command, including later ones.

## 10. Files to install

**Decision**: The build makes three files: `archi.html`, `archi-mcp.mjs` (the tools in one file) and `archi.mcpb` (the same file and a
description, zipped) for Claude Desktop.

**Rationale**: A `.mcpb` opens with a double click and runs with the Node.js that comes with Claude Desktop, so nothing else is
needed (FR-026). Others start `node archi-mcp.mjs`.

**Changed on 2026-12-24**: the project owner can't install extensions in Claude Desktop, so ChatGPT's desktop app is the assistant
that Archi is tested with. It runs local MCP servers, and shares its settings with the Codex command line. It needs Node.js on the
computer, and a command to add the tools. `archi.mcpb` stays, but nobody has opened it in Claude Desktop yet.

**Learned from ChatGPT's documentation**:
- It may start the tools only when one is first used, so the page can arrive after `connect` was called.
- It gives a tool 60 seconds to answer. `connect` answers after 50 at the latest.
- It relies on the first 512 characters of the server's instructions.

**Alternatives considered**: publishing to npm (needs the internet for the first start and an account), or the official packing tool
(nine dependencies to make a zip of two files).

## 11. Versions

**Decision**: The page and the tools must have the same version, from `package.json`. Otherwise they don't connect, and both name the older one.
A test fails when the commands or the messages change without a new version.

**Rationale**: Before 1.0 there is no compatibility code (principle V), and a silent mismatch would be hard to understand.

## New dependencies

None is installed yet. Each needs the project owner's agreement.

| Package | Used for | Licence | Size, and what it brings |
| --- | --- | --- | --- |
| `@modelcontextprotocol/server` 2.6.0 | The MCP side of the tools | Apache-2.0 | 8.6 MB, with `@modelcontextprotocol/core` (1.6 MB) and `@opentelemetry/api`. Zod is already there |
| `ws` 8.23.4 | The WebSocket side of the tools. Node only has the client side | MIT | 0.2 MB, nothing else |
| `@modelcontextprotocol/client` 2.6.0 | Tests only: a real MCP client, as the constitution requires | Apache-2.0 | 8.2 MB, with `jose`, `cross-spawn` and a few small packages |
| `@types/ws` 8.18.2 | Type checking only | MIT | 0.04 MB |
| `fflate` 0.8.4 | Build only: makes the `.mcpb` | MIT | 0.8 MB, nothing else |

None of them goes into `archi.html`.

## Sources

- [MCP TypeScript SDK 2](https://ts.sdk.modelcontextprotocol.io/v2/) and [MCP transports](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md)
- [Desktop extensions](https://claude.com/docs/connectors/building/mcpb.md) and [their manifest](https://github.com/modelcontextprotocol/mcpb/blob/main/MANIFEST.md)
- [MCP in ChatGPT and Codex](https://learn.chatgpt.com/docs/extend/mcp)
- [MCP in Claude Code](https://code.claude.com/docs/en/mcp.md), for the limits of answers
- [Local network access in Chrome](https://developer.chrome.com/docs/modern-web-guidance/guides/security/local-network-access)

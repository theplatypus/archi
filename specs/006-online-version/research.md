# Research: Archi Online

**Date**: 2026-12-29 | **Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md)

"Tried" means done on the project owner's computer with throwaway code. "Documented" means read that day on the page that is linked. "Not known" is for the
[trial](quickstart.md#the-trial). The choices of the [assistant feature](../003-mcp-server/research.md) still apply where this page says nothing else.

## 1. How an assistant is recognised from one call to the next (FR-012 to FR-014)

**Decision**: each call carries a **key**. The assistant gives the code to `connect` once, gets the key as an answer, and passes it to every other tool.

**Why**: a server can't count on a session any more.

- The [newest version of MCP](https://modelcontextprotocol.io/specification/2026-07-28/changelog) has removed sessions, and says to pass such a key as an input of the tools.
- In 2026, users [reported](https://community.openai.com/t/chatgpt-does-not-echo-back-mcp-session-id-anymore-violating-mcp-transport-rules/1380087) that ChatGPT's apps leave out the session, and Claude
  [used to open a new one for each call](https://modelcontextprotocol.io/seps/2567.md).

**How it is kept safe**, as the [security advice](https://modelcontextprotocol.io/specification/2026-07-28/basic/security_best_practices) of MCP asks:

- The key has 128 random bits besides the place of the plan. It ends with the connection, so at the latest with the page.
- The key alone gives nothing before the user has approved in the page.
- The code is used up by the first `connect`, even when the user hasn't answered yet. The key is given at once and starts to work with the approval. So a second assistant with
  the same code is always refused, and nobody has to guess whether it is the first one asking again.
- The key stays in the conversation at the assistant. Whoever reads that conversation while the page is open could use it. This is said in the privacy notice.

*Not chosen*: a session of MCP (above); a sign-in with an account at Archi (against FR-009); the code itself on each call (short, shown on the screen, and then of use to anyone who has seen it).

**Not known**: whether each assistant passes a key of 42 characters on without a mistake, also many messages later.

## 2. What the relay is made of (FR-018, FR-027)

**Decision**: the tools of today, in front of another way to the page. `createServer` in `src/mcp/tools.ts` already gets its way to the plan as two functions, `connect` and `ask`. The relay
gives it others, and an option that adds the key to the inputs. So what assistants can do is written once.

**Tried**: `createMcpHandler` of the MCP package that Archi already has (2.6.0) with these tools, as a web service.

- A client of 2025-06-18 and the package's own client both get the 24 tools and an answer. A request of 2026-07-28, written by hand, works too.
- Computing time for one call, with everything built anew: 1.5 ms in the middle, 5.6 ms for the slowest 5 of 100. For the list of tools: 1.8 and 5.1 ms. The list is 33 KB.
- The name of an older client is only said in its first message, which the relay has forgotten at the next one. So `connect` also asks the assistant for the name that its user knows. Neither is
  checked, and the panel shows it as "calls itself".

## 3. Where it runs (FR-022, FR-031, FR-035 to FR-037)

**Decision to be agreed as D1**: Cloudflare Workers, on the free plan. One project has the page as plain files, the relay as a Worker, and one *Durable Object* for each connected plan: a
small process that holds the connection to that page.

| | Cloudflare Workers | A small rented server | Deno Deploy, Fly.io and others |
| --- | --- | --- | --- |
| Upkeep | None | Updates, certificates, restarts, watching | Little |
| Many plans at once | Each has its own process | One process holds all | Depends |
| Costs without a limit | Not on the free plan: it stops until the next day | No | Depends |
| Tied to a company | The program that runs Workers is open source ([workerd](https://github.com/cloudflare/workerd)) | No | Depends |

Documented on 2026-12-29:

- Free each day: [100,000 requests](https://developers.cloudflare.com/workers/platform/limits/) with 10 ms of computing each, and [100,000 requests to Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/).
  20 messages from a page count as one. One call of a tool takes one of each, so at most 100,000 calls a day, and fewer when assistants also ask for the list of tools.
- Plain files are [free and without a limit](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/), and don't start the Worker. So the page should stay when the relay has used up its day.
- An idle Durable Object sleeps and [keeps the connection to the page](https://developers.cloudflare.com/durable-objects/best-practices/websockets/), but loses its memory. A new version of the relay cuts all connections. Both are why
  the page has to come back by itself (FR-015).
- Durable Objects can be [kept in the European Union](https://developers.cloudflare.com/durable-objects/reference/data-location/). A request may still enter elsewhere, and the names of the objects are logged outside. Their names say nothing about a plan.
- [Logs](https://developers.cloudflare.com/workers/observability/logs/workers-logs/) are on for new Workers, with addresses and headers but without contents. They are switched off for Archi.
- A [version before](https://developers.cloudflare.com/workers/configuration/versions-and-deployments/rollbacks/) can be put back, except across a change in the list of Durable Object classes.

**Decision**: the rules of a connection are in one file that knows nothing of Cloudflare. Around it is a thin layer. Others host the same build with `workerd`, without an account at Cloudflare.
If the check of step 7 shows that this is too hard for them, a second thin layer for Node takes its place, with the `ws` package that Archi already has.

**Tried** with `wrangler` on the owner's computer, with the server of the trial:

- Archi's tools, and even its editor, run in `workerd` without a change to their code. The bundle is 1.6 MB; the free plan [allows 64 MB](https://developers.cloudflare.com/workers/platform/limits/#worker-size).
- A call takes 2 to 4 ms of computing on average, with the note that the trial writes. A `ping`, which does nothing with them, already takes 2.4 ms, so building the 24 tools anew each time is likely a large part.
- The setting that keeps Durable Objects in the European Union doesn't exist in `workerd`: it stops with an error. So it is a setting of its own, on at Cloudflare and off for tests and for others who host Archi.
- `connect` can't be the name of a method that the Worker calls on a Durable Object, because every such object already has one.
- When the server restarts, a connection goes on with the same key, once its state is stored.

**Tried** with `workerd` alone, on a clean copy ([validation](validation.md#hosted-without-cloudflare-fr-037)): it serves the page, its headers and the relay from a settings file of its own. So the second layer for Node isn't needed.

**Tried** at Cloudflare on 2026-12-29, with the trial online (T7):

- With all the work in the Worker, 17 of 72 recorded calls took more than the 10 ms of the free plan, up to 26 ms. Preparing the tools at the start left 11 of 50. None was refused.
- **Decision**: the Worker only finds the place, from the code or the key, and hands the request on. The Durable Object of the plan does everything about MCP. What needs no plan, such as the list of
  tools or a wrong key, goes to one of a few Durable Objects without a plan. Then the Worker takes 1 ms in the middle and at most 5 ms, in 129 recorded calls.
- Durable Objects have [30 seconds](https://developers.cloudflare.com/durable-objects/platform/limits/) for a call, on the free plan too: one computed for more than 8 seconds and wasn't stopped. The page of Cloudflare says so in one place, and in
  another that the limits of Workers apply.
- The answer comes after about 80 ms, for 600 calls from the owner's computer. A connection survives a new version of the server.
- **For some minutes after an update, the old and the new version answer side by side**, and a new Worker can meet an old Durable Object. 12 of 300 calls failed for that reason.

**Not known**: how good the limit per visitor on the free plan is.

## 4. How a plan is found from a code (FR-013, SC-007)

**Decision**: the page makes the code as today: 12 characters out of 32, which is 60 bits. Its *place* is the first 80 bits of a SHA-256 of the code. The page opens its connection at that place, and the relay finds the
same place from the code that the assistant gives. So the page never sends the code, and there is no list of codes.

**How hard it is to guess**: with 200 open codes and 1,000 attempts a second for 10 minutes, the chance to hit one is about 1 in 10 billion.

A wrong code, an old one, and one that is used up all find nothing, and get the same answer.

## 5. Limits without shutting out people (FR-022)

**Decision**: limits per connection, per visitor for opening pages, and for failed codes. No tight limit per address on the calls of assistants, because all users of one assistant can come from the same few addresses of its
maker.

What can't be prevented on the free plan: someone who wants to can use up a day's requests. Then assistants stop until midnight UTC, drawing goes on, and there is no bill. With a paid plan, Cloudflare's
[spending limit](https://blog.cloudflare.com/spend-management/) acts with a delay, so a bill can go somewhat over it. That is a reason to stay on the free plan as long as it is enough.

## 6. Waiting (FR-016)

ChatGPT [gives up after 60 seconds](https://community.openai.com/t/how-to-configure-long-mcp-tool-call-times-for-chatgpt-app/1379834). Claude [after 240](https://claude.com/docs/connectors/building). Mistral's limit isn't known.

**Decision**: `connect` waits up to 40 seconds for the user, then says that the user still has to answer. The key is already there. Any other call gets an answer after at most 25 seconds. A change can wait 10 seconds for
the end of a gesture, as today.

When an answer is lost, the relay never sends the request again. It says that the change may have been made, and to read the plan. A change that is sent twice is refused by the page, because the version of the
plan has moved on.

## 7. The page online (FR-002, FR-007, FR-008, FR-020, FR-033)

**Decision**: a second build of the same source, with one switch that is fixed at build time. It chooses the way to assistants and leaves out the chat. `archi.html` stays as it is.

The page is 682 KB, 214 KB compressed. The headers that come with it allow only its own scripts and only connections to its own address, and forbid other sites to show it. A page from disk can't have them.

*Not chosen*: one build that looks at its own address (the downloaded page would then hold the way to the relay, against FR-026); a separate application (two editors to keep equal).

## 8. When versions differ (FR-005, FR-025)

**Decision**: a number for what the page and the relay say to each other, apart from Archi's version. It goes up when a message or a command changes. With another number, the page asks to save and reload. A test keeps a copy of
messages and commands, and fails when they change without the number. No code for older pages is written, as principle V says.

Assistants can keep an old list of tools for a while. The page checks every input, so an outdated call is refused with the reason.

## New Dependencies

To be agreed as D2. Nothing is added to the page.

| Package | For | Licence | Size |
| --- | --- | --- | --- |
| `wrangler` 4.177.0, for development only | Runs the relay on this computer for tests, puts it online, goes back to the version before | MIT or Apache-2.0 | About 230 MB on the disk with what it brings, mostly `workerd`, all from npm |

*Not chosen*: Cloudflare's `agents` package. It brings much more than the relay needs, and ties it to Cloudflare.

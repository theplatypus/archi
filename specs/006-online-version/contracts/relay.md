# Contract: Page, Relay and Assistant

```text
Assistant ──MCP over HTTPS──▶ relay ◀──WebSocket, encrypted── online page ──▶ Session
            /mcp                      /page/<place>
```

The shared definitions are in `src/bridge/relay.ts`. The way of the downloaded Archi, in [bridge.md](../../003-mcp-server/contracts/bridge.md), doesn't change.

## For assistants: `/mcp`

- MCP over HTTPS, without a sign-in and without a session. The versions of MCP that the package serves, old and new.
- The tools of [tools.md](../../003-mcp-server/contracts/tools.md), with the same names, inputs, answers and refusals, and these differences:

| Tool | Difference |
| --- | --- |
| `connect` | Takes `code`, and, when it gives one, `assistant`: the name that the user knows it by. Gives the `key`, also while the user still has to answer |
| All others | Take `key` too |

- `connect` waits up to 40 seconds for the user, the others at most 25 seconds.
- A request with an `Origin` that isn't expected gets a 403. Claude, ChatGPT and Mistral's assistant send none.

| What happened | What the assistant is told |
| --- | --- |
| The code is wrong, old or used up | One sentence for all three: ask the user for a new code in Archi |
| The user hasn't answered yet | Tell them to look in Archi, then go on with the same key |
| The user refused, disconnected or closed the page, or the key is wrong | One sentence for all: there is no connection. Ask for a new code if they want to go on |
| The page is away for a moment | Nothing was sent. Try again shortly |
| No answer in time, or lost on the way | It may have been done. Call `describe-plan` before anything else |
| Too many or too large | What to do instead |

## For the page: `/page/<place>`

Only with the `Origin` of the page itself. JSON, one per message, checked with a schema at both ends. Anything unknown ends the connection.

| From | Message | Fields |
| --- | --- | --- |
| Page | `hello` | `number` of the messages. `pass` when it comes back |
| Relay | `ready` | `pass`, only for a new connection |
| Relay | `asking` | `name` that the assistant gives. Said again after coming back, while the user hasn't answered |
| Page | `approved` | `permission`. Said again after coming back, as the first one may have been lost |
| Page | `permission` | The new one |
| Relay | `request` | As in the bridge: `id`, `action` and its fields |
| Page | `answer` | `id` and the result, as in the bridge |
| Either | `bye` | `reason`: `refused`, `disconnected`, `too-late`, `other-number`, `full`, `too-many`, `wrong` |

And a short sign of life every 30 seconds, which the relay's host answers without waking the relay.

## Order

1. The user clicks "Show the code". The page makes the code, opens `/page/<place>` and says `hello`. After `ready` it shows the sentence.
2. The assistant calls `connect`. The relay makes the key, forgets the code and sends `asking`.
3. The user approves in the page. From then on, requests with this key are passed on.
4. When the way is lost, the page comes back with its pass: at once, then after 1, 2, 4 and 8 seconds and every 10 seconds, for 2 minutes. Requests are never sent again by the relay.
   A page that comes back before the relay has noticed takes the place of its old way.
5. `bye` from either side, or 2 minutes without the page, ends it.

## What the page never trusts

The page treats the relay like any assistant: nothing before approval, "Look only" is enforced in the page, and every input is checked by the commands. A relay that lies can do no more than an assistant that the user has allowed.

## Number

Starts at 1. It goes up with any change in these messages, or in the name, the inputs or the meaning of a command. When they differ, the relay says `bye` with `other-number`, and the page asks to save and reload.

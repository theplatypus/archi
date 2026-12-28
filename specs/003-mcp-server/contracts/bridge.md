# Contract: Bridge Between the Page and the Tools

Private to Archi: both ends always have the same version. The shared definitions are in `src/bridge`.

```text
Assistant ──MCP, standard input and output──▶ archi-mcp ◀──WebSocket on 127.0.0.1── Archi page ──▶ Session
              (started by the assistant)       the tools      (opened by the page)
```

## The tools' door

- Listens on `127.0.0.1` only, on the first free port from 47100 to 47109. With none free, the MCP side still starts, and `connect` says
  why it can't work.
- Answers any web request with an empty `204`, and nothing about Archi or the plan.
- Accepts a WebSocket when `Host` is its own address, and `Origin` is `null` or a `localhost` address (development and tests).
  This only keeps ordinary websites away. The proof below is what counts, because a website can hide where it comes from. Chrome and Edge 159
  also keep websites from this computer until the user allows it.
- Refuses messages over 1 MB, and more than 20 connections at a time.

## Messages

JSON, one per WebSocket message, checked with a schema at both ends. Anything unknown closes the connection.

| From | Message | Fields |
| --- | --- | --- |
| Page | `hello` | `version` of Archi, `nonce` |
| Tools | `hello` | `version`, `nonce`, `name` of the assistant, `proof`. Sent when `connect` has given a code |
| Page | `proof` | `proof` |
| Page | `approved` | `permission` |
| Page | `permission` | The new one |
| Tools | `request` | `id`, and an `action`: `read`, `change`, `try` or `undo`, with its fields |
| Page | `answer` | `id`, and the result ([tools.md](tools.md)) |
| Either | `bye` | `reason`: `refused`, `disconnected`, `replaced`, `wrong-code`, `other-version` |

## Proof

- `nonce`: 16 random bytes, new for each connection.
- `proof`: HMAC-SHA-256 with the code as key, without its dashes, over the lines: `archi`, the role (`tools` or `page`), the page's
  nonce, the tools' nonce, the port.
- The page checks the tools first. If the code is wrong, it says only that, and closes. The tools then check the page.
- The tools try the code with every page, and close a page whose proof is wrong. They forget the code after a right proof, or after
  10 seconds without one.
- Until the page has sent `approved`, the tools send no request. Until then, the page answers none.

## Order

1. The user chooses "In my assistant’s app" in the panel: the page knocks on the ten ports every second, and connects to each one that answers.
2. The user gives the sentence to the assistant, which calls `connect`.
3. The tools send `hello` with their proof to every connected page. Only the page with this code answers with its own.
   Pages that arrive while `connect` waits get it too, because an assistant may start the tools only at this moment.
4. The page closes its other connections, stops knocking and asks the user.
5. **Connect** sends `approved`. **Refuse** sends `bye`.

`connect` answers when the user has decided, or after 50 seconds that the user still has to answer. Assistants usually give up
after 60. The question then stays open in Archi.

## Versions

Both `hello` carry the version. When they differ, nothing is proved. The page says above the code which
side is older and has to be replaced, and `connect` says the same.

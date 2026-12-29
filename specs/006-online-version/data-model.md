# Data Model: Archi Online

**Spec**: [spec.md](spec.md) | **Messages**: [contracts/relay.md](contracts/relay.md)

The plan, its commands and the project file don't change.

## Names

| Name | What it is | Who knows it | Until |
| --- | --- | --- | --- |
| Code | 12 characters, made by the page as today. One that can't be read leads nowhere, and neither does the example in the tools | The user, the page, the assistant. The relay for a moment, in `connect` | Its first use, 10 minutes without use, or the end of the connection |
| Place | First 80 bits of SHA-256 of `archi-relay:` and the code | The page, the relay, the assistant as part of the key | The end of the connection |
| Key | The place and 128 random bits, as 42 characters of the code's alphabet. Made by the relay | The assistant. The relay keeps only a hash | The end of the connection |
| Pass | 128 random bits, made by the relay so that the same page can come back | The page, in its memory only. The relay keeps only a hash | The end of the connection |

## Connection, in the relay

One for each place. It never holds a code, a plan, a project name, a request or a label.

| Field | Values |
| --- | --- |
| `state` | `open`, `asking` or `on`. A page that is away keeps its state, and has `awayUntil` |
| `pass`, `key` | Hashes |
| `permission` | `change` or `look`, once approved. Only for the words of the relay: the page decides |
| `name` | How the assistant calls itself, while the user is asked. Deleted with their answer |
| `unusedUntil` | When a code that nobody uses ends. Coming back doesn't move it |
| `awayUntil` | When a page that is away has been away for too long |

Requests that wait for an answer are in memory only, by number. The numbers begin at random, so that after the relay has lost its memory a late answer isn't
taken for the one to another request.

```text
            page opens            assistant gives the code         user approves
  (nothing) ──────────▶ open ───────────────────────────▶ asking ───────────────▶ on
                         │ 10 minutes                       │ refused               │ ▲
                         ▼                                  ▼                       ▼ │ the same page, with its pass
                       ended ◀──────────────────────────────┴──── 2 minutes ──── interrupted
```

- `open` and `asking` can be interrupted too. While `open` is, an assistant with the code is told to try again, and the code isn't used up.
  `asking` goes on asking.
- When the relay has lost its memory and the way to the page with it, the 2 minutes begin then.
- `ended`: all fields are deleted, the page's connection is closed, the place is free. A code is never made twice in practice.
- Also ends from any state: the user disconnects, the page says goodbye, or the page asks for something that has no place.
- A second page at the same place, without the pass, is refused.

## Connection, in the page

`Connection` in `assistant.ts` gets these additions:

| State | Addition |
| --- | --- |
| `code` | `isOpening`: the relay doesn't know the page yet, so the code isn't shown |
| `trouble`, a new state | `trouble`: `unreachable`, `full`, `too-many`, `old-page`, `expired` (nobody used the code) or `ended` (away for 2 minutes). There is no code then. The panel opens to say it |
| `asking`, `on` | `isInterrupted`: the way to the relay is lost, and the page tries to come back |

The page keeps the code, the pass and the connection in memory only. Closing or reloading the page ends them.

## Limits

| What | Limit | Beyond it |
| --- | --- | --- |
| One message | 1,000,000 characters, as today | The assistant and the panel say that it is too large |
| Requests on one connection | 120 a minute, 4 at the same time | The assistant is told to wait |
| Messages of a page on one connection | 240 a minute, 20 of them a changed permission | The connection ends |
| A page that says nothing at first | 10 seconds | It is closed |
| New connections of pages from one visitor | 20 a minute | The panel says to try again in a minute |
| Failed codes from one address | 60 a minute, counted roughly | `connect` says to try again in a minute |

A visitor is an address, or the first half of a long one (IPv6), because one home has very many of those.

The limits left 200 plans with a change a minute each undisturbed ([validation](validation.md#200-plans-at-the-same-time-sc-005-sc-006)). Real use may still change them.

# Contract: Session with Floors

This changes the [session](../../001-draw-and-reshape/contracts/session.md) in the places below. Transactions, dry runs, revisions, "outdated" and the single history stay the same.

| Part | Change |
| --- | --- |
| What it holds | The home, in place of one plan |
| `new Session(home)` | Without a home, it has one floor with the starting room |
| `session.home` | Replaces `session.plan` |
| Accepted | Gives the `home`, in place of the plan |
| A step in the history | Has the home before and after it |
| A transaction that leaves the home identical | Adds no step, as before |

## One floor of it

`session.on(floor)` gives what a gesture needs:

| Part | Gives |
| --- | --- |
| `plan` | The plan of that floor now |
| `run(transaction)` | Runs it with that floor in each command. Accepted gives the `plan` of that floor |

It keeps nothing of its own, so it is never outdated. It can't be used for commands about the floors themselves. Asking for a floor that isn't there is an error of the program, not a refusal.

## All or nothing, for the whole home

A transaction can be about several floors. If one command is refused, no floor changes. One undo takes back all of it. A dry run works in the same way, so the preview of a gesture only makes one new plan, and
every other floor stays the same object.

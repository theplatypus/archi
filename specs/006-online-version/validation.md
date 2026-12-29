# Validation: Archi Online

**Spec**: [spec.md](spec.md) | **Checks**: [quickstart.md](quickstart.md)

## Without the internet (SC-012)

2026-12-29, on the owner's Mac. The tests of the downloaded Archi with its local tools and its chat, run by a process that macOS lets reach this computer and nothing else:

```text
(version 1)
(allow default)
(deny network-outbound (remote ip "*:*"))
(allow network-outbound (remote ip "localhost:*"))
```

This is given to `sandbox-exec -f`, before `npx playwright test --project=assistant-chrome --project=assistant-edge`. A request to a website fails in it, and works outside it. The browsers, the tools and the assistants are started inside.
The rest of the computer stays connected.

All 238 tests passed in 9.8 minutes, in Chrome and Edge. One of them is new: the downloaded page only looks for tools on this computer, never for the relay.

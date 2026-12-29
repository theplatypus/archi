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

## Hosted without Cloudflare (FR-037)

2026-12-29, on the owner's Mac, with a new clone of the repository and only [the README](../../README.md#host-it-online-yourself), `workerd` 2026-12-17:

| Step | What happened |
| --- | --- |
| Say who you are | Another name and address in `PRIVACY.md` and `package.json` came out on the privacy page, and in the link to the source with its commit |
| `npm install`, `npm run build`, `npm run host` | A few seconds each, with the packages already downloaded once. Page, privacy page and relay answered, with the same security headers as at Cloudflare |
| HTTPS in front | Tried with Apache 2.4 and a certificate made for the test. A test assistant connected through it, and changed the plan |
| The visitor's address | 70 wrong codes, each with another made-up address: the web server replaced them, and the relay held the visitor back |
| Stop and start again | The page came back by itself, with the same connection |
| Assistants off, folder `.workerd` deleted | The page stayed, and an assistant was told that Archi lets none in at the moment |

Corrected on the way:

- `workerd` doesn't start with `wrangler.jsonc`, as it doesn't know all of its settings. It has a file of its own, `workerd.jsonc`.
- While a page is open, `workerd` doesn't stop with the signal that services usually get. The README names the one that works.

Not tried: Caddy, whose settings come from its documentation, a certificate from a public authority, Linux, and a real assistant on the web, which needs an address that can be reached from the internet.

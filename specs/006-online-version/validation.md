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

## Success criteria

2026-12-29, on the owner's Mac. Nothing was online for it, so what follows is about the built page and the built relay on one computer.

| Criterion | Result |
| --- | --- |
| SC-001, ten people draw and save | Open. Needs people |
| SC-002, drawing within 3 seconds | Met. 10 first visits each: at most 0.4 s with 10 Mbit/s, at most 0.9 s with 5 Mbit/s and a computer slowed down four times. The distance to Cloudflare is only imitated |
| SC-003, five people get a first change | Open. Needs people |
| SC-004, real assistants | Met. The owner used Claude, ChatGPT Plus and Mistral's assistant in the trial, and again with the final relay at the test address |
| SC-005, visible within a second | Met. 40 changes in a home with 50 walls and 30 openings: 95% on screen within 36 ms, all within 150 ms. On the internet, the way to the relay and back comes on top |
| SC-006, 200 plans at the same time | Met, see below |
| SC-007, 100,000 attempts | Met: `tests/relay/intruders.test.ts`. The review found another way in, see below |
| SC-008, no marks | Met: names, codes and keys of 200 connections, searched in all files and all output of `workerd`, during and after. `online-traces.spec.ts` also searches for headers about a person |
| SC-009, 30 minutes of silence | Met. 720 drags, 144 undos, 144 saved files and 144 opened ones in half an hour, in Chrome: the page itself was the only request |
| SC-010, without the relay | Met. All tests of the editor run on the online page from a server that has no relay |
| SC-011, the same plan in both | Met: `online.spec.ts`, in Chrome, Edge and WebKit |
| SC-012, the downloaded Archi | Met, see above |

## 200 plans at the same time (SC-005, SC-006)

`tests/relay/load.test.ts`: 200 real editors with 50 walls each, without a screen, through the built relay in `workerd`. Each gets one change, at a random moment. The time is from sending it until it is in the plan.

| Spread over | Half | 95% | All |
| --- | --- | --- | --- |
| 60 s, as in the criterion | 7 ms | 117 ms | 673 ms |
| 10 s, as in every run of the tests | 4 ms | 13 ms | 31 ms |
| 2 s | 9 ms | 50 ms | 63 ms |

The first row is slower because other programs kept the computer very busy. No plan got the change of another one, and none got its own twice. No limit was in the way.

## Review for security (T040)

A second reader went through the relay, the messages, the panel, the settings and the privacy notice, and tried what looked weak. Corrected, each with a test:

| Found | Weight | Now |
| --- | --- | --- |
| A code that can't be read led to a place that anyone can compute, and the example in the tools was a possible code. A stranger could wait there, and an assistant that drops a letter would have worked on the stranger's plan and read the stranger's words | High | Such codes lead nowhere, and count as wrong. The example has a 0 and a 1, which no code has |
| What a page says had no limit. One connection could use up what the host lets Archi write in a day, without being counted | Medium | 240 messages a minute, 20 of them a changed permission. The same permission again isn't written |
| Limits for each visitor used the whole address, but one home has 2^64 long ones | Medium | The first half counts |
| Connections that never said a word stayed open | Low | Told to go after 10 seconds |
| Old addresses stayed in memory until the next page or code | Low | Forgotten with any request after a minute, and the privacy notice says when |
| With `workerd` alone, each key that nobody has leaves a small file | Low | Not changed. The README says to delete the folder now and then |

What remains, as in the risks of the [plan](plan.md#risks): someone who wants to can use up the requests of a day, and a stranger can talk a user into giving their assistant the stranger's code.
Not reviewed: Cloudflare's own settings, quotas and copies, and the packages that Archi uses.

## The page in Chrome, Edge and WebKit (T039)

- **Mockup**: six states of the panel beside the approved mockup, among them the lost connection. Same words, order and colours, at most 4 pixels apart.
- **Pointer and keyboard**: the tests of the online page now run in WebKit too. The tests of the whole editor were also run once on the online page in Edge and WebKit. All passed in Edge.
- **Found in WebKit**: a click on a value in the settings put the cursor behind it, so that typing 20 over 30 gave 3020. The downloaded Archi had it too. Corrected, with `tests/e2e/fields.spec.ts` in all three.
- **Not faults of Archi**: WebKit tells whole pixels only, which moves a wall by up to 15 mm in tests that expect round numbers. Its Tab key passes over buttons, unless Option is held or Safari's settings say otherwise. With Option, all tests of the keyboard passed.
- **Screen reader**: every control has a name, and the request to connect, a lost connection and what can go wrong are announced as a status. That is what the tests see. Nobody has listened to it with VoiceOver yet.

## At the test address (T041)

2026-12-29, commit `9f16304`, at Cloudflare with the owner's agreement, under a name of its own. The address isn't announced to anyone.
What a program could try, from the owner's home, in Chrome and WebKit:

| Tried | Result |
| --- | --- |
| Open, draw, save | Ready to draw after 0.2 to 0.3 s. The page served is the one built, with its headers |
| Connect a test assistant, use the code twice | Connected after the approval. The second time was refused |
| 20 changes one after the other | Answered within 122 ms in Chrome and 150 ms in WebKit, all shown |
| Internet cut for a moment | The page came back by itself, with the same connection |
| Undo, disconnect | One undo took back one change. After that, the key was worth nothing |
| Another website, an empty code, other addresses | Refused |

Just after the first publication, the way from the page to the relay answered 404, and the code didn't appear. A few minutes later it always worked: 25 of 25 tries, and every round.
So the quick check waits for a few minutes, as [hosting.md](contracts/hosting.md#going-online) says.

**By the owner**, the same day: adding Archi with only what the panel says, connecting, a bathroom and its undo, with Claude, ChatGPT and Mistral's assistant,
then Safari, a phone, and the lid closed for one minute and for five. They reported that it all works. No times or details were noted.

**Going back and relay off**, with the page and the relay asked every two seconds from outside:

| Did | Result |
| --- | --- |
| Relay off, with `wrangler deploy --var RELAY:off` | In effect 14 s after the command. Assistants are told so, the panel says that assistants can't connect right now, and the page was there all the time |
| Back to the version before, with `wrangler rollback` | In effect 7 s after the command. The same page as before, and the whole round above passed again in Chrome and WebKit |

Not tried here: going back to a version with other code, as there is only one so far, and hosting on another computer (row 12 of the quickstart), which was only tried with a new clone on the owner's Mac.

## The release (T045)

2026-12-29, commit `0258757`, at <https://archi.theplatypus.workers.dev>, with the owner's yes. They chose to go online before the check with people.

- All checks passed on that commit: 1,542 unit, 627 browser, 238 assistant and chat, 19 speed tests. It was pushed first, as the page links to it.
- For the first seconds the way to the relay answered 404 now and then. After 12 right answers in a row, the quick check began.
- The page and the privacy notice served are those built. The round of the test address passed again in Chrome and WebKit, with 20 changes answered within 110 and 147 ms. A phone gets the page that says what Archi is made for.
- **Back**: tried at the test address. At the real one there is no version before this one yet. Until then, the relay can be switched off, or the whole deleted.

Open: the check with people (SC-001, SC-003), what the law asks of the publisher (D5), and a real assistant at this address, which got the same program as the test address, with links to the source added.

## The first release that `main` made by itself

2026-12-30, commit `f503d60`, version `1272087c`. From the push to the end it took 7 minutes, and nobody did anything meanwhile.

- **Linux instead of Macs**: GitHub had no Mac free for most checks, twice. On its Linux computers they all start at once. The tests that install the chat need a Mac, and skip themselves there.
- **Speed there**: 95% of movements within 81 ms in the slowest test of the last trial, 97 ms in the one before. The limit there is 200 ms. On the Mac all 19 passed with 50 ms.
- **Found by it**: with the wider letters of Linux, a size beside a corner lay 2 pixels over the wall. Corrected. A label of two lines moved its field in the mockup, not in Archi. The mockup now does as Archi.
- **Not faults of Archi**: a test waited too little for the hashes, one worked in a tab that Linux had slowed down, and one missed the window that asks for a file, 5 times out of 100. Corrected, the last one then passed 200 times out of 200.
- **The key** of Cloudflare is enough to publish, and only `main` got it.
- **From outside**: the page and the privacy notice are those built, on the Mac too. The round passed in Chrome and WebKit, with 20 changes answered within 137 and 123 ms.
- **Back**: there is now a version before this one, `595237c5`. Going back to it wasn't tried.

# Contract: Hosting

## Addresses

| Address | Gives |
| --- | --- |
| `/` | The page |
| `/privacy` | The privacy notice |
| `/mcp` | The relay, for assistants |
| `/page/<place>` | The relay, for the page |

Everything else is a 404. Nothing else is ever put at this address (FR-034).

## Headers of the page

- Scripts: only the one of the page, by its hash. Styles: only those in the page. Menus and dialogs add one while they are open, so these have no hash. Connections: only to the same address. Nothing else may be loaded.
- No other site may show it in a frame. No referrer. No cookies.
- The browser asks each time whether there is a newer page, so that a reload always gives the newest.

## What is kept

- Logs of single requests are switched off. The relay writes no log of its own, and its error messages hold no contents.
- One number a day: how many requests there were, counted roughly, one in 50 for all.
- The host counts requests, errors and computing time. That is all the maintainer sees (FR-024).
- The state of a connection ([data-model.md](../data-model.md)) is deleted when it ends. The host can restore deleted state
  for [30 days](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/), read on 2026-12-29, and the privacy notice says so. It would hold hashes, a permission and what the assistant calls itself, never a plan.
- The host sees the address of each visitor and assistant, as any host does.
- Some assistants send the name and email address of their user without being asked ([trial](../quickstart.md#the-trial)). The relay never reads these headers, passes them on or keeps them. The privacy notice says so, and that the host carries them.

## Going online

Each push to `main` goes online by itself, once all checks have passed on that commit. [`online.yml`](../../../.github/workflows/online.yml) does it on GitHub's computers:

1. It builds the commit and runs the types, unit, browser, assistant and speed tests, side by side. One failure, and nothing goes online.
   Those computers run Linux. They are slower than the maintainer's Mac, so there 95% of movements have 200 ms instead of 50. The tests that install the chat on a Mac skip themselves. The maintainer runs these, and the speed tests with their real limit, on a Mac before pushing.
2. If `main` hasn't moved on meanwhile, it builds the same commit again and publishes it at the real address, with the number of the commit.
3. It waits until page and privacy notice are those just built, and the relay answers, 12 times in a row. If that takes more than 5 minutes, the run fails. It doesn't go back by itself.

Pull requests are checked and never published. No key is in the repository. The one of Cloudflare is in the environment `online` at GitHub, which only `main` may use. It can change
Workers of that account and nothing else, and has an end date.

The test address isn't part of this. To try something there first, the maintainer builds it and runs `wrangler deploy --name archi-test`, signed in with their own account.

**Back**: the version before is put back with one command, `wrangler rollback <version> --name <name>`. `wrangler deployments list --name <name>` shows the versions. The next push publishes `main` again, so what was wrong is corrected or reverted there first. A change in the list of Durable Object classes would prevent that, so it goes online alone.

**During an update**, old and new versions answer side by side for some minutes. So the Worker and the Durable Object have to understand the version before, and the quick check comes after that time.

**Relay off**: one setting, `wrangler deploy --name <name> --var RELAY:off`, makes `/mcp` and `/page` say that assistants aren't available. The page goes on. The next push would switch it on again, so the variable `RELAY` at GitHub is set to `off` too, until it is solved.

## Elsewhere

The same build runs with `workerd` alone, behind any web server that brings HTTPS. [The README](../../../README.md#host-it-online-yourself) gives the steps.

- `workerd.jsonc` has its settings, because `workerd` refuses some of `wrangler.jsonc`, and can't keep data in the European Union by itself. A test compares the two.
- The web server in front says who the visitor is, in the header `cf-connecting-ip`, as Cloudflare does. Without it, the limits for each visitor don't apply. All others do.
- `workerd` listens on the computer itself only, so that nobody gets past the web server.
- It is stopped with `SIGINT`. With `SIGTERM` it waits until every page has gone.
- Deleted state leaves an empty file in the folder of `workerd`, also after a key that nobody has. The folder can be deleted while the program is stopped. Whoever hosts it needs their own privacy notice, and has to offer their source if they change Archi, as the licence says.

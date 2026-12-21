# Checker site

The tenant's site for *Is this rental real?*: a static page with no build step for its HTML, CSS or
JavaScript. It asks the [registry](../registry) and [landlord](../landlord) sites live. Registry, landlord and photo records are made-up demo data, and deposits are simulated.

## Run it

From this repository's root, with Node 22 or newer:

```shell
npm run serve
npm test
```

This serves the checker on http://127.0.0.1:8080/, the registry on http://localhost:8081/ and the landlord
on http://[::1]:8082/. The three host names make the browser treat them as three sites.

To rebuild a network or run the conformance check, clone
[agentic-web](https://github.com/cognizant-ai-labs/agentic-web) next to this repository:

```shell
node ../agentic-web/skills/agentify-website/scripts/build_network.mjs sites/checker/is_this_rental_real.hocon --manifest sites/checker/agent-manifest.json --check
node ../agentic-web/conformance/check_site.mjs http://127.0.0.1:8080/ --local-site
```

## Files

| Path | What it is |
| --- | --- |
| `js/page.js` | The checker, with no DOM. Buttons, assistant and tests all use it |
| `js/app.js` | Draws the page |
| `js/partners.js` | The two partner sites' addresses |
| `js/live-partners.js` | Asks the partner sites through the runtime's action bridge |
| `js/consent.js` | The card shown before anything is sent |
| `js/photo-hash.js`, `js/photo-index.js` | Photo comparison in the browser, against a small demo index |
| `js/words.js` | Every word of the report, in English and Chinese, chosen by the arbiter's codes |
| `js/red-team.js`, `red-team.json` | Test results on the page, written by `npm run redteam -- --write` |
| `js/private-notes.js` | The visitor's budget and checklist, in this browser's storage only |
| `rental-arbiter/` | Copy of `packages/rental-arbiter/src`. Change it there, then `npm run sync` |
| `site-actions.js`, `site.js` | The assistant's tools and its place on the page |
| `is_this_rental_real.hocon` | Source of the agent network. Rebuild after a change, without `--check` |
| `*.network.json`, `agent-mcp.json`, `.well-known/`, `bridge/` | Written by the build |
| `runtime/` | The official browser runtime, unchanged |
| `_headers` | CORS headers for hosts that read this file, such as Netlify |

## Agents

`rental_checker` talks to the visitor, fills in the listing and runs the check. `deposit_guard` can check
a hold, or authorize one after the visitor confirms. No tool releases a deposit, changes a score or
confirms a changed account.

## Partner sites

The check asks two sites, with no AI model in between:

- `http://localhost:8081/property_registry`, action `look_up_property`
- `http://[::1]:8082/maple_court_rentals`, action `get_declaration`

A card first names both sites and the one thing they get, the rental's address. "Allow" covers that address,
so a hold can be checked again. "Allow until I reload" covers every address.

The assistant can also ask each site's own agent a question. The runtime shows its own card each time, with
the first 140 characters of the request. The partner's agent then runs in this browser on the visitor's key,
with only the reads that partner shares, and a call costs more than the card's token estimate. The assistant
is told never to include names, emails or phone numbers, but the runtime does not filter them, so read the card.

For story C, the checker opens the landlord's `demo-control.html` in a hidden frame, which makes that site
declare a second account. The browser keeps this apart from the landlord site's own tab.

To use hosted partner sites, run this, then rebuild the network:

```shell
node scripts/set-partners.mjs https://registry.example/ https://landlord.example/
```

## Who pays for the assistant

The default router is hosted Mozilla Otari with `alibaba/qwen3.8-flash`. As published here, visitors add
their own key under "AI model settings". To pay for them instead, with a spending cap, deploy the
[judge proxy](../../proxy/README.md) and run:

```shell
node scripts/set-judge-proxy.mjs https://<your worker>.workers.dev/v1
```

Then rebuild the network. The check, the stories and the Chinese report need no model at all.

## Where data goes

The assistant sends the visitor's messages and the listing to the AI provider they choose. Private notes
and photos stay in the browser. Reading a listing address requests that page from its site.
On `localhost` the runtime also keeps the visitor's key in a cookie that other local sites can read: use
a key with a low limit, then delete the saved setup and close the tab.

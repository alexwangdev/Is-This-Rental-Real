# Checker site

The tenant's site for *Is this rental real?*: a static page with no build step for its HTML, CSS or
JavaScript. Registry, landlord and photo records are made-up demo data, and deposits are simulated.

## Run it

Clone [agentic-web](https://github.com/cognizant-ai-labs/agentic-web) next to this repository, then from
this repository's root (Node 22 or newer):

```shell
node ../agentic-web/skills/agentify-website/scripts/serve_site.mjs sites/checker --port 8080
npm test
node ../agentic-web/skills/agentify-website/scripts/build_network.mjs sites/checker/is_this_rental_real.hocon --manifest sites/checker/agent-manifest.json --check
node ../agentic-web/conformance/check_site.mjs http://127.0.0.1:8080/ --local-site
```

## Files

| Path | What it is |
| --- | --- |
| `js/page.js` | The checker, with no DOM. Buttons, assistant and tests all use it |
| `js/app.js` | Draws the page |
| `js/demo-partners.js`, `js/demo-records.js` | Stand-ins for the registry and landlord sites |
| `js/photo-hash.js`, `js/photo-index.js` | Photo comparison in the browser, against a small demo index |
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

## Where data goes

The assistant sends the visitor's messages and the listing to the AI provider they choose. Private notes
and photos stay in the browser. Reading a listing address requests that page from its site.
On `localhost` the runtime also keeps the visitor's key in a cookie that other local sites can read: use
a key with a low limit, then delete the saved setup and close the tab.

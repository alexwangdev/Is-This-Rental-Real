# Landlord site

A small landlord's own site. It publishes a signed declaration of ownership, licence, receiving account and lease terms. Everything in it is made up.

Run all three sites with `npm run serve` from the repository's root; this one is on http://[::1]:8082/. Build and
conformance commands are in the [checker's README](../checker/README.md): use this folder and `maple_court_rentals.hocon`.

| Path | What it is |
| --- | --- |
| `js/landlord.js`, `js/declarations.js` | The homes, and declarations signed by `scripts/make-demo-records.mjs`, which throws the key away |
| `demo-control.html`, `js/demo-state.js` | Demo only: switches to a second declared account for story C |
| `js/actions.js` | The two reads, used by `site-actions.js` here and `bridge/bridge-actions.js` for other sites |
| `rental-arbiter/` | Copy of `packages/rental-arbiter/src`, updated by `npm run sync` |
| `runtime/` | The official browser runtime, unchanged |

## For other agent sites

The network URL is this site's folder followed by `maple_court_rentals`. Its bridge shares `get_declaration` and `get_homes`. Every site may call them,
because they return only what this public page shows. Nothing here can be changed by a caller.
The assistant sends the visitor's messages and what it looks up to the AI provider they choose.

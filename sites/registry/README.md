# Registry site

A municipal-style public record: owners, agents, signing keys, licences, complaints and median rents. Everything in it is made up.

Run all three sites with `npm run serve` from the repository's root; this one is on http://localhost:8081/. Build and
conformance commands are in the [checker's README](../checker/README.md): use this folder and `property_registry.hocon`.

| Path | What it is |
| --- | --- |
| `js/registry.js`, `js/records.js` | Lookups, and the demo records written by `scripts/make-demo-records.mjs` |
| `js/actions.js` | The two reads, used by `site-actions.js` here and `bridge/bridge-actions.js` for other sites |
| `rental-arbiter/` | Copy of `packages/rental-arbiter/src`, updated by `npm run sync` |
| `runtime/` | The official browser runtime, unchanged |

## For other agent sites

The network URL is this site's folder followed by `property_registry`. Its bridge shares `look_up_property` and `get_neighbourhood_rents`. Every site may call them,
because they return only what this public page shows. Nothing here can be changed by a caller.
The assistant sends the visitor's messages and what it looks up to the AI provider they choose.

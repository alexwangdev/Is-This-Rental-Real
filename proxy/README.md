# Judge proxy

Lets people use the checker's assistant without a key. The site pays, up to a fixed cap. The proxy
holds the Otari key, because a static page cannot hide one.

It answers `POST /v1/chat/completions` from the checker's own address only, with one model, text only,
and its own output limit. A visitor who adds their own key bypasses it: that key goes to Otari directly.

## Limits

Set in `wrangler.toml`. A missing or invalid limit stops the proxy.

| Setting | Default | What it does |
| --- | --- | --- |
| `TOTAL_USD` | 5 | Most it can ever spend |
| `DAY_USD` | 2 | Most in one day (UTC) |
| `VISITOR_CALLS_PER_DAY` | 80 | Model calls per network address. One chat message uses several |
| `MAX_REQUEST_BYTES`, `MAX_OUTPUT_TOKENS` | 120000, 2048 | Size of one call |
| `CEILING_INPUT_USD_PER_MILLION`, `CEILING_OUTPUT_USD_PER_MILLION` | 1, 4 | Used to reserve money before a call |

Each call first reserves its worst case, then Otari's reported `usage.cost_usd` replaces it. With no
reported cost, the full reservation stays spent. **The two ceilings are guesses, not Otari's prices:**
check the model's price on your Otari dashboard and keep both above it.

**Also cap the key itself on otari.ai**, at the same total. That limit holds even if this code is wrong.

The `Origin` check stops other web pages, not scripts, so someone could use up the allowance. The caps
bound what that costs. The check and the demo stories need no model and keep working.

## Deploy

Needs a Cloudflare account and an Otari key made for this only.

1. In `wrangler.toml`, set `ALLOWED_ORIGINS` to the checker's hosted address.
2. From this folder, run each command. The second asks for the key, so it never lands in a file:

   ```shell
   npx wrangler login
   npx wrangler secret put OTARI_API_KEY
   npx wrangler deploy
   ```

3. From the repository's root, point the checker at it, then rebuild its network (see the
   [checker's README](../sites/checker/README.md)) and publish the site:

   ```shell
   node scripts/set-judge-proxy.mjs https://<your worker>.workers.dev/v1
   ```

`node scripts/set-judge-proxy.mjs off` goes back to visitors' own keys.

## Try it on this computer

With `OTARI_API_KEY` set in the terminal, run `npm run judge-proxy` and point the checker at
`http://127.0.0.1:8787/v1`. The amount spent is kept in `proxy/.ledger.json`, which git ignores.

## What it keeps

Totals, and today's number of calls per visitor under a salted hash of their address. The salt and the
hashes are dropped on the first call of the next day. It stores no messages, replies or addresses.
Cloudflare and Otari handle the traffic under their own policies.

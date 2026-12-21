# Otari notes

Collected while building, for the submission form's question about Otari.

## Seen without a key (21 December 2026)

**Problem:** we could not find the price of `alibaba/qwen3.8-flash` before having a key. The public docs
we read do not list it, and `GET https://api.otari.ai/api/v1/models` answers 401
`Missing Otari-Key, Authorization, or x-api-key header`. A site that pays for its visitors needs the
price to set a cap, so our proxy reserves money at a guessed ceiling.

**Suggestion:** make the model list readable without a key, or publish prices on a public page.

**What helped:** the API reference says a stream's last usage chunk carries `usage.cost_usd`. The proxy can
charge its cap with the real cost and needs no price table.

## Still to check with a real key

- That hosted Otari sends `usage.cost_usd` for this model, and accepts `max_tokens` and `stream_options`.
- How well the model follows the checker's instructions, in English and Chinese.

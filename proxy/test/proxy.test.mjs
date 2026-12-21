import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { LedgerBook } from "../src/ledger.js";
import { answer, readSettings } from "../src/proxy.js";
import worker, { Ledger } from "../src/worker.js";

const SITE = "https://checker.example";
const KEY = "otk_test-only-not-a-key";
const ENV = {
  OTARI_API_KEY: KEY, MODEL: "alibaba/qwen3.8-flash", ALLOWED_ORIGINS: SITE, TOTAL_USD: "5", DAY_USD: "2", VISITOR_CALLS_PER_DAY: "3",
  MAX_REQUEST_BYTES: "5000", MAX_OUTPUT_TOKENS: "2000", CEILING_INPUT_USD_PER_MILLION: "1", CEILING_OUTPUT_USD_PER_MILLION: "4",
};
const BODY = { model: ENV.MODEL, stream: true, messages: [{ role: "user", content: "你好" }] };
const usage = cost => `data: {"choices":[],"usage":{"total_tokens":9,"cost_usd":${cost}}}\n\ndata: [DONE]\n\n`;

function memory() {
  let saved;
  return { get: () => saved && structuredClone(saved), put: state => { saved = structuredClone(state); }, read: () => saved };
}

/** A proxy in front of a pretend Otari, which records what it was sent. */
function setup({ env = {}, reply = () => new Response(`data: {"choices":[{"delta":{"content":"hi"}}]}\n\n${usage(0.0001)}`), now } = {}) {
  const settings = readSettings({ ...ENV, ...env });
  const store = memory();
  const sent = [];
  const send = async (url, init) => {
    sent.push({ url, ...init });
    return reply();
  };
  const ledger = new LedgerBook(store, settings.limits, now);
  const call = ({ body = BODY, origin = SITE, method = "POST", path = "/v1/chat/completions", headers = {}, address = "203.0.113.7" } = {}) => {
    const init = { method, headers: { Origin: origin, ...headers } };
    if (method === "POST") init.body = typeof body === "string" ? body : JSON.stringify(body);
    return answer(new Request(`https://proxy.example${path}`, init), { settings, ledger, address, fetch: send });
  };
  return { call, sent, store };
}

test("a call goes to Otari with the site's key, and only what the runtime sends", async () => {
  const { call, sent, store } = setup();
  const reply = await call({ body: { ...BODY, max_tokens: 999999, n: 50 }, headers: { Authorization: "Bearer visitor-key" } });
  assert.equal(reply.status, 200);
  assert.equal(reply.headers.get("Access-Control-Allow-Origin"), SITE);
  const text = await reply.text();
  assert.match(text, /"content":"hi"/);
  assert.equal(sent[0].url, "https://api.otari.ai/api/v1/chat/completions");
  assert.equal(sent[0].headers.Authorization, `Bearer ${KEY}`);
  const body = JSON.parse(sent[0].body);
  assert.equal(body.max_tokens, 2000);
  assert.equal(body.n, undefined);
  assert.doesNotMatch(JSON.stringify([text, [...reply.headers], store.read()]), /otk_|visitor-key|203\.0|你好/);
  assert.equal(store.read().total, 100);
});

test("an EU key goes to the EU gateway", () => {
  assert.equal(readSettings({ ...ENV, OTARI_API_KEY: "otk_v1_eu_x" }).router, "https://eu.api.otari.ai/api/v1");
});

test("other sites, models, paths and shapes never reach Otari", async () => {
  const { call, sent, store } = setup();
  const picture = { ...BODY, messages: [{ role: "user", content: [{ type: "image_url", image_url: { url: "https://x.example/a.png" } }] }] };
  const long = { ...BODY, messages: [{ role: "user", content: "x".repeat(6000) }] };
  for (const [options, status] of [
    [{ origin: "https://evil.example" }, 403], [{ body: { ...BODY, model: "openai/gpt-5" } }, 400], [{ body: picture }, 400],
    [{ body: "{" }, 400], [{ body: "null" }, 400], [{ body: { ...BODY, messages: [] } }, 400], [{ body: long }, 413],
    [{ path: "/v1/models" }, 404], [{ method: "GET" }, 405],
  ]) assert.equal((await call(options)).status, status, JSON.stringify(options).slice(0, 80));
  assert.equal((await call({ method: "OPTIONS" })).status, 204);
  assert.equal(sent.length, 0);
  assert.equal(store.read(), undefined);
});

test("calls at the same time cannot pass the cap together", async () => {
  // Each call reserves about 0.0092 dollars, so 0.03 has room for three.
  const { call, sent } = setup({ env: { TOTAL_USD: "0.03", VISITOR_CALLS_PER_DAY: "99" } });
  const replies = await Promise.all(Array.from({ length: 12 }, () => call()));
  assert.equal(replies.filter(({ status }) => status === 200).length, 3);
  assert.equal(sent.length, 3);
  const refused = replies.find(({ status }) => status === 429);
  assert.match(refused.headers.get("Content-Type"), /^text\/plain/);
  assert.match(await refused.text(), /used up.*your own key/);
});

test("without a reported cost, or when it may have run, the reservation stands", async () => {
  for (const [reply, stands] of [
    [() => new Response("data: [DONE]\n\n"), true], [() => new Response(usage(null)), true], [() => new Response(usage(-5)), true],
    [() => { throw new Error("network"); }, true], [() => new Response("no", { status: 500 }), true],
    [() => new Response("no", { status: 400 }), false],
  ]) {
    const { call, store } = setup({ reply });
    await (await call()).text();
    assert.equal(store.read().total > 9000, stands, String(reply));
  }
});

test("a visitor who leaves early does not get the reservation back", async () => {
  const { call, store } = setup();
  await (await call()).body.cancel();
  assert.ok(store.read().total > 9000);
});

test("a cost split across chunks is still read", async () => {
  const parts = usage(0.0002).match(/[\s\S]{1,7}/g).map(part => new TextEncoder().encode(part));
  const reply = () => new Response(new ReadableStream({
    start(controller) {
      parts.forEach(part => controller.enqueue(part));
      controller.close();
    },
  }));
  const { call, store } = setup({ reply });
  await (await call()).text();
  assert.equal(store.read().total, 200);
});

test("each visitor has a daily limit, and a new day keeps only the total", async () => {
  let today = "2026-12-21T12:00:00Z";
  const { call, store } = setup({ now: () => new Date(today) });
  for (let i = 0; i < 3; i++) await (await call()).text();
  assert.equal((await call()).status, 429);
  await (await call({ address: "203.0.113.8" })).text();
  const { salt, total } = store.read();
  today = "2026-12-22T00:00:01Z";
  await (await call()).text();
  assert.notEqual(store.read().salt, salt);
  assert.equal(Object.keys(store.read().visitors).length, 1);
  assert.ok(store.read().total > total);
});

test("the provider's own error text is not passed on", async () => {
  const { call } = setup({ reply: () => new Response(`account ${KEY} is suspended`, { status: 401 }) });
  const reply = await call();
  assert.equal(reply.status, 502);
  assert.doesNotMatch(await reply.text(), /otk_|suspended/);
});

test("a missing or broken cap stops the proxy", () => {
  for (const TOTAL_USD of [undefined, "", "0", "-1", "lots", "Infinity"]) assert.throws(() => readSettings({ ...ENV, TOTAL_USD }), /TOTAL_USD/);
  assert.throws(() => readSettings({ ...ENV, OTARI_API_KEY: "" }), /not set/);
});

test("the Worker keeps its ledger in the Durable Object", async t => {
  const saved = new Map();
  const storage = { get: async key => saved.get(key), put: async (key, value) => { saved.set(key, structuredClone(value)); } };
  const object = new Ledger({ storage }, ENV);
  const env = { ...ENV, LEDGER: { idFromName: name => name, get: () => ({ fetch: (url, init) => object.fetch(new Request(url, init)) }) } };
  t.mock.method(globalThis, "fetch", async () => new Response(usage(0.0003)));
  const headers = { Origin: SITE, "CF-Connecting-IP": "203.0.113.7" };
  const reply = await worker.fetch(new Request("https://p.example/v1/chat/completions", { method: "POST", headers, body: JSON.stringify(BODY) }), env);
  await reply.text();
  assert.equal(saved.get("ledger").total, 300);
});

test("the published settings are complete and hold no key", async () => {
  const toml = await readFile(new URL("../wrangler.toml", import.meta.url), "utf8");
  for (const name of Object.keys(ENV).filter(key => key !== "OTARI_API_KEY")) assert.match(toml, new RegExp(`^${name} = "`, "m"));
  assert.doesNotMatch(toml, /otk_|^OTARI_API_KEY\s*=/m);
});

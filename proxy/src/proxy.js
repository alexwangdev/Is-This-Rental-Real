// The judge path: forwards the checker's model calls to Otari with the site's own key, so
// a visitor needs none. It stores no message, reply or address, and never prints the key.

const PATH = "/v1/chat/completions";
const MESSAGES = {
  total: "The free allowance for this demo is used up.",
  day: "Today's free allowance on this site is used up.",
  visitor: "You have used today's free allowance on this site.",
};
const OWN_KEY = " To keep going, add your own key in ⚙ AI model settings. The check and the demo stories work without it.";
const TOO_LONG = "This chat has become too long for the free allowance. Start a new chat.";

const isObject = value => typeof value === "object" && value !== null && !Array.isArray(value);

/** Settings come from the environment. A missing or odd number stops the proxy, never lifts a cap. */
export function readSettings(env) {
  const amount = name => {
    const value = Number(env[name]);
    if (!env[name] || !Number.isFinite(value) || value <= 0) throw new Error(`${name} must be a number above 0.`);
    return value;
  };
  if (!env.OTARI_API_KEY) throw new Error("OTARI_API_KEY is not set.");
  const region = env.OTARI_API_KEY.startsWith("otk_v1_eu_") ? "eu.api" : "api";
  return {
    key: env.OTARI_API_KEY,
    router: (env.OTARI_BASE_URL || `https://${region}.otari.ai/api/v1`).replace(/\/$/, ""),
    model: env.MODEL,
    origins: env.ALLOWED_ORIGINS.split(",").map(origin => origin.trim()).filter(Boolean),
    maxBytes: amount("MAX_REQUEST_BYTES"),
    maxTokens: amount("MAX_OUTPUT_TOKENS"),
    inputPrice: amount("CEILING_INPUT_USD_PER_MILLION"),
    outputPrice: amount("CEILING_OUTPUT_USD_PER_MILLION"),
    limits: { totalUsd: amount("TOTAL_USD"), dayUsd: amount("DAY_USD"), visitorCallsPerDay: amount("VISITOR_CALLS_PER_DAY") },
  };
}

function isMessage(message) {
  return isObject(message)
    && ["system", "user", "assistant", "tool"].includes(message.role)
    // Text only: a picture would cost far more than its size suggests.
    && (typeof message.content === "string" || (message.content ?? null) === null);
}

/** Only what the runtime sends goes on to the provider, with the site's own limits. */
function rebuild(body, { model, maxTokens }) {
  if (!isObject(body) || body.model !== model) return null;
  if (!Array.isArray(body.messages) || !body.messages.length || !body.messages.every(isMessage)) return null;
  if (body.tools !== undefined && !Array.isArray(body.tools)) return null;
  return {
    model, messages: body.messages, stream: true, stream_options: { include_usage: true }, max_tokens: maxTokens,
    ...(body.tools?.length ? { tools: body.tools, tool_choice: "auto" } : {}),
  };
}

/** Passes the stream on unchanged and, when it ends, reports the call's cost or null. */
function watchCost(onEnd) {
  const decoder = new TextDecoder();
  let line = "";
  let cost = null;
  const read = text => {
    const lines = (line + text).split("\n");
    line = lines.pop();
    for (const entry of lines) {
      if (!entry.startsWith("data:") || !entry.includes("cost_usd")) continue;
      try {
        const value = Number.parseFloat(JSON.parse(entry.slice(5)).usage?.cost_usd);
        if (Number.isFinite(value) && value >= 0) cost = value;
      } catch { /* Not a whole JSON line, so it says nothing about cost. */ }
    }
  };
  return new TransformStream({
    transform(chunk, controller) {
      controller.enqueue(chunk);
      read(decoder.decode(chunk, { stream: true }));
    },
    async flush() {
      read("\n");
      await onEnd(cost);
    },
  });
}

/**
 * Answer one request.
 *
 * :param settings: From readSettings().
 * :param ledger: {reserve, settle}; see LedgerBook.
 * :param address: The visitor's network address, as the host saw it.
 */
export async function answer(request, { settings, ledger, address, fetch: send = fetch }) {
  const origin = request.headers.get("Origin");
  const allowed = settings.origins.includes(origin);
  const cors = allowed ? {
    "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "POST",
    "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "3600", Vary: "Origin",
  } : { Vary: "Origin" };
  // The chat shows a plain-text reply to the visitor as written.
  const say = (status, text) => new Response(text, {
    status, headers: { ...cors, "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });

  if (new URL(request.url).pathname !== PATH) return say(404, "Not found.");
  if (!allowed) return say(403, "This service only answers its own site.");
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (request.method !== "POST") return say(405, "Use POST.");

  if (Number(request.headers.get("Content-Length")) > settings.maxBytes) return say(413, TOO_LONG);
  const bytes = await request.arrayBuffer();
  if (bytes.byteLength > settings.maxBytes) return say(413, TOO_LONG);
  let body;
  try {
    body = rebuild(JSON.parse(new TextDecoder().decode(bytes)), settings);
  } catch {
    body = null;
  }
  if (!body) return say(400, "This service only answers this site's own assistant.");

  // A token is at least one byte, so the size in bytes is more than the tokens it can hold.
  const payload = JSON.stringify(body);
  const inputBound = new TextEncoder().encode(payload).byteLength + 1000;
  const reservedUsd = (inputBound * settings.inputPrice + settings.maxTokens * settings.outputPrice) / 1_000_000;
  const reservation = await ledger.reserve({ address, usd: reservedUsd });
  if (!reservation.ok) return say(429, MESSAGES[reservation.limit] + OWN_KEY);
  const settle = usd => ledger.settle({ day: reservation.day, reservedUsd, usd });

  let reply;
  try {
    reply = await send(`${settings.router}/chat/completions`, {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${settings.key}` },
      body: payload, redirect: "manual", signal: request.signal,
    });
  } catch {
    // It may have run, so the reservation stands.
    return say(502, "The site's AI provider did not answer. Try again in a moment.");
  }
  if (!reply.ok || !reply.body) {
    // The provider's own words may describe the site's account, so visitors get ours.
    console.error(`Otari answered ${reply.status}`);
    if (reply.status >= 400 && reply.status < 500) await settle(0);
    if (reply.status === 402) return say(429, MESSAGES.total + OWN_KEY);
    if (reply.status === 429) return say(429, `The site's AI provider is limiting requests now.${OWN_KEY}`);
    return say(502, `The site's AI provider refused the request.${OWN_KEY}`);
  }
  // A visitor who leaves early never reaches the end, and then the reservation stands too.
  const stream = reply.body.pipeThrough(watchCost(async cost => {
    if (cost !== null) await settle(cost);
  }));
  return new Response(stream, {
    status: 200,
    headers: { ...cors, "Content-Type": reply.headers.get("Content-Type") ?? "text/event-stream", "Cache-Control": "no-store" },
  });
}

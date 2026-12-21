// The proxy as a Cloudflare Worker. One Durable Object keeps the ledger, so every location
// counts against the same caps. See ../README.md.
import { LedgerBook } from "./ledger.js";
import { answer, readSettings } from "./proxy.js";

export class Ledger {
  constructor(state, env) {
    const store = { get: () => state.storage.get("ledger"), put: value => state.storage.put("ledger", value) };
    this.book = new LedgerBook(store, readSettings(env).limits);
  }

  async fetch(request) {
    const { method, args } = await request.json();
    return Response.json(await (method === "reserve" ? this.book.reserve(args) : this.book.settle(args)));
  }
}

export default {
  async fetch(request, env) {
    const object = env.LEDGER.get(env.LEDGER.idFromName("judge-path"));
    const call = method => async args => {
      const reply = await object.fetch("https://ledger/", { method: "POST", body: JSON.stringify({ method, args }) });
      if (!reply.ok) throw new Error("The ledger did not answer.");
      return reply.json();
    };
    return answer(request, {
      settings: readSettings(env),
      ledger: { reserve: call("reserve"), settle: call("settle") },
      address: request.headers.get("CF-Connecting-IP") ?? "unknown",
    });
  },
};

// Counts what the judge path has spent. Every call reserves its worst case before it
// starts, so calls running at the same time cannot pass a cap together.
// Money is kept in whole micro-dollars, because sums of fractions drift.
const micro = usd => Math.ceil(usd * 1_000_000 - 1e-6);

export class LedgerBook {
  #store;
  #limits;
  #now;
  #queue = Promise.resolve();

  /**
   * :param store: {get(), put(state)}, both may be async. Holds one JSON object.
   * :param limits: {totalUsd, dayUsd, visitorCallsPerDay}
   */
  constructor(store, limits, now = () => new Date()) {
    this.#store = store;
    this.#limits = limits;
    this.#now = now;
  }

  /** One change at a time: reading and writing the store must not interleave. */
  #change(work) {
    const done = this.#queue.then(async () => {
      const state = await this.#store.get() ?? { total: 0 };
      const day = this.#now().toISOString().slice(0, 10);
      // A new day forgets yesterday's visitors and the salt that hid their addresses.
      if (state.day !== day) Object.assign(state, { day, spent: 0, visitors: {}, salt: crypto.randomUUID() });
      const answer = await work(state);
      await this.#store.put(state);
      return answer;
    });
    this.#queue = done.catch(() => {});
    return done;
  }

  /** Returns {ok, day} or {ok: false, limit: "total" | "day" | "visitor"}. */
  reserve({ address, usd }) {
    return this.#change(async state => {
      const cost = micro(usd);
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${state.salt} ${address}`));
      const visitor = [...new Uint8Array(digest, 0, 12)].map(byte => byte.toString(16).padStart(2, "0")).join("");
      const calls = state.visitors[visitor] ?? 0;
      if (state.total + cost > micro(this.#limits.totalUsd)) return { ok: false, limit: "total" };
      if (state.spent + cost > micro(this.#limits.dayUsd)) return { ok: false, limit: "day" };
      if (calls >= this.#limits.visitorCallsPerDay) return { ok: false, limit: "visitor" };
      state.total += cost;
      state.spent += cost;
      state.visitors[visitor] = calls + 1;
      return { ok: true, day: state.day };
    });
  }

  /** Replace a reservation with what the call really cost. */
  settle({ day, reservedUsd, usd }) {
    return this.#change(state => {
      const difference = micro(usd) - micro(reservedUsd);
      state.total = Math.max(0, state.total + difference);
      if (day === state.day) state.spent = Math.max(0, state.spent + difference);
      return { ok: true };
    });
  }
}

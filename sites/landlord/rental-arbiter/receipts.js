// Hash-chained receipts. Editing, dropping or reordering an entry breaks the chain.
// The chain shows a copy was altered; it cannot stop someone rebuilding a whole new one,
// so the tenant should keep the last hash somewhere else.
import { hash } from "./canonical.js";

const GENESIS = "0".repeat(64);

export async function appendReceipt(receipts, { type, at, data }) {
  const body = { index: receipts.length, type, at, data, previous: receipts.at(-1)?.hash ?? GENESIS };
  return [...receipts, { ...body, hash: await hash("receipt", body) }];
}

export function summarize({ score, verdict, hardFails, blockers, factors, evidenceHash }) {
  return { score, verdict, hardFails, blockers, factors, evidenceHash };
}

/** A one-entry chain for a result that opened no hold, so every verdict has a receipt. */
export function verdictReceipt(evaluation, { at }) {
  return appendReceipt([], { type: "checked", at, data: { evaluation: summarize(evaluation) } });
}

/** Returns {ok: true} or {ok: false, brokenAt: index}. */
export async function verifyReceipts(receipts) {
  if (!Array.isArray(receipts) || receipts.length === 0) return { ok: false, brokenAt: 0 };
  let previous = GENESIS;
  for (const [index, receipt] of receipts.entries()) {
    try {
      const { hash: claimed, ...body } = receipt;
      if (body.index !== index || body.previous !== previous || claimed !== await hash("receipt", body)) {
        return { ok: false, brokenAt: index };
      }
      previous = claimed;
    } catch {
      return { ok: false, brokenAt: index };
    }
  }
  return { ok: true };
}

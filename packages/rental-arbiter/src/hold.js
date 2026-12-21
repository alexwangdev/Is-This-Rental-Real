// The deposit hold. Money is simulated; the gate is real.
//
//   openHold -> verified -> authorize -> authorized -> release -> released
//                  |                        |
//                  +------- change ---------+--> frozen -> reverify -> verified
//
// Every step takes fresh evidence and scores it here. No function accepts a verdict, so
// neither a page nor a model can hand one in. After a freeze the old authorization is
// void: reverify only leads back to "verified", and the tenant must authorize again.
import { diffFacts } from "./bundle.js";
import { canonicalize } from "./canonical.js";
import { evaluate, VERDICTS } from "./evaluate.js";
import { appendReceipt, verifyReceipts } from "./receipts.js";

export const HOLD_STATES = Object.freeze({
  VERIFIED: "verified", AUTHORIZED: "authorized", FROZEN: "frozen", RELEASED: "released", CANCELLED: "cancelled",
});
const S = HOLD_STATES;

const refuse = (hold, reason, evaluation = null) => ({ ok: false, reason, hold, evaluation });

async function step(hold, type, at, changes, evaluation = null) {
  if (typeof at !== "string" || Number.isNaN(Date.parse(at))) throw new TypeError("at must be an ISO time string");
  const { receipts, ...fields } = { ...hold, ...changes };
  const summary = evaluation && {
    score: evaluation.score, verdict: evaluation.verdict, hardFails: evaluation.hardFails,
    blockers: evaluation.blockers, factors: evaluation.factors, evidenceHash: evaluation.evidenceHash,
  };
  const data = JSON.parse(canonicalize({ hold: fields, evaluation: summary }));
  return { ...data.hold, receipts: await appendReceipt(receipts, { type, at, data }) };
}

/** A hold restored from storage must still say what its last receipt says. */
async function isIntact(hold) {
  if (!hold || !(await verifyReceipts(hold.receipts)).ok) return false;
  const { receipts, ...fields } = hold;
  return canonicalize(fields) === canonicalize(receipts.at(-1).data.hold);
}

async function guard(hold, states) {
  if (!await isIntact(hold)) return refuse(hold, "hold-tampered");
  if (!states.includes(hold.state)) return refuse(hold, `not-allowed-when-${hold.state}`);
  return null;
}

const withHistory = (hold, evidence, accountChangeConfirmed) => ({
  ...evidence,
  history: { verifiedAccountFingerprint: hold.facts.account.fingerprint, accountChangeConfirmed },
});

function termsOf(evaluation) {
  const { facts, bundle } = evaluation;
  return { facts, bundle, amount: facts.terms.deposit, currency: facts.terms.currency ?? null };
}

const hasDeposit = evaluation => Number.isFinite(evaluation.facts?.terms?.deposit) && evaluation.facts.terms.deposit > 0;

/** Start a hold. Only a "Verified" result with a stated deposit opens one. */
export async function openHold(evidence, { at }) {
  const evaluation = await evaluate({ ...evidence, history: undefined });
  if (evaluation.verdict !== VERDICTS.VERIFIED) return refuse(null, "not-verified", evaluation);
  if (!hasDeposit(evaluation)) return refuse(null, "no-deposit-in-terms", evaluation);
  const start = { state: S.VERIFIED, ...termsOf(evaluation), freeze: null, receipts: [] };
  return { ok: true, reason: null, hold: await step(start, "verified", at, {}, evaluation), evaluation };
}

/** Freeze on any change; otherwise return null so the caller can go on. */
async function freezeIfChanged(hold, evidence, at) {
  // An unreachable partner is not a change, but nothing may proceed without its answer.
  if (!evidence?.declaration || !evidence.registry) return refuse(hold, "evidence-unavailable");
  const evaluation = await evaluate(withHistory(hold, evidence, false));
  let freeze = null;
  if (evaluation.declarationStatus !== "valid") freeze = { reason: "signature-invalid", changes: [] };
  else if (evaluation.bundle.bundle !== hold.bundle.bundle) {
    freeze = { reason: "bundle-changed", changes: diffFacts(hold.facts, evaluation.facts) };
  } else if (evaluation.verdict !== VERDICTS.VERIFIED) freeze = { reason: "no-longer-verified", changes: [] };
  if (!freeze) return { ok: true, reason: null, hold, evaluation };
  return refuse(await step(hold, "frozen", at, { state: S.FROZEN, freeze }, evaluation), freeze.reason, evaluation);
}

async function advance(hold, evidence, at, from, to) {
  const blocked = await guard(hold, [from]);
  if (blocked) return blocked;
  const checked = await freezeIfChanged(hold, evidence, at);
  if (!checked.ok) return checked;
  return { ...checked, hold: await step(hold, to, at, { state: to }, checked.evaluation) };
}

/** The tenant agrees to hold the deposit against exactly this bundle. */
export const authorize = (hold, evidence, { at }) => advance(hold, evidence, at, S.VERIFIED, S.AUTHORIZED);

/** Let the simulated deposit go, if everything still checks out at this moment. */
export const release = (hold, evidence, { at }) => advance(hold, evidence, at, S.AUTHORIZED, S.RELEASED);

/** Check for changes. Any change freezes the hold; no change leaves it as it was. */
export async function recheck(hold, evidence, { at }) {
  return await guard(hold, [S.VERIFIED, S.AUTHORIZED]) ?? freezeIfChanged(hold, evidence, at);
}

/**
 * Verify a frozen hold again. A changed account passes only when the tenant says they
 * confirmed the change with the landlord another way, such as a known phone number.
 */
export async function reverify(hold, evidence, { at, accountChangeConfirmed = false }) {
  const blocked = await guard(hold, [S.FROZEN]);
  if (blocked) return blocked;
  const evaluation = await evaluate(withHistory(hold, evidence, accountChangeConfirmed));
  if (evaluation.verdict !== VERDICTS.VERIFIED || !hasDeposit(evaluation)) {
    return refuse(await step(hold, "reverify-refused", at, {}, evaluation), "not-verified", evaluation);
  }
  const changes = { state: S.VERIFIED, ...termsOf(evaluation), freeze: null };
  return { ok: true, reason: null, hold: await step(hold, "reverified", at, changes, evaluation), evaluation };
}

export async function cancel(hold, { at }) {
  return await guard(hold, [S.VERIFIED, S.AUTHORIZED, S.FROZEN])
    ?? { ok: true, reason: null, hold: await step(hold, "cancelled", at, { state: S.CANCELLED }), evaluation: null };
}

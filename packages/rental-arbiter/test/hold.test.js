import assert from "node:assert/strict";
import { test } from "node:test";
import { authorize, cancel, evaluate, openHold, recheck, release, reverify, verdictReceipt, verifyReceipts } from "../src/index.js";
import { declare, evidence, otherAccount, scammerKey } from "./fixture.js";

const at = "2026-01-01T00:00:00Z";
const good = await evidence();
const opened = (await openHold(good, { at })).hold;
const authorized = (await authorize(opened, good, { at })).hold;
const swapped = await evidence(undefined, await declare(p => { p.account.fingerprint = otherAccount; }));

test("verify, authorize, recheck, release", async () => {
  assert.equal(opened.state, "verified");
  assert.equal(opened.amount, 2000);
  assert.equal(authorized.state, "authorized");
  const checked = await recheck(authorized, good, { at });
  assert.ok(checked.ok);
  assert.deepEqual(checked.hold, authorized);
  const released = (await release(authorized, good, { at })).hold;
  assert.equal(released.state, "released");
  assert.deepEqual(released.receipts.map(r => r.type), ["verified", "authorized", "released"]);
  assert.deepEqual(await verifyReceipts(released.receipts), { ok: true });
  assert.equal((await release(released, good, { at })).reason, "not-allowed-when-released");
});

test("only a Verified rental with a deposit opens a hold", async () => {
  const forged = await evidence(undefined, await declare(p => { p.licenceNumber = "FORGED"; }));
  assert.equal((await openHold(forged, { at })).reason, "not-verified");
  const free = await evidence(undefined, await declare(p => { p.lease.deposit = 0; }));
  assert.equal((await openHold(free, { at })).reason, "no-deposit-in-terms");
});

test("story C: an account swap freezes the hold and names the change", async () => {
  const { ok, hold } = await recheck(authorized, swapped, { at });
  assert.equal(ok, false);
  assert.equal(hold.state, "frozen");
  assert.equal(hold.freeze.reason, "bundle-changed");
  assert.deepEqual(hold.freeze.changes, [
    { element: "account", field: "fingerprint", before: good.declaration.payload.account.fingerprint, after: otherAccount },
  ]);
});

test("a change to any bound element freezes at every gate", async () => {
  const edits = {
    terms: p => { p.lease.deposit = 4000; },
    account: p => { p.account.holderName = "Avery Agent"; },
    identity: p => { p.landlordName = "Avery Agent"; },
  };
  for (const [element, edit] of Object.entries(edits)) {
    const changed = await evidence(undefined, await declare(edit));
    for (const [gate, hold] of [[recheck, authorized], [release, authorized], [authorize, opened]]) {
      const result = await gate(hold, changed, { at });
      assert.equal(result.hold.state, "frozen", element);
      assert.equal(result.hold.freeze.changes[0].element, element);
    }
  }
  const newKey = await evidence(undefined, await declare(undefined, scammerKey));
  assert.equal((await release(authorized, newKey, { at })).hold.freeze.changes[0].field, "key");
});

test("re-signing the same facts is not a change", async () => {
  assert.ok((await recheck(authorized, await evidence(undefined, await declare()), { at })).ok);
});

test("a broken signature or a new fraud record freezes", async () => {
  const edited = await evidence(e => { e.declaration.payload.lease.deposit = 1; });
  assert.equal((await release(authorized, edited, { at })).hold.freeze.reason, "signature-invalid");
  const fraud = await evidence(e => { e.registry.complaints.knownFraud = true; });
  assert.equal((await release(authorized, fraud, { at })).hold.freeze.reason, "no-longer-verified");
});

test("an unreachable partner blocks release without freezing", async () => {
  for (const part of ["declaration", "registry"]) {
    const result = await release(authorized, { ...good, [part]: null }, { at });
    assert.equal(result.reason, "evidence-unavailable");
    assert.equal(result.hold.state, "authorized");
  }
});

test("a frozen hold stays frozen until re-verified, then needs a new authorization", async () => {
  const frozen = (await recheck(authorized, swapped, { at })).hold;
  // Putting the old account back does not thaw it by itself.
  for (const gate of [authorize, release, recheck]) {
    assert.equal((await gate(frozen, good, { at })).reason, "not-allowed-when-frozen");
  }
  const refused = await reverify(frozen, swapped, { at });
  assert.equal(refused.ok, false);
  assert.equal(refused.hold.state, "frozen");
  const thawed = await reverify(refused.hold, swapped, { at, accountChangeConfirmed: true });
  assert.equal(thawed.hold.state, "verified");
  assert.equal((await release(thawed.hold, swapped, { at })).ok, false);
  const again = await authorize(thawed.hold, swapped, { at });
  assert.equal((await release(again.hold, swapped, { at })).hold.state, "released");
});

test("history supplied from outside cannot hide a change", async () => {
  const frozen = (await recheck(authorized, swapped, { at })).hold;
  const forged = { ...swapped, history: { verifiedAccountFingerprint: otherAccount, accountChangeConfirmed: true } };
  assert.equal((await reverify(frozen, forged, { at })).ok, false);
});

test("an edited hold or receipt is refused", async () => {
  const frozen = (await recheck(authorized, swapped, { at })).hold;
  assert.equal((await release({ ...frozen, state: "authorized" }, good, { at })).reason, "hold-tampered");
  const edited = structuredClone(authorized);
  edited.receipts[0].data.evaluation.score = 1;
  assert.deepEqual(await verifyReceipts(edited.receipts), { ok: false, brokenAt: 0 });
  assert.equal((await release(edited, good, { at })).reason, "hold-tampered");
  assert.equal((await verifyReceipts(authorized.receipts.slice(1))).ok, false);
  assert.equal((await release(null, good, { at })).reason, "hold-tampered");
});

test("cancel ends the hold", async () => {
  const { hold } = await cancel(authorized, { at });
  assert.equal(hold.state, "cancelled");
  assert.equal((await release(hold, good, { at })).ok, false);
});

test("a new hold honours the tenant's earlier account for the same home", async () => {
  const history = { verifiedAccountFingerprint: good.declaration.payload.account.fingerprint };
  assert.equal((await openHold({ ...swapped, history }, { at })).reason, "not-verified");
  assert.ok((await openHold({ ...swapped, history: { ...history, accountChangeConfirmed: true } }, { at })).ok);
});

test("a result that opens no hold still gets a receipt", async () => {
  const receipts = await verdictReceipt(await evaluate({}), { at });
  assert.equal(receipts[0].data.evaluation.verdict, "Do not send money");
  assert.deepEqual(await verifyReceipts(receipts), { ok: true });
});

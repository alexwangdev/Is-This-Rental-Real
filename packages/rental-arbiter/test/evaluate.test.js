import assert from "node:assert/strict";
import { test } from "node:test";
import { evaluate, WEIGHTS } from "../src/index.js";
import { declare, evidence, otherAccount, scammerKey } from "./fixture.js";

const run = async (edit, declaration) => evaluate(await evidence(edit, declaration));

test("weights match the spec and add up to 100", () => {
  assert.deepEqual(Object.values(WEIGHTS), [25, 20, 10, 10, 10, 10, 10, 5]);
  assert.equal(Object.values(WEIGHTS).reduce((a, b) => a + b), 100);
});

test("a legitimate rental is Verified at 100, and scoring is repeatable", async () => {
  const input = await evidence();
  const result = await evaluate(input);
  assert.equal(result.score, 100);
  assert.equal(result.verdict, "Verified");
  assert.deepEqual(result.risks, []);
  assert.deepEqual(await evaluate(structuredClone(input)), result);
});

test("an authorized agent passes", async () => {
  const declaration = await declare(p => { p.landlordName = "Avery Agent"; p.role = "agent"; });
  assert.equal((await run(e => { e.listing.landlordName = "Agent, Avery"; }, declaration)).verdict, "Verified");
});

test("each hard fail caps the verdict whatever the score", async () => {
  const cases = {
    "ownership-mismatch": [undefined, await declare(p => { p.landlordName = "Sam Swindle"; })],
    "ownership-mismatch-near-miss": [undefined, await declare(p => { p.landlordName = "Dana Dermo"; })],
    "listing-name-mismatch": [e => { e.listing.landlordName = "Sam Swindle"; }],
    "signing-key-mismatch": [undefined, await declare(undefined, scammerKey)],
    "account-name-mismatch": [undefined, await declare(p => { p.account.holderName = "Sam Swindle"; })],
    "pay-to-name-mismatch": [e => { e.listing.payTo = { holderName: "Sam Swindle" }; }],
    "known-fraud": [e => { e.registry.complaints.knownFraud = true; }],
  };
  for (const [code, args] of Object.entries(cases)) {
    const result = await run(...args);
    assert.equal(result.verdict, "Do not send money", code);
    assert.equal(result.hardFails.length, 1, code);
    assert.equal(result.factors[result.hardFails[0]].code, code);
    assert.ok(result.score >= 50, `${code}: the cap, not the score, decides`);
  }
});

test("one failed factor blocks Verified even at 80 or more", async () => {
  const cases = {
    "licence-not-on-record": [undefined, await declare(p => { p.licenceNumber = "FORGED"; })],
    "licence-not-valid": [e => { e.registry.licence.status = "expired"; }],
    "photos-under-other-name": [e => { e.photoIndex.matches = [{ landlordName: "Other Person", address: "99 Other Road" }]; }],
    "price-low": [e => { e.listing.rentMonthly = 1200; }],
    "pressure-signals": [e => { e.listing.text = "Lovely flat. Wire transfer only."; }],
    "pay-to-other-account": [e => { e.listing.payTo = { holderName: "Dana Demo", fingerprint: otherAccount }; }],
    "name-only": [e => { e.registry.property.signingKeys = []; }],
  };
  for (const [code, args] of Object.entries(cases)) {
    const result = await run(...args);
    assert.ok(result.score >= 80, code);
    assert.equal(result.verdict, "Caution", code);
    assert.equal(result.factors[result.blockers[0]].code, code);
  }
});

test("missing required evidence never reads as Verified", async () => {
  const noAccount = await run(undefined, await declare(p => { delete p.account; }));
  assert.equal(noAccount.score, 80);
  assert.equal(noAccount.verdict, "Caution");
  assert.equal((await run(e => { delete e.registry.complaints; })).verdict, "Caution");
  const noDeclaration = await run(e => { e.declaration = null; });
  assert.equal(noDeclaration.score, 40);
  assert.equal(noDeclaration.verdict, "Do not send money");
  assert.equal((await run(e => { e.registry = null; })).verdict, "Do not send money");
  for (const nothing of [undefined, null, {}]) {
    const result = await evaluate(nothing);
    assert.equal(result.score, 0);
    assert.equal(result.verdict, "Do not send money");
  }
});

test("a declaration edited after signing is not evidence", async () => {
  const result = await run(e => { e.declaration.payload.account.fingerprint = otherAccount; });
  assert.equal(result.declarationStatus, "invalid");
  assert.equal(result.bundle, null);
  assert.notEqual(result.verdict, "Verified");
});

test("records for another address do not count", async () => {
  const wrongRecord = await run(e => { e.registry.property.address = "99 Other Road"; });
  assert.equal(wrongRecord.factors.ownership.status, "unknown");
  const wrongHome = await run(undefined, await declare(p => { p.address = "99 Other Road"; }));
  assert.equal(wrongHome.factors.ownership.code, "declaration-other-address");
  assert.notEqual(wrongHome.verdict, "Verified");
});

test("price score is linear between 15% and 45% under the median", async () => {
  for (const [rent, score] of [[3000, 100], [1700, 100], [1400, 50], [1100, 0], [500, 0]]) {
    assert.equal((await run(e => { e.listing.rentMonthly = rent; })).factors.price.score, score, String(rent));
  }
});

test("the total is rounded down, so just under 80 stays Caution", async () => {
  const declaration = await declare(p => { p.account = undefined; });
  const result = await run(e => { e.listing.rentMonthly = 1690; }, declaration);
  assert.equal(result.factors.price.score, 98);
  assert.equal(result.score, 79);
});

test("malformed partner data is unknown or failing, never a pass or a crash", async () => {
  const result = await run(e => {
    e.registry.medianRent = "2000";
    e.registry.complaints = { open: -1 };
    e.registry.property.ownerName = 7;
    e.photoIndex = { checked: 3, matches: "none" };
    e.listing.text = 7;
  });
  for (const name of ["ownership", "account", "price", "complaints", "photos", "pressure"]) {
    assert.equal(result.factors[name].status, "unknown", name);
  }
});

test("incomplete lease terms are named", async () => {
  const { lease } = (await run(undefined, await declare(p => { delete p.lease.termination; }))).factors;
  assert.equal(lease.score, 75);
  assert.match(lease.detail, /termination/);
});

test("a scam like demo story A scores in the 20s", async () => {
  const declaration = await declare(p => {
    p.landlordName = "Sam Swindle"; p.account.holderName = "Sam Swindle"; p.licenceNumber = "FORGED";
  }, scammerKey);
  const result = await run(e => {
    e.listing.landlordName = "Sam Swindle";
    e.listing.rentMonthly = 1200;
    e.listing.text = "Stunning condo. Wire transfer only.";
    e.photoIndex.matches = [{ landlordName: "Dana Demo", address: "12 Example St Unit 4" }];
  }, declaration);
  assert.equal(result.score, 20);
  assert.equal(result.verdict, "Do not send money");
});

test("a copied listing is only excused for a proven owner at the same address", async () => {
  const copied = address => e => { e.photoIndex.matches = [{ landlordName: "Other Person", address: address ?? e.listing.address }]; };
  const proven = await evaluate(await evidence(copied()));
  assert.equal(proven.factors.photos.code, "photos-copied-by-other");
  assert.equal(proven.verdict, "Verified");
  const elsewhere = await evaluate(await evidence(copied("99 Other Road")));
  assert.equal(elsewhere.factors.photos.code, "photos-under-other-name");
  const thief = await evaluate(await evidence(copied(), await declare(() => {}, scammerKey)));
  assert.equal(thief.factors.photos.code, "photos-under-other-name");
  const noKey = await evaluate(await evidence(e => { copied()(e); e.registry.property.signingKeys = []; }));
  assert.equal(noKey.factors.photos.code, "photos-under-other-name");
});

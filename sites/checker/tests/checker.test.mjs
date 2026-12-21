// The page's logic with the real demo records and real arbiter. The stand-in reader takes
// the same listing files the browser reads; only photo hashing needs a browser.
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { test } from "node:test";
import { CheckerPage } from "../js/page.js";
import { lookUpPhotos } from "../js/photo-index.js";
import { verifyReceipts } from "../rental-arbiter/index.js";
import { LocalPartners } from "./local_partners.mjs";

const SITE = new URL("../", import.meta.url);
const PHOTO_HASHES = {
  "harbour-living.svg": "d05ecec0c0149820", "harbour-view.svg": "0002020b0e4d6940",
  "maple-bedroom.svg": "114981a428c4c400", "maple-kitchen.svg": "84868666b2b2b200",
};

export async function readDemoListing(address) {
  const html = await readFile(new URL(address, SITE), "utf8");
  const { photos, ...listing } = JSON.parse(html.match(/id="rental-listing">([\s\S]*?)<\/script>/)[1]);
  listing.photos = photos.map(({ src, alt }) => ({ src, name: alt, hash: PHOTO_HASHES[src.split("/").pop()] }));
  return { ok: true, listing, note: "" };
}

const newPage = (partners = new LocalPartners(), askConsent = async () => "allow") => new CheckerPage({ partners, readListing: readDemoListing, askConsent });
const authorize = page => page.authorizeHold({ expectedVersion: page.version });

async function authorized() {
  const page = newPage();
  await page.loadDemoListing("maple-court");
  await page.check();
  assert.ok((await authorize(page)).ok);
  return page;
}

test("the embedded arbiter is the published one (npm run sync)", async () => {
  const source = new URL("../../../packages/rental-arbiter/src/", import.meta.url);
  const names = await readdir(source);
  assert.deepEqual(await readdir(new URL("rental-arbiter/", SITE)), names);
  for (const name of names) {
    assert.equal(await readFile(new URL(`rental-arbiter/${name}`, SITE), "utf8"), await readFile(new URL(name, source), "utf8"), name);
  }
});

test("story A: the scam scores in the 20s and opens no hold", async () => {
  const page = newPage();
  assert.ok((await page.runStory("scam")).ok);
  const { score, verdict, hardFails, factors } = page.result.evaluation;
  assert.equal(score, 21);
  assert.equal(verdict, "Do not send money");
  assert.deepEqual(hardFails, ["ownership", "account"]);
  assert.match(factors.price.detail, /40% below/);
  assert.equal(factors.photos.status, "fail");
  assert.equal(page.hold, null);
  assert.deepEqual(await verifyReceipts(page.receipts), { ok: true });
});

test("story B: the real one is Verified and held", async () => {
  const page = newPage();
  assert.ok((await page.runStory("real")).ok);
  assert.equal(page.result.evaluation.verdict, "Verified");
  assert.equal(page.hold.state, "authorized");
});

test("story C: the swap freezes the hold and shows the account change", async () => {
  const page = newPage();
  const labels = [];
  assert.ok((await page.runStory("swap", async label => labels.push(label))).ok);
  assert.equal(labels.length, 6);
  assert.equal(page.hold.state, "frozen");
  assert.deepEqual(page.hold.freeze.changes.map(change => `${change.element}.${change.field}`), ["account.fingerprint"]);
  assert.deepEqual(await verifyReceipts(page.receipts), { ok: true });
});

test("stories start clean, so they can run in any order", async () => {
  const page = newPage();
  for (const [id, state] of [["swap", "frozen"], ["real", "authorized"], ["scam", undefined], ["swap", "frozen"]]) {
    await page.runStory(id);
    assert.equal(page.hold?.state, state, id);
  }
});

test("release after a swap freezes instead of paying", async () => {
  const page = await authorized();
  assert.ok((await page.swapDemoAccount()).ok);
  assert.equal((await page.releaseHold()).ok, false);
  assert.equal(page.hold.state, "frozen");
  assert.equal((await page.reverifyHold({ accountChangeConfirmed: false })).ok, false);
  assert.equal(page.hold.state, "frozen");
  assert.ok((await page.reverifyHold({ accountChangeConfirmed: true })).ok);
  assert.equal(page.hold.state, "verified");
});

test("cancelling a frozen hold and checking again does not hide the swap", async () => {
  const page = await authorized();
  assert.ok((await page.swapDemoAccount()).ok);
  await page.recheckHold();
  assert.ok((await page.cancelHold()).ok);
  await page.check();
  assert.equal(page.result.evaluation.verdict, "Caution");
  assert.equal(page.result.evaluation.factors.account.code, "account-changed");
  assert.equal(page.hold, null);
});

test("an unchanged hold rechecks and releases", async () => {
  const page = await authorized();
  assert.ok((await page.recheckHold()).ok);
  assert.ok((await page.releaseHold()).ok);
  assert.equal(page.hold.state, "released");
});

test("a listing cannot change under a hold, and an edit clears an old result", async () => {
  const page = await authorized();
  const before = page.getState();
  assert.equal(page.setListing({ address: "Elsewhere" }).ok, false);
  assert.equal((await page.check()).ok, false);
  assert.deepEqual(page.getState(), before);
  await page.cancelHold();
  assert.ok(page.setListing({ rentMonthly: 900 }).ok);
  assert.equal(page.result, null);
});

test("an address nobody has records for is unproven, not called fraud", async () => {
  const page = newPage();
  page.setListing({ address: "1 Unknown Way", landlordName: "Someone", rentMonthly: 2000, text: "A quiet flat near the station." });
  await page.check();
  const { result } = page.getState();
  assert.equal(result.verdict, "Do not send money");
  assert.equal(result.lacksEvidence, true);
  assert.deepEqual(result.hardFails, []);
});

test("a partner that goes down is missing evidence, and blocks a release without freezing", async () => {
  const partners = new LocalPartners();
  const page = newPage(partners);
  await page.loadDemoListing("maple-court");
  await page.check();
  await authorize(page);
  partners.registryRecord = async () => { throw new Error("down"); };
  const release = await page.releaseHold();
  assert.equal(release.ok, false);
  assert.match(release.reason, /did not answer/);
  assert.equal(page.hold.state, "authorized");
  await page.cancelHold();
  assert.ok((await page.check()).ok);
  assert.notEqual(page.result.evaluation.verdict, "Verified");
  assert.deepEqual(page.asked.map(({ answer }) => answer), ["did not answer", "sent a declaration"]);
});

test("nothing is sent before a yes, and a no changes nothing", async () => {
  const partners = new LocalPartners();
  const asked = [];
  let answer = "decline";
  const page = newPage(partners, async info => { asked.push([info, partners.contacts.length]); return answer; });
  await page.loadDemoListing("maple-court");
  const before = page.getState();
  assert.equal((await page.check()).ok, false);
  assert.equal((await page.runStory("real")).ok, false);
  assert.deepEqual(partners.contacts, []);
  await page.loadDemoListing("maple-court");
  assert.equal(page.result, null);
  assert.deepEqual(page.getState().listing, before.listing);
  answer = "allow";
  assert.ok((await page.check()).ok);
  assert.deepEqual(asked.at(-1), [{ address: "42 Maple Court, Unit 5, Demo City" }, 0]);
});

test("a yes covers one address, or all of them until reload", async () => {
  for (const [answer, cards] of [["allow", 2], ["always", 1]]) {
    let asked = 0;
    const page = newPage(new LocalPartners(), async () => { asked += 1; return answer; });
    await page.loadDemoListing("maple-court");
    await page.check();
    await authorize(page);
    await page.recheckHold();
    assert.equal(asked, 1);
    await page.cancelHold();
    await page.loadDemoListing("harbour-lane");
    await page.check();
    assert.equal(asked, cards, answer);
  }
});

test("partners get the address and nothing else about the listing", async () => {
  const partners = new LocalPartners();
  const page = newPage(partners);
  await page.runStory("swap");
  assert.deepEqual(new Set(partners.contacts.map(([, sent]) => typeof sent === "boolean" ? "demo control" : sent)),
    new Set(["demo control", "42 Maple Court, Unit 5, Demo City"]));
});

test("an account change left from an earlier demo is undone at the first contact", async () => {
  await new LocalPartners().setAccountChanged(true);
  const page = await authorized();
  assert.ok((await page.recheckHold()).ok);
});

test("bad input and stale versions are refused and change nothing", async () => {
  const page = newPage();
  const before = page.getState();
  assert.equal(page.setListing({ rentMonthly: Number.NaN }).field, "rentMonthly");
  assert.equal(page.setListing({ text: "x".repeat(5001) }).field, "text");
  assert.equal((await page.check()).field, "address");
  assert.equal((await page.loadDemoListing("nope")).ok, false);
  assert.equal((await authorize(page)).ok, false);
  assert.deepEqual(page.getState(), before);
  await page.loadDemoListing("maple-court");
  await page.check();
  assert.equal((await page.authorizeHold({ expectedVersion: page.version - 1 })).ok, false);
  assert.equal(page.hold.state, "verified");
});

test("two checks at once cannot mix", async () => {
  const page = newPage();
  await page.loadDemoListing("maple-court");
  const first = page.check();
  assert.equal(page.setListing({ address: "Elsewhere" }).ok, false);
  assert.equal((await page.check()).ok, false);
  assert.ok((await first).ok);
});

test("a photo matches through small differences only", () => {
  const near = "d05ecec0c0149827";
  assert.equal(lookUpPhotos([near]).matches.length, 1);
  assert.deepEqual(lookUpPhotos(["ffffffff00000000"]), { checked: 1, matches: [] });
  assert.deepEqual(lookUpPhotos(["", "bad"]), { checked: 0, matches: [] });
});

test("the account the tenant was told to pay is compared, and stays out of the assistant's view", async () => {
  const page = newPage();
  await page.loadDemoListing("maple-court");
  page.setListing({ payToNumber: "5555 1234" });
  const half = await page.check();
  assert.equal(half.field, "payToInstitution");
  page.setListing({ payToInstitution: "DEMO-099" });
  assert.ok((await page.check()).ok);
  assert.equal(page.result.evaluation.factors.account.code, "pay-to-other-account");
  assert.equal(page.hold, null);
  assert.equal(page.getState().listing.accountToPayEntered, true);
  assert.doesNotMatch(JSON.stringify([page.getState(), page.receipts]), /5555|DEMO-099/);
  page.setListing({ payToInstitution: "demo 001", payToNumber: "00004242" });
  await page.check();
  assert.equal(page.result.evaluation.verdict, "Verified");
});

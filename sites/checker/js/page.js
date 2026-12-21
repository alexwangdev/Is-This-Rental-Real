// The checker itself, with no DOM: the page's buttons, the assistant's tools and the tests
// all run these methods. Operations return {ok: false, reason} when they refuse, and then
// change nothing. Scores and hold decisions come only from the arbiter.
import {
  accountFingerprint, authorize, cancel, openHold, recheck, release, reverify, verdictReceipt, VERDICTS,
} from "../rental-arbiter/index.js";
import { askConsent } from "./consent.js";
import { readListing } from "./listing-reader.js";
import { LivePartners } from "./live-partners.js";
import { folderOf, PARTNERS } from "./partners.js";
import { DEMO_PHOTO_INDEX, lookUpPhotos } from "./photo-index.js";

export const DEMO_LISTINGS = {
  "harbour-lane": { url: "listings/harbour-lane.html", title: "18 Harbour Lane, Unit 1203" },
  "maple-court": { url: "listings/maple-court.html", title: "42 Maple Court, Unit 5" },
};

export const STORIES = {
  scam: { listing: "harbour-lane", authorize: false, swap: false },
  real: { listing: "maple-court", authorize: true, swap: false },
  swap: { listing: "maple-court", authorize: true, swap: true },
};

const TEXT_LIMITS = { address: 200, landlordName: 120, payToName: 120, payToInstitution: 60, payToNumber: 60, text: 5000 };
const EMPTY = { address: "", landlordName: "", payToName: "", payToInstitution: "", payToNumber: "", rentMonthly: null, text: "", photos: [] };
const LOCKED = ["authorized", "frozen"];

const REFUSALS = {
  "bundle-changed": "Something changed since verification. The hold is frozen.",
  "signature-invalid": "The landlord's declaration no longer has a valid signature. The hold is frozen.",
  "no-longer-verified": "This rental no longer checks out as Verified. The hold is frozen.",
  "evidence-unavailable": "The registry or the landlord did not answer, so nothing was done. Try again.",
  "not-verified": "This did not come out as Verified, so the hold stays frozen.",
  "hold-tampered": "The hold's receipts do not add up, so nothing was done.",
};

export class CheckerPage {
  #partners;
  #readListing;
  #askConsent;
  #photoIndex;
  #now;
  #allowed = { always: false, address: null };
  #contacted = false;
  #listeners = [];
  #busy = false;
  #verifiedAccounts = new Map();
  #evidence = null;

  listing = { ...EMPTY };
  result = null;
  hold = null;
  receipts = [];
  asked = [];
  version = 0;

  constructor({ partners, readListing: read, askConsent: ask, photoIndex = DEMO_PHOTO_INDEX, now = () => new Date().toISOString() }) {
    this.#partners = partners;
    this.#readListing = read;
    this.#askConsent = ask;
    this.#photoIndex = photoIndex;
    this.#now = now;
  }

  onChange(listener) {
    this.#listeners.push(listener);
  }

  #changed() {
    this.version += 1;
    for (const listener of this.#listeners) listener();
  }

  get locked() {
    return LOCKED.includes(this.hold?.state);
  }

  /** One operation at a time, so an answer never lands on a listing it was not about. */
  async #exclusive(work) {
    if (this.#busy) return { ok: false, reason: "Another check is still running. Wait for it to finish." };
    this.#busy = true;
    try {
      return await work();
    } finally {
      this.#busy = false;
    }
  }

  #refuseEdit() {
    if (this.#busy) return { ok: false, reason: "A check is running. Wait for it to finish." };
    if (this.locked) return { ok: false, reason: "A deposit hold depends on this listing. Cancel the hold first." };
    return null;
  }

  #apply(fields) {
    const next = { ...this.listing };
    for (const [field, limit] of Object.entries(TEXT_LIMITS)) {
      if (fields[field] === undefined) continue;
      if (typeof fields[field] !== "string" || fields[field].length > limit) {
        return { ok: false, field, reason: `The ${field} must be text of at most ${limit} characters.` };
      }
      next[field] = fields[field];
    }
    if (fields.rentMonthly !== undefined) {
      const rent = fields.rentMonthly;
      if (rent !== null && !(Number.isFinite(rent) && rent > 0 && rent <= 1_000_000)) {
        return { ok: false, field: "rentMonthly", reason: "The monthly rent must be a number above 0." };
      }
      next.rentMonthly = rent;
    }
    if (fields.photos !== undefined) next.photos = fields.photos;
    this.listing = next;
    this.#clearResult();
    this.#changed();
    return { ok: true };
  }

  #clearResult() {
    this.result = null;
    this.hold = null;
    this.receipts = [];
    this.asked = [];
    this.#evidence = null;
  }

  /** Change some of the listing's facts. Any earlier result no longer applies. */
  setListing(fields) {
    return this.#refuseEdit() ?? this.#apply(fields);
  }

  /** Replace the listing with one read from a web address. */
  async importListing(address) {
    return this.#refuseEdit() ?? this.#exclusive(() => this.#import(address));
  }

  async #import(address) {
    const read = await this.#readListing(address);
    if (!read.ok) return read;
    const applied = this.#apply({ ...EMPTY, ...read.listing });
    return applied.ok ? { ok: true, note: read.note } : applied;
  }

  loadDemoListing(id) {
    if (!Object.hasOwn(DEMO_LISTINGS, id)) return { ok: false, reason: "There is no such demo listing." };
    return this.importListing(DEMO_LISTINGS[id].url);
  }

  /**
   * Ask before contacting the partner sites. A yes covers this address, so a hold can be
   * checked again without asking, or every address until the page is reloaded.
   */
  async #consent() {
    const address = this.listing.address.trim();
    if (this.#allowed.always || this.#allowed.address === address) return { ok: true };
    const answer = await this.#askConsent({ address });
    if (answer !== "allow" && answer !== "always") return { ok: false, reason: "You chose not to contact the other sites, so nothing was sent or checked." };
    this.#allowed = { always: answer === "always", address };
    if (!this.#contacted) {
      this.#contacted = true;
      await this.#resetLandlord();
    }
    return { ok: true };
  }

  /** Undo an account change left over from an earlier demo. If it fails, the check shows it. */
  #resetLandlord() {
    return this.#partners.setAccountChanged(false).catch(() => {});
  }

  /** Only call this after #consent() said yes. */
  async #gather() {
    const { landlordName, payToName, payToInstitution, payToNumber, rentMonthly, text, photos } = this.listing;
    const payTo = { holderName: payToName };
    if (payToNumber.trim()) payTo.fingerprint = await accountFingerprint({ institution: payToInstitution, accountNumber: payToNumber });
    const address = this.listing.address.trim();
    const ask = (partner, found, missing, lookup) => lookup.then(
      value => ({ value, answer: { site: partner.name, answer: value ? found : missing } }),
      () => ({ value: null, answer: { site: partner.name, answer: "did not answer" } }),
    );
    const [{ value: registry, answer: first }, { value: declaration, answer: second }] = await Promise.all([
      ask(PARTNERS.registry, "sent its record", "has no record of this address", this.#partners.registryRecord(address)),
      ask(PARTNERS.landlord, "sent a declaration", "does not rent out this address", this.#partners.landlordDeclaration(address)),
    ]);
    this.asked = [first, second];
    return {
      listing: { address, landlordName, rentMonthly, text, payTo },
      registry,
      declaration,
      photoIndex: lookUpPhotos(photos.map(photo => photo.hash ?? ""), this.#photoIndex),
    };
  }

  /** Check the listing. A Verified result also opens a hold the tenant may authorize. */
  async check({ accountChangeConfirmed = false } = {}) {
    if (this.locked) return { ok: false, reason: "A deposit hold is active. Use the hold's own check, or cancel it first." };
    return this.#exclusive(() => this.#check(accountChangeConfirmed));
  }

  async #check(accountChangeConfirmed) {
    if (!this.listing.address.trim()) return { ok: false, field: "address", reason: "Enter the rental's address first." };
    const { payToInstitution, payToNumber } = this.listing;
    if (Boolean(payToInstitution.trim()) !== Boolean(payToNumber.trim())) {
      return { ok: false, field: payToNumber.trim() ? "payToInstitution" : "payToNumber", reason: "Enter both the bank and the account number, or leave both empty." };
    }
    const allowed = await this.#consent();
    if (!allowed.ok) return allowed;
    const at = this.#now();
    const evidence = await this.#gather();
    const known = this.#verifiedAccounts.get(evidence.registry?.property.address);
    if (known) evidence.history = { verifiedAccountFingerprint: known, accountChangeConfirmed };
    const { evaluation, hold } = await openHold(evidence, { at });
    this.#evidence = evidence;
    this.result = { evaluation, checkedAt: at };
    this.hold = hold;
    this.receipts = hold?.receipts ?? await verdictReceipt(evaluation, { at });
    this.#changed();
    return { ok: true };
  }

  #keep({ ok, reason, hold, evaluation }) {
    if (hold !== this.hold) {
      this.hold = hold;
      this.receipts = hold.receipts;
    }
    if (evaluation) this.result = { evaluation, checkedAt: this.#now() };
    this.#changed();
    return ok ? { ok } : { ok, reason: REFUSALS[reason] ?? "The hold does not allow that now." };
  }

  async #step(work) {
    if (!this.hold) return { ok: false, reason: "There is no deposit hold. Only a Verified rental can have one." };
    return this.#exclusive(async () => {
      const allowed = await this.#consent();
      if (!allowed.ok) return allowed;
      const evidence = await this.#gather();
      this.#evidence = evidence;
      return this.#keep(await work(evidence, { at: this.#now() }));
    });
  }

  /** Read-only check for the confirmation dialog: the terms to agree to, or why not. */
  reviewAuthorization({ expectedVersion }) {
    if (this.hold?.state !== "verified") return { ok: false, reason: "Only a Verified rental with no hold yet can be authorized." };
    if (expectedVersion !== this.version) return { ok: false, reason: "The page changed since it was read. Read it again first." };
    const { amount, currency, facts } = this.hold;
    return { ok: true, amount, currency, facts };
  }

  async authorizeHold({ expectedVersion }) {
    const review = this.reviewAuthorization({ expectedVersion });
    if (!review.ok) return review;
    const done = await this.#step((evidence, when) => authorize(this.hold, evidence, when));
    if (done.ok) this.#rememberAccount();
    return done;
  }

  #rememberAccount() {
    this.#verifiedAccounts.set(this.#evidence.registry.property.address, this.hold.facts.account.fingerprint);
  }

  recheckHold() {
    return this.#step((evidence, when) => recheck(this.hold, evidence, when));
  }

  reverifyHold({ accountChangeConfirmed }) {
    return this.#step((evidence, when) => reverify(this.hold, evidence, { ...when, accountChangeConfirmed }));
  }

  /** Only the page's own button calls this. The assistant has no tool for it. */
  releaseHold() {
    return this.#step((evidence, when) => release(this.hold, evidence, when));
  }

  async cancelHold() {
    if (!this.hold) return { ok: false, reason: "There is no hold to cancel." };
    return this.#exclusive(async () => this.#keep(await cancel(this.hold, { at: this.#now() })));
  }

  /** Demo control: the landlord's site starts declaring another account. */
  async swapDemoAccount() {
    return this.#exclusive(async () => {
      const allowed = await this.#consent();
      if (!allowed.ok) return allowed;
      try {
        await this.#partners.setAccountChanged(true);
        return { ok: true };
      } catch {
        return { ok: false, reason: "The landlord's demo site did not make the change. Your browser may block storage for sites inside other sites." };
      }
    });
  }

  #startStory() {
    return this.#exclusive(async () => {
      const allowed = await this.#consent();
      if (allowed.ok) await this.#resetLandlord();
      return allowed;
    });
  }

  /** Run one demo story from a clean start, telling the caller about each step. */
  async runStory(id, onStep = async () => {}) {
    if (this.#busy) return { ok: false, reason: "A check is running. Wait for it to finish." };
    const story = STORIES[id];
    this.#verifiedAccounts.clear();
    this.#clearResult();
    this.listing = { ...EMPTY };
    this.#changed();
    const steps = [
      ["Reading the listing", () => this.loadDemoListing(story.listing)],
      ["Asking you before contacting the registry and the landlord", () => this.#startStory()],
      ["Checking the registry, the landlord and the photo index", () => this.check()],
      story.authorize && ["You authorize a simulated deposit hold on exactly these terms", () => this.authorizeHold({ expectedVersion: this.version })],
      story.swap && ["The landlord's site now declares a different receiving account", () => this.swapDemoAccount()],
      story.swap && ["Checking again before any money moves", () => this.recheckHold()],
    ].filter(Boolean);
    for (const [label, run] of steps) {
      await onStep(label);
      const done = await run();
      // Story C ends in a refusal: that is the freeze working.
      if (done?.ok === false && this.hold?.state !== "frozen") return done;
    }
    return { ok: true };
  }

  /**
   * What the assistant may read. The visitor's private notes are not part of this object, and
   * of the account they were told to pay it learns only whether one was entered.
   */
  getState() {
    const { photos, payToInstitution, payToNumber, ...listing } = this.listing;
    const evaluation = this.result?.evaluation;
    return {
      version: this.version,
      dataNotice: "Registry, landlord and photo records are made-up demo data. Deposits are simulated.",
      partners: Object.values(PARTNERS).map(partner => ({ name: partner.name, page: folderOf(partner) })),
      demoListings: Object.entries(DEMO_LISTINGS).map(([id, { title }]) => ({ id, title })),
      listing: { ...listing, photoCount: photos.length, accountToPayEntered: Boolean(payToNumber.trim()) },
      result: evaluation ? {
        checkedAt: this.result.checkedAt,
        asked: this.asked,
        score: evaluation.score,
        verdict: evaluation.verdict,
        lacksEvidence: lacksEvidence(evaluation),
        hardFails: evaluation.hardFails,
        blockers: evaluation.blockers,
        factors: Object.entries(evaluation.factors).map(([name, { weight, score, status, detail }]) => ({ name, weight, score, status, detail })),
      } : null,
      hold: this.hold ? {
        state: this.hold.state,
        amount: this.hold.amount,
        currency: this.hold.currency,
        freeze: this.hold.freeze,
      } : null,
    };
  }
}

/** True when the verdict is low because nobody could answer, not because something is wrong. */
export function lacksEvidence(evaluation) {
  return evaluation.verdict !== VERDICTS.VERIFIED
    && evaluation.hardFails.length === 0
    && Object.values(evaluation.factors).every(factor => factor.status !== "fail")
    && Object.values(evaluation.factors).some(factor => factor.status === "unknown");
}

export class App {
  static page = new CheckerPage({ partners: new LivePartners(), readListing, askConsent });
}

// The 8-factor scorecard. Same evidence in, same verdict out. No LLM, clock or network.
import { bundleOf, factsOf } from "./bundle.js";
import { hash } from "./canonical.js";
import { keyFingerprint, verifyDeclaration } from "./declaration.js";
import { isNearMiss, sameAddress, sameName } from "./names.js";
import { findPressure } from "./pressure.js";

export const WEIGHTS = Object.freeze({
  ownership: 25, account: 20, licence: 10, price: 10, complaints: 10, photos: 10, pressure: 10, lease: 5,
});

export const VERDICTS = Object.freeze({
  VERIFIED: "Verified", CAUTION: "Caution", DO_NOT_SEND: "Do not send money",
});

// Without these there is nothing to verify, whatever the other factors add up to.
const REQUIRED_EVIDENCE = ["ownership", "account", "licence", "complaints"];

const isPositive = value => Number.isFinite(value) && value > 0;
const isCount = value => Number.isInteger(value) && value >= 0;
const isText = value => typeof value === "string" && value.trim() !== "";

/** hardFail caps the verdict at "Do not send money"; blocksVerified caps it at "Caution". */
function rate(score, code, detail, flags = {}) {
  const status = score >= 80 ? "pass" : score >= 50 ? "warn" : "fail";
  return { score, status, code, detail, hardFail: false, blocksVerified: status === "fail", ...flags };
}

const unknown = (code, detail) => ({
  score: 0, status: "unknown", code, detail, hardFail: false, blocksVerified: false,
});

/** Owner first, then agents. Empty without an owner: a partial record supports no comparison. */
function authorizedNames(property) {
  if (!isText(property?.ownerName)) return [];
  const agents = Array.isArray(property.authorizedAgents) ? property.authorizedAgents : [];
  return [property.ownerName, ...agents.filter(isText)];
}

const isAuthorized = (name, property) => authorizedNames(property).some(known => sameName(name, known));

function nameMismatch(code, who, name, property) {
  const near = authorizedNames(property).some(known => isNearMiss(name, known));
  const hint = near ? " The name is almost the same, which is a common impersonation trick." : "";
  return rate(0, near ? `${code}-near-miss` : code,
    `${who} "${name}" is not the registered owner or an authorized agent.${hint}`, { hardFail: true });
}

async function rateOwnership({ listing, declared, publicKey, property }) {
  if (!isText(property?.ownerName)) return unknown("no-ownership-record", "The registry has no owner for this address.");
  if (isText(listing.landlordName) && !isAuthorized(listing.landlordName, property)) {
    return nameMismatch("listing-name-mismatch", "The listing's landlord", listing.landlordName, property);
  }
  if (!declared) return unknown("no-valid-declaration", "There is no validly signed landlord declaration.");
  if (!sameAddress(declared.address, listing.address)) {
    return unknown("declaration-other-address", "The landlord's declaration is for a different address.");
  }
  if (!isAuthorized(declared.landlordName, property)) {
    return nameMismatch("ownership-mismatch", "The declared landlord", declared.landlordName ?? "", property);
  }
  const keys = Array.isArray(property.signingKeys) ? property.signingKeys : [];
  if (keys.length === 0) {
    return rate(60, "name-only",
      "The name matches the registry, but owner names are public and no signing key is on record to prove identity.",
      { blocksVerified: true });
  }
  if (!keys.includes(await keyFingerprint(publicKey))) {
    return rate(0, "signing-key-mismatch",
      "The declaration uses the owner's name but was not signed with a key on record for this property.",
      { hardFail: true });
  }
  return rate(100, "ownership-match", "The declared landlord matches the registry in name and signing key.");
}

function rateAccount({ listing, declared, property, history }) {
  const payTo = listing.payTo ?? {};
  if (isText(payTo.holderName) && authorizedNames(property).length > 0 && !isAuthorized(payTo.holderName, property)) {
    return nameMismatch("pay-to-name-mismatch", "The account holder", payTo.holderName, property);
  }
  const account = declared?.account;
  if (!isText(account?.holderName) || !isText(account?.fingerprint)) {
    return unknown("no-declared-account", "No receiving account has been declared by the landlord.");
  }
  if (authorizedNames(property).length === 0) {
    return unknown("no-ownership-record", "The account holder cannot be compared with a registered owner.");
  }
  if (!isAuthorized(account.holderName, property)) {
    return nameMismatch("account-name-mismatch", "The account holder", account.holderName, property);
  }
  if (isText(payTo.fingerprint) && payTo.fingerprint !== account.fingerprint) {
    return rate(0, "pay-to-other-account", "The account you were told to pay is not the one the landlord declared.");
  }
  const previous = history?.verifiedAccountFingerprint;
  if (isText(previous) && previous !== account.fingerprint) {
    return history.accountChangeConfirmed === true
      ? rate(70, "account-change-confirmed", "The receiving account changed and you confirmed it with the landlord.")
      : rate(0, "account-changed", "The receiving account changed after it was verified.");
  }
  return rate(100, "account-match", "The account holder matches the registered owner or agent.");
}

function rateLicence({ declared, licence }) {
  if (typeof licence?.required !== "boolean") return unknown("no-licence-record", "The registry gave no licence information.");
  if (!licence.required) return rate(100, "licence-not-required", "This rental does not need a licence.");
  if (!declared) return unknown("no-valid-declaration", "There is no signed licence number to check.");
  if (!isText(declared.licenceNumber)) return rate(0, "licence-missing", "A licence is required but none was declared.");
  if (!isText(licence.number) || declared.licenceNumber.trim().toUpperCase() !== licence.number.trim().toUpperCase()) {
    return rate(0, "licence-not-on-record", "The declared licence number is not the one on record for this address.");
  }
  if (licence.status !== "valid") {
    return rate(20, "licence-not-valid", `The licence on record is "${licence.status ?? "unknown"}", not valid.`);
  }
  return rate(100, "licence-valid", "The declared licence is on record and valid.");
}

/** Full marks down to 15% under the median, none at 45% under. Paying more is not a fraud sign. */
function ratePrice({ listing, medianRent }) {
  if (!isPositive(listing.rentMonthly) || !isPositive(medianRent)) {
    return unknown("no-price-comparison", "The rent cannot be compared with a neighbourhood median.");
  }
  const ratio = listing.rentMonthly / medianRent;
  const score = Math.round(Math.min(1, Math.max(0, (ratio - 0.55) / 0.3)) * 100);
  const percent = Math.round(Math.abs(1 - ratio) * 100);
  const side = ratio < 1 ? "below" : "above";
  return rate(score, score >= 80 ? "price-normal" : "price-low",
    percent === 0 ? "The rent is at the neighbourhood median." : `The rent is ${percent}% ${side} the neighbourhood median.`);
}

function rateComplaints({ complaints }) {
  if (complaints?.knownFraud === true) {
    return rate(0, "known-fraud", "The registry holds a fraud record for this address or landlord.", { hardFail: true });
  }
  if (!isCount(complaints?.open)) return unknown("no-complaint-record", "The registry gave no complaint history.");
  const score = [100, 60, 30][complaints.open] ?? 0;
  return rate(score, complaints.open ? "open-complaints" : "no-open-complaints", `Open complaints: ${complaints.open}.`);
}

function ratePhotos({ listing, declared, photoIndex }, identityProven) {
  if (!isPositive(photoIndex?.checked) || !Array.isArray(photoIndex.matches)) {
    return unknown("photos-not-checked", "No listing photos were checked for reuse.");
  }
  const landlord = declared?.landlordName ?? listing.landlordName;
  const others = photoIndex.matches.filter(match => !sameName(match?.landlordName, landlord));
  // Scammers copy real listings. That must not count against an owner whose key proves who
  // they are, but only for this same address: photos of another home are still a problem.
  if (others.length > 0 && identityProven && others.every(match => sameAddress(match?.address, listing.address))) {
    return rate(60, "photos-copied-by-other", "Someone else lists this same home with these photos. This landlord proved who they are, so the other listing may be a scam.");
  }
  if (others.length > 0) {
    return rate(0, "photos-under-other-name", `The same photos appear in ${others.length} listing(s) under another name.`);
  }
  if (photoIndex.matches.some(match => !sameAddress(match?.address, listing.address))) {
    return rate(60, "photos-at-other-address", "The same landlord uses these photos for another address.");
  }
  return rate(100, "photos-unique", "The photos were not found under another listing in the index.");
}

function ratePressure({ listing }) {
  const signals = findPressure(listing.text);
  if (!signals) return unknown("text-not-checked", "The listing text is missing or not in English, so the rules cannot judge it.");
  if (signals.length === 0) return rate(100, "no-pressure", "No pressure signals were found in the listing text.");
  const penalty = signals.reduce((sum, { penalty: points }) => sum + points, 0);
  return rate(Math.max(0, 100 - penalty), "pressure-signals",
    `Pressure signals: ${signals.map(({ signal, quote }) => `${signal} ("${quote}")`).join(", ")}.`);
}

function rateLease({ declared }) {
  if (!declared) return unknown("no-valid-declaration", "There are no signed lease terms to check.");
  const lease = declared.lease ?? {};
  const present = {
    term: isPositive(lease.termMonths),
    deposit: Number.isFinite(lease.deposit) && lease.deposit >= 0,
    utilities: isText(lease.utilities),
    termination: isText(lease.termination),
  };
  const missing = Object.keys(present).filter(item => !present[item]);
  return rate(100 - missing.length * 25, missing.length ? "lease-incomplete" : "lease-complete",
    missing.length ? `The lease terms leave out: ${missing.join(", ")}.` : "The lease terms cover term, deposit, utilities and termination.");
}

function decide(score, factors) {
  const withFlag = flag => Object.keys(factors).filter(name => factors[name][flag]);
  const hardFails = withFlag("hardFail");
  const blockers = withFlag("blocksVerified");
  let verdict = score >= 80 ? VERDICTS.VERIFIED : score >= 50 ? VERDICTS.CAUTION : VERDICTS.DO_NOT_SEND;
  if (verdict === VERDICTS.VERIFIED && blockers.length > 0) verdict = VERDICTS.CAUTION;
  if (hardFails.length > 0) verdict = VERDICTS.DO_NOT_SEND;
  return { verdict, hardFails, blockers };
}

/**
 * Score a rental.
 *
 * :param evidence: {listing, declaration, registry, photoIndex, history}; see the README.
 *     Any part may be missing. Missing evidence earns no points.
 * :return: {score, verdict, hardFails, blockers, risks, factors, declarationStatus, facts, bundle, evidenceHash}.
 *     facts and bundle are null unless the declaration's signature is valid.
 */
export async function evaluate(evidence) {
  const { declaration, registry, photoIndex, history } = evidence ?? {};
  const listing = evidence?.listing ?? {};
  const signed = declaration != null && await verifyDeclaration(declaration);
  const declared = signed ? declaration.payload : null;
  // A record for some other address says nothing about this one.
  const record = registry && sameAddress(registry.property?.address, listing.address) ? registry : {};

  const input = {
    listing, declared, photoIndex, history,
    publicKey: declaration?.publicKey,
    property: record.property,
    licence: record.licence,
    complaints: record.complaints,
    medianRent: record.medianRent,
  };
  const ownership = await rateOwnership(input);
  const rated = {
    ownership,
    account: rateAccount(input),
    licence: rateLicence(input),
    price: ratePrice(input),
    complaints: rateComplaints(input),
    photos: ratePhotos(input, ownership.code === "ownership-match"),
    pressure: ratePressure(input),
    lease: rateLease(input),
  };

  const factors = {};
  let points = 0;
  for (const [name, weight] of Object.entries(WEIGHTS)) {
    const factor = rated[name];
    if (factor.status === "unknown" && REQUIRED_EVIDENCE.includes(name)) factor.blocksVerified = true;
    factors[name] = { weight, ...factor };
    points += weight * factor.score;
  }
  // Rounded down, so 79.9 is never presented as 80.
  const score = Math.floor(points / 100);
  const facts = signed ? await factsOf(declaration) : null;
  return {
    score,
    ...decide(score, factors),
    risks: Object.keys(factors).filter(name => factors[name].status !== "pass"),
    factors,
    declarationStatus: declaration == null ? "missing" : signed ? "valid" : "invalid",
    facts,
    bundle: facts && await bundleOf(facts),
    evidenceHash: await hash("evidence", { listing, declaration, registry, photoIndex, history }),
  };
}

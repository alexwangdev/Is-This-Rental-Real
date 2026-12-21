// The three things a verification binds: lease terms, receiving account, landlord identity.
import { canonicalize, hash } from "./canonical.js";
import { keyFingerprint } from "./declaration.js";

/** Fingerprint of a receiving account, so sites never exchange the number itself. */
export function accountFingerprint({ institution, accountNumber }) {
  const digits = value => String(value).replace(/[\s-]/g, "").toUpperCase();
  return hash("account-number", { institution: digits(institution), accountNumber: digits(accountNumber) });
}

/** The bound facts of a verified declaration, grouped by element. */
export async function factsOf({ payload, publicKey }) {
  return JSON.parse(canonicalize({
    terms: payload.lease ?? null,
    account: { holderName: payload.account?.holderName ?? null, fingerprint: payload.account?.fingerprint ?? null },
    identity: {
      landlordName: payload.landlordName ?? null,
      role: payload.role ?? null,
      licenceNumber: payload.licenceNumber ?? null,
      address: payload.address ?? null,
      key: await keyFingerprint(publicKey),
    },
  }));
}

export async function bundleOf(facts) {
  const [terms, account, identity] = await Promise.all(
    ["terms", "account", "identity"].map(element => hash(element, facts[element])),
  );
  return { terms, account, identity, bundle: await hash("bundle", { terms, account, identity }) };
}

/** Field-by-field differences, for the banner that says exactly what changed. */
export function diffFacts(before, after) {
  const changes = [];
  for (const element of ["terms", "account", "identity"]) {
    const old = before[element] ?? {};
    const now = after[element] ?? {};
    for (const field of new Set([...Object.keys(old), ...Object.keys(now)])) {
      const [was, is] = [old[field] ?? null, now[field] ?? null];
      if (canonicalize(was) !== canonicalize(is)) changes.push({ element, field, before: was, after: is });
    }
  }
  return changes;
}

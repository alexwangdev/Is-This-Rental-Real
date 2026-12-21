// Demo data for tests only. Every name, address and number here is made up.
import { accountFingerprint, generateSigningKey, keyFingerprint, signDeclaration } from "../src/index.js";

export const ownerKey = await generateSigningKey();
export const scammerKey = await generateSigningKey();

const jwk = await crypto.subtle.exportKey("jwk", ownerKey.publicKey);
export const ownerKeyFingerprint = await keyFingerprint(jwk);
export const ownerAccount = await accountFingerprint({ institution: "001", accountNumber: "1234-567" });
export const otherAccount = await accountFingerprint({ institution: "002", accountNumber: "9999-999" });

/** A payload like the real landlord's; edit changes it before it is signed. */
export function declare(edit = () => {}, key = ownerKey) {
  const payload = {
    landlordName: "Dana Demo",
    role: "owner",
    address: "12 Example Street, Unit 4",
    licenceNumber: "DEMO-001",
    account: { holderName: "Dana Demo", fingerprint: ownerAccount },
    lease: { termMonths: 12, rentMonthly: 2000, deposit: 2000, currency: "CAD", utilities: "Heat included", termination: "60 days notice" },
  };
  edit(payload);
  return signDeclaration(payload, key);
}

/** Evidence for a legitimate rental; edit changes the unsigned parts. */
export async function evidence(edit = () => {}, declaration = null) {
  const parts = {
    listing: {
      address: "12 Example St, Unit 4", landlordName: "Dana Demo", rentMonthly: 2000,
      text: "Bright one-bedroom near the park. Viewings on weekends.",
    },
    declaration: declaration ?? await declare(),
    registry: {
      property: {
        address: "12 Example Street Unit 4", ownerName: "Dana Demo",
        authorizedAgents: ["Avery Agent"], signingKeys: [ownerKeyFingerprint],
      },
      licence: { required: true, number: "DEMO-001", status: "valid" },
      complaints: { open: 0, knownFraud: false },
      medianRent: 2000,
    },
    photoIndex: { checked: 3, matches: [] },
  };
  edit(parts);
  return parts;
}

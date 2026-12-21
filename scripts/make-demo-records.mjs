// Writes sites/checker/js/demo-records.js: made-up registry records and signed landlord
// declarations. Each run makes a new throwaway key, signs with it and forgets it, so no
// private key is ever saved or published.
import { writeFile } from "node:fs/promises";
import { accountFingerprint, generateSigningKey, keyFingerprint, signDeclaration } from "../packages/rental-arbiter/src/index.js";

const key = await generateSigningKey();
const address = "42 Maple Court, Unit 5, Demo City";
const payload = {
  landlordName: "Elena Novak",
  role: "owner",
  address,
  licenceNumber: "DEMO-LIC-0042",
  account: {
    holderName: "Elena Novak",
    fingerprint: await accountFingerprint({ institution: "DEMO-001", accountNumber: "0000-4242" }),
  },
  lease: {
    termMonths: 12, rentMonthly: 2150, deposit: 2150, currency: "CAD",
    utilities: "Heat and water included; tenant pays electricity",
    termination: "60 days written notice",
  },
};
const swapped = structuredClone(payload);
swapped.account.fingerprint = await accountFingerprint({ institution: "DEMO-009", accountNumber: "0000-9999" });
const current = await signDeclaration(payload, key);

const records = {
  registry: [
    {
      property: {
        address: "18 Harbour Lane, Unit 1203, Demo City", ownerName: "Harriet Vale",
        authorizedAgents: [], signingKeys: [],
      },
      licence: { required: false },
      complaints: { open: 0, knownFraud: false },
      medianRent: 2300,
    },
    {
      property: {
        address, ownerName: "Elena Novak",
        authorizedAgents: [], signingKeys: [await keyFingerprint(current.publicKey)],
      },
      licence: { required: true, number: "DEMO-LIC-0042", status: "valid" },
      complaints: { open: 0, knownFraud: false },
      medianRent: 2200,
    },
  ],
  declarations: [{ address, current, afterSwap: await signDeclaration(swapped, key) }],
};
await writeFile(new URL("../sites/checker/js/demo-records.js", import.meta.url),
  `// DEMO DATA. Every person, address, licence and account here is made up.
// Written by scripts/make-demo-records.mjs; do not edit by hand.
export const DEMO_RECORDS = ${JSON.stringify(records, null, 2)};
`);

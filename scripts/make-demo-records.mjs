// Writes the registry's made-up records and the landlord's signed declarations. Each run
// makes a new throwaway key, signs with it and forgets it, so no private key is ever saved
// or published. Run it only to change the demo data: both files must come from one run.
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

const rents = { "Harbourfront": 2300, "Maple Heights": 2200, "Old Mill": 1850, "College Row": 1650 };
const record = (home, neighbourhood, ownerName, { agents = [], keys = [], licence = { required: false }, open = 0, knownFraud = false } = {}) => ({
  property: { address: `${home}, Demo City`, ownerName, authorizedAgents: agents, signingKeys: keys },
  licence, complaints: { open, knownFraud }, neighbourhood, medianRent: rents[neighbourhood],
});
const records = [
  record("18 Harbour Lane, Unit 1203", "Harbourfront", "Harriet Vale"),
  record("42 Maple Court, Unit 5", "Maple Heights", "Elena Novak", {
    keys: [await keyFingerprint(current.publicKey)],
    licence: { required: true, number: "DEMO-LIC-0042", status: "valid" },
  }),
  record("7 Mill Road, Unit 2", "Old Mill", "Tomas Birk", {
    agents: ["Lakeside Lettings"], licence: { required: true, number: "DEMO-LIC-0107", status: "expired" },
  }),
  record("230 College Row, Unit 9", "College Row", "Amara Osei", { open: 2 }),
  record("5 Harbour Lane, Unit 300", "Harbourfront", "Joel Winter", { open: 4, knownFraud: true }),
];

const write = (path, name, value) => writeFile(new URL(`../sites/${path}`, import.meta.url),
  `// DEMO DATA. Every person, address, licence and account here is made up.
// Written by scripts/make-demo-records.mjs; do not edit by hand.
export const ${name} = ${JSON.stringify(value, null, 2)};
`);
await write("registry/js/records.js", "RECORDS", records);
await write("landlord/js/declarations.js", "DECLARATIONS", [{ address, current, afterSwap: await signDeclaration(swapped, key) }]);

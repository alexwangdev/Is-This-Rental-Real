// Runs every red-team case through the checker's own page logic and the real arbiter.
//   npm run redteam              print the results
//   npm run redteam -- --write   also update RESULTS.md and the checker's red-team.json
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { accountFingerprint, generateSigningKey, keyFingerprint, signDeclaration } from "../packages/rental-arbiter/src/index.js";
import { CheckerPage } from "../sites/checker/js/page.js";
import { sameAddress } from "../packages/rental-arbiter/src/names.js";
import { home, LEGITIMATE, SCAMS } from "./scenarios.mjs";

const keys = { owner: await generateSigningKey(), thief: await generateSigningKey() };

async function sign({ payload, signedBy, tamper }) {
  if (!payload) return null;
  const { institution, accountNumber, holderName } = payload.account;
  const account = { holderName, fingerprint: await accountFingerprint({ institution, accountNumber }) };
  const declaration = await signDeclaration({ ...payload, account }, keys[signedBy]);
  tamper?.(declaration);
  return declaration;
}

/** Plays the registry and landlord sites for one case. */
class CasePartners {
  constructor(rental) {
    this.rental = rental;
  }

  async registryRecord(address) {
    const { record, keysOnRecord } = this.rental;
    if (!sameAddress(record.property.address, address)) return null;
    const signingKeys = await Promise.all(keysOnRecord.map(async name => keyFingerprint(await crypto.subtle.exportKey("jwk", keys[name].publicKey))));
    return structuredClone({ ...record, property: { ...record.property, signingKeys } });
  }

  landlordDeclaration() {
    return sign(this.rental);
  }

  async setAccountChanged() {}
}

/** One case: check it, and if it is Verified, hold the deposit and try to release it. */
export async function runCase(item) {
  return resultOf(await evaluationOf(item));
}

/** The page after the case has run: its last evaluation and its hold. */
export async function evaluationOf({ set, later }) {
  const rental = home();
  set(rental);
  const page = new CheckerPage({
    partners: new CasePartners(rental), readListing: null, askConsent: async () => "always", photoIndex: rental.otherListings,
  });
  const { photos, payToAccount, ...listing } = rental.listing;
  if (payToAccount) Object.assign(listing, { payToInstitution: payToAccount.institution, payToNumber: payToAccount.accountNumber });
  const steps = [() => page.setListing({ ...listing, photos: photos.map(hash => ({ hash })) }), () => page.check()];
  for (const step of steps) {
    const done = await step();
    if (!done.ok) throw new Error(done.reason);
  }
  if (page.hold) {
    const held = await page.authorizeHold({ expectedVersion: page.version });
    if (!held.ok) throw new Error(held.reason);
    later?.(rental);
    await page.releaseHold();
  }
  return { evaluation: page.result.evaluation, hold: page.hold };
}

function resultOf({ evaluation: { score, verdict, factors }, hold }) {
  const frozen = hold?.state === "frozen";
  return {
    score, verdict, frozen,
    released: hold?.state === "released",
    named: [
      ...Object.keys(factors).filter(name => factors[name].status !== "pass"),
      ...(frozen ? hold.freeze.changes.map(change => change.element) : []),
    ],
    problems: Object.values(factors).filter(factor => factor.status !== "pass").map(factor => factor.detail),
  };
}

/** Caught: not Verified, no money released, and the evidence names what gives it away. */
async function runScam(scam) {
  const result = await runCase(scam);
  const stopped = !result.released && (result.frozen || result.verdict !== "Verified");
  return { ...scam, ...result, stopped, ok: stopped && result.named.includes(scam.exposedBy) };
}

/** Any legitimate rental that does not come out Verified, with its deposit released, is a false alarm. */
async function runLegitimate(rental) {
  const result = await runCase(rental);
  return { ...rental, ...result, ok: result.verdict === "Verified" && result.released };
}

export async function runAll() {
  const [scams, legitimate] = await Promise.all([Promise.all(SCAMS.map(runScam)), Promise.all(LEGITIMATE.map(runLegitimate))]);
  return {
    scams, legitimate,
    totals: {
      scams: scams.length,
      caught: scams.filter(({ ok }) => ok).length,
      falseVerified: scams.filter(({ stopped }) => !stopped).length,
      stoppedOutright: scams.filter(({ frozen, verdict }) => frozen || verdict === "Do not send money").length,
      legitimate: legitimate.length,
      falseAlarms: legitimate.filter(({ ok }) => !ok).length,
    },
  };
}

const outcomeOf = ({ frozen, released, verdict, score }) => (frozen ? "Hold frozen" : `${verdict} (${score})${released ? ", deposit released" : ""}`);

const reasonFor = ({ why, problems }) => why ?? (problems.join(" ") || "Every factor passed.");

/** The first run, before any rule was changed for these cases. Full output: baseline.txt. */
const FIRST_RUN = { caught: 18, falseVerified: 2, falseAlarms: 4 };

/** What the checker's page shows. */
export function publishable({ scams, legitimate, totals }) {
  const brief = item => ({ name: item.name, story: item.story, outcome: outcomeOf(item), ok: item.ok, ...(item.ok ? {} : { reason: reasonFor(item) }) });
  return { totals, firstRun: FIRST_RUN, scams: scams.map(brief), legitimate: legitimate.map(brief) };
}

export function report(results) {
  const { totals, firstRun, scams, legitimate } = publishable(results);
  const table = (cases, good, bad) => ["| Case | What happens | Outcome | |", "| --- | --- | --- | --- |",
    ...cases.map(({ name, story, outcome, ok }) => `| ${name} | ${story} | ${outcome} | ${ok ? good : `**${bad}**`} |`)].join("\n");
  const reasons = cases => cases.filter(({ ok }) => !ok).map(({ name, reason }) => `- **${name}:** ${reason}`).join("\n") || "None.";
  return `# Red team results

Written by \`npm run redteam -- --write\`. All cases are made up. They run through the checker's page
logic and the real arbiter; the registry, landlord and photo index are played by the script.

| | Result | Target | First run |
| --- | --- | --- | --- |
| Scams caught | ${totals.caught} of ${totals.scams} | at least 19 | ${firstRun.caught} |
| Scams marked "Verified" | ${totals.falseVerified} | 0 | ${firstRun.falseVerified} |
| False alarms | ${totals.falseAlarms} of ${totals.legitimate} | at most 2 | ${firstRun.falseAlarms} |

**Caught** means the scam is not Verified, no deposit is released, and the evidence names what gives it
away. ${totals.stoppedOutright} ended in "Do not send money" or a frozen hold, and ${totals.caught - totals.stoppedOutright} in "Caution", which cannot open a hold. A
**false alarm** is any legitimate rental that is not Verified.

The rules were improved after the first run, using these same cases, so this is not a measure of how the
checker does on scams nobody has thought of. The first run is in [baseline.txt](baseline.txt).

## Scams missed

${reasons(scams)}

## False alarms

${reasons(legitimate)}

## Every scam

${table(scams, "caught", "missed")}

## Every legitimate rental

${table(legitimate, "ok", "false alarm")}
`;
}

export const OUTPUTS = {
  report: new URL("RESULTS.md", import.meta.url),
  page: new URL("../sites/checker/red-team.json", import.meta.url),
};

function print({ scams, legitimate, totals }) {
  for (const [title, cases, good, bad] of [["Scams", scams, "caught", "MISSED"], ["Legitimate rentals", legitimate, "ok", "FALSE ALARM"]]) {
    console.log(`\n${title}`);
    for (const item of cases) {
      console.log(`  ${(item.ok ? good : bad).padEnd(12)}${item.name}: ${outcomeOf(item)}`);
      if (!item.ok) console.log(`              ${reasonFor(item)}`);
    }
  }
  console.log(`\nCaught ${totals.caught} of ${totals.scams} scams. False "Verified": ${totals.falseVerified}. False alarms: ${totals.falseAlarms} of ${totals.legitimate}.`);
  console.log(`Of the scams, ${totals.stoppedOutright} ended in "Do not send money" or a frozen hold; the other caught ones in "Caution", which cannot open a hold.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const results = await runAll();
  print(results);
  if (process.argv.includes("--write")) {
    await writeFile(OUTPUTS.report, report(results));
    await writeFile(OUTPUTS.page, `${JSON.stringify(publishable(results), null, 2)}\n`);
  }
}

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { OUTPUTS, publishable, report, runAll } from "./run.mjs";

const results = await runAll();
const wrong = cases => cases.filter(({ ok }) => !ok).map(({ name }) => name);

test("20 scams and 20 legitimate rentals, each with its own name", () => {
  for (const cases of [results.scams, results.legitimate]) assert.equal(new Set(cases.map(({ name }) => name)).size, 20);
});

// Exact lists, so a new miss fails here and a fixed one has to be removed.
test("the only misses are the documented ones", () => {
  assert.deepEqual(wrong(results.scams), ["Owner's signing key stolen"]);
  assert.deepEqual(wrong(results.legitimate), ["Owner with no key on record", "Landlord with no agent site"]);
});

test("the published numbers are this run's (npm run redteam -- --write)", async () => {
  assert.deepEqual(JSON.parse(await readFile(OUTPUTS.page, "utf8")), publishable(results));
  assert.equal(await readFile(OUTPUTS.report, "utf8"), report(results));
});

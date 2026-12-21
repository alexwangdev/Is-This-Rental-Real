import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { evaluate } from "rental-arbiter";
import { RentalVerdict } from "rental-arbiter/embed";

const read = async name => readFile(new URL(`../${name}`, import.meta.url), "utf8");

test("the package can be imported by name, and the embed loads without a browser", () => {
  assert.equal(typeof evaluate, "function");
  assert.equal(typeof RentalVerdict, "function");
});

test("the example's evidence is demo data that comes out Verified", async () => {
  const evidence = JSON.parse(await read("example/evidence.json"));
  assert.equal((await evaluate(evidence)).verdict, "Verified");
  assert.doesNotMatch(JSON.stringify(evidence), /"d":/, "no private key");
});

test("everything the package lists exists", async () => {
  const { files, exports } = JSON.parse(await read("package.json"));
  for (const name of [...files, ...Object.values(exports)]) assert.ok(existsSync(new URL(`../${name}`, import.meta.url)), name);
});

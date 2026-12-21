// Copies the arbiter into each site, so a site folder can be hosted by itself with no
// build step. The sites' tests fail when a copy is out of date.
import { cp, rm } from "node:fs/promises";

const source = new URL("../packages/rental-arbiter/src/", import.meta.url);
for (const site of ["checker", "registry", "landlord"]) {
  const target = new URL(`../sites/${site}/rental-arbiter/`, import.meta.url);
  await rm(target, { recursive: true, force: true });
  await cp(source, target, { recursive: true });
  console.log(`Copied the arbiter to sites/${site}/rental-arbiter`);
}

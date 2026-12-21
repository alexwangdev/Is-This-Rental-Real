import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { test } from "node:test";
import { registerActions as registerShared } from "../bridge/bridge-actions.js";
import { EXAMPLE_ADDRESSES, getNeighbourhoodRents, lookUpProperty } from "../js/registry.js";
import { ActionRegistry } from "../runtime/actions.js";
import { AgentNetwork, validateNetwork } from "../runtime/kernel.js";
import { runAgent } from "../runtime/runner.js";
import { TraceBus } from "../runtime/trace.js";
import { registerActions } from "../site-actions.js";
import { ScriptedModel } from "./scripted_model.mjs";

const SITE = new URL("../", import.meta.url);
const BASE = "https://site.example";
const read = async name => JSON.parse(await readFile(new URL(name, SITE), "utf8"));
const config = await read("property_registry.network.json");
const manifest = await read("agent-manifest.json");
const scope = { base: BASE, network: "property_registry" };

function registryOf(register) {
  const registry = new ActionRegistry();
  register({ register: registry.register.bind(registry, scope) });
  return registry;
}

test("the network is valid and its tools are the manifest's", () => {
  const network = new AgentNetwork(config, "property_registry");
  const problems = validateNetwork(network);
  assert.deepEqual(problems.errors ?? problems, []);
  assert.equal(network.findFrontMan(), "registry_clerk");
  assert.deepEqual(registryOf(registerActions).catalog(scope).map(({ name }) => name), manifest.actions.agentTools);
});

test("other sites get the same actions, all of them reads", () => {
  const shared = registryOf(registerShared).catalog(scope);
  assert.deepEqual(shared.map(({ name }) => name), manifest.actions.agentTools);
  for (const action of shared) {
    assert.equal(action.effect, "read");
    assert.equal(action.availability, "bridge");
  }
});

test("the embedded arbiter is the published one (npm run sync)", async () => {
  const source = new URL("../../../packages/rental-arbiter/src/", import.meta.url);
  const names = await readdir(source);
  assert.deepEqual(await readdir(new URL("rental-arbiter/", SITE)), names);
  for (const name of names) {
    assert.equal(await readFile(new URL(`rental-arbiter/${name}`, SITE), "utf8"), await readFile(new URL(name, source), "utf8"), name);
  }
});

async function ask(tool, args) {
  const network = new AgentNetwork(config, "property_registry");
  const model = new ScriptedModel([{ tool: `website_${tool}`, arguments: args }, { text: "Done." }]);
  await runAgent({
    network, manifest, actions: registryOf(registerActions), baseOrigin: BASE, displayOrigin: "site.example", trace: new TraceBus(),
    isTop: true, frontMan: "registry_clerk", history: [], llm: model,
  }, "registry_clerk", "Please help.");
  return JSON.stringify(model.toolResults(1));
}

test("the clerk reads a record, and says when there is none", async () => {
  assert.match(await ask("look_up_property", { address: "18 Harbour Lane, Unit 1203, Demo City" }), /Harriet Vale/);
  assert.match(await ask("look_up_property", { address: "1 Unknown Way" }), /"found":false/);
});

test("addresses match exactly by unit, and a caller cannot change the record", () => {
  assert.equal(lookUpProperty({ address: "18 Harbour Lane, Unit 1204, Demo City" }).found, false);
  const answer = lookUpProperty({ address: "18 harbour ln unit 1203 demo city" });
  answer.record.property.ownerName = "Someone Else";
  assert.equal(lookUpProperty({ address: "18 Harbour Lane, Unit 1203, Demo City" }).record.property.ownerName, "Harriet Vale");
});

test("every answer says it is demo data", () => {
  for (const answer of [lookUpProperty({ address: EXAMPLE_ADDRESSES[0] }), lookUpProperty({ address: "x" }), getNeighbourhoodRents()]) {
    assert.match(answer.notice, /demo/);
  }
});

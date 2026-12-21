import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { test } from "node:test";
import { registerActions as registerShared } from "../bridge/bridge-actions.js";
import { DECLARATIONS } from "../js/declarations.js";
import { lookUpProperty } from "../../registry/js/registry.js";
import { keyFingerprint, verifyDeclaration } from "../rental-arbiter/index.js";
import { ActionRegistry } from "../runtime/actions.js";
import { AgentNetwork, validateNetwork } from "../runtime/kernel.js";
import { runAgent } from "../runtime/runner.js";
import { TraceBus } from "../runtime/trace.js";
import { registerActions } from "../site-actions.js";
import { ScriptedModel } from "./scripted_model.mjs";

const SITE = new URL("../", import.meta.url);
const BASE = "https://site.example";
const read = async name => JSON.parse(await readFile(new URL(name, SITE), "utf8"));
const config = await read("maple_court_rentals.network.json");
const manifest = await read("agent-manifest.json");
const scope = { base: BASE, network: "maple_court_rentals" };

function registryOf(register) {
  const registry = new ActionRegistry();
  register({ register: registry.register.bind(registry, scope) });
  return registry;
}

test("the network is valid and its tools are the manifest's", () => {
  const network = new AgentNetwork(config, "maple_court_rentals");
  const problems = validateNetwork(network);
  assert.deepEqual(problems.errors ?? problems, []);
  assert.equal(network.findFrontMan(), "landlord_agent");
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
  const network = new AgentNetwork(config, "maple_court_rentals");
  const model = new ScriptedModel([{ tool: `website_${tool}`, arguments: args }, { text: "Done." }]);
  await runAgent({
    network, manifest, actions: registryOf(registerActions), baseOrigin: BASE, displayOrigin: "site.example", trace: new TraceBus(),
    isTop: true, frontMan: "landlord_agent", history: [], llm: model,
  }, "landlord_agent", "Please help.");
  return JSON.stringify(model.toolResults(1));
}

const HOME = "42 Maple Court, Unit 5, Demo City";

test("both declarations are validly signed with the key the registry has on record", async () => {
  const { record } = lookUpProperty({ address: HOME });
  const [{ current, afterSwap }] = DECLARATIONS;
  for (const declaration of [current, afterSwap]) {
    assert.ok(await verifyDeclaration(declaration));
    assert.ok(record.property.signingKeys.includes(await keyFingerprint(declaration.publicKey)));
  }
  const withoutAccount = ({ payload: { account, ...rest } }) => rest;
  assert.deepEqual(withoutAccount(current), withoutAccount(afterSwap));
  assert.notEqual(current.payload.account.fingerprint, afterSwap.payload.account.fingerprint);
});

test("the agent reads the declaration, only for its own home", async () => {
  assert.match(await ask("get_declaration", { address: HOME }), /Elena Novak/);
  assert.match(await ask("get_declaration", { address: "1 Unknown Way" }), /"found":false/);
});

test("no published file holds a private key", async () => {
  assert.doesNotMatch(await readFile(new URL("js/declarations.js", SITE), "utf8"), /"d":/);
});

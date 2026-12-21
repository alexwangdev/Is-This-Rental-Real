// The published network, manifest and tools, run through the real runtime with a scripted model.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { ActionRegistry } from "../runtime/actions.js";
import { AgentNetwork, validateNetwork } from "../runtime/kernel.js";
import { runAgent } from "../runtime/runner.js";
import { TraceBus } from "../runtime/trace.js";
import { App, CheckerPage } from "../js/page.js";
import { folderOf, PARTNERS } from "../js/partners.js";
import { readDemoListing } from "./checker.test.mjs";
import { LocalPartners } from "./local_partners.mjs";
import { ScriptedModel } from "./scripted_model.mjs";

const NETWORK = "is_this_rental_real";
const BASE = "http://localhost:8080";
const CALL_BUDGET = 16000;

// Swap in a reader that needs no browser before the actions module takes hold of the page.
App.page = new CheckerPage({ partners: new LocalPartners(), readListing: readDemoListing, askConsent: async () => "allow" });
globalThis.document = { URL: `${BASE}/` };
const { registerActions } = await import("../site-actions.js");
const { AssistantMount } = await import("../site.js");

const read = async name => JSON.parse(await readFile(new URL(`../${name}`, import.meta.url), "utf8"));
const config = await read(`${NETWORK}.network.json`);
const manifest = await read("agent-manifest.json");
const scope = { base: BASE, network: NETWORK };

function run(agent, steps, confirm) {
  const network = new AgentNetwork(config, NETWORK);
  const registry = new ActionRegistry();
  registerActions({ register: registry.register.bind(registry, scope) });
  const model = new ScriptedModel(steps);
  const context = {
    network, manifest, actions: registry, baseOrigin: BASE, displayOrigin: new URL(BASE).host, trace: new TraceBus(),
    isTop: true, frontMan: network.findFrontMan(), history: [], llm: model, confirmWebsiteActions: confirm,
  };
  return { model, registry, done: runAgent(context, agent, "Please help.") };
}

test("the network is valid and matches the manifest", () => {
  const network = new AgentNetwork(config, NETWORK);
  const problems = validateNetwork(network);
  assert.deepEqual(problems.errors ?? problems, []);
  assert.equal(network.findFrontMan(), manifest.networks[0].front_man);
});

test("no tool releases money, sets a score or confirms a changed account", () => {
  assert.deepEqual(manifest.actions.agentTools, [
    "get_check_state", "load_demo_listing", "fill_listing", "run_check", "recheck_deposit_hold", "authorize_deposit_hold",
  ]);
  const front = config.tools.find(tool => tool.name === "rental_checker");
  assert.ok(!front.tools.includes("website_authorize_deposit_hold"));
});

test("the assistant fills in, checks, and gets the arbiter's verdict", async () => {
  const { model, done } = run("rental_checker", [
    { tool: "website_load_demo_listing", arguments: { id: "harbour-lane" } },
    { tool: "website_run_check" },
    { text: "Do not send money." },
  ]);
  await done;
  const receipt = JSON.stringify(model.toolResults(2));
  assert.match(receipt, /"verdict":"Do not send money"/);
  assert.match(receipt, /"score":21/);
});

test("the page, the network and the manifest name the same partner sites", () => {
  const networks = Object.values(PARTNERS).map(partner => partner.network);
  const front = config.tools.find(tool => tool.name === "rental_checker");
  assert.deepEqual(front.tools.filter(tool => /^https?:/.test(tool)), networks);
  assert.deepEqual(Object.keys(config.link_labels), networks);
  assert.deepEqual(manifest.allowed_peers, Object.values(PARTNERS).map(partner => new URL(folderOf(partner)).origin));
  assert.equal(manifest.peer_policy.mode, "closed");
});

test("each model call stays within the size budget", async () => {
  for (const agent of ["rental_checker", "deposit_guard"]) {
    const { model, done } = run(agent, [{ text: "Hi." }], async () => true);
    await done;
    const [{ messages, tools }] = model.calls;
    const size = messages.find(message => message.role === "system").content.length + JSON.stringify(tools).length;
    assert.ok(size <= CALL_BUDGET, `${agent} sends ${size} characters`);
  }
});

test("a hold needs the visitor's yes", async () => {
  const { page } = App;
  await page.loadDemoListing("maple-court");
  await page.check();
  const call = { tool: "website_authorize_deposit_hold", arguments: { expectedVersion: page.version } };
  let asked = 0;
  await run("deposit_guard", [call, { text: "Declined." }], async () => { asked += 1; return false; }).done;
  assert.equal(page.hold.state, "verified");
  await run("deposit_guard", [call, { text: "Held." }], async () => { asked += 1; return true; }).done;
  assert.equal(page.hold.state, "authorized");
  assert.equal(asked, 2);
});

test("the dialog shows the exact terms, and refuses a stale page before asking", async () => {
  const { page } = App;
  await page.cancelHold();
  await page.check();
  const item = version => ({ action: "authorize_deposit_hold", origin: BASE, effect: "irreversible", arguments: { expectedVersion: version } });
  const { details, title } = AssistantMount.dialogContent(item(page.version));
  assert.match(title, /simulated/);
  assert.equal(details["Deposit (simulated)"], "2150 CAD");
  assert.equal(details["Account holder"], "Elena Novak");
  await assert.rejects(AssistantMount.review([item(page.version - 1)]), /changed/);
});

test("published files hold no private key or leftover template text", async () => {
  for (const name of ["../landlord/js/declarations.js", "../registry/js/records.js", "site.js", "index.html", `${NETWORK}.network.json`, "agent-manifest.json"]) {
    const text = await readFile(new URL(`../${name}`, import.meta.url), "utf8");
    assert.doesNotMatch(text, /"d":\s*"|PRIVATE KEY|TODO|HASH_/, name);
  }
});

test("private notes are out of the assistant's reach", async () => {
  for (const name of ["site-actions.js", "js/page.js", "site.js"]) {
    assert.doesNotMatch(await readFile(new URL(`../${name}`, import.meta.url), "utf8"), /private-notes|localStorage/, name);
  }
});

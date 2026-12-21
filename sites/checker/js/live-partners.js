// Asks the partner sites through the open agentic web runtime's action bridge. Each read
// runs the partner's own code on the partner's own origin. No model is involved, so what
// reaches the arbiter is exactly what the partner answered. Callers must have the
// visitor's consent first: see CheckerPage.
import { registerRemoteActions } from "../runtime/action-transport.js";
import { ActionRegistry } from "../runtime/actions.js";
import { fetchManifest } from "../runtime/remote.js";
import { randomUuid } from "../runtime/web-crypto.js";
import { folderOf, PARTNERS } from "./partners.js";

const TIMEOUT_MS = 20_000;

function withTimeout(work) {
  let timer;
  const late = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("The site did not answer in time.")), TIMEOUT_MS);
  });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

export class LivePartners {
  #connections = new Map();

  #connect(partner) {
    if (!this.#connections.has(partner)) {
      const connection = this.#open(partner);
      this.#connections.set(partner, connection);
      // A failed connection is forgotten, so the next check tries again.
      connection.catch(() => this.#connections.delete(partner));
    }
    return this.#connections.get(partner);
  }

  async #open(partner) {
    const { manifest, base } = await fetchManifest(folderOf(partner));
    const scope = { base, network: new URL(partner.network).pathname.split("/").pop() };
    const registry = new ActionRegistry();
    await registerRemoteActions(registry, scope, manifest);
    return { registry, scope };
  }

  async #read(partner, name, args) {
    const { registry, scope } = await this.#connect(partner);
    const action = registry.catalog(scope).find(entry => entry.name === name && entry.effect === "read");
    if (!action) throw new Error(`${partner.name} does not share ${name}.`);
    const plan = registry.prepare({ kind: "action", action: action.ref, arguments: args });
    const [receipt] = await registry.execute(plan, async () => true, randomUuid());
    if (receipt.status !== "succeeded") throw new Error(receipt.error);
    return receipt.result;
  }

  /** The registry's record, or null when it has none. Throws when the site cannot be asked. */
  async registryRecord(address) {
    const answer = await withTimeout(this.#read(PARTNERS.registry, "look_up_property", { address }));
    return answer.found ? answer.record : null;
  }

  /** The landlord's signed declaration, or null when the address is not theirs. */
  async landlordDeclaration(address) {
    const answer = await withTimeout(this.#read(PARTNERS.landlord, "get_declaration", { address }));
    return answer.found ? answer.declaration : null;
  }

  /** Demo control: the landlord's site starts, or stops, declaring another account. */
  setAccountChanged(changed) {
    const url = new URL("demo-control.html", folderOf(PARTNERS.landlord));
    const frame = document.createElement("iframe");
    frame.hidden = true;
    frame.title = "Landlord demo control";
    frame.sandbox = "allow-scripts allow-same-origin";
    frame.src = url.href;
    const answered = new Promise((resolve, reject) => {
      frame.addEventListener("load", () => {
        const { port1, port2 } = new MessageChannel();
        port1.onmessage = ({ data }) => (data?.ok ? resolve() : reject(new Error("The landlord's site could not keep the change.")));
        frame.contentWindow.postMessage({ protocol: "rental-demo-control/v1", changed }, url.origin, [port2]);
      }, { once: true });
    });
    document.body.append(frame);
    return withTimeout(answered).finally(() => frame.remove());
  }
}

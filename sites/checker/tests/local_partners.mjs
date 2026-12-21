// The partner sites' own code, called directly instead of through their bridges, which need
// a browser. The browser path is checked by hand and by scripts described in the README.
import { getDeclaration } from "../../landlord/js/landlord.js";
import { setAccountChanged } from "../../landlord/js/demo-state.js";
import { lookUpProperty } from "../../registry/js/registry.js";

const stored = new Map();
Object.defineProperty(globalThis, "sessionStorage", {
  configurable: true,
  value: { getItem: key => stored.get(key) ?? null, setItem: (key, value) => stored.set(key, value), removeItem: key => stored.delete(key) },
});

export class LocalPartners {
  /** Every contact, in order, so tests can show that nothing is sent before a yes. */
  contacts = [];

  async registryRecord(address) {
    this.contacts.push(["registry", address]);
    const answer = lookUpProperty({ address });
    return answer.found ? answer.record : null;
  }

  async landlordDeclaration(address) {
    this.contacts.push(["landlord", address]);
    const answer = getDeclaration({ address });
    return answer.found ? answer.declaration : null;
  }

  async setAccountChanged(changed) {
    this.contacts.push(["control", changed]);
    setAccountChanged(changed);
  }
}

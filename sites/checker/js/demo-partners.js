// Stands in for the registry and landlord sites, with made-up records. Step 3 of the build
// replaces this with calls to those two sites; the checker only sees these two lookups.
import { sameAddress } from "../rental-arbiter/names.js";
import { DEMO_RECORDS } from "./demo-records.js";

export class DemoPartners {
  #swapped = false;

  async registryRecord(address) {
    return DEMO_RECORDS.registry.find(record => sameAddress(record.property.address, address)) ?? null;
  }

  async landlordDeclaration(address) {
    const landlord = DEMO_RECORDS.declarations.find(entry => sameAddress(entry.address, address));
    if (!landlord) return null;
    return this.#swapped ? landlord.afterSwap : landlord.current;
  }

  /** Demo control: from now on the landlord declares another receiving account. */
  swapAccount() {
    this.#swapped = true;
  }

  reset() {
    this.#swapped = false;
  }
}

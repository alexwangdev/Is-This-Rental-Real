// The public record: read-only lookups over made-up data. The page, its assistant and the
// other sites that ask through the bridge all use these two functions.
import { sameAddress } from "../rental-arbiter/names.js";
import { RECORDS } from "./records.js";

const NOTICE = "Made-up demo data, not a real public record.";

export function lookUpProperty({ address }) {
  const record = RECORDS.find(entry => sameAddress(entry.property.address, address));
  return record
    ? { found: true, notice: NOTICE, record: structuredClone(record) }
    : { found: false, notice: NOTICE, reason: "The registry has no record of that address. Check the unit number and city." };
}

export function getNeighbourhoodRents() {
  const rents = new Map(RECORDS.map(({ neighbourhood, medianRent }) => [neighbourhood, medianRent]));
  return { notice: NOTICE, currency: "CAD", medianMonthlyRent: Object.fromEntries(rents) };
}

export const EXAMPLE_ADDRESSES = RECORDS.map(({ property }) => property.address);

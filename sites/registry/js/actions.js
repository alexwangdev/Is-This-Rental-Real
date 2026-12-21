// The registry's two reads. site-actions.js offers them on this page and
// bridge/bridge-actions.js shares the same two with other sites.
import { getNeighbourhoodRents, lookUpProperty } from "./registry.js";

export const READS = [
  {
    name: "look_up_property",
    description: "Look up one address in the registry: registered owner, authorized agents, landlord signing keys, licence, complaints, fraud record and neighbourhood median rent. Needs the full address with unit and city. Call it before answering about an address. found false means there is no record.",
    effect: "read",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["address"],
      properties: { address: { type: "string", minLength: 1, maxLength: 200, description: "Full address, such as 1 Example Street, Unit 2, Demo City." } },
    },
    execute: lookUpProperty,
  },
  {
    name: "get_neighbourhood_rents",
    description: "Read the median monthly rent of each neighbourhood in the registry. Call it for questions about usual rents.",
    effect: "read",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    execute: getNeighbourhoodRents,
  },
];

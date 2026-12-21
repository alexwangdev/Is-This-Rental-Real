// The landlord's two reads. site-actions.js offers them on this page and
// bridge/bridge-actions.js shares the same two with other sites.
import { getDeclaration, getHomes } from "./landlord.js";

export const READS = [
  {
    name: "get_declaration",
    description: "Read this landlord's signed declaration for one address: ownership claim, licence number, receiving account ID and lease terms, with the signature and public key. Needs the full address. found false means this landlord does not rent out that address.",
    effect: "read",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["address"],
      properties: { address: { type: "string", minLength: 1, maxLength: 200, description: "Full address, such as 1 Example Street, Unit 2, Demo City." } },
    },
    execute: getDeclaration,
  },
  {
    name: "get_homes",
    description: "Read the homes this landlord rents out, with lease terms, viewing times and how payment works. Call it for questions about the homes, terms or viewings.",
    effect: "read",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    execute: getHomes,
  },
];

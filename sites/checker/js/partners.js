// The two sites the checker asks. The same network URLs are in is_this_rental_real.hocon
// and their origins in agent-manifest.json; scripts/set-partners.mjs changes all three.
export const PARTNERS = {
  registry: {
    name: "Demo City Property Registry",
    network: "http://localhost:8081/property_registry",
    asks: "Who owns it, its licence, complaints and the usual rent",
  },
  landlord: {
    name: "Maple Court Rentals",
    network: "http://[::1]:8082/maple_court_rentals",
    asks: "Whether this landlord rents it out, and their signed declaration",
  },
};

/** The folder that holds the partner's agent-manifest.json, and its page. */
export const folderOf = partner => new URL("./", partner.network).href;

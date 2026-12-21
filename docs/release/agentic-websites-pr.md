# Pull request to the Agentic Websites list (draft, not opened)

Repository: `cognizant-ai-labs/agentic-web`. File: `docs/agentic_websites.md`. Replace every `<...>` first.

**Title:** Add Is This Rental Real?, Demo City Property Registry and Maple Court Rentals

**Rows:**

```text
|https://<checker>/|Is This Rental Real?| Checks a rental listing before a tenant sends a deposit. After a consent card, it asks a property registry and the landlord's own site, then fixed rules score eight factors and show the evidence. If the account, lease or landlord changes after verification, the simulated deposit hold freezes. English and Chinese reports; no key needed for the check. Made-up demo data.| <team> | [Link](https://<checker>/is_this_rental_real.network.json) |
|https://<registry>/|Demo City Property Registry| A made-up public record of rentals: owner, agents, signing keys, licence, complaints and median rent. Read-only. Callable by peers: shares `look_up_property` and `get_neighbourhood_rents` with every site.| <team> | [Link](https://<registry>/property_registry.network.json) |
|https://<landlord>/|Maple Court Rentals| A made-up small landlord's site that publishes a signed declaration of ownership, licence, receiving account and lease terms. Callable by peers: shares `get_declaration` and `get_homes` with every site.| <team> | [Link](https://<landlord>/maple_court_rentals.network.json) |
```

**Description:**

> Adds three linked sites on three origins. All data is made up and labelled as demo. Each passes
> `conformance/check_site.mjs` at its hosted address. <paste the three result lines>

Paste only results from the hosted addresses, not the local ones.

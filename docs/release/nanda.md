# NANDA Index entry (draft, not submitted)

From the [index's README](https://github.com/projnanda/nanda-index-v2) and
[developer page](https://nandaindex.org/developers), read on 21 December 2026.

## Decide first

| Route | Needs | Problem |
| --- | --- | --- |
| **Domain** (recommended) | A domain you own, to add a DNS TXT record | A `pages.dev` or `netlify.app` address will not do |
| Personal | Only an email address | Your email becomes public in the entry. It also accepts only an A2A card, MCP card or agent skill, and this project has none |

An A2A or MCP card tells other agents where to call a running server. These are static sites with no such
server, so publishing a card would be a false claim. The domain route can point to a catalog instead.

## Values for the domain route

| Field | Value |
| --- | --- |
| `org_id` | `is-this-rental-real` |
| `display_name` | Is This Rental Real? |
| `hosting_path` | `registry` |
| `domain` | *your domain* |
| `contact_email` | *an address you are happy to share* |
| `registry_url` | *the checker's https folder* |
| `description` | Checks a rental listing against a property registry and the landlord's signed statement before a tenant sends a deposit. Fixed rules decide, not a model. Demo data only. |
| `tags` | `rental`, `fraud-prevention`, `open-agentic-web`, `demo` |

## Steps, all yours

1. Create an account at nandaindex.org and confirm the email.
2. Dashboard, New Organization, then the values above.
3. Add the TXT record it gives you at `_nanda-challenge.<your domain>` and verify.

## Not confirmed

The index resolves agents under a `registry_url` by asking for `<registry_url>/agents/<name>`, which a static
site must serve as a file. We found no published schema for that file, so ask the NANDA team what a static
Open Agentic Web site should publish before submitting. Until then the entry could be found but might not
resolve to the agent.

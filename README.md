# Is this rental real?

Check a rental listing before you send a deposit. Built for the Open Agentic Web Challenge.

You paste a listing. After you agree, the checker asks two other websites: a property registry and the
landlord's own site. Fixed rules score the answers and show the evidence. If the bank account, lease or
landlord changes after you verified them, the deposit hold freezes.

**Everything in the demo is made up:** the city, registry, landlord, listings and photos. Deposits are
simulated. An AI model can explain a result, but it cannot change a score or release money.

## Try it

With Node 22 or newer:

```shell
npm run serve
```

Open http://127.0.0.1:8080/ and click **The scam**, **The real one** and **The swap**. No AI key is needed.

## What is here

| Folder | What it is |
| --- | --- |
| [packages/rental-arbiter](packages/rental-arbiter) | The rules, as a package any site can embed |
| [sites/checker](sites/checker) | The tenant's site, with two agents |
| [sites/registry](sites/registry), [sites/landlord](sites/landlord) | The two partner sites, with one agent each |
| [redteam](redteam) | 20 scams and 20 honest rentals, with [results and every miss](redteam/RESULTS.md) |
| [proxy](proxy) | Lets visitors use the assistant without a key, with a spending cap |

The sites follow the [Open Agentic Web spec](https://github.com/cognizant-ai-labs/agentic-web) and run its
browser runtime unchanged.

## Limits

- In the red team, a thief with the owner's signing key still came out as Verified.
- Real landlords have no signed declaration yet, so most real listings come out as "not enough evidence".
- Photo reuse is checked against a small demo index, not the web.
- This helps you decide. It is not legal advice, and a good result is not a guarantee.

Run the tests with `npm test`. Licensed under Apache-2.0.

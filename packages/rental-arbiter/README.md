# rental-arbiter

Deterministic checks for "is this rental real?". Plain ES modules with no dependencies and no
build step, for browsers (HTTPS or localhost) and Node 20+. No LLM is involved: a model may
explain a result, but nothing here accepts a verdict from outside.

## Show a verdict on your page

```html
<script type="module" src="rental-arbiter/embed/rental-verdict.js"></script>
<rental-verdict src="evidence.json"></rental-verdict>
```

Copy this package's folder into your site, or run `npm install rental-arbiter`. Prefer your own copy to a CDN on
pages that hold an AI key, because any script on the page can read it. `example/` is a working page.
The element also takes an `evidence` property and fires a `verdict` event with the full result.

**Your site must collect the evidence.** The package does not look anything up: it scores what you give it, so
a verdict is only as good as the registry and photo index behind it. A verdict shown by the landlord's own
site proves nothing to a tenant, because that site chose the evidence.

## Use it from code

```js
import { evaluate, openHold, authorize, recheck, release } from "rental-arbiter";

const result = await evaluate(evidence);   // score, verdict, factors, bundle
const at = new Date().toISOString();
let { hold } = await openHold(evidence, { at });
({ hold } = await authorize(hold, evidence, { at }));
({ hold } = await recheck(hold, freshEvidence, { at }));   // frozen if anything changed
```

## Evidence

Any part may be missing. Missing evidence earns no points.

| Part | Fields |
| --- | --- |
| `listing` | `address`, `landlordName`, `rentMonthly`, `text`, optional `payTo {holderName, fingerprint}`: the account the tenant was told to pay |
| `declaration` | `{payload, publicKey, signature}` from `signDeclaration`. Payload: `landlordName`, `role`, `address`, `licenceNumber`, `account {holderName, fingerprint}`, `lease {termMonths, deposit, currency, utilities, termination}` |
| `registry` | `property {address, ownerName, authorizedAgents, signingKeys}`, `licence {required, number, status}`, `complaints {open, knownFraud}`, `medianRent` |
| `photoIndex` | `checked` (photos looked up), `matches [{landlordName, address}]` from other listings |

## Verdict

Weights: ownership 25, account 20, licence 10, price 10, complaints 10, photos 10, pressure 10,
lease 5. The total is rounded down. 80 or more is `Verified`, 50 to 79 `Caution`, under 50
`Do not send money`. Then the caps:

- **Hard fail → `Do not send money`:** ownership mismatch (name, or a signing key that is not
  on record), account-name mismatch, known-fraud record.
- **Blocker → at most `Caution`:** any factor scoring under 50, no evidence for ownership,
  account, licence or complaints, or ownership shown by name only. Without this cap a forged
  licence or stolen photos would still score 90.

## Hold

`verified → authorized → released`, with `frozen` on any change to the lease terms, receiving
account or landlord identity, on a broken signature, or when the rental is no longer Verified.
Each step scores fresh evidence. `reverify` leads back to `verified`, never straight to
`authorized`; a changed account also needs `accountChangeConfirmed: true`. An unreachable
partner blocks the step without freezing. Money is simulated.

Steps return `{ok, reason, hold, evaluation}` and never modify the hold passed in.

## Limits

- The account holder's name is the landlord's signed claim. No bank confirms it.
- Someone who holds the owner's signing key passes every check on a first visit. Only an earlier
  verified account (`history`) reveals the change.
- Names ignore one side's middle initials: "Priya K. Raman" matches "Priya Raman". The signing key,
  not the name, proves identity.
- Pressure rules read English only. Other text counts as not checked.
- Receipts reveal edits to a copy, but a whole chain can be rebuilt. Keep the last hash elsewhere.
- Account fingerprints are hashes of short numbers, so they can be guessed. They are not secret.

## Who uses it

The three demo sites of [Is this rental real?](https://github.com/alexwangdev/Is-This-Rental-Real), its home
project. No one else yet. If you use it, open an issue and we will add you.

Run the tests with `npm test`. Licensed under Apache-2.0.

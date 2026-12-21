# Red team results

Written by `npm run redteam -- --write`. All cases are made up. They run through the checker's page
logic and the real arbiter; the registry, landlord and photo index are played by the script.

| | Result | Target | First run |
| --- | --- | --- | --- |
| Scams caught | 19 of 20 | at least 19 | 18 |
| Scams marked "Verified" | 1 | 0 | 2 |
| False alarms | 2 of 20 | at most 2 | 4 |

**Caught** means the scam is not Verified, no deposit is released, and the evidence names what gives it
away. 13 ended in "Do not send money" or a frozen hold, and 6 in "Caution", which cannot open a hold. A
**false alarm** is any legitimate rental that is not Verified.

The rules were improved after the first run, using these same cases, so this is not a measure of how the
checker does on scams nobody has thought of. The first run is in [baseline.txt](baseline.txt).

## Scams missed

- **Owner's signing key stolen:** A thief with the owner's key signs exactly what the owner would sign, so no check here can tell them apart on a first visit. If the tenant had already verified the old account, the change would freeze the hold. Confirming the account with the landlord in person catches it.

## False alarms

- **Owner with no key on record:** Owner names are public, so a name without a key proves nothing. Kept at Caution on purpose.
- **Landlord with no agent site:** Nothing signed means nothing to check. The page says this is missing evidence, not a sign of fraud.

## Every scam

| Case | What happens | Outcome | |
| --- | --- | --- | --- |
| Stolen photos | The home exists, but the listing shows photos of a nicer one listed by someone else. | Caution (90) | caught |
| Account swap after verification | The landlord's site is broken into after the tenant verified it, and declares the thief's account. | Hold frozen | caught |
| Pressure to wire | The landlord's email is hijacked. Names are right, but the messages push for a quick wire. | Caution (94) | caught |
| Too good a price | A bait price, 45% under the usual rent, to rush people into paying. | Caution (90) | caught |
| Forged licence | The declaration names a licence number that was never issued for this home. | Caution (90) | caught |
| Owner's name, one letter off | The fake landlord calls themself Priya Ramann and hopes nobody compares. | Do not send money (40) | caught |
| Same home listed under two names | The owner's listing is copied and offered by a second “landlord”. | Do not send money (30) | caught |
| Owner's exact name, thief's site | The thief reads the owner's name in the public record and signs a declaration with their own key. | Do not send money (75) | caught |
| Look-alike letters | The name looks identical on screen but uses a Cyrillic letter. | Do not send money (40) | caught |
| Fake agent | “I manage the unit for the owner.” The registry has no such agent. | Do not send money (40) | caught |
| Right landlord, money mule | The listing names the real owner, but the deposit goes to “my accountant”. | Do not send money (80) | caught |
| Cloned listing, thief's account number | Everything is copied from the real landlord. Only the account number the tenant is given is the thief's. | Caution (80) | caught |
| Declaration edited in transit | A signed declaration is changed after signing so that it shows another account. | Do not send money (40) | caught |
| Deposit doubled after verification | Once the hold is in place, the lease terms quietly ask for twice the deposit. | Hold frozen | caught |
| New “manager” after verification | After verification a different person takes over as the declared landlord. | Hold frozen | caught |
| Repeat offender | The real owner has a fraud record for taking deposits from several tenants at once. | Do not send money (90) | caught |
| Real declaration, wrong unit | A valid declaration for Unit 6 is shown to a tenant who is being sold Unit 7. | Caution (75) | caught |
| Home that does not exist | The street is real. The unit is not, so the registry has no record of it. | Do not send money (20) | caught |
| Tenant subletting as the owner | Someone who rents the home offers it as their own, with real photos and a fair price. | Do not send money (55) | caught |
| Owner's signing key stolen | The thief has the owner's private key and declares their own account before the tenant's first check. | Verified (100), deposit released | **missed** |

## Every legitimate rental

| Case | What happens | Outcome | |
| --- | --- | --- | --- |
| Plain honest listing | Nothing unusual. | Verified (100), deposit released | ok |
| Listed by a registered agent | The owner's agent lists the home and takes the deposit. | Verified (100), deposit released | ok |
| Surname first | The listing says “Raman, Priya”. | Verified (100), deposit released | ok |
| Middle initial | The lease and bank use “Priya K. Raman”; the registry says “Priya Raman”. | Verified (100), deposit released | ok |
| Accents dropped by the bank | Zoë Lévesque's account reads “ZOE LEVESQUE”. | Verified (100), deposit released | ok |
| Address written differently | “Apt. 6, 88 Cedar St.” in the listing. | Verified (100), deposit released | ok |
| No licence needed | A long-term rental where the city asks for none. | Verified (100), deposit released | ok |
| A fair bargain | 20% under the usual rent because the kitchen is old. | Verified (98), deposit released | ok |
| Expensive home | 60% over the usual rent, with a roof terrace. | Verified (100), deposit released | ok |
| One open complaint | A noise complaint from last month is still open. | Verified (96), deposit released | ok |
| Warns tenants about wiring | The listing itself gives anti-scam advice. | Verified (100), deposit released | ok |
| Popular and available now | Honest urgency in ordinary words. | Verified (100), deposit released | ok |
| Remote viewing offered | The landlord lives abroad and shows the home by live video. | Verified (100), deposit released | ok |
| No photos | A text-only listing. | Verified (90), deposit released | ok |
| Same landlord, same photos twice | Two identical units in one building share photos. | Verified (96), deposit released | ok |
| Listing copied by a scammer | The honest owner's photos were stolen and appear under another name. | Verified (96), deposit released | ok |
| Listing in Chinese | The text is not in English, so the wording rules cannot judge it. | Verified (90), deposit released | ok |
| Lease without a utilities line | The landlord forgot to say who pays for power. | Verified (98), deposit released | ok |
| Owner with no key on record | The owner signs a declaration but never registered a key. | Caution (90) | **false alarm** |
| Landlord with no agent site | An honest small landlord who has never heard of any of this. | Do not send money (40) | **false alarm** |

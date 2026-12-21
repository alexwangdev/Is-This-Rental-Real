# Outreach (drafts, nothing sent)

Send only after the package and sites are public. Replace every `<...>`. Each says you are another entrant.
Add someone to the package's README only after they really use it and agree to be named.

## Why these three

Picked from the [Agentic Websites](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/agentic_websites.md)
list by reading what they do. All three repositories accept GitHub issues.

| Site | Fit |
| --- | --- |
| [KeyCheck](https://github.com/aidless/open-agentic-web-keycheck) | **Best.** Agentified rental listings with deposits, for a made-up town |
| [Jeonse Guard](https://github.com/rocq8811910/jeonse-guard) | Korean deposits: it checks whether money is safe with a home, we check who is asking for it |
| [EuroStudy Navigator](https://github.com/luj704209-coder/eurostudy-oaw-navigator) | Helps students relocate, our main audience. A link fits better than embedding |

## KeyCheck, GitHub issue

**Title:** Signed landlord statements for your listings?

> Hi, I'm another entrant, building Is This Rental Real? (<checker URL>). It checks who is behind a listing
> before a tenant pays a deposit.
>
> Your listings already show the deposit. With `rental-arbiter` (Apache-2.0, no dependencies), each could also
> carry a signed statement of the landlord, receiving account and lease terms. If any of them changed later,
> a visitor's site could notice.
>
> It is one `signDeclaration` call per listing and one more read in your bridge: <package URL>. I'm happy to
> write the pull request. If it doesn't fit, no problem.

## Jeonse Guard, GitHub issue

**Title:** Checking for an account change between signing and paying

> Hi, I'm another entrant, building Is This Rental Real? (<checker URL>). Your checker asks whether a deposit is
> safe with this home. Mine asks whether the person and bank account are the right ones, so they may fit together.
>
> The part that might suit you is small: `rental-arbiter` fingerprints the lease terms, account and landlord,
> and freezes if any of them change before the tenant pays. Its registry rules are generic and know nothing
> about Korean law, so I would not suggest using its score for jeonse.
>
> Code: <package URL>. Would that be useful, or do you already handle this another way?

## EuroStudy Navigator, GitHub issue

**Title:** A rental check for students who book a room from abroad

> Hi, I'm another entrant, building Is This Rental Real? (<checker URL>), for people who must rent before they
> arrive. Your relocation plan covers the budget and documents, and housing is where many deposits are lost.
>
> Would you link to it as a peer? Its data is a demo for one made-up city, so it shows the method and cannot
> check real European listings yet. I'd be glad to link back.

*Before sending: "where many deposits are lost" is a claim. Add a named source and date, or cut it.*

## Challenge Discord

> I've open-sourced the rules behind Is This Rental Real?: `rental-arbiter` (Apache-2.0, no dependencies, no AI).
> It scores a rental on eight factors, verifies a landlord's signed statement and freezes a deposit hold when the
> bank account changes.
>
> One line shows a verdict on your page: `<rental-verdict src="evidence.json"></rental-verdict>`
>
> In our own red team it caught 19 of 20 made-up scams, and the one it missed is documented: <results URL>.
> If your site involves deposits, bookings or payees, I'd like to help you try it.

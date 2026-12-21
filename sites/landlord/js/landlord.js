// The landlord's own statements. Declarations are signed before they are published, so
// another site can check them without trusting this page.
import { sameAddress } from "../rental-arbiter/names.js";
import { DECLARATIONS } from "./declarations.js";
import { accountChanged } from "./demo-state.js";

const NOTICE = "Made-up demo landlord. No real home, person or account.";

export function getDeclaration({ address }) {
  const entry = DECLARATIONS.find(declared => sameAddress(declared.address, address));
  if (!entry) return { found: false, notice: NOTICE, reason: "This landlord does not rent out that address." };
  return { found: true, notice: NOTICE, declaration: structuredClone(accountChanged() ? entry.afterSwap : entry.current) };
}

export function getHomes() {
  return {
    notice: NOTICE,
    landlord: "Elena Novak",
    homes: DECLARATIONS.map(({ current: { payload } }) => ({ address: payload.address, licenceNumber: payload.licenceNumber, lease: { ...payload.lease } })),
    viewings: "Tuesday evenings and Saturdays, in person or by live video.",
    paymentPolicy: "No deposit is asked for before a viewing. The account to pay is the one in the signed declaration.",
  };
}

// Draws the landlord's page.
import { accountChanged, setAccountChanged } from "./demo-state.js";
import { getDeclaration, getHomes } from "./landlord.js";
import { keyFingerprint } from "../rental-arbiter/declaration.js";

const $ = id => document.getElementById(id);
const money = (amount, currency) => new Intl.NumberFormat("en-CA", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
const [home] = getHomes().homes;

async function draw() {
  const { payload, publicKey, signature } = getDeclaration({ address: home.address }).declaration;
  const facts = [
    ["Address", payload.address],
    ["Owner", payload.landlordName],
    ["Rental licence", payload.licenceNumber],
    ["Rent", `${money(payload.lease.rentMonthly, payload.lease.currency)} a month`],
    ["Deposit", money(payload.lease.deposit, payload.lease.currency)],
    ["Term", `${payload.lease.termMonths} months`],
    ["Utilities", payload.lease.utilities],
    ["Ending the lease", payload.lease.termination],
    ["Receiving account", `${payload.account.holderName}, ID ${payload.account.fingerprint.slice(0, 8)}`],
    ["Signing key", `ID ${(await keyFingerprint(publicKey)).slice(0, 8)}`],
    ["Signature", signature],
  ];
  $("declaration").replaceChildren(...facts.flatMap(([label, value]) => {
    const term = document.createElement("dt");
    term.textContent = label;
    const detail = document.createElement("dd");
    detail.textContent = value;
    return [term, detail];
  }));
  $("swap").textContent = accountChanged() ? "Put the first account back" : "Change the receiving account";
  $("swap-status").textContent = accountChanged() ? "This page now declares the second account, with a new valid signature." : "This page declares the first account.";
}

$("swap").addEventListener("click", async () => {
  try {
    setAccountChanged(!accountChanged());
  } catch { /* The change then lasts until this page is reloaded. */ }
  await draw();
});
await draw();

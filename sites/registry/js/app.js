// Draws the registry's lookup page.
import { EXAMPLE_ADDRESSES, getNeighbourhoodRents, lookUpProperty } from "./registry.js";

const $ = id => document.getElementById(id);
const money = amount => new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", maximumFractionDigits: 0 }).format(amount);

function rows(target, entries) {
  target.replaceChildren(...entries.map(([label, value]) => {
    const row = document.createElement("tr");
    const head = document.createElement("th");
    head.scope = "row";
    head.textContent = label;
    const cell = document.createElement("td");
    cell.textContent = value;
    row.append(head, cell);
    return row;
  }));
}

function describe({ property, licence, complaints, neighbourhood, medianRent }) {
  return [
    ["Address", property.address],
    ["Registered owner", property.ownerName],
    ["Authorized agents", property.authorizedAgents.join(", ") || "None"],
    ["Landlord's signing key", property.signingKeys.map(key => `ID ${key.slice(0, 8)}`).join(", ") || "None on record"],
    ["Rental licence", licence.required ? `${licence.number}, ${licence.status}` : "Not required"],
    ["Open complaints", String(complaints.open)],
    ["Fraud record", complaints.knownFraud ? "Yes" : "None"],
    ["Median rent", `${money(medianRent)} a month in ${neighbourhood}`],
  ];
}

function show(address) {
  const result = lookUpProperty({ address });
  $("message").textContent = result.found ? "" : result.reason;
  $("record").hidden = !result.found;
  if (result.found) rows($("record-rows"), describe(result.record));
}

$("lookup").addEventListener("submit", event => {
  event.preventDefault();
  const address = $("address").value.trim();
  if (address) show(address);
  else $("message").textContent = "Enter an address to look up.";
});

$("examples").append(...EXAMPLE_ADDRESSES.map(address => {
  const item = document.createElement("li");
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = address;
  button.addEventListener("click", () => {
    $("address").value = address;
    show(address);
  });
  item.append(button);
  return item;
}));

rows($("rent-rows"), Object.entries(getNeighbourhoodRents().medianMonthlyRent).map(([name, rent]) => [name, `${money(rent)} a month`]));

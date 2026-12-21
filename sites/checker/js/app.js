// Draws the page from App.page and passes clicks to it. No rule lives here.
import { App, lacksEvidence } from "./page.js";
import { hashPhoto } from "./photo-hash.js";
import { PrivateNotes } from "./private-notes.js";
import { drawRedTeam } from "./red-team.js";

const page = App.page;
const $ = id => document.getElementById(id);
const FIELDS = ["address", "landlordName", "payToName", "payToInstitution", "payToNumber", "rentMonthly", "text"];

const FACTOR_NAMES = {
  ownership: "Owner", account: "Receiving account", licence: "Licence", price: "Price",
  complaints: "Complaints and fraud record", photos: "Photo reuse", pressure: "Pressure signals", lease: "Lease terms",
};
const STATUS_NAMES = { pass: "OK", warn: "Check", fail: "Problem", unknown: "No evidence" };
const CHANGE_NAMES = {
  "account.fingerprint": "Receiving account", "account.holderName": "Account holder", "identity.landlordName": "Landlord",
  "identity.key": "Landlord's signing key", "identity.licenceNumber": "Licence number", "identity.address": "Address",
  "identity.role": "Landlord's role", "terms.deposit": "Deposit", "terms.rentMonthly": "Monthly rent", "terms.termMonths": "Term in months",
  "terms.utilities": "Utilities", "terms.termination": "Ending the lease", "terms.currency": "Currency",
};

function make(tag, { text, ...attributes } = {}, ...children) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  if (text !== undefined) element.textContent = text;
  element.append(...children);
  return element;
}

const money = (amount, currency) => {
  try {
    return new Intl.NumberFormat("en-CA", { style: "currency", currency }).format(amount);
  } catch {
    return `${amount} ${currency ?? ""}`.trim();
  }
};

/* ---- Listing ---- */

function drawListing() {
  for (const field of FIELDS) {
    const value = page.listing[field] ?? "";
    if ($(field).value !== String(value)) $(field).value = value;
    $(field).disabled = page.locked;
  }
  $("photo-files").disabled = page.locked;
  $("photo-list").replaceChildren(...page.listing.photos.map(({ src, name }) => make("img", { src, alt: name })));
}

const formValue = field => {
  const { value } = $(field);
  if (field !== "rentMonthly") return value;
  return value === "" ? null : Number(value);
};

for (const field of FIELDS) {
  $(field).addEventListener("change", () => {
    if (formValue(field) === page.listing[field]) return;
    const done = page.setListing({ [field]: formValue(field) });
    $("form-message").textContent = done.ok ? "" : done.reason;
  });
}

let photoAddresses = [];
$("photo-files").addEventListener("change", async event => {
  const files = [...event.target.files].slice(0, 12);
  const addresses = files.map(file => URL.createObjectURL(file));
  const photos = await Promise.all(files.map(async ({ name }, i) => ({
    src: addresses[i], name, hash: await hashPhoto(addresses[i]).catch(() => null),
  })));
  const done = page.setListing({ photos });
  const unread = photos.filter(photo => !photo.hash).length;
  $("form-message").textContent = !done.ok ? done.reason
    : unread ? `${unread} photo(s) could not be compared. They may be too plain or not a supported image.` : "";
  if (done.ok) {
    photoAddresses.forEach(URL.revokeObjectURL);
    photoAddresses = addresses;
  }
});

$("listing-form").addEventListener("submit", async event => {
  event.preventDefault();
  hideSteps();
  const pending = Object.fromEntries(FIELDS.filter(field => formValue(field) !== page.listing[field]).map(field => [field, formValue(field)]));
  $("form-message").textContent = "";
  let done = Object.keys(pending).length ? page.setListing(pending) : { ok: true };
  if (done.ok) done = await page.check();
  $("form-message").textContent = done.ok ? "" : done.reason;
  if (!done.ok) $(done.field)?.focus();
  else showReport();
});

$("demo-urls").append(...["harbour-lane", "maple-court"].map(name => make("option", { value: new URL(`listings/${name}.html`, document.baseURI).href })));
$("url-form").addEventListener("submit", async event => {
  event.preventDefault();
  const address = $("listing-url").value.trim();
  if (!address) {
    $("url-message").textContent = "Paste the listing's address first.";
    return;
  }
  hideSteps();
  $("url-message").textContent = "Reading the listing…";
  const done = await page.importListing(address);
  $("url-message").textContent = done.ok ? done.note : done.reason;
});

/* ---- Result ---- */

function verdictReason({ hardFails, blockers, factors, verdict }) {
  if (hardFails.length) return factors[hardFails[0]].detail;
  if (verdict === "Verified") return "The owner, account, licence and record all check out. Still see the home before you pay.";
  if (blockers.length && factors[blockers[0]].status !== "unknown") return factors[blockers[0]].detail;
  return "Nobody could confirm this landlord. That is not a sign of fraud, but there is no proof the rental is real either.";
}

function drawResult() {
  const evaluation = page.result?.evaluation;
  $("report-empty").hidden = Boolean(evaluation);
  $("report-body").hidden = !evaluation;
  $("report").setAttribute("aria-labelledby", evaluation ? "verdict" : "empty-heading");
  if (!evaluation) return;
  $("verdict-panel").dataset.verdict = lacksEvidence(evaluation) && evaluation.score < 50 ? "unproven" : evaluation.verdict;
  $("score").textContent = evaluation.score;
  $("verdict").textContent = lacksEvidence(evaluation) ? `${evaluation.verdict}: not enough evidence` : evaluation.verdict;
  $("verdict-reason").textContent = verdictReason(evaluation);
  $("asked").replaceChildren(...page.asked.map(({ site, answer }) => make("li", {}, make("strong", { text: site }), ` ${answer}.`)));
  $("factors").replaceChildren(...Object.entries(evaluation.factors).map(([name, factor]) => make("tr", { "data-status": factor.status },
    make("th", { scope: "row", text: FACTOR_NAMES[name] }),
    make("td", {}, make("span", { class: "status", text: STATUS_NAMES[factor.status] }), ` ${factor.detail}`),
    make("td", { class: "points", text: `${Number((factor.weight * factor.score / 100).toFixed(1))} / ${factor.weight}` }))));
}

/* ---- Hold ---- */

const shorten = value => (typeof value === "string" && /^[0-9a-f]{64}$/.test(value) ? `ID ${value.slice(0, 8)}` : String(value ?? "none"));

const HOLD_TEXT = {
  verified: ["Ready to hold", hold => `You can hold a simulated deposit of ${money(hold.amount, hold.currency)} for ${hold.facts.account.holderName}. The hold covers exactly these lease terms, this account and this landlord.`],
  authorized: ["Deposit on hold", hold => `${money(hold.amount, hold.currency)} is held for ${hold.facts.account.holderName} (simulated). If the terms, account or landlord change, the hold freezes.`],
  frozen: ["Frozen. The money never moved.", hold => `The ${money(hold.amount, hold.currency)} hold is void. ${hold.freeze.changes.length ? "This changed after you verified the rental:" : "The rental no longer checks out."}`],
  released: ["Deposit released", hold => `${money(hold.amount, hold.currency)} was released to ${hold.facts.account.holderName} (simulated).`],
  cancelled: ["Hold cancelled", () => "No money moved."],
};

const HOLD_ACTIONS = {
  verified: [["Authorize hold", "primary", () => page.authorizeHold({ expectedVersion: page.version })]],
  authorized: [
    ["Check for changes", "primary", () => page.recheckHold()],
    ["Release deposit", "quiet", () => page.releaseHold()],
    ["Cancel hold", "quiet", () => page.cancelHold()],
  ],
  frozen: [
    ["Verify again", "primary", () => page.reverifyHold({ accountChangeConfirmed: $("confirm-change").checked })],
    ["Cancel hold", "quiet", () => page.cancelHold()],
  ],
};

let holdMessage = "";

async function runHoldAction(run) {
  holdMessage = "";
  const before = page.hold;
  const done = await run();
  if (!done.ok) holdMessage = page.hold.state === "frozen" && before.state !== "frozen" ? "" : done.reason;
  else if (page.hold === before) holdMessage = "Nothing has changed since you verified this rental.";
  drawHold();
  $("hold-title").focus();
}

function drawHold() {
  const { hold } = page;
  $("hold").hidden = !hold;
  if (!hold) return;
  const [title, describe] = HOLD_TEXT[hold.state];
  $("hold").dataset.state = hold.state;
  $("hold-title").textContent = title;
  $("hold-title").tabIndex = -1;
  $("hold-text").textContent = describe(hold);
  const changes = hold.state === "frozen" ? hold.freeze.changes : [];
  $("hold-changes").replaceChildren(...changes.map(({ element, field, before, after }) => make("dl", {},
    make("dt", { text: CHANGE_NAMES[`${element}.${field}`] ?? `${element}: ${field}` }),
    make("dd", {}, make("del", { text: shorten(before) }), " → ", make("ins", { text: shorten(after) })))));
  $("confirm-row").hidden = !changes.some(({ element }) => element === "account");
  if ($("confirm-row").hidden) $("confirm-change").checked = false;
  const buttons = (HOLD_ACTIONS[hold.state] ?? []).map(([label, style, run]) => {
    const button = make("button", { type: "button", class: style, text: label });
    button.addEventListener("click", () => runHoldAction(run));
    return button;
  });
  if (hold.state === "authorized") {
    const swap = make("button", { type: "button", class: "demo-control", text: "Demo: landlord changes the account" });
    swap.addEventListener("click", async () => {
      swap.disabled = true;
      const done = await page.swapDemoAccount();
      holdMessage = done.ok ? "The landlord's site now declares another account. Check for changes, or try to release the deposit." : done.reason;
      drawHold();
    });
    buttons.push(swap);
  }
  $("hold-actions").replaceChildren(...buttons);
  $("hold-message").textContent = holdMessage;
}

/* ---- Receipt ---- */

function drawReceipt() {
  $("receipt-list").replaceChildren(...page.receipts.map(({ type, at, hash }) => make("li", {},
    make("strong", { text: type }), ` ${new Date(at).toLocaleString()} `, make("code", { text: hash }))));
}

$("download-receipt").addEventListener("click", () => {
  const address = URL.createObjectURL(new Blob([JSON.stringify(page.receipts, null, 2)], { type: "application/json" }));
  make("a", { href: address, download: "rental-check-receipt.json" }).click();
  setTimeout(() => URL.revokeObjectURL(address), 1000);
});

/* ---- Demo stories ---- */

const pause = () => new Promise(resolve => setTimeout(resolve, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 900));

function hideSteps() {
  $("story-steps").hidden = true;
}

function showReport() {
  const behavior = matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
  if ($("report").getBoundingClientRect().top < 0 || $("report").getBoundingClientRect().top > innerHeight / 2) {
    $("report").scrollIntoView({ behavior, block: "start" });
  }
}

const storyButtons = document.querySelectorAll("[data-story]");
for (const button of storyButtons) {
  button.addEventListener("click", async () => {
    storyButtons.forEach(other => { other.disabled = true; });
    for (const id of ["form-message", "url-message"]) $(id).textContent = "";
    $("story-steps").replaceChildren();
    $("story-steps").hidden = false;
    showReport();
    try {
      const done = await page.runStory(button.dataset.story, async label => {
        $("story-steps").append(make("li", { text: label }));
        await pause();
      });
      if (!done.ok) $("story-steps").append(make("li", { text: `Stopped: ${done.reason}` }));
      showReport();
    } finally {
      storyButtons.forEach(other => { other.disabled = false; });
    }
  });
}

/* ---- Everything ---- */

const notes = new PrivateNotes(money);
page.onChange(() => {
  holdMessage = "";
  drawListing();
  drawResult();
  drawHold();
  drawReceipt();
  notes.draw(page);
});
drawListing();
notes.draw(page);
drawRedTeam($("red-team-results"));

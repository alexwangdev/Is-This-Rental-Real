// Draws the page from App.page and passes clicks to it. No rule lives here.
import { App, lacksEvidence } from "./page.js";
import { hashPhoto } from "./photo-hash.js";
import { PrivateNotes } from "./private-notes.js";
import { drawRedTeam } from "./red-team.js";
import { findingText, messageText, nextSteps, reasonText, WORDS } from "./words.js";

const page = App.page;
const $ = id => document.getElementById(id);
const FIELDS = ["address", "landlordName", "payToName", "payToInstitution", "payToNumber", "rentMonthly", "text"];

let lang = navigator.language?.toLowerCase().startsWith("zh") ? "zh" : "en";
const words = () => WORDS[lang];

function make(tag, { text, ...attributes } = {}, ...children) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  if (text !== undefined) element.textContent = text;
  element.append(...children);
  return element;
}

const money = (amount, currency) => {
  try {
    return new Intl.NumberFormat(lang === "zh" ? "zh-CN" : "en-CA", { style: "currency", currency }).format(amount);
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

function drawResult() {
  const evaluation = page.result?.evaluation;
  $("report-empty").hidden = Boolean(evaluation);
  $("report-body").hidden = !evaluation;
  $("report").setAttribute("aria-labelledby", evaluation ? "verdict" : "empty-heading");
  if (!evaluation) return;
  $("verdict-panel").dataset.verdict = lacksEvidence(evaluation) && evaluation.score < 50 ? "unproven" : evaluation.verdict;
  $("score").textContent = evaluation.score;
  $("verdict").textContent = words().verdicts[evaluation.verdict] + (lacksEvidence(evaluation) ? words().notEnough : "");
  $("verdict-reason").textContent = reasonText(lang, evaluation);
  $("next-steps").replaceChildren(...nextSteps(lang, evaluation, page.hold).map(text => make("li", { text })));
  $("asked").replaceChildren(...page.asked.map(({ site, answer }) => make("li", {}, make("strong", { text: site }), lang === "zh" ? `：${messageText(lang, answer)}。` : ` ${answer}.`)));
  $("factors").replaceChildren(...Object.entries(evaluation.factors).map(([name, factor]) => make("tr", { "data-status": factor.status },
    make("th", { scope: "row", text: words().factors[name] }),
    make("td", {}, make("span", { class: "status", text: words().statuses[factor.status] }), ` ${findingText(lang, factor)}`),
    make("td", { class: "points", text: `${Number((factor.weight * factor.score / 100).toFixed(1))} / ${factor.weight}` }))));
}

/* ---- Hold ---- */

const shorten = value => (typeof value === "string" && /^[0-9a-f]{64}$/.test(value) ? `ID ${value.slice(0, 8)}` : String(value ?? words().none));

const HOLD_ACTIONS = {
  verified: [["authorize", "primary", () => page.authorizeHold({ expectedVersion: page.version })]],
  authorized: [
    ["recheck", "primary", () => page.recheckHold()],
    ["release", "quiet", () => page.releaseHold()],
    ["cancel", "quiet", () => page.cancelHold()],
  ],
  frozen: [
    ["reverify", "primary", () => page.reverifyHold({ accountChangeConfirmed: $("confirm-change").checked })],
    ["cancel", "quiet", () => page.cancelHold()],
  ],
};

/** A message from the page, or the name of one of words(). Translated when it is drawn. */
let holdMessage = "";

async function runHoldAction(run) {
  holdMessage = "";
  const before = page.hold;
  const done = await run();
  if (!done.ok) holdMessage = page.hold.state === "frozen" && before.state !== "frozen" ? "" : done.reason;
  else if (page.hold === before) holdMessage = "unchanged";
  drawHold();
  $("hold-title").focus();
}

function drawHold() {
  const { hold } = page;
  $("hold").hidden = !hold;
  if (!hold) return;
  const [title, describe] = words().holds[hold.state];
  $("hold").dataset.state = hold.state;
  $("hold-title").textContent = title;
  $("hold-title").tabIndex = -1;
  const changes = hold.state === "frozen" ? hold.freeze.changes : [];
  $("hold-text").textContent = describe(money(hold.amount, hold.currency), hold.facts.account.holderName, changes.length > 0);
  $("hold-changes").replaceChildren(...changes.map(({ element, field, before, after }) => make("dl", {},
    make("dt", { text: words().changes[`${element}.${field}`] ?? `${element}: ${field}` }),
    make("dd", {}, make("del", { text: shorten(before) }), " → ", make("ins", { text: shorten(after) })))));
  $("confirm-row").hidden = !changes.some(({ element }) => element === "account");
  if ($("confirm-row").hidden) $("confirm-change").checked = false;
  const buttons = (HOLD_ACTIONS[hold.state] ?? []).map(([name, style, run]) => {
    const button = make("button", { type: "button", class: style, text: words().buttons[name] });
    button.addEventListener("click", () => runHoldAction(run));
    return button;
  });
  if (hold.state === "authorized") {
    const swap = make("button", { type: "button", class: "demo-control", text: words().buttons.swap });
    swap.addEventListener("click", async () => {
      swap.disabled = true;
      const done = await page.swapDemoAccount();
      holdMessage = done.ok ? "swapped" : done.reason;
      drawHold();
    });
    buttons.push(swap);
  }
  $("hold-actions").replaceChildren(...buttons);
  $("hold-message").textContent = ["unchanged", "swapped"].includes(holdMessage) ? words()[holdMessage] : messageText(lang, holdMessage);
}

/* ---- Receipt ---- */

function drawReceipt() {
  $("receipt-list").replaceChildren(...page.receipts.map(({ type, at, hash }) => make("li", {},
    make("strong", { text: type }), ` ${new Date(at).toLocaleString(words().lang)} `, make("code", { text: hash }))));
}

$("download-receipt").addEventListener("click", () => {
  const address = URL.createObjectURL(new Blob([JSON.stringify(page.receipts, null, 2)], { type: "application/json" }));
  make("a", { href: address, download: "rental-check-receipt.json" }).click();
  setTimeout(() => URL.revokeObjectURL(address), 1000);
});

/* ---- Language and explanation ---- */

function drawWords() {
  $("report-body").lang = words().lang;
  for (const element of document.querySelectorAll("[data-word]")) element.textContent = words()[element.dataset.word];
  for (const button of document.querySelectorAll("[data-lang]")) button.setAttribute("aria-pressed", String(button.dataset.lang === lang));
}

for (const button of document.querySelectorAll("[data-lang]")) {
  button.addEventListener("click", () => {
    lang = button.dataset.lang;
    drawWords();
    drawResult();
    drawHold();
    drawReceipt();
  });
}

/** Put the question to the assistant as if typed. Without a key, the chat says how to add one. */
$("ask-assistant").addEventListener("click", () => {
  $("assistant").scrollIntoView({ block: "start" });
  const input = $("ns-input");
  if (!input) return;
  input.value = words().prompt;
  $("ns-send").click();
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
drawWords();
notes.draw(page);
drawRedTeam($("red-team-results"));

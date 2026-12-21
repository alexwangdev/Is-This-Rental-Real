// <rental-verdict src="evidence.json"></rental-verdict>
// Scores the evidence in the visitor's browser and shows the verdict with every finding.
// Instead of src, a page can set the element's evidence property. Fires "verdict" with
// the full result in event.detail.
import { evaluate } from "../src/index.js";

const NAMES = {
  ownership: "Owner", account: "Receiving account", licence: "Licence", price: "Price",
  complaints: "Complaints and fraud record", photos: "Photo reuse", pressure: "Pressure signals", lease: "Lease terms",
};
const STATUSES = { pass: "OK", warn: "Check", fail: "Problem", unknown: "No evidence" };
const STYLE = `
:host { display: block; font: inherit; color: inherit; }
[data-verdict] { padding: 12px 16px; border-left: 6px solid currentColor; }
[data-verdict="Verified"] { color: #14613a; }
[data-verdict="Caution"] { color: #7a4b00; }
[data-verdict="Do not send money"] { color: #a11d1d; }
strong { font-size: 1.3em; }
ul { margin: 12px 0 0; padding-left: 20px; }
li { margin: 4px 0; }`;

function make(tag, text, ...children) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  element.append(...children);
  return element;
}

// Node has no HTMLElement. The fallback lets server code import a page module that uses this.
export class RentalVerdict extends (globalThis.HTMLElement ?? class {}) {
  static observedAttributes = ["src"];
  #run = 0;

  attributeChangedCallback(name, before, src) {
    if (!src) return;
    this.#show(async () => {
      const response = await fetch(new URL(src, this.ownerDocument.baseURI));
      if (!response.ok) throw new Error(`The evidence file answered ${response.status}`);
      return response.json();
    });
  }

  set evidence(value) {
    this.#show(async () => value);
  }

  async #show(load) {
    const run = ++this.#run;
    const root = this.shadowRoot ?? this.attachShadow({ mode: "open" });
    const draw = (...content) => root.replaceChildren(make("style", STYLE), ...content);
    draw(make("p", "Checking the evidence…"));
    try {
      const result = await evaluate(await load());
      // A newer check started meanwhile, so this answer is out of date.
      if (run !== this.#run) return;
      const summary = make("p", "", make("strong", result.verdict), ` ${result.score} out of 100`);
      summary.dataset.verdict = result.verdict;
      draw(summary, make("ul", "", ...Object.entries(result.factors).map(([name, { status, detail }]) => (
        make("li", `${NAMES[name]}: ${STATUSES[status]}. ${detail}`)))));
      this.dispatchEvent(new CustomEvent("verdict", { detail: result }));
    } catch (error) {
      if (run !== this.#run) return;
      console.error("rental-verdict", error);
      draw(make("p", "The rental could not be checked. This is not a result."));
    }
  }
}

globalThis.customElements?.define("rental-verdict", RentalVerdict);

// The visitor's budget and document checklist. They stay in this browser's storage:
// nothing imports this module except the page's drawing code, so no site or model sees them.
const KEY = "rental-checker-private-notes";

export class PrivateNotes {
  #budget = document.getElementById("private-budget");
  #documents = document.querySelectorAll("[data-document]");
  #money;

  constructor(money) {
    this.#money = money;
    let saved = {};
    try {
      saved = JSON.parse(localStorage.getItem(KEY)) ?? {};
    } catch { /* Storage may be blocked or hold something else; start empty. */ }
    this.#budget.value = saved.budget ?? "";
    for (const box of this.#documents) box.checked = saved.documents?.includes(box.dataset.document) ?? false;
    for (const input of [this.#budget, ...this.#documents]) input.addEventListener("change", () => this.#save());
  }

  #save() {
    const documents = [...this.#documents].filter(box => box.checked).map(box => box.dataset.document);
    try {
      localStorage.setItem(KEY, JSON.stringify({ budget: this.#budget.value, documents }));
    } catch { /* Not saved, but still usable for this visit. */ }
    this.draw(this.page);
  }

  draw(page) {
    this.page = page;
    const lease = page.result?.evaluation.facts?.terms;
    const budget = this.#budget.valueAsNumber;
    const message = document.getElementById("budget-message");
    if (!Number.isFinite(budget) || !Number.isFinite(lease?.deposit) || !Number.isFinite(lease?.rentMonthly)) {
      message.textContent = "";
      return;
    }
    const due = lease.deposit + lease.rentMonthly;
    message.textContent = `Deposit and first month come to ${this.#money(due, lease.currency)}, ${due <= budget ? "within" : "over"} your limit.`;
  }
}

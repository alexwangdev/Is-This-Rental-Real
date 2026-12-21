// Asks the visitor before the checker contacts the partner sites, naming each site and
// exactly what it gets. Closing the card any other way means no.
import { folderOf, PARTNERS } from "./partners.js";

function make(tag, text, ...children) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  element.append(...children);
  return element;
}

/** Resolves to "allow", "always" or "decline". */
export function askConsent({ address }) {
  const dialog = make("dialog");
  dialog.className = "consent";
  dialog.setAttribute("aria-labelledby", "consent-title");
  const title = make("h2", "Ask these sites about the rental?");
  title.id = "consent-title";
  // Start on the heading, so a stray Enter answers nothing.
  title.tabIndex = -1;
  title.autofocus = true;
  const sites = make("ul", "", ...Object.values(PARTNERS).map(partner => make("li", "",
    make("strong", partner.name), make("span", new URL(folderOf(partner)).host), make("p", `${partner.asks}.`))));
  const sent = make("p", "Both get only this address: ", make("strong", address));
  const kept = make("p", "The names, rent, listing text, photos and your private notes stay here. The same address is sent again when you check or release a hold.");
  const buttons = [["Allow", "allow", "primary"], ["Allow until I reload", "always", "quiet"], ["Don't send", "decline", "quiet"]].map(([label, value, style]) => {
    const button = make("button", label);
    button.type = "button";
    button.className = style;
    button.addEventListener("click", () => dialog.close(value));
    return button;
  });
  const actions = make("div", "", ...buttons);
  actions.className = "actions";
  dialog.append(title, sites, sent, kept, actions);
  document.body.append(dialog);
  dialog.showModal();
  return new Promise(resolve => {
    dialog.addEventListener("close", () => {
      dialog.remove();
      resolve(dialog.returnValue || "decline");
    }, { once: true });
  });
}

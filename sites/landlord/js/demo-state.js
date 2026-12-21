// Which receiving account this landlord declares right now. It is demo state, kept in this
// browser tab only. A browser keeps a site's storage separate for each site that frames
// it, so a change made through the checker shows there and not in this site's own tab.
const KEY = "demo-account-changed";
let fallback = false;

export function accountChanged() {
  try {
    return sessionStorage.getItem(KEY) === "yes";
  } catch {
    return fallback;
  }
}

/** Throws when the change cannot be kept for this site's other frames. */
export function setAccountChanged(changed) {
  fallback = changed;
  if (changed) sessionStorage.setItem(KEY, "yes");
  else sessionStorage.removeItem(KEY);
}

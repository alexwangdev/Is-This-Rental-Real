// Lets a page that frames this one play "the landlord changes the account". It can only
// flip demo state that the browser keeps for that page's own copy of this site, so any
// site may ask. A real landlord site would have nothing like it.
import { setAccountChanged } from "./demo-state.js";

window.addEventListener("message", ({ data, ports, source }) => {
  if (source !== window.parent || data?.protocol !== "rental-demo-control/v1" || typeof data.changed !== "boolean" || !ports[0]) return;
  try {
    setAccountChanged(data.changed);
    ports[0].postMessage({ ok: true });
  } catch {
    ports[0].postMessage({ ok: false });
  }
});

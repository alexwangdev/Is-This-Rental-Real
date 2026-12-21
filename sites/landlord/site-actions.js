// Offers this site's reads to its own assistant as website_* tools.
import { READS } from "./js/actions.js";

export function registerActions(actions) {
  for (const action of READS) actions.register(action);
}

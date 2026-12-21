// Shares this site's reads with every other site: they return only what the public page
// shows, and nothing here can change anything.
import { READS } from "../js/actions.js";

export function registerActions(actions) {
  for (const action of READS) actions.register({ ...action, availability: "bridge", callerOrigins: ["*"] });
}

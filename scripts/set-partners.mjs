// Points the checker at other addresses of the registry and landlord sites, such as the
// hosted ones. Give each site's folder:
//   node scripts/set-partners.mjs https://registry.example/ https://landlord.example/
// Then rebuild the checker's network (see sites/checker/README.md).
import { readFile, writeFile } from "node:fs/promises";
import { PARTNERS } from "../sites/checker/js/partners.js";
import { parseExternalAgent } from "../sites/checker/runtime/kernel.js";
import { safeName } from "../sites/checker/runtime/runner.js";

const folders = process.argv.slice(2);
if (folders.length !== 2) throw new Error("Give two addresses: the registry's folder, then the landlord's.");
const moves = Object.values(PARTNERS).map(({ network }, i) => {
  const folder = new URL(folders[i]);
  if (!folder.pathname.endsWith("/")) folder.pathname += "/";
  return { from: network, to: new URL(network.split("/").pop(), folder).href };
});
// The runtime names a partner's tool after the address's whole path, so moving a site into
// a subfolder renames it in the agent's instructions too.
const toolOf = url => safeName(parseExternalAgent(url, "").agentName);
for (const name of ["js/partners.js", "is_this_rental_real.hocon"]) {
  const file = new URL(`../sites/checker/${name}`, import.meta.url);
  let text = await readFile(file, "utf8");
  for (const { from, to } of moves) {
    text = text.replaceAll(from, to).replaceAll(`, ask ${toolOf(from)}.`, `, ask ${toolOf(to)}.`);
  }
  await writeFile(file, text);
}
const file = new URL("../sites/checker/agent-manifest.json", import.meta.url);
const manifest = JSON.parse(await readFile(file, "utf8"));
manifest.allowed_peers = [...new Set(moves.map(({ to }) => new URL(to).origin))];
await writeFile(file, `${JSON.stringify(manifest, null, 2)}\n`);
for (const { from, to } of moves) console.log(`${from} -> ${to}`);

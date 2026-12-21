// Chooses who pays for the checker's assistant by default:
//   node scripts/set-judge-proxy.mjs https://rental-judge-proxy.example.workers.dev/v1
//   node scripts/set-judge-proxy.mjs off       visitors use their own key
// A visitor's own key always goes to Otari itself, never to the proxy.
import { readFile, writeFile } from "node:fs/promises";

const OTARI = "https://api.otari.ai/api/v1";
const [address] = process.argv.slice(2);
if (!address) throw new Error('Give the proxy\'s address ending in /v1, or "off".');
const router = { base_url: OTARI, mock: false, byok_router: OTARI };
if (address !== "off") {
  const url = new URL(address);
  if (!url.pathname.endsWith("/v1") || url.hostname.endsWith("otari.ai")) throw new Error("Give your own proxy's address, ending in /v1.");
  Object.assign(router, { base_url: url.href, publisher_funded: true });
}
const file = new URL("../sites/checker/agent-manifest.json", import.meta.url);
const manifest = JSON.parse(await readFile(file, "utf8"));
manifest.llm_router = router;
await writeFile(file, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(address === "off" ? "Visitors use their own key." : `The site pays, through ${router.base_url}.`);

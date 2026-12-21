// Runs the judge proxy on this computer, with the settings from wrangler.toml.
//   npm run judge-proxy        (OTARI_API_KEY must be set in this terminal)
import { readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { LedgerBook } from "./src/ledger.js";
import { answer, readSettings } from "./src/proxy.js";

const PORT = 8787;
const toml = await readFile(new URL("wrangler.toml", import.meta.url), "utf8");
const vars = Object.fromEntries([...toml.split("[vars]")[1].split("[[")[0].matchAll(/^(\w+) = "(.*)"/gm)].map(([, name, value]) => [name, value]));
const settings = readSettings({ ...vars, ...process.env });

// Kept in a file, so a restart does not hand out the allowance again.
const file = process.env.LEDGER_FILE ?? new URL(".ledger.json", import.meta.url);
const store = {
  get: () => readFile(file, "utf8").then(JSON.parse, error => {
    if (error.code === "ENOENT") return null;
    throw error;
  }),
  put: state => writeFile(file, JSON.stringify(state)),
};
const ledger = new LedgerBook(store, settings.limits);

createServer(async (incoming, outgoing) => {
  const gone = new AbortController();
  outgoing.on("close", () => gone.abort());
  try {
    const hasBody = !["GET", "HEAD", "OPTIONS"].includes(incoming.method);
    const headers = {};
    for (const name of ["origin", "content-type", "content-length"]) {
      if (incoming.headers[name]) headers[name] = incoming.headers[name];
    }
    const request = new Request(new URL(incoming.url, `http://127.0.0.1:${PORT}`), {
      method: incoming.method, headers, signal: gone.signal,
      ...(hasBody ? { body: Readable.toWeb(incoming), duplex: "half" } : {}),
    });
    const reply = await answer(request, { settings, ledger, address: incoming.socket.remoteAddress });
    outgoing.writeHead(reply.status, Object.fromEntries(reply.headers));
    if (reply.body) await pipeline(Readable.fromWeb(reply.body), outgoing);
    else outgoing.end();
  } catch (error) {
    if (!gone.signal.aborted) console.error(error.message);
    outgoing.destroy();
  }
}).listen(PORT, "127.0.0.1", () => {
  console.log(`Judge proxy: http://127.0.0.1:${PORT}/v1, up to $${settings.limits.totalUsd} in total, sending to ${settings.router}`);
});

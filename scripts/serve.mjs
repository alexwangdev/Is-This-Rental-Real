// Serves the three sites on this computer, each under its own host name so the browser
// treats them as separate sites. Response headers come from each site's _headers file, the
// same ones a host would send. Usage: npm run serve
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";

const SITES = [
  { site: "checker", host: "127.0.0.1", port: 8080, url: "http://127.0.0.1:8080/" },
  { site: "registry", host: "127.0.0.1", port: 8081, url: "http://localhost:8081/" },
  { site: "landlord", host: "::1", port: 8082, url: "http://[::1]:8082/" },
];
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml", ".hocon": "text/plain; charset=utf-8",
};

function parseHeaders(text) {
  const rules = {};
  let path;
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith("/")) rules[path = line.trim()] = {};
    else if (line.trim()) {
      const at = line.indexOf(":");
      rules[path][line.slice(0, at).trim()] = line.slice(at + 1).trim();
    }
  }
  return rules;
}

for (const { site, host, port, url } of SITES) {
  const root = fileURLToPath(new URL(`../sites/${site}/`, import.meta.url));
  const rules = parseHeaders(await readFile(join(root, "_headers"), "utf8"));
  const server = createServer(async (request, response) => {
    try {
      let path = decodeURIComponent(new URL(request.url, url).pathname);
      if (path.endsWith("/")) path += "index.html";
      const file = normalize(join(root, path));
      if (!file.startsWith(root.endsWith(sep) ? root : root + sep)) throw new Error("outside the site");
      const body = await readFile(file);
      response.writeHead(200, { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream", "Cache-Control": "no-store", ...rules[path] });
      response.end(body);
    } catch {
      response.writeHead(404, { "Content-Type": "text/plain" });
      response.end("Not found");
    }
  });
  server.on("error", error => {
    console.error(`${site}: ${error.message}`);
    process.exitCode = 1;
  });
  server.listen(port, host, () => console.log(`${site}: ${url}`));
}

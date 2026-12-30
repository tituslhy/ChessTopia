/**
 * Tries the hosted version on this computer: the login, the built files and an
 * online save kept in a folder. Nothing leaves the machine.
 *   npm run build && SITE_PASSWORD="a test password" npx tsx scripts/host.ts [port] [folder]
 */
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import proxy from "../proxy";
import { sync, type Store } from "../server/sync";

const port = Number(process.argv[2] ?? 4180);
const folder = process.argv[3] ?? path.join(tmpdir(), "chesstopia-host");
const dist = path.resolve(process.env.DIST ?? "dist");
mkdirSync(folder, { recursive: true });
const file = path.join(folder, "save.json.gz");
const version = () => createHash("sha256").update(readFileSync(file)).digest("hex").slice(0, 16);
const store: Store = {
  read: async () =>
    existsSync(file) ? { body: new Uint8Array(readFileSync(file)), version: version() } : null,
  write: async (body, from) => {
    if (from !== (existsSync(file) ? version() : null)) return null;
    writeFileSync(file, body);
    return version();
  },
  writtenAt: async () => (existsSync(file) ? statSync(file).mtime : null),
  copyTo: async (name) => copyFileSync(file, path.join(folder, name)),
};
const TYPES: Record<string, string> = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".wasm": "application/wasm",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".webp": "image/webp",
  ".png": "image/png",
  ".woff2": "font/woff2",
};

async function answer(request: Request): Promise<Response> {
  const gate = await proxy(request);
  if (gate.headers.get("x-middleware-next") !== "1") return gate;
  const { pathname } = new URL(request.url);
  if (pathname === "/api/sync") return sync(request, store);
  const found = path.join(dist, pathname === "/" ? "index.html" : path.normalize(pathname));
  if (!found.startsWith(dist) || !existsSync(found) || !statSync(found).isFile())
    return new Response("Not found", { status: 404 });
  const type = TYPES[path.extname(found)] ?? "application/octet-stream";
  return new Response(readFileSync(found), { headers: { "Content-Type": type } });
}

createServer(async (req, res) => {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  const body = chunks.length ? Buffer.concat(chunks) : undefined;
  const headers = new Headers(Object.entries(req.headers).map(([k, v]) => [k, String(v)]));
  headers.set("x-real-ip", req.socket.remoteAddress ?? "");
  const url = `http://localhost:${port}${req.url}`;
  const r = await answer(new Request(url, { method: req.method, headers, body })).catch((e) => {
    console.error(e);
    return new Response("Broken", { status: 500 });
  });
  res.writeHead(r.status, Object.fromEntries(r.headers));
  res.end(Buffer.from(await r.arrayBuffer()));
}).listen(port, "localhost", () => console.log(`http://localhost:${port}`));

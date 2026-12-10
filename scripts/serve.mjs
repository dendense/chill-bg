#!/usr/bin/env node
/*
 * Serves the built page (dist/) at http://localhost:5181 for a wallpaper app.
 *
 *   node scripts/serve.mjs            (PORT=5190 to use another port)
 *
 * No dependencies, and it reads files from disk on every request, so a
 * rebuild after `npm run playlist` shows up on the next page load without a
 * restart. The YouTube player refuses to run from file://, which is why the
 * page needs a server at all.
 */
import { createReadStream, statSync } from "node:fs"
import { createServer } from "node:http"
import { extname, join, normalize, sep } from "node:path"
import { fileURLToPath } from "node:url"

const ROOT = fileURLToPath(new URL("../dist", import.meta.url))
const PORT = Number(process.env.PORT) || 5181
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
}

const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname)
  let file = normalize(join(ROOT, path))
  // never serve anything outside dist/
  if (file !== ROOT && !file.startsWith(ROOT + sep)) {
    res.writeHead(403).end()
    return
  }
  try {
    if (statSync(file).isDirectory()) file = join(file, "index.html")
    statSync(file)
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain" }).end("Not found. Run `npm run build` first.")
    return
  }
  res.writeHead(200, {
    "Content-Type": TYPES[extname(file)] ?? "application/octet-stream",
    // hashed assets never change; the page itself must not be cached, so a rebuild shows up
    "Cache-Control": file.includes(`${sep}assets${sep}`) ? "public, max-age=31536000, immutable" : "no-cache",
  })
  createReadStream(file).pipe(res)
})

server.on("error", (e) => {
  if (e.code === "EADDRINUSE") {
    console.log(`Port ${PORT} is busy. chill-bg is probably already running: http://localhost:${PORT}`)
    process.exit(0)
  }
  throw e
})

// localhost only: the wallpaper is for this machine
server.listen(PORT, "127.0.0.1", () => console.log(`chill-bg → http://localhost:${PORT}  (Ctrl+C to stop)`))

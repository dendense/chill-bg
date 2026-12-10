#!/usr/bin/env node
/*
 * Finds synced lyrics on LRCLIB (https://lrclib.net) for every track in
 * src/playlist.json and writes src/lyrics-index.json:
 *
 *   { "<videoId>": <lrclib id> | 0 }      0 = looked, nothing trustworthy found
 *
 *   node scripts/match-lyrics.mjs            only tracks not in the index yet
 *   node scripts/match-lyrics.mjs --retry    also retry the ones marked 0
 *   node scripts/match-lyrics.mjs --all      start over
 *
 * Only ids go in the repo; the page fetches the lyric text from LRCLIB when a
 * song plays. Fix a wrong or missing match in scripts/lyrics-overrides.json:
 *
 *   { "<videoId>": { "lrclib": 12345 } }    force this LRCLIB entry
 *   { "<videoId>": { "lrclib": 0 } }        never show lyrics for this video
 *   { "<videoId>": { "offset": -1.5 } }     shift lyrics (seconds, + = later)
 *
 * A match is accepted only when the duration is within 5 s of the video and the
 * title agrees, because a wrong lyric is worse than none.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { cleanArtist, cleanTitle } from "../src/names.js"

const here = (p) => fileURLToPath(new URL(p, import.meta.url))
const PLAYLIST = here("../src/playlist.json")
const INDEX = here("../src/lyrics-index.json")
const OVERRIDES = here("./lyrics-overrides.json")
const API = "https://lrclib.net/api"
const HEADERS = { "User-Agent": "chill-bg lyric matcher (https://github.com/dendense)" }
const CONCURRENCY = 2
const GAP = 400 // ms between requests per worker, to stay under LRCLIB's limit
const TOLERANCE = 5

const args = new Set(process.argv.slice(2))
const playlist = JSON.parse(readFileSync(PLAYLIST, "utf8"))
const overrides = existsSync(OVERRIDES) ? JSON.parse(readFileSync(OVERRIDES, "utf8")) : {}
const index = !args.has("--all") && existsSync(INDEX) ? JSON.parse(readFileSync(INDEX, "utf8")) : {}


/* compare titles without case, width, spaces or punctuation */
const norm = (s) => s.normalize("NFKC").toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, "")
function sameTitle(a, b) {
  const x = norm(a)
  const y = norm(b)
  if (!x || !y) return false
  if (x === y) return true
  const [short, long] = x.length < y.length ? [x, y] : [y, x]
  return short.length >= 3 && long.includes(short) && short.length / long.length >= 0.5
}

const sleep = (ms) => new Promise((res) => setTimeout(res, ms))

/*
 * LRCLIB rate-limits by IP. A 429 or a network error is never "no lyrics":
 * wait and retry, and if it keeps failing, throw so the track stays unchecked
 * (a rerun picks it up) instead of being marked 0.
 */
async function get(url) {
  for (let attempt = 0; attempt < 6; attempt++) {
    await sleep(GAP)
    try {
      const r = await fetch(url, { headers: HEADERS })
      if (r.ok) return await r.json()
      // 404 = nothing there; other 4xx (LRCLIB answers 400 to odd titles or
      // hour-long videos) won't change on a retry either: treat as no match
      if (r.status >= 400 && r.status < 500 && r.status !== 429) return null
      if (r.status === 429) {
        const wait = Number(r.headers.get("retry-after")) || 30
        process.stdout.write(`\n  rate limited, waiting ${wait}s\n`)
        await sleep(wait * 1000)
        continue
      }
    } catch {}
    await sleep(1500 * (attempt + 1))
  }
  throw new Error(`LRCLIB unreachable: ${url}`)
}

async function match([, rawTitle, rawArtist, duration]) {
  const title = cleanTitle(rawTitle, rawArtist)
  const artist = cleanArtist(rawArtist)
  const ok = (x) =>
    x?.syncedLyrics &&
    !x.instrumental &&
    (!duration || Math.abs(x.duration - duration) <= TOLERANCE) &&
    sameTitle(x.trackName, title)

  const exact = await get(`${API}/get?${new URLSearchParams({ track_name: title, artist_name: artist, duration })}`)
  if (ok(exact)) return exact.id

  const byFields = await get(`${API}/search?${new URLSearchParams({ track_name: title, artist_name: artist })}`)
  const a = Array.isArray(byFields) && byFields.find(ok)
  if (a) return a.id

  const byTitle = await get(`${API}/search?${new URLSearchParams({ track_name: title })}`)
  const b = Array.isArray(byTitle) && byTitle.find(ok)
  if (b) return b.id

  return 0
}

const todo = playlist.tracks.filter(([id]) => {
  if (overrides[id]?.lrclib != null) return false
  if (!(id in index)) return true
  return args.has("--retry") && index[id] === 0
})

let done = 0
let found = 0
const save = () => {
  const sorted = Object.fromEntries(Object.entries(index).sort(([a], [b]) => a.localeCompare(b)))
  writeFileSync(INDEX, JSON.stringify(sorted, null, 0) + "\n")
}

async function worker(queue) {
  while (queue.length) {
    const track = queue.shift()
    let id
    try {
      id = await match(track)
    } catch (e) {
      process.stdout.write(`\n  skipped ${track[0]} (${e.message}); rerun to retry\n`)
      continue
    }
    index[track[0]] = id
    done++
    if (id) found++
    if (done % 20 === 0) save()
    process.stdout.write(`\r${done}/${todo.length} checked, ${found} with synced lyrics`)
  }
}

const queue = [...todo]
await Promise.all(Array.from({ length: CONCURRENCY }, () => worker(queue)))
for (const [id, o] of Object.entries(overrides)) if (o.lrclib != null) index[id] = o.lrclib
save()

const total = playlist.tracks.filter(([id]) => index[id]).length
console.log(`\n${total} of ${playlist.tracks.length} tracks have synced lyrics → ${INDEX}`)

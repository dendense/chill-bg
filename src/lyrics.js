/*
 * Synced lyrics from LRCLIB (https://lrclib.net).
 *
 * src/lyrics-index.json maps a video id to an LRCLIB id; it is built by
 * scripts/match-lyrics.mjs. The lyric text itself is fetched when the song
 * plays and is never stored in this repo.
 */
import index from "./lyrics-index.json"
import overrides from "../scripts/lyrics-overrides.json"

const API = "https://lrclib.net/api/get"
const cache = new Map()

/** "[mm:ss.xx] text" rows into [{ t, text }], sorted by time */
export function parseLrc(lrc) {
  const lines = []
  for (const row of lrc.split(/\r?\n/)) {
    const stamps = [...row.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)]
    if (!stamps.length) continue
    const text = row
      .replace(/\[\d+:\d+(?:\.\d+)?\]/g, "")
      .replace(/<\d+:\d+(?:\.\d+)?>/g, "") // word-level timing, if any
      .trim()
    for (const [, m, s] of stamps) lines.push({ t: Number(m) * 60 + Number(s), text })
  }
  return lines.sort((a, b) => a.t - b.t)
}

/**
 * { lines, title, artist } for a video, with LRCLIB's own spelling of the
 * names, or null when there are no lyrics to trust. Throws when LRCLIB could
 * not be reached (offline, rate limited), so the caller can try again.
 */
export async function lyricsFor(videoId) {
  const id = overrides[videoId]?.lrclib ?? index[videoId]
  if (!id) return null
  if (cache.has(id)) return cache.get(id)
  const job = fetch(`${API}/${id}`).then(async (r) => {
    if (r.status === 404) return null
    if (!r.ok) throw new Error(`LRCLIB ${r.status}`)
    const j = await r.json()
    return j?.syncedLyrics ? { lines: parseLrc(j.syncedLyrics), title: j.trackName, artist: j.artistName } : null
  })
  cache.set(id, job)
  job.catch(() => cache.delete(id)) // a failed fetch may try again
  return job
}

/** Seconds to shift this video's lyrics: the override, plus any live nudge. */
export function offsetFor(videoId) {
  let nudge = 0
  try {
    nudge = Number(localStorage.getItem(`chill-bg:offset:${videoId}`)) || 0
  } catch {}
  return (overrides[videoId]?.offset ?? 0) + nudge
}

export function nudge(videoId, by) {
  const next = Math.round((offsetFor(videoId) - (overrides[videoId]?.offset ?? 0) + by) * 100) / 100
  try {
    localStorage.setItem(`chill-bg:offset:${videoId}`, String(next))
  } catch {}
  return next
}

/** Index of the line sung at time t, or -1 before the first line. */
export function lineAt(lines, t) {
  let lo = 0
  let hi = lines.length - 1
  let found = -1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (lines[mid].t <= t) {
      found = mid
      lo = mid + 1
    } else hi = mid - 1
  }
  return found
}

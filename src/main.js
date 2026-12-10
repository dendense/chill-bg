import playlist from "./playlist.json"
import { createPlayer } from "./youtube.js"
import { lineAt, lyricsFor, nudge, offsetFor } from "./lyrics.js"
import { cleanArtist, cleanTitle } from "./names.js"
import { createPlaylistPanel } from "./playlist-panel.js"

const $ = (id) => document.getElementById(id)
const pad = (n) => String(n).padStart(2, "0")

/* ---------- clock ---------- */

const dateFmt = new Intl.DateTimeFormat("ja-JP", { month: "long", day: "numeric", weekday: "short" })
let lastMinute = ""
function tick() {
  const now = new Date()
  const hm = `${pad(now.getHours())}:${pad(now.getMinutes())}`
  if (hm !== lastMinute) {
    $("time").innerHTML = hm.replace(":", '<span class="sep">:</span>')
    $("time").dateTime = hm
    $("date").textContent = dateFmt.format(now)
    lastMinute = hm
  }
  $("secs").textContent = pad(now.getSeconds())
  setTimeout(tick, 1000 - now.getMilliseconds())
}
tick()

/* ---------- lyric view ---------- */

const lyric = $("lyric")
let shown = ""
function show(mode, line, next = "") {
  const key = `${mode}|${line}|${next}`
  if (key === shown) return
  const changed = !shown.startsWith(`${mode}|${line}|`)
  shown = key
  lyric.dataset.mode = mode
  $("line").textContent = line
  $("next").textContent = next
  fit()
  if (changed) {
    lyric.classList.remove("enter")
    void lyric.offsetWidth // restart the animation
    lyric.classList.add("enter")
  }
}

/*
 * Some lyric lines are long (a verse plus its translation). Shrink the lyric
 * until it fits between whatever sits above it and the bottom padding.
 */
const phone = matchMedia("(max-width: 760px)")
function fit() {
  lyric.style.setProperty("--fit", "1")
  const wall = document.querySelector(".wall")
  const padBottom = parseFloat(getComputedStyle(wall).paddingBottom)
  const above = (phone.matches ? document.querySelector(".deck") : document.querySelector(".clock"))
  const room = innerHeight - padBottom - above.getBoundingClientRect().bottom - 32
  const used = () => {
    const a = $("line").getBoundingClientRect()
    const b = $("next").getBoundingClientRect()
    return b.bottom - a.top
  }
  let scale = 1
  while (used() > room && scale > 0.35) {
    scale *= 0.88
    lyric.style.setProperty("--fit", scale.toFixed(3))
  }
}
addEventListener("resize", fit)

/* ---------- playback + sync ---------- */

const LEAD = 0.15 // show a line a hair early; reading lags hearing
let player = null
let track = null
let lines = null
let hint = null

async function onTrack(t) {
  track = { ...t, title: cleanTitle(t.title, t.artist), artist: cleanArtist(t.artist) }
  lines = null
  show("title", track.title, track.artist)
  const mine = track
  let got = null
  for (let attempt = 0; attempt < 5 && track === mine; attempt++) {
    try {
      got = await lyricsFor(t.id)
      break
    } catch {
      await new Promise((res) => setTimeout(res, 2000 * 2 ** attempt)) // 2, 4, 8, 16 s
    }
  }
  if (track !== mine || !got) return
  lines = got.lines
  // LRCLIB spells the names properly; prefer them over the YouTube title
  track.title = got.title || track.title
  track.artist = got.artist || track.artist
}

function sync() {
  if (!player || !track || player.started === false) return
  if (hint && performance.now() < hint.until) return show("title", track.title, hint.text)
  if (!lines) return show("title", track.title, track.artist)

  const t = player.time() + offsetFor(track.id) + LEAD
  const i = lineAt(lines, t)
  const text = i >= 0 ? lines[i].text : ""
  // the next sung line, skipping the blank rows that mark instrumental breaks
  let next = ""
  for (let k = i + 1; k < lines.length; k++) {
    if (lines[k].text) {
      next = lines[k].text
      break
    }
  }
  if (!text) show("title", track.title, i < 0 ? track.artist : next)
  else show("lyric", text, next)
}
setInterval(sync, 100)

show("title", "", "")

// ?v=<videoId> starts with that song (handy for checking a lyric's timing)
const first = new URLSearchParams(location.search).get("v")

const panel = createPlaylistPanel(playlist, {
  onPick: (i) => {
    player?.playTrack(i)
    panel.close()
  },
})

function setPlaying(playing) {
  document.body.classList.toggle("playing", playing)
  $("play").setAttribute("aria-label", playing ? "一時停止" : "再生")
}

createPlayer($("player"), playlist.tracks, {
  first,
  track: (t) => {
    panel.setCurrent(t.index)
    onTrack(t)
  },
  state: setPlaying,
  blocked: () => {
    if (!player?.started) show("prompt", "クリックで再生", "Space 再生・停止　← → 前後の曲")
  },
})
  .then((p) => {
    player = p
  })
  .catch(() => show("prompt", "YouTube に接続できません", "ネットワークを確認してください"))

if (import.meta.env.DEV) {
  window.__chill = {
    get player() { return player },
    get track() { return track },
    get lines() { return lines },
  }
}

// the first click anywhere on the wall starts the music (the buttons handle themselves)
addEventListener("pointerdown", (e) => {
  if (e.target.closest("button, dialog")) return
  if (player && !player.started) player.play()
})

const playPause = () => (player.started ? player.toggle() : player.play())
$("play").addEventListener("click", () => player && playPause())
$("prev").addEventListener("click", () => player?.prev())
$("next").addEventListener("click", () => player?.next())
$("open-list").addEventListener("click", () => panel.open())

addEventListener("keydown", (e) => {
  if (!player || panel.isOpen) return // the sheet has its own keys (typing, Esc)
  if (e.target.closest?.("button") && (e.key === " " || e.key === "Enter")) return
  if (e.key === " ") {
    e.preventDefault()
    playPause()
  } else if (e.key === "ArrowRight") {
    player.next()
  } else if (e.key === "ArrowLeft") {
    player.prev()
  } else if (e.key === "l" || e.key === "L") {
    panel.open()
  } else if ((e.key === "[" || e.key === "]") && track) {
    const by = e.key === "]" ? 0.25 : -0.25
    const value = nudge(track.id, by)
    hint = { text: `歌詞のずれ ${value >= 0 ? "+" : ""}${value.toFixed(2)} 秒`, until: performance.now() + 1400 }
  }
})

/* ---------- wallpaper niceties ---------- */

let idleTimer
const wake = () => {
  document.body.classList.remove("idle")
  clearTimeout(idleTimer)
  idleTimer = setTimeout(() => document.body.classList.add("idle"), 2500)
}
addEventListener("pointermove", wake)
wake()

addEventListener("dblclick", (e) => {
  if (e.target.closest("button, dialog")) return
  if (document.fullscreenElement) document.exitFullscreen()
  else document.documentElement.requestFullscreen?.()
})

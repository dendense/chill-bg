import * as React from "react"

import { useMusicPlayer } from "@/components/ui/music-player"
import { lineAt, lyricsFor, offsetFor } from "./lyrics.js"

type Line = { t: number; text: string }
type Found = { lines: Line[]; title?: string; artist?: string }

const LEAD = 0.15 // show a line a hair early; reading lags hearing

/* the synced lyric for a video, retried when LRCLIB is busy or offline */
export function useLyrics(videoId?: string) {
  const [found, setFound] = React.useState<{ id?: string; data: Found | null }>({ data: null })
  React.useEffect(() => {
    if (!videoId) return
    let alive = true
    ;(async () => {
      for (let attempt = 0; attempt < 5 && alive; attempt++) {
        try {
          const data = (await lyricsFor(videoId)) as Found | null
          if (alive) setFound({ id: videoId, data })
          return
        } catch {
          await new Promise((r) => setTimeout(r, 2000 * 2 ** attempt)) // 2, 4, 8, 16 s
        }
      }
    })()
    return () => {
      alive = false
    }
  }, [videoId])
  return found.id === videoId ? found.data : null
}

/*
 * The big line. While a song is sung it shows the current line and the next;
 * before the first line, in instrumental breaks and for songs without lyrics it
 * shows the title and artist. `prompt` replaces both (click to play, errors),
 * `hint` replaces the small line for a moment (the offset nudge).
 */
export function Lyric({ prompt, hint }: { prompt?: [string, string] | null; hint?: string | null }) {
  const p = useMusicPlayer()
  const lyrics = useLyrics(p.track?.id)
  const box = React.useRef<HTMLElement>(null)

  const title = lyrics?.title || p.track?.title || ""
  const artist = lyrics?.artist || p.track?.artist || ""

  let mode: "prompt" | "title" | "lyric" = "title"
  let line = title
  let next = artist
  if (prompt) {
    mode = "prompt"
    ;[line, next] = prompt
  } else if (lyrics && p.track?.id) {
    const lines = lyrics.lines
    const i = lineAt(lines, p.time + offsetFor(p.track.id) + LEAD)
    const text = i >= 0 ? lines[i].text : ""
    // the next sung line, skipping the blank rows that mark instrumental breaks
    const upcoming = lines.slice(i + 1).find((l) => l.text)?.text ?? ""
    if (text) {
      mode = "lyric"
      line = text
      next = upcoming
    } else if (i >= 0) next = upcoming
  }
  if (hint && !prompt) next = hint

  /* shrink long lines until they fit between whatever sits above and the bottom padding */
  React.useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const fit = () => {
      el.style.setProperty("--fit", "1")
      const wall = el.parentElement!
      const phone = matchMedia("(max-width: 760px)").matches
      const above = wall.querySelector(phone ? ".deck" : ".clock")!
      const room = innerHeight - parseFloat(getComputedStyle(wall).paddingBottom) - above.getBoundingClientRect().bottom - 32
      const [a, b] = [el.firstElementChild!, el.lastElementChild!]
      const used = () => b.getBoundingClientRect().bottom - a.getBoundingClientRect().top
      let scale = 1
      while (used() > room && scale > 0.35) {
        scale *= 0.88
        el.style.setProperty("--fit", scale.toFixed(3))
      }
    }
    fit()
    addEventListener("resize", fit)
    return () => removeEventListener("resize", fit)
  }, [line, next])

  return (
    <section ref={box} className="lyric" data-mode={mode} aria-live="polite">
      <p key={`l:${line}`} className="line enter">
        {line}
      </p>
      <p key={`n:${line}:${next}`} className="next enter">
        {next}
      </p>
    </section>
  )
}

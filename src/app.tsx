import * as React from "react"
import { ImageIcon, ImageOffIcon, ListMusicIcon, MoonIcon, SlidersHorizontalIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { MusicPlayer, useMusicPlayer } from "@/components/ui/music-player"
import { YouTubePlayerProvider } from "@/player/youtube-player"
import { estimateBeat } from "./beat"
import { Clock } from "./clock"
import { LayoutEditor, useLayout } from "./layout-editor"
import { Lyric, useLyrics } from "./lyric"
import { nudge, offsetFor } from "./lyrics.js"
import { PLAYLIST } from "./playlist"
import { PlaylistPanel } from "./playlist-panel"
import { VideoPanel } from "./video-panel"

// ?v=<videoId> starts with that song (handy for checking a lyric's timing)
const firstId = new URLSearchParams(location.search).get("v")
const first = firstId ? PLAYLIST.tracks.findIndex((t) => t.id === firstId) : -1

// three.js is most of the weight; load it after the clock and lyric are up
const GlyphMatrix = React.lazy(() => import("./glyph-matrix").then((m) => ({ default: m.GlyphMatrix })))

/* if the field fails anyway, drop it and keep the wall */
class Quiet extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

const THEME_KEY = "chill-bg:theme"

/* light or dark: the saved choice, else the system's */
function useTheme() {
  const [dark, setDark] = React.useState(() => {
    const saved = localStorage.getItem(THEME_KEY)
    return saved ? saved === "dark" : matchMedia("(prefers-color-scheme: dark)").matches
  })
  React.useLayoutEffect(() => {
    document.documentElement.classList.toggle("dark", dark)
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#0F0F0E" : "#EEEBE3")
  }, [dark])
  const set = React.useCallback((next: boolean) => {
    localStorage.setItem(THEME_KEY, next ? "dark" : "light")
    setDark(next)
  }, [])
  return [dark, set] as const
}

/* the beat grid of the song playing, fitted to its lyric timestamps */
function useBeat(videoId?: string) {
  const lyrics = useLyrics(videoId)
  return React.useMemo(() => {
    if (!videoId || !lyrics) return null
    // lyric times run ahead of the song by the offset; take them back to song time
    const offset = offsetFor(videoId)
    return estimateBeat(lyrics.lines.filter((l) => l.text.trim()).map((l) => l.t - offset))
  }, [videoId, lyrics])
}

/* a background picked from disk: kept as an object URL in memory only, so it
   never leaves the machine and is gone after a reload */
function useBackdrop() {
  const [url, setUrl] = React.useState<string | null>(null)
  const set = React.useCallback((file: File | null) => {
    setUrl((old) => {
      if (old) URL.revokeObjectURL(old)
      return file ? URL.createObjectURL(file) : null
    })
  }, [])
  return [url, set] as const
}

export function App() {
  return (
    <YouTubePlayerProvider tracks={PLAYLIST.tracks} first={first}>
      <Wall />
    </YouTubePlayerProvider>
  )
}

function Wall() {
  const p = useMusicPlayer()
  const [listOpen, setListOpen] = React.useState(false)
  const listButton = React.useRef<HTMLButtonElement>(null)
  const [started, setStarted] = React.useState(false)
  const [blocked, setBlocked] = React.useState(false)
  const [hint, setHint] = React.useState<string | null>(null)
  const [dark, setDark] = useTheme()
  const darkRef = React.useRef(dark)
  darkRef.current = dark
  const grid = useBeat(p.track?.id)
  const [backdrop, setBackdrop] = useBackdrop()
  const fileInput = React.useRef<HTMLInputElement>(null)
  const { layout, setLayout, reset } = useLayout()
  const [editing, setEditing] = React.useState(false)
  const editButton = React.useRef<HTMLButtonElement>(null)
  const closeEditor = React.useCallback(() => setEditing(false), [])
  const editingRef = React.useRef(editing)
  editingRef.current = editing

  const latest = React.useRef(p)
  latest.current = p
  if (import.meta.env.DEV) (window as unknown as { __chill: typeof p }).__chill = p

  if (p.playing && !started) setStarted(true)

  /* try to start on our own; browsers block sound before a gesture, so ask if it didn't */
  React.useEffect(() => {
    latest.current.play()
    const id = window.setTimeout(() => setBlocked(true), 2500)
    return () => window.clearTimeout(id)
  }, [])

  React.useEffect(() => {
    document.body.classList.toggle("playing", p.playing)
  }, [p.playing])

  /* keys */
  React.useEffect(() => {
    let hintTimer = 0
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      if (target.closest("input, textarea, [role='dialog']")) return
      if (target.closest("button, [role='slider']") && (e.key === " " || e.key === "Enter" || e.key.startsWith("Arrow"))) return
      const now = latest.current
      if (e.key === " ") {
        e.preventDefault()
        now.toggle()
      } else if (e.key === "ArrowRight") now.next()
      else if (e.key === "ArrowLeft") now.prev()
      else if (e.key === "l" || e.key === "L") setListOpen(true)
      else if (e.key === "d" || e.key === "D") setDark(!darkRef.current)
      else if (e.key === "e" || e.key === "E") setEditing((o) => !o)
      else if ((e.key === "[" || e.key === "]") && now.track?.id) {
        const value = nudge(now.track.id, e.key === "]" ? 0.25 : -0.25)
        setHint(`歌詞のずれ ${value >= 0 ? "+" : ""}${value.toFixed(2)} 秒`)
        window.clearTimeout(hintTimer)
        hintTimer = window.setTimeout(() => setHint(null), 1400)
      }
    }
    addEventListener("keydown", onKey)
    return () => removeEventListener("keydown", onKey)
  }, [setDark])

  /* the cursor hides when it rests; the controls fade with it while music plays */
  React.useEffect(() => {
    let id = 0
    const wake = () => {
      document.body.classList.remove("idle")
      window.clearTimeout(id)
      id = window.setTimeout(() => document.body.classList.add("idle"), 2500)
    }
    wake()
    addEventListener("pointermove", wake)
    addEventListener("keydown", wake)
    return () => {
      removeEventListener("pointermove", wake)
      removeEventListener("keydown", wake)
    }
  }, [])

  const prompt: [string, string] | null =
    !started && blocked ? ["クリックで再生", "Space 再生・停止　← → 前後の曲　L プレイリスト　D ダーク　E レイアウト"] : null

  return (
    <>
      {backdrop && <div key={backdrop} className="backdrop" style={{ backgroundImage: `url("${backdrop}")` }} />}
      <Quiet>
        <React.Suspense fallback={null}>
          <GlyphMatrix time={p.time} playing={p.playing} grid={grid} dark={dark} />
        </React.Suspense>
      </Quiet>
      <main
        className="wall"
        onPointerDown={(e) => {
          // the first click on the wall starts the music; controls handle themselves
          if (editingRef.current) return
          if (!started && !(e.target as Element).closest("button, [role='slider'], [data-slot='music-player']")) p.play()
        }}
        onDoubleClick={(e) => {
          if (editingRef.current) return
          if ((e.target as Element).closest("button, [data-slot='music-player'], [role='dialog']")) return
          if (document.fullscreenElement) document.exitFullscreen()
          else document.documentElement.requestFullscreen?.()
        }}
      >
        <Clock />
        <Lyric prompt={prompt} hint={hint} />
        <div className="deck">
          <div className="deck-controls flex items-center justify-between gap-3">
            <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground" title="ダークモード (D)">
              <MoonIcon aria-hidden className="size-3.5" />
              <span className="sr-only">ダークモード</span>
              <Switch tone="ink" checked={dark} onCheckedChange={setDark} />
            </label>
            <div className="ml-auto flex items-center gap-1.5">
              <input
                ref={fileInput}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) setBackdrop(file)
                  e.target.value = ""
                }}
              />
              {backdrop && (
                <Button variant="ghost" size="icon-sm" aria-label="背景を外す" title="背景を外す" onClick={() => setBackdrop(null)}>
                  <ImageOffIcon />
                </Button>
              )}
              <Button variant="ghost" size="icon-sm" aria-label="背景の画像を選ぶ" title="背景の画像を選ぶ" onClick={() => fileInput.current?.click()}>
                <ImageIcon />
              </Button>
              <Button
                ref={editButton}
                variant={editing ? "ink" : "ghost"}
                size="icon-sm"
                aria-label="レイアウトを編集"
                title="レイアウトを編集 (E)"
                aria-expanded={editing}
                aria-controls="layout-editor"
                onClick={() => setEditing((o) => !o)}
              >
                <SlidersHorizontalIcon />
              </Button>
            </div>
            <Button
              ref={listButton}
              variant="outline"
              size="sm"
              aria-expanded={listOpen}
              aria-controls="playlist-panel"
              title="プレイリスト (L)"
              onClick={() => setListOpen((o) => !o)}
            >
              <ListMusicIcon />
              プレイリスト
            </Button>
          </div>
          <VideoPanel />
          <MusicPlayer variant="mini" className="deck-controls" />
        </div>
      </main>
      <LayoutEditor open={editing} onClose={closeEditor} layout={layout} setLayout={setLayout} reset={reset} returnFocus={editButton} />
      <PlaylistPanel open={listOpen} onClose={() => setListOpen(false)} title={PLAYLIST.title} returnFocus={listButton} />
    </>
  )
}

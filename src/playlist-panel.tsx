import * as React from "react"
import { SearchIcon, XIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input, InputGroup } from "@/components/ui/input"
import { MusicPlayerContext, MusicPlaylist, useMusicPlayer, type Track } from "@/components/ui/music-player"
import { hasLyrics } from "./playlist"

const fold = (s: string) => s.normalize("NFKC").toLowerCase()

/*
 * The player state changes with the playhead several times a second; the list
 * only needs to know which song is current and whether it plays. Re-rendering
 * 1000+ rows on every tick costs ~100 ms each time, so the rows get a context
 * that changes only when those do, behind a memo.
 */
const Rows = React.memo(function Rows({ filter }: { filter?: (t: Track, i: number) => boolean }) {
  return <MusicPlaylist filter={filter} />
})
function useSlowPlayer() {
  const p = useMusicPlayer()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return React.useMemo(() => p, [p.tracks, p.index, p.playing, p.loading, p.error, p.duration])
}

/*
 * The playlist, out of sight until asked for: Dens-UI's MusicPlaylist in a
 * card with a search box. Non-modal, so the clock and the music keep going;
 * Escape or a click outside closes it.
 */
export function PlaylistPanel({
  open,
  onClose,
  title,
  returnFocus,
}: {
  open: boolean
  onClose: () => void
  title: string
  returnFocus: React.RefObject<HTMLButtonElement | null>
}) {
  const p = useSlowPlayer()
  const panel = React.useRef<HTMLElement>(null)
  const list = React.useRef<HTMLDivElement>(null)
  const [query, setQuery] = React.useState("")
  const [onlyLyrics, setOnlyLyrics] = React.useState(false)
  const q = fold(query.trim())
  const haystack = React.useMemo(() => p.tracks.map((t) => fold(`${t.title} ${t.artist}`)), [p.tracks])
  const withLyrics = React.useMemo(() => p.tracks.map((t) => hasLyrics(t.id)), [p.tracks])
  const lyricCount = React.useMemo(() => withLyrics.filter(Boolean).length, [withLyrics])
  const keep = React.useCallback(
    (i: number) => (!q || haystack[i].includes(q)) && (!onlyLyrics || withLyrics[i]),
    [q, onlyLyrics, haystack, withLyrics]
  )
  const filter = React.useMemo(() => (q || onlyLyrics ? (_: Track, i: number) => keep(i) : undefined), [q, onlyLyrics, keep])
  const matches = React.useMemo(
    () => (filter ? p.tracks.reduce((n, _, i) => n + (keep(i) ? 1 : 0), 0) : p.tracks.length),
    [filter, keep, p.tracks]
  )

  // The parent re-renders with the playhead (several times a second) and hands
  // a new onClose each time. Keep it in a ref so the effect below runs only
  // when the panel opens or closes; otherwise it would scroll back to the
  // playing row on every tick and the list could not be scrolled.
  const onCloseRef = React.useRef(onClose)
  onCloseRef.current = onClose
  const close = React.useCallback(() => {
    onCloseRef.current()
    returnFocus.current?.focus()
  }, [returnFocus])

  React.useEffect(() => {
    if (!open) return
    // land on the playing row, once per opening
    list.current?.querySelector("[aria-current='true']")?.scrollIntoView({ block: "center" })
    panel.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close()
    }
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node
      if (panel.current?.contains(t) || returnFocus.current?.contains(t)) return
      if ((t as Element).closest?.("[data-slot='music-player'], [aria-label='Video']")) return
      onCloseRef.current()
    }
    document.addEventListener("keydown", onKey)
    document.addEventListener("pointerdown", onDown)
    return () => {
      document.removeEventListener("keydown", onKey)
      document.removeEventListener("pointerdown", onDown)
    }
  }, [open, close, returnFocus])

  return (
    <section
      ref={panel}
      id="playlist-panel"
      role="dialog"
      aria-modal="false"
      aria-labelledby="playlist-title"
      tabIndex={-1}
      aria-hidden={!open}
      inert={!open}
      className={cn(
        "fixed z-30 flex flex-col overflow-hidden rounded-[22px] bg-card text-card-foreground shadow-raised outline-none transition-[opacity,translate,visibility] duration-300 ease-out",
        "inset-x-3 top-3 bottom-3",
        "sm:inset-x-auto sm:right-6 sm:top-6 sm:bottom-6 sm:w-[420px]",
        open ? "visible translate-x-0 opacity-100" : "invisible translate-x-3 opacity-0"
      )}
    >
      <header className="flex items-start gap-3 border-b border-border px-5 pb-4 pt-5">
        <div className="min-w-0 flex-1">
          <h2 id="playlist-title" className="truncate text-[17px] font-bold tracking-[-0.01em]">
            {title}
          </h2>
          <p className="mt-1 text-[13px] text-muted-foreground tabular-nums">
            {p.tracks.length} 曲 · 歌詞あり {lyricCount} 曲
          </p>
        </div>
        <Button variant="ghost" size="icon-sm" aria-label="閉じる" title="閉じる (Esc)" onClick={close} className="-mr-1.5">
          <XIcon />
        </Button>
      </header>
      <div className="flex items-center gap-2 border-b border-border px-3 py-2.5">
        <InputGroup start={<SearchIcon />} className="min-w-0 flex-1">
          <Input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              list.current?.scrollTo({ top: 0 })
            }}
            placeholder="曲名・アーティストで検索"
            aria-label="プレイリストを検索"
            aria-controls="playlist-rows"
            className="h-9 rounded-full"
          />
        </InputGroup>
        <Button
          variant={onlyLyrics ? "ink" : "outline"}
          size="sm"
          aria-pressed={onlyLyrics}
          onClick={() => {
            setOnlyLyrics((v) => !v)
            list.current?.scrollTo({ top: 0 })
          }}
        >
          歌詞あり
        </Button>
        <p aria-live="polite" className="sr-only">
          {q || onlyLyrics ? `${matches} 曲` : ""}
        </p>
      </div>
      <div
        ref={list}
        id="playlist-rows"
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-2 [scrollbar-color:var(--input)_transparent] [scrollbar-width:thin]"
      >
        <MusicPlayerContext.Provider value={p}>
          <Rows filter={filter} />
        </MusicPlayerContext.Provider>
        {matches === 0 && (
          <p className="px-3 py-8 text-center text-[13.5px] text-muted-foreground">
            「{query.trim()}」に一致する曲はありません。アーティスト名を元の表記で検索してみてください。
          </p>
        )}
      </div>
    </section>
  )
}

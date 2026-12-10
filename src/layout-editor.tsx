import * as React from "react"
import { RotateCcwIcon, XIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { cn } from "@/lib/utils"

/*
 * Size and place the clock and the date.
 *
 * Each piece keeps its spot in the grid and is moved with `translate`, in
 * viewport units, so a layout made on one window size still lands in the same
 * place on another. Sizes multiply the stock type sizes. The layout is saved
 * in localStorage: a wallpaper should come back the way it was left.
 */

type Piece = { x: number; y: number; s: number }
export type Layout = { clock: Piece; date: Piece }
type Key = keyof Layout

const KEY = "chill-bg:layout"
const STOCK: Layout = { clock: { x: 0, y: 0, s: 1 }, date: { x: 0, y: 0, s: 1 } }
const SELECTOR: Record<Key, string> = { clock: ".time", date: ".side" }

function load(): Layout {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null")
    if (saved?.clock && saved?.date) return { clock: { ...STOCK.clock, ...saved.clock }, date: { ...STOCK.date, ...saved.date } }
  } catch {
    /* a broken entry falls back to the stock layout */
  }
  return STOCK
}

export function useLayout() {
  const [layout, setLayout] = React.useState(load)
  React.useLayoutEffect(() => {
    const root = document.documentElement.style
    for (const k of ["clock", "date"] as Key[]) {
      root.setProperty(`--${k}-x`, String(layout[k].x))
      root.setProperty(`--${k}-y`, String(layout[k].y))
      root.setProperty(`--${k}-s`, String(layout[k].s))
    }
    localStorage.setItem(KEY, JSON.stringify(layout))
    // the lyric sizes itself against the clock; let it measure again
    dispatchEvent(new Event("resize"))
  }, [layout])
  const reset = React.useCallback(() => setLayout(STOCK), [])
  return { layout, setLayout, reset }
}

/* while editing, the clock and the date follow the pointer */
function useDrag(editing: boolean, setLayout: React.Dispatch<React.SetStateAction<Layout>>) {
  React.useEffect(() => {
    if (!editing) return
    const onDown = (e: PointerEvent) => {
      const target = e.target as Element
      const key = (Object.keys(SELECTOR) as Key[]).find((k) => target.closest(SELECTOR[k]))
      if (!key || e.button !== 0) return
      e.preventDefault()
      const el = target.closest(SELECTOR[key]) as HTMLElement
      el.setPointerCapture(e.pointerId)
      el.dataset.dragging = ""
      let last = { x: e.clientX, y: e.clientY }
      const onMove = (m: PointerEvent) => {
        const dx = ((m.clientX - last.x) / innerWidth) * 100
        const dy = ((m.clientY - last.y) / innerHeight) * 100
        last = { x: m.clientX, y: m.clientY }
        setLayout((l) => ({ ...l, [key]: { ...l[key], x: l[key].x + dx, y: l[key].y + dy } }))
      }
      const onUp = () => {
        delete el.dataset.dragging
        el.removeEventListener("pointermove", onMove)
        el.removeEventListener("pointerup", onUp)
        el.removeEventListener("pointercancel", onUp)
      }
      el.addEventListener("pointermove", onMove)
      el.addEventListener("pointerup", onUp)
      el.addEventListener("pointercancel", onUp)
    }
    document.addEventListener("pointerdown", onDown, true)
    return () => document.removeEventListener("pointerdown", onDown, true)
  }, [editing, setLayout])
}

const pct = (v: number) => `${Math.round(v * 100)}%`

function SizeRow({ id, label, value, min, max, onChange }: { id: string; label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <div className="grid gap-2.5">
      <div className="flex items-baseline justify-between">
        <span id={id} className="text-[13px] font-bold">
          {label}
        </span>
        <span className="text-[12px] tabular-nums text-muted-foreground">{pct(value)}</span>
      </div>
      <Slider
        size="sm"
        tone="ink"
        min={min}
        max={max}
        step={0.01}
        value={[value]}
        onValueChange={([v]) => onChange(v)}
        aria-labelledby={id}
        aria-valuetext={pct(value)}
      />
    </div>
  )
}

export function LayoutEditor({
  open,
  onClose,
  layout,
  setLayout,
  reset,
  returnFocus,
}: {
  open: boolean
  onClose: () => void
  layout: Layout
  setLayout: React.Dispatch<React.SetStateAction<Layout>>
  reset: () => void
  returnFocus: React.RefObject<HTMLButtonElement | null>
}) {
  const panel = React.useRef<HTMLElement>(null)
  useDrag(open, setLayout)

  React.useEffect(() => {
    document.body.classList.toggle("editing", open)
    if (!open) return
    panel.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return
      onClose()
      returnFocus.current?.focus()
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [open, onClose, returnFocus])

  const size = (key: Key) => (s: number) => setLayout((l) => ({ ...l, [key]: { ...l[key], s } }))
  const moved = layout.clock.x || layout.clock.y || layout.date.x || layout.date.y || layout.clock.s !== 1 || layout.date.s !== 1

  return (
    <section
      ref={panel}
      id="layout-editor"
      role="dialog"
      aria-modal="false"
      aria-labelledby="layout-title"
      tabIndex={-1}
      aria-hidden={!open}
      inert={!open}
      className={cn(
        "auto-hide fixed z-30 grid gap-5 rounded-[22px] bg-card p-5 text-card-foreground shadow-raised outline-none transition-[opacity,translate,visibility] duration-300 ease-out",
        "inset-x-3 bottom-3 sm:inset-x-auto sm:bottom-auto sm:right-6 sm:top-6 sm:w-[300px]",
        open ? "visible translate-y-0 opacity-100" : "invisible -translate-y-2 opacity-0"
      )}
    >
      <header className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 id="layout-title" className="text-[17px] font-bold tracking-[-0.01em]">
            レイアウト
          </h2>
          <p className="mt-1 text-[13px] text-muted-foreground">時計と日付はドラッグで移動できます</p>
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="閉じる"
          title="閉じる (Esc)"
          className="-mr-1.5 -mt-1"
          onClick={() => {
            onClose()
            returnFocus.current?.focus()
          }}
        >
          <XIcon />
        </Button>
      </header>
      <SizeRow id="size-clock" label="時計の大きさ" value={layout.clock.s} min={0.4} max={1.4} onChange={size("clock")} />
      <SizeRow id="size-date" label="日付の大きさ" value={layout.date.s} min={0.6} max={2.5} onChange={size("date")} />
      <Button variant="outline" size="sm" className="justify-self-start" disabled={!moved} onClick={reset}>
        <RotateCcwIcon />
        元に戻す
      </Button>
    </section>
  )
}

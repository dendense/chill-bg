import * as React from "react"

const pad = (n: number) => String(n).padStart(2, "0")
const dateFmt = new Intl.DateTimeFormat("ja-JP", { month: "long", day: "numeric", weekday: "short" })

/* ticks on the second boundary, so the seconds never drift against the system clock */
function useNow() {
  const [now, setNow] = React.useState(() => new Date())
  React.useEffect(() => {
    let id = 0
    const tick = () => {
      const d = new Date()
      setNow(d)
      id = window.setTimeout(tick, 1000 - d.getMilliseconds())
    }
    id = window.setTimeout(tick, 1000 - new Date().getMilliseconds())
    return () => window.clearTimeout(id)
  }, [])
  return now
}

export function Clock() {
  const now = useNow()
  const hh = pad(now.getHours())
  const mm = pad(now.getMinutes())
  return (
    <div className="clock">
      <time className="time" dateTime={`${hh}:${mm}`}>
        {hh}
        <span className="sep">:</span>
        {mm}
      </time>
      <div className="side">
        <span className="secs" aria-hidden>
          {pad(now.getSeconds())}
        </span>
        <span className="date">{dateFmt.format(now)}</span>
      </div>
    </div>
  )
}

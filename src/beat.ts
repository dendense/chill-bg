/*
 * A beat grid for the song that is playing.
 *
 * The YouTube player is a cross-origin iframe, so the page cannot hear the
 * audio and cannot detect beats from it. What it does have is the LRCLIB
 * timestamps: sung lines tend to start on a beat. Fitting a regular grid to
 * those onsets gives the tempo and where the beats fall, closely enough for a
 * background to breathe in time.
 *
 * Songs without lyrics get no grid; the background then breathes slowly.
 */

export type BeatGrid = { period: number; offset: number; confidence: number }

const MIN_BPM = 66
const MAX_BPM = 150
// most of this playlist sits around here; used to break ties between a tempo
// and its double or half, which fit the same onsets almost equally well
const PRIOR_BPM = 96

export function estimateBeat(onsets: number[]): BeatGrid | null {
  const t = onsets.filter((x, i) => x > 0 && (i === 0 || x - onsets[i - 1] > 0.15))
  if (t.length < 8) return null

  let best: BeatGrid | null = null
  let bestScore = 0
  for (let bpm = MIN_BPM; bpm <= MAX_BPM; bpm += 0.25) {
    const period = 60 / bpm
    let re = 0
    let im = 0
    for (const x of t) {
      const a = (2 * Math.PI * x) / period
      re += Math.cos(a)
      im += Math.sin(a)
    }
    // how tightly the onsets line up on this grid, 0..1
    const fit = Math.hypot(re, im) / t.length
    const prior = Math.exp(-0.5 * (Math.log2(bpm / PRIOR_BPM) / 0.5) ** 2)
    const score = fit * (0.6 + 0.4 * prior)
    if (score > bestScore) {
      bestScore = score
      // the angle of the sum is where the beats fall inside each period
      const phase = Math.atan2(im, re) / (2 * Math.PI)
      best = { period, offset: (((phase * period) % period) + period) % period, confidence: fit }
    }
  }
  // below this the onsets are scattered: no believable grid
  // (random onsets still reach ~0.3 somewhere across this many candidates)
  return best && best.confidence > 0.35 ? best : null
}

/**
 * The breath at time t: 1 on the beat, easing down until the next one.
 * Without a grid, a slow six-second breath.
 */
export function breathAt(t: number, grid: BeatGrid | null) {
  if (!grid) return 0.5 - 0.5 * Math.cos((2 * Math.PI * t) / 6)
  const phase = ((((t - grid.offset) / grid.period) % 1) + 1) % 1
  // a quick swell into the beat, a long exhale after it
  return phase < 0.08 ? phase / 0.08 : Math.pow(1 - (phase - 0.08) / 0.92, 2.2)
}

/*
 * A small YouTube IFrame engine.
 *
 * The page shuffles its own copy of the playlist (the IFrame API only loads the
 * first 200 videos of a list). Videos that refuse to embed are skipped.
 * YouTube's terms want the player visible and at least 200 × 200 px, so the
 * iframe lives in .video and never hides.
 */

const STATE = { UNSTARTED: -1, ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 }
const UNEMBEDDABLE = new Set([2, 5, 100, 101, 150])

let api = null
function loadApi() {
  if (api) return api
  api = new Promise((resolve, reject) => {
    if (window.YT?.Player) return resolve(window.YT)
    const prev = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => {
      prev?.()
      resolve(window.YT)
    }
    const s = document.createElement("script")
    s.src = "https://www.youtube.com/iframe_api"
    s.async = true
    s.onerror = () => {
      api = null
      reject(new Error("YouTube IFrame API failed to load"))
    }
    document.head.appendChild(s)
  })
  return api
}

function shuffled(n) {
  const a = Array.from({ length: n }, (_, i) => i)
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/**
 * @param {HTMLElement} el     the element the iframe replaces
 * @param {Array} tracks       [videoId, title, artist, seconds] rows
 * @param {object} on          { first: videoId?, track(t), state(playing), blocked() }
 */
export async function createPlayer(el, tracks, on = {}) {
  let order = shuffled(tracks.length)
  const want = on.first ? tracks.findIndex(([id]) => id === on.first) : -1
  if (want >= 0) {
    const k = order.indexOf(want)
    ;[order[0], order[k]] = [order[k], order[0]]
  }
  let pos = 0
  let playing = false
  let started = false

  const current = () => {
    const [id, title, artist, duration] = tracks[order[pos]]
    return { index: order[pos], id, title, artist, duration }
  }

  const YT = await loadApi()

  const player = await new Promise((resolve) => {
    const p = new YT.Player(el, {
      videoId: current().id,
      width: "100%",
      height: "100%",
      playerVars: {
        playsinline: 1,
        rel: 0,
        iv_load_policy: 3,
        cc_load_policy: 0,
        origin: window.location.origin,
      },
      events: {
        onReady: () => resolve(p),
        onStateChange: ({ data }) => {
          if (data === STATE.PLAYING) started = true
          const now = data === STATE.PLAYING || data === STATE.BUFFERING
          if (now !== playing) {
            playing = now
            on.state?.(playing)
          }
          if (data === STATE.ENDED) next()
        },
        onError: ({ data }) => {
          if (UNEMBEDDABLE.has(data)) setTimeout(next, 1200)
        },
      },
    })
  })

  function load() {
    player.loadVideoById(current().id)
    on.track?.(current())
  }

  function next() {
    pos++
    if (pos >= order.length) {
      order = shuffled(tracks.length)
      pos = 0
    }
    load()
  }

  /* back a song, or to the start of this one when it has been playing a while */
  function prev() {
    if (player.getCurrentTime() > 3 || pos === 0) {
      player.seekTo(0, true)
      player.playVideo()
      return
    }
    pos--
    load()
  }

  /* a song picked from the list plays now; the shuffle carries on after it */
  function playTrack(index) {
    const k = order.indexOf(index)
    if (k === pos) return player.playVideo()
    order.splice(k, 1)
    if (k < pos) pos--
    order.splice(pos + 1, 0, index)
    next()
  }

  on.track?.(current())

  // Browsers block sound before a gesture; try anyway and ask if it did not start.
  player.playVideo()
  setTimeout(() => {
    if (!started) on.blocked?.()
  }, 1800)

  return {
    current,
    next,
    prev,
    playTrack,
    play: () => player.playVideo(),
    seek: (s) => player.seekTo(s, true),
    toggle: () => (playing ? player.pauseVideo() : player.playVideo()),
    get playing() {
      return playing
    },
    get started() {
      return started
    },
    time: () => player.getCurrentTime?.() ?? 0,
  }
}

/*
 * The playlist sheet: every song, a search box, the one playing marked.
 * Picking a song plays it now; the shuffle carries on after it.
 */
import index from "./lyrics-index.json"
import overrides from "../scripts/lyrics-overrides.json"
import { cleanArtist, cleanTitle } from "./names.js"

const fold = (s) => s.normalize("NFKC").toLowerCase()

export function createPlaylistPanel({ title, tracks }, { onPick }) {
  const sheet = document.getElementById("sheet")
  const list = document.getElementById("tracks")
  const search = document.getElementById("search")
  const empty = document.getElementById("empty")
  let current = -1

  document.getElementById("sheet-title").textContent = title || "プレイリスト"
  document.getElementById("sheet-count").textContent = `${tracks.length} 曲`

  const rows = tracks.map(([id, rawTitle, rawArtist], i) => {
    const t = cleanTitle(rawTitle, rawArtist)
    const a = cleanArtist(rawArtist)
    const hasLyrics = Boolean(overrides[id]?.lrclib ?? index[id])

    const li = document.createElement("li")
    const b = document.createElement("button")
    b.type = "button"
    b.className = "track"
    b.dataset.index = String(i)
    b.innerHTML = `<span class="n">${String(i + 1).padStart(3, "0")}</span><span class="names"><span class="t"></span><span class="a"></span></span>`
    b.querySelector(".t").textContent = t
    b.querySelector(".a").textContent = a
    if (hasLyrics) {
      const tag = document.createElement("span")
      tag.className = "tag"
      tag.textContent = "歌詞"
      tag.title = "歌詞あり"
      b.append(tag)
    }
    li.append(b)
    return { li, b, key: fold(`${t} ${a} ${rawTitle} ${rawArtist}`) }
  })
  list.append(...rows.map((r) => r.li))

  list.addEventListener("click", (e) => {
    const b = e.target.closest(".track")
    if (!b) return
    onPick(Number(b.dataset.index))
  })

  search.addEventListener("input", () => {
    const q = fold(search.value.trim())
    let shown = 0
    for (const r of rows) {
      const hit = !q || r.key.includes(q)
      r.li.hidden = !hit
      if (hit) shown++
    }
    empty.hidden = shown > 0
  })

  // a click on the dim area outside the sheet closes it
  sheet.addEventListener("click", (e) => {
    if (e.target === sheet) {
      const r = sheet.getBoundingClientRect()
      const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom
      if (!inside) sheet.close()
    }
  })
  document.getElementById("close-list").addEventListener("click", () => sheet.close())

  function setCurrent(i) {
    rows[current]?.b.removeAttribute("aria-current")
    current = i
    rows[i]?.b.setAttribute("aria-current", "true")
  }

  function open() {
    if (sheet.open) return
    sheet.showModal()
    rows[current]?.b.scrollIntoView({ block: "center" })
    // keep focus off the search box so the keyboard doesn't pop up on phones
    rows[current]?.b.focus({ preventScroll: true })
  }

  return {
    open,
    close: () => sheet.close(),
    toggle: () => (sheet.open ? sheet.close() : open()),
    get isOpen() {
      return sheet.open
    },
    setCurrent,
  }
}

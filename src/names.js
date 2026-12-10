/*
 * Tidy the title and artist that come off a YouTube playlist page.
 * Shared by scripts/match-lyrics.mjs (to search LRCLIB) and the page
 * (for the title card of songs without lyrics).
 */

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

export function cleanTitle(title, artist = "") {
  const t = title
    .replace(/\s*[/／|｜]\s*THE FIRST TAKE.*$/i, "")
    .replace(/\s*[[(（【][^\])）】]*[\])）】]/g, "")
    .replace(/\s*(feat\.?|ft\.?)\s.*$/i, "")
    .replace(artist ? new RegExp(`^${escape(artist)}\\s*`, "i") : /^$/, "")
    .replace(/["“”'‘’｢｣「」『』]/g, "")
    .replace(/\s*(official( music)?( video)?|music video|mv|lyric video|lyrics?)\s*$/i, "")
    .replace(/^_+/, "")
    .trim()
  return t || title.trim()
}

export function cleanArtist(artist) {
  const a = artist
    .replace(/\s*[：:|｜].*$/, "")
    .replace(/^youtube\s*/i, "")
    .replace(/\s*(オフィシャル|公式)(チャンネル|チャネル)?$/, "")
    .replace(/\s*(official youtube|official|music|ch|channel)$/i, "")
    .replace(/\s+-\s+.*$/, "")
    .replace(/\s*\/\s*.*$/, "")
    .trim()
  return a || artist.trim()
}

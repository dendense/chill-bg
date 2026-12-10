import type { Track } from "@/components/ui/music-player"
import data from "./playlist.json"
import index from "./lyrics-index.json"
import overrides from "../scripts/lyrics-overrides.json"
import { cleanArtist, cleanTitle } from "./names.js"

/**
 * The playlist this page plays, written by `npm run playlist`.
 * Each row is [videoId, title, artist, seconds]; titles are tidied for display.
 */
export const PLAYLIST = {
  id: data.id,
  title: data.title,
  tracks: (data.tracks as [string, string, string, number][]).map<Track>(([id, title, artist, duration]) => ({
    id,
    title: cleanTitle(title, artist),
    artist: cleanArtist(artist),
    duration,
    src: `https://www.youtube.com/watch?v=${id}`,
    cover: `https://i.ytimg.com/vi/${id}/mqdefault.jpg`,
  })),
}

const lrc = index as Record<string, number>
const forced = overrides as Record<string, { lrclib?: number }>

/** true when the lyric matcher found synced lyrics for this video */
export const hasLyrics = (id?: string) => Boolean(id && (forced[id]?.lrclib ?? lrc[id]))

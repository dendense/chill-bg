# chill-bg

A still desktop background: a large clock and the lyric of the song that is playing, on bone white. A public YouTube playlist plays on shuffle, and the lyric follows the song line by line.

- Bone white `#EEEBE3` and dope black `#0F0F0E`, nothing else. Dark mode swaps them
- Your own background: pick an image and it fills the wall. It stays in the browser's memory (never uploaded) and is gone after a reload
- Resize and move the clock and the date; the layout is remembered
- A glyph matrix behind it all: a dot field (three.js shader) that breathes on the beat of the song
- Type: [LINE Seed JP](https://fonts.google.com/specimen/LINE+Seed+JP) for the clock, Japanese and Latin alike
- Synced lyrics from [LRCLIB](https://lrclib.net)
- UI from [Dens-UI](https://github.com/dendense/dens-ui): `MusicPlayer` (mini), `MusicPlaylist`, `Button` and `Input`, with Dens-UI's tokens remapped to the two colours above

Live: https://dendense.github.io/chill-bg/

## Run it

```bash
npm install
npm run dev
```

Open `http://localhost:5181`. Browsers block sound until you interact, so the first time the page says クリックで再生 (click to play). `npm run build` writes a static site to `dist/`; every push to `main` deploys it to GitHub Pages (`.github/workflows/deploy.yml`).

To use it as a wallpaper, point a web-wallpaper app at https://dendense.github.io/chill-bg/, the built page or the dev URL. Plash on macOS and Lively Wallpaper on Windows both work.

The buttons above the video (dark mode, background image, layout, プレイリスト) and the Dens-UI mini player under it (cover, title, scrubber, previous / play-pause / next) fade out whenever the cursor rests, and come back when you move the mouse or tab to them. The playlist panel lists every song with search and a 歌詞あり filter for songs with synced lyrics; picking one plays it now.

| Input | Does |
| --- | --- |
| Click | Start playback (first time only) |
| `Space` | Play / pause |
| `←` / `→` | Previous song (or the start of this one after 3 s) / next song |
| `L` | Open the playlist (`Esc` closes it) |
| `D` | Dark mode on/off (also the switch above the video; the choice is remembered) |
| `E` | Edit the layout: size sliders for the clock and the date, drag either to move it, 元に戻す resets |
| `[` / `]` | Shift this song's lyrics 0.25 s earlier / later (remembered in this browser) |
| Double-click | Full screen |
| `?v=<videoId>` | Start with that song |

## The beat

The video plays in a cross-origin YouTube iframe, so the page cannot hear the audio. The beat comes from the lyric instead: sung lines tend to start on a beat, so `src/beat.ts` fits a regular grid (66–150 BPM) to the LRCLIB timestamps and keeps it only when the lines line up well enough. The dots swell into each beat and exhale after it, as a ripple that spreads from the video. Songs without synced lyrics, and paused music, get a slow six-second breath. With reduced motion the field stays still.

## How the lyrics work

1. `scripts/fetch-playlist.mjs` reads the public playlist and writes `src/playlist.json` (`[videoId, title, artist, seconds]` rows). The IFrame API only loads the first 200 videos of a list, so the page shuffles its own copy.
2. `scripts/match-lyrics.mjs` looks each song up on LRCLIB and writes `src/lyrics-index.json`, which maps a video id to an LRCLIB id. It accepts a match only when the duration is within 5 s of the video and the title agrees, because wrong lyrics are worse than none.
3. When a song plays, the page fetches that LRCLIB entry and shows the line being sung, with the next line underneath. Before the first line, in instrumental breaks, and for songs with no match, it shows the title and artist.

Only ids are stored in this repo. The lyric text comes from LRCLIB at play time.

```bash
npm run playlist             # refresh the playlist (default: the one below)
npm run playlist -- PLxxxx   # another public playlist
npm run lyrics               # match songs not in the index yet
npm run lyrics -- --retry    # also retry songs marked as no match
```

LRCLIB limits requests per IP address. The matcher waits when it is told to and leaves a song unchecked rather than marking it as having no lyrics. Run it again to pick those up. While it runs, the page may also be rate-limited; it retries on its own.

### Fixing a song

YouTube titles are messy, so some songs match nothing or match a poor entry, for example a romanised version with a translation. Fix them in `scripts/lyrics-overrides.json`, then run `npm run lyrics`:

```json
{
  "kSEHtstWmFA": { "lrclib": 12345 },
  "NgCDH633NBo": { "lrclib": 0 },
  "vhXzzkPpjJw": { "offset": -1.5 }
}
```

`lrclib` forces an LRCLIB entry (find ids at `https://lrclib.net/api/search?q=...`), `0` hides lyrics for that video, and `offset` shifts every line in seconds (positive = later). This is useful for music videos with a longer intro than the album track.

## The video

YouTube's terms ask that the player stays visible and at least 200 × 200 px, so the video sits in the bottom-right corner (under the clock on phones) and never hides. Do not move it off-screen.

## Dens-UI

The components are copied from Dens-UI as source (its shadcn-style ownership model), so they can be read and edited here:

| File | From Dens-UI |
| --- | --- |
| `src/components/ui/music-player.tsx` | `MusicPlayer`, `MusicPlaylist`, the player state contract |
| `src/components/ui/button.tsx`, `input.tsx`, `slider.tsx` | `Button`, `Input` / `InputGroup`, the scrubber |
| `src/styles/dens-ui.css` | The theme: tokens, elevations, base styles |
| `src/player/youtube-player.tsx` | The YouTube engine from dens.fm, plus a start track and faster polling for lyrics |

`src/styles/chill.css` remaps Dens-UI's tokens to bone and ink (no Mars Green, no orange), sets LINE Seed JP as the sans, and holds the clock and lyric styles. It also shows Previous on phones, which the mini player hides by default.

## Files

| File | What it does |
| --- | --- |
| `index.html` | Loads the font and `src/main.tsx` |
| `src/app.tsx` | The wall: clock, lyric, deck (playlist button, video, player), keys, idle fade |
| `src/clock.tsx` | The clock and date |
| `src/lyric.tsx` | The lyric view: sync to the playhead, title card, fit-to-space |
| `src/layout-editor.tsx` | The layout panel: clock and date size, drag to move, saved in localStorage |
| `src/beat.ts` | Tempo and beat phase from lyric timestamps |
| `src/glyph-matrix.tsx` | The breathing dot field (three.js) |
| `src/playlist-panel.tsx` | The playlist panel: search, 歌詞あり filter, `MusicPlaylist` |
| `src/video-panel.tsx` | The slot the YouTube iframe plays in |
| `src/playlist.ts` | The playlist as Dens-UI tracks (tidied names, thumbnails) |
| `src/lyrics.js` | LRCLIB fetch, LRC parsing, offsets |
| `src/names.js` | Tidies YouTube titles and artist names |

Default playlist: [Recomended Deep Music](https://www.youtube.com/playlist?list=PLV6oQHOzWjQZTG_vwJ2kwAEY8OPDbU8C8).

MIT licensed.

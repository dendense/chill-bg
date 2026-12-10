# chill-bg

**A clock and the lyric of the song that is playing, as your desktop.** Paste a public YouTube playlist, and the lyric follows each song line by line on a bone-white (or dope-black) wall.

[![Live demo](https://img.shields.io/badge/live_demo-dendense.github.io%2Fchill--bg-0F0F0E?style=flat-square)](https://dendense.github.io/chill-bg/)
[![Node](https://img.shields.io/badge/node-%E2%89%A5%2020.19-0F0F0E?style=flat-square)](https://nodejs.org)
[![License: MIT](https://img.shields.io/badge/license-MIT-0F0F0E?style=flat-square)](LICENSE)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshot-dark.jpg">
  <img alt="chill-bg: a large clock, the song title in Japanese, the video and a mini player in the corner, over a faint dot matrix" src="docs/screenshot-light.jpg">
</picture>

<sub>The screenshot follows your GitHub theme. Switch GitHub to dark mode to see the dark wall.</sub>

**[Install](#install-on-your-computer)** · **[Your playlist](#use-your-own-playlist)** · **[Controls](#controls)** · **[How it works](#how-it-works)** · **[Troubleshooting](#troubleshooting)**

---

## What you get

- A big clock and date in [LINE Seed JP](https://fonts.google.com/specimen/LINE+Seed+JP). Resize and move both with <kbd>E</kbd>
- The line being sung, large, with the next line under it. Synced lyrics come from [LRCLIB](https://lrclib.net)
- Your YouTube playlist on shuffle, with a playlist panel, search and a 歌詞あり (has lyrics) filter
- A dot matrix behind everything that breathes on the beat of the song
- Light and dark: bone white `#EEEBE3` and dope black `#0F0F0E`, nothing else
- Any picture as the background, kept only in memory (never uploaded, gone after a reload)
- Every control fades away when the mouse rests

## Install on your computer

You need [Node.js](https://nodejs.org) 22 or newer and about five minutes. Pick your system:

<details open>
<summary><b>macOS</b></summary>

1. Install Node.js 22 LTS from [nodejs.org](https://nodejs.org) (or `brew install node`).
2. Open **Terminal** and run:

   ```bash
   git clone https://github.com/dendense/chill-bg.git
   ```

   ```bash
   cd chill-bg && npm run setup
   ```

3. The wizard asks for your playlist, finds the lyrics and starts chill-bg at `http://localhost:5181`, also after every login.
4. Install [Plash](https://sindresorhus.com/plash) (free, Mac App Store) → **Add Website** → `http://localhost:5181`.
5. In Plash, turn on **Browsing Mode**, click the wall once to start the music, then turn Browsing Mode off.

</details>

<details>
<summary><b>Windows</b></summary>

1. Install Node.js 22 LTS from [nodejs.org](https://nodejs.org) (or `winget install OpenJS.NodeJS.LTS`), and [Git](https://git-scm.com/download/win).
2. Open **PowerShell** and run:

   ```bash
   git clone https://github.com/dendense/chill-bg.git
   ```

   ```bash
   cd chill-bg; npm run setup
   ```

3. The wizard asks for your playlist, finds the lyrics and starts chill-bg at `http://localhost:5181`, also after every login (from your Startup folder, with no window).
4. Install [Lively Wallpaper](https://www.rocksdanister.com/lively/) (free, Microsoft Store) → **Add Wallpaper** → enter `http://localhost:5181`.
5. Click the wallpaper once to start the music. Browsers block sound until a click.

</details>

<details>
<summary><b>Linux</b></summary>

1. Install Node.js 22 or newer (your package manager, or [nodejs.org](https://nodejs.org)).
2. Run:

   ```bash
   git clone https://github.com/dendense/chill-bg.git
   ```

   ```bash
   cd chill-bg && npm run setup
   ```

3. Autostart uses `~/.config/autostart/chill-bg.desktop`, which GNOME, KDE and most desktops honour.
4. Show `http://localhost:5181` as your desktop with Hidamari, Komorebi or a kiosk browser.

</details>

<details>
<summary><b>No install: just open it in a browser</b></summary>

Open **https://dendense.github.io/chill-bg/** and press <kbd>F11</kbd> (or double-click the wall) for full screen. It plays the default playlist. To use your own playlist without running anything locally, [publish your own copy](#publish-your-own-copy-on-github-pages).

</details>

### What the wizard does

```text
chill-bg setup  a clock and the lyric of the song playing, as your desktop

[1/6] Node.js            ✓ Node 22.12.0
[2/6] Dependencies       ✓ Installed
[3/6] Your playlist      Playlist link: https://youtube.com/playlist?list=PL…
                         ✓ Japanese Future Funk / City Pop: 130 songs
[4/6] Lyrics             130 songs still need a lyric lookup (about 3 min). Look them up now? [Y/n]
                         ✓ 51 of 130 songs have synced lyrics. The rest show their title and artist.
[5/6] Build              ✓ Built to dist/
[6/6] Run it             1  Start it now and every time I log in (best for a wallpaper)
                         2  Start it now, just this once
                         3  Don't start it; I'll run `npm start` myself
```

- [x] Checks your Node version and installs the dependencies
- [x] Reads your playlist (public or unlisted; no API key, no Google account)
- [x] Looks up synced lyrics for every song. Safe to stop with <kbd>Ctrl</kbd>+<kbd>C</kbd>: progress is saved
- [x] Builds the page and serves it on `localhost` only, so nothing is exposed to your network
- [x] Optionally starts it at login, and tells you how to set the wallpaper on your system

Run `npm run setup` again any time; it keeps what is already done.

## Use your own playlist

In YouTube, open the playlist → **Share** → **Copy link**. The playlist must be **Public** or **Unlisted**. Mixes, Liked videos and Watch later are private to your account and can't be read.

| To… | Run |
| --- | --- |
| Switch to another playlist | `npm run playlist`, then paste the link |
| …or in one line | `npm run playlist -- "https://youtube.com/playlist?list=PL…"` |
| Pick up songs you added to the same playlist | `npm run refresh` |
| Retry songs that had no lyrics last time | `npm run lyrics -- --retry` |
| Start / stop at login | `npm run autostart -- on` / `npm run autostart -- off` |
| Run it by hand (no autostart) | `npm start` (add `-- --open` to open the browser) |

> [!TIP]
> Keep the **quotes** around a pasted link. Links contain `?` and `&`, which zsh, bash and PowerShell otherwise try to interpret. Plain `npm run playlist` asks for the link instead, so no quoting is needed.

Switching rebuilds the page. Reload the wallpaper page to hear the new list. Lyrics already found are kept, so switching back to an earlier playlist is quick.

## Controls

| Key | Does |
| --- | --- |
| Click | Start the music (the first time only; browsers block sound before a click) |
| <kbd>Space</kbd> | Play / pause |
| <kbd>←</kbd> <kbd>→</kbd> | Previous / next song |
| <kbd>L</kbd> | Playlist panel, with search and the 歌詞あり filter (<kbd>Esc</kbd> closes) |
| <kbd>D</kbd> | Dark mode on / off (remembered) |
| <kbd>E</kbd> | Layout: size the clock and the date, drag them anywhere (remembered) |
| <kbd>[</kbd> <kbd>]</kbd> | Lyrics 0.25 s earlier / later for this song (remembered) |
| Double-click | Full screen |
| `?v=<videoId>` in the URL | Start with that song |

The buttons above the video do the same: dark mode, background picture, layout and playlist. They fade out when the mouse rests and come back when it moves.

## How it works

```mermaid
flowchart LR
  YT["YouTube playlist<br/>(public link)"] -->|npm run playlist| PJ["src/playlist.json<br/>video id, title, artist, length"]
  PJ -->|npm run lyrics| LR[("LRCLIB")]
  LR -->|best match per song| LI["src/lyrics-index.json<br/>video id → LRCLIB id"]
  PJ --> PAGE["The page<br/>localhost:5181"]
  LI --> PAGE
  PAGE -->|plays| IF["YouTube player"]
  PAGE -->|"fetches the lyric<br/>while a song plays"| LR
  PAGE --> BEAT["beat grid from<br/>lyric timestamps"] --> DOTS["breathing dot matrix"]
```

1. **Playlist.** `scripts/fetch-playlist.mjs` reads the public playlist page, the way a browser does, and writes `src/playlist.json`. The YouTube player only loads the first 200 videos of a list, so the page shuffles its own copy instead.
2. **Lyrics.** `scripts/match-lyrics.mjs` looks each song up on LRCLIB and keeps a match only when the length is within 5 s of the video and the title agrees. A wrong lyric is worse than none. Only ids are stored; the lyric text is fetched while the song plays.
3. **The beat.** The page can't hear the YouTube player (it is a cross-origin iframe), so `src/beat.ts` fits a tempo grid (66–150 BPM) to the moments sung lines start. The dots swell into each beat as a ripple from the video. Songs without lyrics breathe slowly; with reduced motion the field stays still.

<details>
<summary><b>Fix a song's lyrics</b></summary>

YouTube titles are messy, so a few songs match nothing or match a poor entry. The quickest fix for timing is <kbd>[</kbd> / <kbd>]</kbd> while the song plays. For a wrong match, edit `scripts/lyrics-overrides.json` and run `npm run lyrics`:

```json
{
  "kSEHtstWmFA": { "lrclib": 12345 },
  "NgCDH633NBo": { "lrclib": 0 },
  "vhXzzkPpjJw": { "offset": -1.5 }
}
```

`lrclib` forces an entry (find ids at `https://lrclib.net/api/search?q=…`), `0` hides lyrics for that video, and `offset` shifts every line in seconds (positive = later), handy for music videos with a long intro.

</details>

<details>
<summary><b>Publish your own copy on GitHub Pages</b></summary>

1. **Fork** this repo, clone your fork, and run `npm run setup` (or `npm run playlist`).
2. Commit `src/playlist.json` and `src/lyrics-index.json`, then push.
3. In your fork: **Settings → Pages → Source: GitHub Actions**.
4. Every push to `main` deploys to `https://<you>.github.io/chill-bg/` (`.github/workflows/deploy.yml`). Point your wallpaper app there, and no local server is needed.

</details>

<details>
<summary><b>Develop</b></summary>

```bash
npm install
```

```bash
npm run dev
```

Opens `http://localhost:5181` with hot reload. `npm run typecheck` checks types; `npm run build` writes `dist/`.

| File | What it does |
| --- | --- |
| `scripts/cli.mjs` | Setup wizard, playlist switching, start, autostart (Node built-ins only) |
| `scripts/serve.mjs` | The local server for `dist/`, localhost only |
| `scripts/fetch-playlist.mjs` | Reads a public playlist into `src/playlist.json` |
| `scripts/match-lyrics.mjs` | Matches songs to LRCLIB into `src/lyrics-index.json` |
| `src/app.tsx` | The wall: clock, lyric, deck, keys, idle fade, theme, background picture |
| `src/clock.tsx` | Clock and date |
| `src/lyric.tsx` | Lyric sync, title card, fit-to-space |
| `src/layout-editor.tsx` | Clock and date size and position |
| `src/beat.ts` | Tempo and beat phase from lyric timestamps |
| `src/glyph-matrix.tsx` | The breathing dot field (three.js, loaded lazily) |
| `src/playlist-panel.tsx` | Playlist panel: search, 歌詞あり filter |
| `src/lyrics.js`, `src/names.js` | LRCLIB fetch and LRC parsing; tidying YouTube titles |
| `src/styles/chill.css` | Dens-UI tokens remapped to bone and ink, clock and lyric styles |

The UI comes from [Dens-UI](https://github.com/dendense/dens-ui), copied in as source under `src/components/ui/` (`MusicPlayer`, `MusicPlaylist`, `Button`, `Input`, `Slider`, `Switch`), plus its YouTube engine in `src/player/youtube-player.tsx`.

</details>

## Troubleshooting

<details>
<summary><b>No sound / it says クリックで再生</b></summary>

Browsers block sound until you click a page once. Click the wall. In Plash, turn on Browsing Mode to click, then turn it off again.

</details>

<details>
<summary><b>"Could not read playlist"</b></summary>

The playlist is private, empty, or the link was cut off. Set it to Public or Unlisted in YouTube (playlist → ⋯ → Privacy) and copy the link again with **Share → Copy link**.

</details>

<details>
<summary><b>The wallpaper is blank after a restart</b></summary>

The local server isn't running. Run `npm run autostart -- on`, or `npm start` by hand. If you moved the folder or upgraded Node, run `npm run autostart -- on` again so it points at the new place. On macOS the log is at `~/Library/Logs/chill-bg.log`.

</details>

<details>
<summary><b>Windows: "running scripts is disabled on this system"</b></summary>

PowerShell blocks `npm.ps1` by default on some PCs. Use **Command Prompt** (`cmd`) instead, or type `npm.cmd run setup`. To allow it in PowerShell for your account only: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.

</details>

<details>
<summary><b>"Port 5181 is busy"</b></summary>

chill-bg is already running. Open `http://localhost:5181`.

</details>

<details>
<summary><b>The lyrics lookup says "rate limited"</b></summary>

LRCLIB limits requests per address. The lookup waits and carries on by itself, and a song it couldn't reach stays unchecked rather than marked "no lyrics". Run `npm run lyrics` later to finish.

</details>

<details>
<summary><b>Some videos are skipped</b></summary>

Their owners don't allow playback on other sites. chill-bg skips them and plays the next song.

</details>

## The fine print

YouTube's terms ask that the player stays visible and at least 200 × 200 px, so the video sits in a corner and never hides. Lyric text is fetched from LRCLIB at play time and is never stored in this repo.

[MIT](LICENSE) · Made with [Dens-UI](https://github.com/dendense/dens-ui)

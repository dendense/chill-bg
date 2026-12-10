#!/usr/bin/env node
/*
 * chill-bg's command line. Node built-ins only, so `npm run setup` works
 * before `npm install` has run.
 *
 *   npm run setup                       the setup wizard
 *   npm run playlist                    switch to another playlist (asks for the link)
 *   npm run playlist -- "<link or id>"  the same, without the question
 *   npm run refresh                     re-read the current playlist (new songs, new lyrics)
 *   npm start                           build if needed and serve at http://localhost:5181
 *   npm run autostart -- on | off       start the server when you log in, or stop doing so
 *
 * Wizard flags, for scripts: --playlist <link> --yes --skip-lyrics --run <login|now|none>
 */
import { spawn, spawnSync } from "node:child_process"
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { homedir, platform } from "node:os"
import { join } from "node:path"
import { createInterface } from "node:readline/promises"
import { fileURLToPath } from "node:url"

const ROOT = fileURLToPath(new URL("..", import.meta.url))
const PLAYLIST = join(ROOT, "src/playlist.json")
const INDEX = join(ROOT, "src/lyrics-index.json")
const PORT = 5181
const URL_LOCAL = `http://localhost:${PORT}`
const OS = platform() // darwin | win32 | linux

/* ---------- output ---------- */

const color = process.stdout.isTTY && !process.env.NO_COLOR
const paint = (code) => (s) => (color ? `\x1b[${code}m${s}\x1b[0m` : String(s))
const bold = paint("1")
const dim = paint("2")
const ok = paint("32")
const warn = paint("33")
const bad = paint("31")
const say = (s = "") => console.log(s)
const step = (n, total, title) => say(`\n${dim(`[${n}/${total}]`)} ${bold(title)}`)
const cmd = (s) => (color ? `\x1b[36m${s}\x1b[0m` : `\`${s}\``)

/* ---------- arguments ---------- */

const argv = process.argv.slice(2)
const command = argv[0] && !argv[0].startsWith("--") ? argv.shift() : "help"
const flag = (name) => argv.includes(`--${name}`)
const option = (name) => {
  const i = argv.indexOf(`--${name}`)
  return i >= 0 ? argv[i + 1] : undefined
}
const positional = argv.filter((a, i) => !a.startsWith("--") && !(i > 0 && ["--playlist", "--run"].includes(argv[i - 1])))
const yes = flag("yes")

/* ---------- questions ---------- */

let rl
const ask = async (question, fallback = "") => {
  if (yes || !process.stdin.isTTY) return fallback
  rl ??= createInterface({ input: process.stdin, output: process.stdout })
  const answer = (await rl.question(`${question} `)).trim()
  return answer || fallback
}
const confirm = async (question, fallback = true) => {
  const a = await ask(`${question} ${dim(fallback ? "[Y/n]" : "[y/N]")}`, fallback ? "y" : "n")
  return /^y/i.test(a)
}
async function choose(question, options, fallback) {
  say(question)
  options.forEach(([, label], i) => say(`  ${bold(i + 1)}  ${label}`))
  const a = await ask(`Pick 1-${options.length} ${dim(`[${options.findIndex(([k]) => k === fallback) + 1}]`)}`, "")
  const n = Number(a)
  return n >= 1 && n <= options.length ? options[n - 1][0] : fallback
}

/* ---------- helpers ---------- */

/* run a command in the repo with its output on screen; resolves to the exit code */
function run(bin, args, { shell = false } = {}) {
  return new Promise((resolve) => {
    const child = spawn(bin, args, { cwd: ROOT, stdio: "inherit", shell })
    child.on("close", (code) => resolve(code ?? 1))
    child.on("error", () => resolve(1))
  })
}
// Windows runs npm.cmd through the shell; node itself never needs one (its path may hold spaces)
const npm = (...args) => run(OS === "win32" ? "npm.cmd" : "npm", args, { shell: OS === "win32" })
const node = (script, ...args) => run(process.execPath, [join(ROOT, script), ...args])

/* accepts a playlist link of any shape (watch?v=…&list=, playlist?list=, music.youtube.com, youtu.be) or a bare id */
export function playlistId(input) {
  const text = String(input ?? "").trim().replace(/^["']|["']$/g, "")
  const fromUrl = text.match(/[?&]list=([\w-]+)/)?.[1]
  const id = fromUrl ?? (/^[\w-]{12,}$/.test(text) ? text : null)
  if (!id) return { error: "That doesn't look like a playlist link. It should contain list=…" }
  if (/^(RD|UL|LL|WL)/.test(id)) return { error: "Mixes, Liked videos and Watch later are personal lists YouTube won't share. Make a public playlist instead." }
  return { id }
}

const current = () => (existsSync(PLAYLIST) ? JSON.parse(readFileSync(PLAYLIST, "utf8")) : null)
const lyricsCount = (list) => {
  const index = existsSync(INDEX) ? JSON.parse(readFileSync(INDEX, "utf8")) : {}
  return {
    found: list.tracks.filter(([id]) => index[id]).length,
    unchecked: list.tracks.filter(([id]) => !(id in index)).length,
  }
}
const minutes = (songs) => Math.max(1, Math.round((songs * 1.2) / 60)) // ~1.2 s a song under LRCLIB's rate limit

function nodeVersionOk() {
  const [major, minor] = process.versions.node.split(".").map(Number)
  return major > 22 || (major === 22 && minor >= 12) || (major === 20 && minor >= 19)
}

/* ---------- playlist + lyrics + build ---------- */

async function loadPlaylist(id) {
  const before = current()
  say(dim(`Reading https://www.youtube.com/playlist?list=${id}`))
  const code = await node("scripts/fetch-playlist.mjs", id)
  if (code !== 0) return false
  const list = current()
  if (before && before.id !== list.id) say(`${ok("✓")} Switched from ${bold(before.title || before.id)} to ${bold(list.title || list.id)}`)
  say(`${ok("✓")} ${bold(list.title || list.id)}: ${list.tracks.length} songs`)
  return true
}

async function matchLyrics({ askFirst }) {
  const list = current()
  const { unchecked } = lyricsCount(list)
  if (!unchecked) {
    say(`${ok("✓")} Every song has been checked for lyrics already.`)
  } else {
    say(`${unchecked} songs still need a lyric lookup on LRCLIB (about ${minutes(unchecked)} min).`)
    say(dim("Safe to stop with Ctrl+C: progress is saved, and the next run carries on."))
    if (askFirst && !(await confirm("Look them up now?"))) {
      say(dim(`Later: ${cmd("npm run lyrics")}`))
      return
    }
    await node("scripts/match-lyrics.mjs")
  }
  const { found } = lyricsCount(current())
  say(`${ok("✓")} ${found} of ${list.tracks.length} songs have synced lyrics. The rest show their title and artist.`)
}

async function build() {
  if (!existsSync(join(ROOT, "node_modules"))) {
    say(warn(`Dependencies are missing. Run ${cmd("npm install")} first.`))
    return false
  }
  say(dim("Building the page…"))
  const code = await npm("run", "build", "--silent", "--", "--logLevel", "warn")
  if (code === 0) say(`${ok("✓")} Built to dist/`)
  else say(bad("✗ The build failed (see above)."))
  return code === 0
}

function openBrowser(url) {
  const [bin, args] = OS === "darwin" ? ["open", [url]] : OS === "win32" ? ["cmd", ["/c", "start", "", url]] : ["xdg-open", [url]]
  spawn(bin, args, { stdio: "ignore", detached: true }).unref()
}

/* the server, detached, so it outlives this terminal */
function startDetached() {
  const child = spawn(process.execPath, [join(ROOT, "scripts/serve.mjs")], { cwd: ROOT, stdio: "ignore", detached: true, windowsHide: true })
  child.unref()
}

/* ---------- autostart ---------- */

const LABEL = "dev.chill-bg.server"
const autostartFile = () =>
  OS === "darwin"
    ? join(homedir(), "Library/LaunchAgents", `${LABEL}.plist`)
    : OS === "win32"
      ? join(process.env.APPDATA ?? join(homedir(), "AppData/Roaming"), "Microsoft/Windows/Start Menu/Programs/Startup/chill-bg.vbs")
      : join(process.env.XDG_CONFIG_HOME ?? join(homedir(), ".config"), "autostart/chill-bg.desktop")

const xml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

function autostartContent() {
  const serve = join(ROOT, "scripts/serve.mjs")
  if (OS === "darwin")
    return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>${LABEL}</string>
  <key>ProgramArguments</key>
  <array>
    <string>${xml(process.execPath)}</string>
    <string>${xml(serve)}</string>
  </array>
  <key>WorkingDirectory</key><string>${xml(ROOT)}</string>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><dict><key>SuccessfulExit</key><false/></dict>
  <key>StandardOutPath</key><string>${xml(join(homedir(), "Library/Logs/chill-bg.log"))}</string>
  <key>StandardErrorPath</key><string>${xml(join(homedir(), "Library/Logs/chill-bg.log"))}</string>
</dict>
</plist>
`
  if (OS === "win32")
    // a hidden window: no console stays open on the desktop
    return `CreateObject("WScript.Shell").Run """${process.execPath}"" ""${serve}""", 0, False\r\n`
  return `[Desktop Entry]
Type=Application
Name=chill-bg
Comment=Serves the chill-bg wallpaper at ${URL_LOCAL}
Exec="${process.execPath}" "${serve}"
X-GNOME-Autostart-enabled=true
NoDisplay=true
`
}

function autostart(on, { dryRun = false } = {}) {
  const file = autostartFile()
  if (dryRun) {
    say(dim(`would ${on ? "write" : "remove"} ${file}`))
    if (on) say(autostartContent())
    return true
  }
  const uid = process.getuid?.()
  if (on) {
    mkdirSync(join(file, ".."), { recursive: true })
    writeFileSync(file, autostartContent())
    if (OS === "darwin") {
      spawnSync("launchctl", ["bootout", `gui/${uid}`, file], { stdio: "ignore" })
      const r = spawnSync("launchctl", ["bootstrap", `gui/${uid}`, file], { stdio: "ignore" })
      if (r.status !== 0) startDetached()
    } else startDetached()
    say(`${ok("✓")} chill-bg now starts when you log in, and is running at ${bold(URL_LOCAL)}`)
    say(dim(`  (${file})`))
    say(dim("  If you move this folder or upgrade Node, run `npm run autostart -- on` again."))
  } else {
    if (OS === "darwin" && existsSync(file)) spawnSync("launchctl", ["bootout", `gui/${uid}`, file], { stdio: "ignore" })
    rmSync(file, { force: true })
    say(`${ok("✓")} Autostart is off.${OS === "darwin" ? "" : " A server already running stays up until you log out."}`)
  }
  return true
}

/* ---------- where to point the wallpaper app ---------- */

function wallpaperHelp() {
  say(`\n${bold("Make it your wallpaper")}`)
  if (OS === "darwin") {
    say(`  1. Install ${bold("Plash")} (free, Mac App Store): https://sindresorhus.com/plash`)
    say(`  2. Plash menu → Add Website → ${bold(URL_LOCAL)}`)
    say(`  3. Turn on ${bold("Browsing Mode")} once and click the page to start the music, then turn it off.`)
  } else if (OS === "win32") {
    say(`  1. Install ${bold("Lively Wallpaper")} (free, Microsoft Store): https://www.rocksdanister.com/lively/`)
    say(`  2. Lively → Add Wallpaper → enter URL → ${bold(URL_LOCAL)}`)
    say(`  3. Click the wallpaper once to start the music (browsers block sound until a click).`)
  } else {
    say(`  Use any app that shows a web page as the desktop (Hidamari, Komorebi, a kiosk browser) with ${bold(URL_LOCAL)}`)
  }
}

function changeLater() {
  say(`\n${bold("Later")}`)
  say(`  Another playlist      ${cmd("npm run playlist")}  ${dim("(paste the link when asked)")}`)
  say(`  New songs added       ${cmd("npm run refresh")}`)
  say(`  Run it by hand        ${cmd("npm start")}`)
  say(`  Autostart on / off    ${cmd("npm run autostart -- on")} / ${cmd("off")}`)
}

/* ---------- commands ---------- */

async function askPlaylist(question, fallbackId) {
  for (;;) {
    const answer = option("playlist") ?? positional[0] ?? (await ask(question, fallbackId ?? ""))
    if (!answer) return null
    const { id, error } = playlistId(answer)
    if (id && (await loadPlaylist(id))) return id
    if (error) say(bad(`✗ ${error}`))
    // a scripted run cannot answer again
    if (yes || option("playlist") || positional[0] || !process.stdin.isTTY) return null
  }
}

async function setup() {
  const total = 6
  say(`\n${bold("chill-bg setup")}  ${dim("a clock and the lyric of the song playing, as your desktop")}`)

  step(1, total, "Node.js")
  if (!nodeVersionOk()) {
    say(bad(`✗ Node ${process.versions.node} is too old. Install Node 22 (LTS) or newer from https://nodejs.org and run this again.`))
    return 1
  }
  say(`${ok("✓")} Node ${process.versions.node}`)

  step(2, total, "Dependencies")
  if (existsSync(join(ROOT, "node_modules/vite"))) say(`${ok("✓")} Already installed`)
  else {
    say(dim("Running npm install (a minute or two the first time)…"))
    if ((await npm("install", "--no-fund", "--no-audit")) !== 0) {
      say(bad("✗ npm install failed (see above). Fix that and run `npm run setup` again."))
      return 1
    }
    say(`${ok("✓")} Installed`)
  }

  step(3, total, "Your playlist")
  const now = current()
  if (now) say(`Now playing from ${bold(now.title || now.id)} (${now.tracks.length} songs).`)
  say(dim("Paste the link of a Public or Unlisted YouTube playlist. In YouTube: playlist → Share → Copy link."))
  const picked = await askPlaylist(`Playlist link ${dim(now ? "(Enter keeps the current one)" : "")}:`, now ? "" : undefined)
  if (!picked && !now) {
    say(bad("✗ No playlist yet. Run `npm run setup` again with a playlist link."))
    return 1
  }
  if (!picked) say(`${ok("✓")} Keeping ${bold(now.title || now.id)}`)

  step(4, total, "Lyrics")
  if (flag("skip-lyrics")) say(dim(`Skipped. Later: ${cmd("npm run lyrics")}`))
  else await matchLyrics({ askFirst: true })

  step(5, total, "Build")
  if (!(await build())) return 1

  step(6, total, "Run it")
  const how =
    option("run") ??
    (await choose(
      "How should chill-bg run?",
      [
        ["login", `Start it now and every time I log in ${dim("(best for a wallpaper)")}`],
        ["now", "Start it now, just this once"],
        ["none", "Don't start it; I'll run `npm start` myself"],
      ],
      "login"
    ))
  if (how === "login") autostart(true, { dryRun: flag("dry-run") })
  else if (how === "now" && !flag("dry-run")) {
    startDetached()
    say(`${ok("✓")} Running at ${bold(URL_LOCAL)} until you restart the computer.`)
    if (await confirm("Open it in your browser?")) setTimeout(() => openBrowser(URL_LOCAL), 600)
  }

  wallpaperHelp()
  changeLater()
  say(`\n${ok("Done.")} Enjoy the music.\n`)
  return 0
}

async function switchPlaylist() {
  const now = current()
  if (now) say(`Now: ${bold(now.title || now.id)} (${now.tracks.length} songs)`)
  say(dim("Paste the link of a Public or Unlisted YouTube playlist."))
  const id = await askPlaylist("New playlist link:")
  if (!id) return 1
  await matchLyrics({ askFirst: false })
  if (!(await build())) return 1
  say(`\nReload the wallpaper page to hear the new list${existsSync(autostartFile()) ? "" : ` (or run ${cmd("npm start")})`}.`)
  return 0
}

async function refresh() {
  const now = current()
  if (!now) return switchPlaylist()
  if (!(await loadPlaylist(now.id))) return 1
  await matchLyrics({ askFirst: false })
  return (await build()) ? 0 : 1
}

async function start() {
  if (!existsSync(join(ROOT, "dist/index.html")) && !(await build())) return 1
  if (flag("open")) setTimeout(() => openBrowser(URL_LOCAL), 600)
  return node("scripts/serve.mjs")
}

function help() {
  say(`${bold("chill-bg")}
  ${cmd("npm run setup")}                       the setup wizard
  ${cmd("npm run playlist")}                    switch to another playlist
  ${cmd('npm run playlist -- "<link>"')}        the same, without the question
  ${cmd("npm run refresh")}                     re-read the current playlist
  ${cmd("npm start")}                           serve at ${URL_LOCAL}
  ${cmd("npm run autostart -- on|off")}         start at login, or stop doing so`)
  return 0
}

const commands = {
  setup,
  playlist: switchPlaylist,
  refresh,
  start,
  autostart: () => {
    const on = positional[0] !== "off"
    return autostart(on, { dryRun: flag("dry-run") }) ? 0 : 1
  },
  help,
}

let code = 1
try {
  code = await (commands[command] ?? help)()
} catch (e) {
  say(bad(`✗ ${e.message}`))
} finally {
  rl?.close()
}
process.exitCode = code

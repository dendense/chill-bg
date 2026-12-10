import { defineConfig } from "vite"

export default defineConfig({
  // relative asset paths, so the build runs from any folder or GitHub Pages path
  base: "./",
  server: {
    port: 5181,
    // the lyric matcher rewrites this file as it runs; don't reload the page each time
    watch: { ignored: ["**/src/lyrics-index.json"] },
  },
})

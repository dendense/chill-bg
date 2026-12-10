import path from "node:path"
import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"

export default defineConfig({
  // relative asset paths, so the build runs from any folder or GitHub Pages path
  base: "./",
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "src") },
  },
  server: {
    port: 5181,
    // the lyric matcher rewrites this file as it runs; don't reload the page each time
    watch: { ignored: ["**/src/lyrics-index.json"] },
  },
})

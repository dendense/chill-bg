import * as React from "react"
import { Camera, Color, Mesh, PlaneGeometry, Scene, ShaderMaterial, Vector2, WebGLRenderer, type IUniform } from "three"

import type { BeatGrid } from "./beat"

/*
 * The glyph matrix: a field of round dots behind the wall, drawn by one
 * fragment shader. On every beat the dots swell and brighten, and the swell
 * travels outward from the video like a ripple, then exhales until the next
 * beat. Without a beat grid (no lyrics, or paused) it breathes slowly.
 *
 * Kept faint on purpose: it is a ground for the clock and the lyric, not a
 * show of its own.
 */

const vertex = /* glsl */ `
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`

const fragment = /* glsl */ `
precision highp float;
uniform vec2 uRes;      // CSS px
uniform float uDpr;
uniform float uCell;    // CSS px between dots
uniform float uT;       // song time, s
uniform float uPeriod;  // beat period, s
uniform float uOffset;  // first beat, s
uniform float uGrid;    // 1 = beat grid, 0 = slow breath
uniform float uAmp;     // 1 playing, lower when paused
uniform vec3 uColor;
uniform vec2 uOrigin;   // where the ripple starts, CSS px from top-left

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float breath(float t) {
  if (uGrid < 0.5) return 0.5 - 0.5 * cos(6.2831853 * t / 6.0);
  float ph = fract((t - uOffset) / uPeriod);
  // a quick swell into the beat, a long exhale after it
  return ph < 0.08 ? ph / 0.08 : pow(1.0 - (ph - 0.08) / 0.92, 2.2);
}

void main() {
  vec2 px = gl_FragCoord.xy / uDpr;
  px.y = uRes.y - px.y;
  vec2 cell = floor(px / uCell);
  vec2 center = (cell + 0.5) * uCell;

  float d = distance(center, uOrigin);
  float b = breath(uT - d / 1100.0);
  float fall = 1.0 - 0.7 * smoothstep(0.0, max(uRes.x, uRes.y), d);
  float h = hash(cell);
  float level = (0.12 + 0.88 * b * uAmp * fall) * (0.75 + 0.25 * h);

  float r = mix(0.9, 3.4, level);
  float dist = length(px - center);
  float dotMask = 1.0 - smoothstep(r - 0.7, r + 0.7, dist);
  float alpha = dotMask * mix(0.06, 0.34, level);
  gl_FragColor = vec4(uColor * alpha, alpha);
}
`

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches

export function GlyphMatrix({
  time,
  playing,
  grid,
  dark,
}: {
  /** song time in seconds, as the player last reported it */
  time: number
  playing: boolean
  grid: BeatGrid | null
  dark: boolean
}) {
  const host = React.useRef<HTMLDivElement>(null)
  const uniforms = React.useRef<Record<string, IUniform> | null>(null)
  // the player reports the playhead a few times a second; the loop fills the gaps
  const clock = React.useRef({ time, at: performance.now(), playing })
  clock.current = { time, at: performance.now(), playing }

  React.useEffect(() => {
    const el = host.current!
    let renderer: WebGLRenderer
    try {
      renderer = new WebGLRenderer({ alpha: true, antialias: false, powerPreference: "low-power" })
    } catch {
      // no WebGL (old GPU, blocked, headless): the wall works without the field
      return
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    renderer.setClearColor(0x000000, 0)
    el.appendChild(renderer.domElement)

    const u: Record<string, IUniform> = {
      uRes: { value: new Vector2(1, 1) },
      uDpr: { value: renderer.getPixelRatio() },
      uCell: { value: 18 },
      uT: { value: 0 },
      uPeriod: { value: 0.6 },
      uOffset: { value: 0 },
      uGrid: { value: 0 },
      uAmp: { value: 0.4 },
      uColor: { value: new Color(0x0f0f0e) },
      uOrigin: { value: new Vector2(0, 0) },
    }
    uniforms.current = u
    const material = new ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      uniforms: u,
      transparent: true,
      premultipliedAlpha: true,
      depthTest: false,
    })
    const scene = new Scene()
    scene.add(new Mesh(new PlaneGeometry(2, 2), material))
    const camera = new Camera()

    const resize = () => {
      const w = innerWidth
      const h = innerHeight
      renderer.setSize(w, h)
      u.uRes.value.set(w, h)
      u.uCell.value = w < 760 ? 14 : 18
      const video = document.querySelector("[aria-label='Video']")?.getBoundingClientRect()
      if (video) u.uOrigin.value.set(video.left + video.width / 2, video.top + video.height / 2)
      else u.uOrigin.value.set(w * 0.8, h * 0.75)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(document.documentElement)
    addEventListener("resize", resize)

    let raf = 0
    let amp = 0.4
    const frame = () => {
      const c = clock.current
      // song time while playing; wall time when paused, so the slow breath keeps going
      const t = c.playing ? c.time + (performance.now() - c.at) / 1000 : performance.now() / 1000
      // ease between the playing and paused strength instead of snapping
      amp += ((c.playing ? 1 : 0.4) - amp) * 0.05
      u.uT.value = t
      u.uAmp.value = amp
      renderer.render(scene, camera)
      if (!reduced()) raf = requestAnimationFrame(frame)
    }
    frame()

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      removeEventListener("resize", resize)
      material.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [])

  React.useEffect(() => {
    const u = uniforms.current
    if (!u) return
    u.uGrid.value = grid ? 1 : 0
    if (grid) {
      u.uPeriod.value = grid.period
      u.uOffset.value = grid.offset
    }
  }, [grid])

  React.useEffect(() => {
    const u = uniforms.current
    if (!u) return
    // the dots are the type colour: ink on bone, bone on ink
    ;(u.uColor.value as Color).set(dark ? 0xeeebe3 : 0x0f0f0e)
  }, [dark])

  return <div ref={host} aria-hidden className="glyph-matrix" data-bpm={grid ? Math.round(60 / grid.period) : undefined} />
}

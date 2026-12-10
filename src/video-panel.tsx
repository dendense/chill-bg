import { useVideoWindow } from "@/player/youtube-player"

/*
 * The YouTube player. YouTube's terms want it visible and at least
 * 200 × 200 px, so it never hides and never shrinks below 200 px tall.
 */
export function VideoPanel() {
  const v = useVideoWindow()
  return (
    <section aria-label="Video" className="overflow-hidden rounded-[18px] bg-black shadow-raised">
      <div ref={v.mount} className="aspect-video min-h-[200px] w-full [&>iframe]:size-full" />
    </section>
  )
}

import { Carousel } from 'brace-ui/carousel'
import { For } from 'solid-js'

const studies = ['Form', 'Light', 'Texture', 'Space']
// Loop progress includes the last-to-first transition. Empty the bar during that step.
const position = `(var(--carousel-progress, 0) * ${studies.length})`

export function CarouselPlaybackDemo() {
  return (
    <Carousel.Root
      aria-label="Studio studies"
      autoplay
      loop
      pauseOnHover
      autoplayInterval={3500}
      class="w-full max-w-md space-y-3"
    >
      <Carousel.Viewport class="cursor-grab [scrollbar-width:none] data-[dragging]:cursor-grabbing">
        <Carousel.Track>
          <For each={studies}>
            {(name) => (
              <Carousel.Item class="grid h-40 w-full place-items-center bg-neutral-900 text-3xl text-white select-none">
                {name}
              </Carousel.Item>
            )}
          </For>
        </Carousel.Track>
      </Carousel.Viewport>
      <div class="h-1.5 overflow-hidden bg-neutral-200 dark:bg-neutral-700" aria-hidden="true">
        <div
          class="h-full origin-left bg-neutral-900 dark:bg-white"
          style={{
            transform: `scaleX(min(${position} / ${studies.length - 1}, ${studies.length} - ${position}))`,
          }}
        />
      </div>
      <Carousel.AutoplayTrigger class="group border px-3 py-1" aria-label="Automatic playback">
        <span class="group-data-[playing]:hidden">Play</span>
        <span class="hidden group-data-[playing]:inline">Pause</span>
      </Carousel.AutoplayTrigger>
    </Carousel.Root>
  )
}

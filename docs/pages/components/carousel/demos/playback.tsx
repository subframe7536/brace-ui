import { Carousel } from 'brace-ui/carousel'
import type { CarouselRootActions } from 'brace-ui/carousel'
import { createSignal, For } from 'solid-js'

const studies = ['Form', 'Light', 'Texture', 'Space']

export function CarouselPlaybackDemo() {
  const [playing, setPlaying] = createSignal(false)
  let actions: CarouselRootActions | undefined

  return (
    <Carousel.Root
      aria-label="Studio studies"
      actionsRef={(value) => {
        actions = value
      }}
      playing={playing()}
      onPlayingChange={(next) => {
        if (next && actions?.getIndex() === studies.length - 1) {
          actions.scrollTo(0, { instant: true })
        }
        setPlaying(next)
      }}
      onIndexChangeComplete={(index) => {
        if (index === studies.length - 1) {
          setPlaying(false)
        }
      }}
      pauseOnHover={false}
      pauseOnFocus={false}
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
      <div class="h-1 overflow-hidden bg-neutral-300" aria-hidden="true">
        <div
          class="h-full origin-left bg-neutral-900 dark:bg-white"
          style={{ transform: 'scaleX(var(--carousel-progress, 0))' }}
        />
      </div>
      <Carousel.AutoplayTrigger class="border px-3 py-1" aria-label="Automatic playback">
        {playing() ? 'Pause' : 'Play'}
      </Carousel.AutoplayTrigger>
    </Carousel.Root>
  )
}

import { Carousel } from 'brace-ui/carousel'
import { createSignal, For } from 'solid-js'

export function CarouselPlaybackDemo() {
  const [playing, setPlaying] = createSignal(false)
  return (
    <Carousel.Root
      aria-label="Studio studies"
      loop
      playing={playing()}
      onPlayingChange={setPlaying}
      autoplayInterval={3500}
      class="w-full max-w-md space-y-3"
    >
      <Carousel.Viewport
        class="overflow-hidden [scrollbar-width:none]"
        style={{ height: 'var(--carousel-page-height, auto)' }}
      >
        <Carousel.Track class="items-start">
          <For each={['Form', 'Light', 'Texture', 'Space']}>
            {(name, i) => (
              <Carousel.Item class="w-full select-none">
                <div
                  class="grid place-items-center bg-neutral-900 text-3xl text-white"
                  style={{
                    height: i() % 2 ? '11rem' : '9rem',
                    transform:
                      'perspective(600px) rotateY(calc(var(--carousel-item-progress, 0) * -25deg)) scale(calc(1 - abs(var(--carousel-item-progress, 0)) * 0.12))',
                  }}
                >
                  {name}
                </div>
              </Carousel.Item>
            )}
          </For>
        </Carousel.Track>
      </Carousel.Viewport>
      <div class="h-1 bg-neutral-300">
        <div
          class="h-full bg-neutral-800"
          style={{ width: 'calc(var(--carousel-progress) * 100%)' }}
        />
      </div>
      <div class="flex items-center justify-between">
        <Carousel.AutoplayTrigger class="border px-3 py-1" aria-label="Automatic playback">
          {playing() ? 'Pause' : 'Play'}
        </Carousel.AutoplayTrigger>
        <Carousel.IndicatorGroup class="flex gap-1">
          <For each={[0, 1, 2, 3]}>
            {(i) => (
              <Carousel.Indicator
                index={i}
                class="size-8 border data-[active]:bg-neutral-900 data-[active]:text-white"
              >
                {i + 1}
              </Carousel.Indicator>
            )}
          </For>
        </Carousel.IndicatorGroup>
      </div>
    </Carousel.Root>
  )
}

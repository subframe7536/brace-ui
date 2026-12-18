import { Carousel } from 'brace-ui/carousel'
import { createSignal, For } from 'solid-js'

export function CarouselPlaybackDemo() {
  const [playing, setPlaying] = createSignal(false)
  return (
    <Carousel.Root
      aria-label="Studio studies"
      loop
      playing={playing()}
      onPlayingChange={(value) => setPlaying(value)}
      pauseOnHover={false}
      pauseOnFocus={false}
      autoplayInterval={3500}
      class="carousel-studies w-full max-w-md space-y-3"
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
      <div class="h-1 overflow-hidden bg-neutral-300" aria-hidden="true">
        <div class="study-progress h-full origin-left bg-neutral-800" />
      </div>
      <style>{`
        .carousel-studies .study-progress {
          transform: scaleX(var(--carousel-progress));
        }
        .carousel-studies[data-playing] .study-progress {
          animation: study-interval var(--carousel-interval) linear forwards;
        }
        .carousel-studies[data-paused] .study-progress {
          animation-play-state: paused;
        }
        .carousel-studies[data-playing]:is([data-scrolling], [data-dragging]) .study-progress {
          animation: none;
          transform: scaleX(0);
        }
        @keyframes study-interval {
          from { transform: scaleX(0); }
          to { transform: scaleX(1); }
        }
      `}</style>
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

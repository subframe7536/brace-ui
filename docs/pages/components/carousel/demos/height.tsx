import { Carousel } from 'brace-ui/carousel'
import { For } from 'solid-js'

export function CarouselHeightDemo() {
  return (
    <Carousel.Root aria-label="Print sizes" class="w-full max-w-md space-y-3">
      <Carousel.Viewport
        class="cursor-grab [scrollbar-width:none] motion-safe:transition-[height]"
        style={{ height: 'var(--carousel-page-height, auto)' }}
      >
        <Carousel.Track class="items-start">
          <For each={['Landscape', 'Square', 'Portrait']}>
            {(name, i) => (
              <Carousel.Item
                class="grid w-full place-items-center border select-none"
                style={{ height: `${8 + i() * 3}rem` }}
              >
                {name}
              </Carousel.Item>
            )}
          </For>
        </Carousel.Track>
      </Carousel.Viewport>
      <div class="flex gap-2 text-sm">
        <Carousel.Previous class="border px-3 py-1 disabled:opacity-40">Previous</Carousel.Previous>
        <Carousel.Next class="border px-3 py-1 disabled:opacity-40">Next</Carousel.Next>
      </div>
    </Carousel.Root>
  )
}

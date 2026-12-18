import { Carousel } from 'brace-ui/carousel'
import { For } from 'solid-js'

const places = ['Lisbon', 'Kyoto', 'Malmö', 'Seoul', 'Cairo', 'Lima', 'Oslo']

export function CarouselPagingDemo() {
  return (
    <Carousel.Root aria-label="Destinations" slidesPerPage="auto" class="w-full max-w-lg space-y-3">
      <Carousel.Viewport class="cursor-grab [scrollbar-width:none] data-[dragging]:cursor-grabbing">
        <Carousel.Track class="gap-2">
          <For each={places}>
            {(place, i) => (
              <Carousel.Item class="flex h-36 w-40 shrink-0 items-end border p-3 select-none odd:w-44">
                <a
                  href={`https://en.wikipedia.org/wiki/${encodeURIComponent(place)}`}
                  class="underline underline-offset-4"
                >
                  {i() + 1}. {place}
                </a>
              </Carousel.Item>
            )}
          </For>
        </Carousel.Track>
      </Carousel.Viewport>
      <div class="flex flex-wrap items-center gap-3 text-sm">
        <Carousel.Previous class="border px-3 py-1 disabled:opacity-40">Previous</Carousel.Previous>
        <Carousel.Next class="border px-3 py-1 disabled:opacity-40">Next</Carousel.Next>
      </div>
    </Carousel.Root>
  )
}

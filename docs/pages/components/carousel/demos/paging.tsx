import { Carousel } from 'brace-ui/carousel'
import { Switch } from 'brace-ui/switch'
import { createSignal, For } from 'solid-js'

const places = ['Lisbon', 'Kyoto', 'Malmö', 'Seoul', 'Cairo', 'Lima', 'Oslo']

export function CarouselPagingDemo() {
  const [free, setFree] = createSignal(false)
  const [last, setLast] = createSignal(0)
  return (
    <Carousel.Root
      aria-label="Destinations"
      slidesPerPage="auto"
      dragFree={free()}
      skipSnaps={free()}
      onIndexChangeComplete={setLast}
      class="w-full max-w-lg space-y-3"
    >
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
        <label class="inline-flex cursor-pointer items-center gap-2 text-sm">
          <Switch.Root
            checked={free()}
            onCheckedChange={(value) => setFree(value)}
            class="flex h-5 w-9 shrink-0 border border-neutral-950 bg-white p-0.5 transition-colors duration-150 ease-[ease] dark:border-white dark:bg-neutral-950 data-[checked]:bg-neutral-950 dark:data-[checked]:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white"
          >
            <Switch.Thumb class="size-3.5 bg-neutral-950 transition-[translate,background-color] duration-150 ease-[ease] data-[checked]:translate-x-4 data-[checked]:bg-white dark:bg-white dark:data-[checked]:bg-neutral-950" />
          </Switch.Root>
          Free drag
        </label>
        <span>Settled on {places[last()]}</span>
      </div>
    </Carousel.Root>
  )
}

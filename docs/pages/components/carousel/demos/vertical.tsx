import { Carousel } from 'brace-ui/carousel'
import { For } from 'solid-js'

const ITEMS = ['Overview', 'Architecture', 'Accessibility', 'Customization']

const TRIGGER_CLASS =
  'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-none border border-neutral-950 bg-white text-neutral-950 select-none hover:not-data-[disabled]:bg-neutral-100 active:not-data-[disabled]:bg-neutral-200 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-neutral-950 data-[disabled]:cursor-not-allowed data-[disabled]:border-neutral-400 data-[disabled]:text-neutral-400 dark:border-white dark:bg-neutral-950 dark:text-white dark:hover:not-data-[disabled]:bg-neutral-800 dark:active:not-data-[disabled]:bg-neutral-700 dark:focus-visible:outline-white dark:data-[disabled]:border-neutral-600 dark:data-[disabled]:text-neutral-600'

export function CarouselVerticalDemo() {
  return (
    <Carousel.Root
      aria-label="Vertical chapters"
      orientation="vertical"
      loop
      class="flex w-full max-w-md items-center gap-3"
    >
      <Carousel.Viewport class="h-40 flex-1 cursor-grab border border-neutral-950 bg-neutral-50 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden data-[dragging]:cursor-grabbing dark:border-white dark:bg-neutral-900">
        <Carousel.Track class="h-full">
          <For each={ITEMS}>
            {(title, idx) => (
              <Carousel.Item class="flex h-40 w-full flex-col items-center justify-center gap-1 p-6 select-none">
                <span class="font-mono text-xs text-neutral-500 dark:text-neutral-400">
                  Chapter {idx() + 1}
                </span>
                <span class="text-base font-medium text-neutral-950 dark:text-white">{title}</span>
              </Carousel.Item>
            )}
          </For>
        </Carousel.Track>
      </Carousel.Viewport>

      <div class="flex flex-col items-center gap-2">
        <Carousel.Previous aria-label="Previous slide" class={TRIGGER_CLASS}>
          <ChevronUpIcon />
        </Carousel.Previous>

        <Carousel.IndicatorGroup class="flex flex-col items-center gap-1.5">
          <For each={ITEMS}>
            {(_, idx) => (
              <Carousel.Indicator
                index={idx()}
                aria-label={`Go to chapter ${idx() + 1}`}
                class="h-2.5 w-2.5 rounded-none border border-neutral-950 bg-white transition-colors hover:bg-neutral-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 data-[active]:bg-neutral-950 dark:border-white dark:bg-neutral-950 dark:hover:bg-neutral-800 dark:focus-visible:outline-white dark:data-[active]:bg-white"
              />
            )}
          </For>
        </Carousel.IndicatorGroup>

        <Carousel.Next aria-label="Next slide" class={TRIGGER_CLASS}>
          <ChevronDownIcon />
        </Carousel.Next>
      </div>
    </Carousel.Root>
  )
}

function ChevronUpIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      stroke-width="1.5"
      stroke-linecap="square"
      stroke-linejoin="miter"
      aria-hidden="true"
      class="block shrink-0"
    >
      <path d="M3.5 10 8 5.5l4.5 4.5" />
    </svg>
  )
}

function ChevronDownIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      stroke-width="1.5"
      stroke-linecap="square"
      stroke-linejoin="miter"
      aria-hidden="true"
      class="block shrink-0"
    >
      <path d="M3.5 6 8 10.5 12.5 6" />
    </svg>
  )
}

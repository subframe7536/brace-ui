import { Carousel } from 'brace-ui/carousel'
import { For } from 'solid-js'

const SLIDES = ['Slide 1', 'Slide 2', 'Slide 3', 'Slide 4']

const BUTTON_CLASS =
  'inline-flex h-8 items-center justify-center gap-1.5 rounded-none border border-neutral-950 bg-white px-2.5 text-xs font-normal text-neutral-950 select-none hover:not-data-[disabled]:bg-neutral-100 active:not-data-[disabled]:bg-neutral-200 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-neutral-950 data-[disabled]:cursor-not-allowed data-[disabled]:border-neutral-400 data-[disabled]:text-neutral-400 dark:border-white dark:bg-neutral-950 dark:text-white dark:hover:not-data-[disabled]:bg-neutral-800 dark:active:not-data-[disabled]:bg-neutral-700 dark:focus-visible:outline-white dark:data-[disabled]:border-neutral-600 dark:data-[disabled]:text-neutral-600'

export function CarouselAutoplayDemo() {
  return (
    <Carousel.Root
      aria-label="Autoplay showcase"
      loop
      autoplay
      autoplayInterval={3000}
      class="w-full max-w-md space-y-3"
    >
      <Carousel.Viewport class="cursor-grab border border-neutral-950 bg-neutral-50 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden data-[dragging]:cursor-grabbing dark:border-white dark:bg-neutral-900">
        <Carousel.Track>
          <For each={SLIDES}>
            {(label, idx) => (
              <Carousel.Item class="flex h-36 w-full flex-col items-center justify-center gap-1 p-6 select-none">
                <span class="font-mono text-xs text-neutral-500 dark:text-neutral-400">
                  {idx() + 1} / {SLIDES.length}
                </span>
                <span class="text-base font-medium text-neutral-950 dark:text-white">{label}</span>
              </Carousel.Item>
            )}
          </For>
        </Carousel.Track>
      </Carousel.Viewport>

      <div class="h-1 w-full bg-neutral-200 dark:bg-neutral-800">
        <div class="h-full origin-left scale-x-(--carousel-progress) bg-neutral-950 dark:bg-white" />
      </div>

      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-1.5">
          <Carousel.Previous aria-label="Previous slide" class={BUTTON_CLASS}>
            Prev
          </Carousel.Previous>
          <Carousel.Next aria-label="Next slide" class={BUTTON_CLASS}>
            Next
          </Carousel.Next>
        </div>

        <Carousel.AutoplayTrigger class={BUTTON_CLASS}>
          <span class="in-data-[playing]:hidden">Play</span>
          <span class="hidden in-data-[playing]:inline">Pause</span>
        </Carousel.AutoplayTrigger>
      </div>
    </Carousel.Root>
  )
}

import { Carousel } from 'brace-ui/carousel'
import { DirectionProvider } from 'brace-ui/direction-provider'
import { Switch } from 'brace-ui/switch'
import { createSignal, For } from 'solid-js'

const SLIDES = [
  { id: '01', title: 'Slide 1', subtitle: 'Loops seamlessly in the same scroll direction' },
  { id: '02', title: 'Slide 2', subtitle: 'Navigate with buttons, keyboard, or pointer drag' },
  { id: '03', title: 'Slide 3', subtitle: 'Native CSS scroll-snap alignment' },
  { id: '04', title: 'Slide 4', subtitle: 'Continues forward into Slide 1 at the end' },
]

const TRIGGER_CLASS =
  'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-none border border-neutral-950 bg-white text-neutral-950 select-none hover:not-data-[disabled]:bg-neutral-100 active:not-data-[disabled]:bg-neutral-200 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-neutral-950 data-[disabled]:cursor-not-allowed data-[disabled]:border-neutral-400 data-[disabled]:text-neutral-400 dark:border-white dark:bg-neutral-950 dark:text-white dark:hover:not-data-[disabled]:bg-neutral-800 dark:active:not-data-[disabled]:bg-neutral-700 dark:focus-visible:outline-white dark:data-[disabled]:border-neutral-600 dark:data-[disabled]:text-neutral-600'

export function CarouselLoopDemo() {
  const [rtl, setRtl] = createSignal(false)
  const direction = () => (rtl() ? 'rtl' : 'ltr')
  return (
    <div class="w-full max-w-md space-y-3">
      <label class="inline-flex cursor-pointer items-center gap-2 text-sm">
        <Switch.Root
          checked={rtl()}
          onCheckedChange={(value) => setRtl(value)}
          class="flex h-5 w-9 shrink-0 border border-neutral-950 bg-white p-0.5 transition-colors duration-150 ease-[ease] dark:border-white dark:bg-neutral-950 data-[checked]:bg-neutral-950 dark:data-[checked]:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white"
        >
          <Switch.Thumb class="size-3.5 bg-neutral-950 transition-[translate,background-color] duration-150 ease-[ease] data-[checked]:translate-x-4 data-[checked]:bg-white dark:bg-white dark:data-[checked]:bg-neutral-950" />
        </Switch.Root>
        Right to left
      </label>
      <DirectionProvider direction={direction()}>
        <Carousel.Root
          dir={direction()}
          aria-label="Looping carousel"
          loop
          class="w-full max-w-md space-y-3"
        >
          <Carousel.Viewport class="cursor-grab border border-neutral-950 bg-neutral-50 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden data-[dragging]:cursor-grabbing dark:border-white dark:bg-neutral-900">
            <Carousel.Track>
              <For each={SLIDES}>
                {(slide) => (
                  <Carousel.Item class="flex h-44 w-full flex-col items-center justify-center gap-1 p-6 text-center select-none">
                    <span class="font-mono text-xs text-neutral-500 dark:text-neutral-400">
                      {slide.id}
                    </span>
                    <span class="text-lg font-medium text-neutral-950 dark:text-white">
                      {slide.title}
                    </span>
                    <span class="text-sm text-neutral-600 dark:text-neutral-300">
                      {slide.subtitle}
                    </span>
                  </Carousel.Item>
                )}
              </For>
            </Carousel.Track>
          </Carousel.Viewport>

          <div class="flex items-center justify-between gap-3">
            <div class="flex items-center gap-1.5">
              <Carousel.Previous aria-label="Previous slide" class={TRIGGER_CLASS}>
                <ChevronLeftIcon />
              </Carousel.Previous>
              <Carousel.Next aria-label="Next slide" class={TRIGGER_CLASS}>
                <ChevronRightIcon />
              </Carousel.Next>
            </div>

            <Carousel.IndicatorGroup class="flex items-center gap-1.5">
              <For each={SLIDES}>
                {(_, idx) => (
                  <Carousel.Indicator
                    index={idx()}
                    aria-label={`Go to slide ${idx() + 1}`}
                    class="h-2.5 w-2.5 rounded-none border border-neutral-950 bg-white transition-colors hover:bg-neutral-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 data-[active]:bg-neutral-950 dark:border-white dark:bg-neutral-950 dark:hover:bg-neutral-800 dark:focus-visible:outline-white dark:data-[active]:bg-white"
                  />
                )}
              </For>
            </Carousel.IndicatorGroup>
          </div>
        </Carousel.Root>
      </DirectionProvider>
    </div>
  )
}

function ChevronLeftIcon() {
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
      <path d="M10 3.5 5.5 8l4.5 4.5" />
    </svg>
  )
}

function ChevronRightIcon() {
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
      <path d="M6 3.5 10.5 8 6 12.5" />
    </svg>
  )
}

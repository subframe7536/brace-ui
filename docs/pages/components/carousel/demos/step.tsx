import { Carousel } from 'brace-ui/carousel'
import { For, createSignal } from 'solid-js'

const SLIDES = [
  { id: '01', title: 'Overview', subtitle: 'Configure how many slides move per step' },
  { id: '02', title: 'Multi-step', subtitle: 'Jump across multiple slides in one motion' },
  { id: '03', title: 'Scroll Snap', subtitle: 'Smooth native CSS scroll-snap alignment' },
  { id: '04', title: 'Draggable', subtitle: 'Toggle pointer dragging on or off anytime' },
  {
    id: '05',
    title: 'Stretch Indicator',
    subtitle: 'Active indicator stretches and retracts across steps',
  },
  { id: '06', title: 'Accessible', subtitle: 'Full keyboard, ARIA, and reduced-motion support' },
]

const STEP_OPTIONS = [1, 2, 3] as const

const TRIGGER_CLASS =
  'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-none border border-neutral-950 bg-white text-neutral-950 select-none hover:not-data-[disabled]:bg-neutral-100 active:not-data-[disabled]:bg-neutral-200 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-neutral-950 data-[disabled]:cursor-not-allowed data-[disabled]:border-neutral-400 data-[disabled]:text-neutral-400 dark:border-white dark:bg-neutral-950 dark:text-white dark:hover:not-data-[disabled]:bg-neutral-800 dark:active:not-data-[disabled]:bg-neutral-700 dark:focus-visible:outline-white dark:data-[disabled]:border-neutral-600 dark:data-[disabled]:text-neutral-600'

const CONTROL_BUTTON_CLASS =
  'inline-flex h-7 items-center justify-center rounded-none border border-neutral-950 bg-white px-2 text-xs font-normal text-neutral-950 select-none hover:not-data-[active]:bg-neutral-100 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-neutral-950 data-[active]:bg-neutral-950 data-[active]:text-white data-[active]:hover:bg-neutral-800 dark:border-white dark:bg-neutral-950 dark:text-white dark:hover:not-data-[active]:bg-neutral-800 dark:focus-visible:outline-white dark:data-[active]:bg-white dark:data-[active]:text-neutral-950 dark:data-[active]:hover:bg-neutral-200'

export function CarouselStepDemo() {
  const [step, setStep] = createSignal<number>(2)
  const [draggable, setDraggable] = createSignal(true)
  const [activeIndex, setActiveIndex] = createSignal(0)
  const [direction, setDirection] = createSignal<'forward' | 'backward'>('forward')

  const handleIndexChange = (nextIndex: number) => {
    const prev = activeIndex()
    if (nextIndex !== prev) {
      setDirection(nextIndex > prev ? 'forward' : 'backward')
      setActiveIndex(nextIndex)
    }
  }

  return (
    <div class="w-full max-w-md space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div class="flex items-center gap-1.5">
          <span class="text-neutral-600 dark:text-neutral-400">Step</span>
          <For each={STEP_OPTIONS}>
            {(value) => (
              <button
                type="button"
                class={CONTROL_BUTTON_CLASS}
                aria-pressed={step() === value ? 'true' : 'false'}
                data-active={step() === value ? '' : undefined}
                onClick={() => setStep(value)}
              >
                {value}
              </button>
            )}
          </For>
        </div>

        <button
          type="button"
          class={CONTROL_BUTTON_CLASS}
          aria-pressed={draggable() ? 'true' : 'false'}
          data-active={draggable() ? '' : undefined}
          onClick={() => setDraggable((prev) => !prev)}
        >
          {draggable() ? 'Draggable: On' : 'Draggable: Off'}
        </button>
      </div>

      <Carousel.Root
        aria-label="Multi-step slides"
        step={step()}
        draggable={draggable()}
        onIndexChange={handleIndexChange}
        class="space-y-3"
      >
        <Carousel.Viewport class="border border-neutral-950 bg-neutral-50 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden data-[draggable]:cursor-grab data-[dragging]:cursor-grabbing dark:border-white dark:bg-neutral-900">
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
            <Carousel.Previous aria-label="Previous slides" class={TRIGGER_CLASS}>
              <ChevronLeftIcon />
            </Carousel.Previous>
            <Carousel.Next aria-label="Next slides" class={TRIGGER_CLASS}>
              <ChevronRightIcon />
            </Carousel.Next>
          </div>

          <Carousel.IndicatorGroup class="relative inline-flex items-center gap-1.5">
            <For each={SLIDES}>
              {(slide, idx) => (
                <Carousel.Indicator
                  index={idx()}
                  aria-label={`Go to slide ${idx() + 1}: ${slide.title}`}
                  class="h-2.5 w-2.5 shrink-0 cursor-pointer rounded-none border border-neutral-950 bg-white transition-colors hover:bg-neutral-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:border-white dark:bg-neutral-950 dark:hover:bg-neutral-800 dark:focus-visible:outline-white"
                />
              )}
            </For>
            <span
              aria-hidden="true"
              class="pointer-events-none absolute top-0 bottom-0 z-1 rounded-none bg-neutral-950 transition-[left,right] duration-220 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none dark:bg-white"
              style={{
                left: `${activeIndex()}rem`,
                right: `${SLIDES.length - 1 - activeIndex()}rem`,
                'transition-delay': direction() === 'forward' ? '110ms, 0ms' : '0ms, 110ms',
              }}
            />
          </Carousel.IndicatorGroup>
        </div>
      </Carousel.Root>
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

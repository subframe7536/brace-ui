import { Rating } from 'brace-ui/rating'
import { createSignal, For } from 'solid-js'

const ITEMS = [1, 2, 3, 4, 5] as const

export function RatingHalfDemo() {
  const [value, setValue] = createSignal(3.5)
  const [hoverValue, setHoverValue] = createSignal<number | null>(null)

  const activeLabel = () => {
    const active = hoverValue() ?? value()
    return `${active.toFixed(1)} / 5.0`
  }

  return (
    <Rating.Root
      value={value()}
      onValueChange={setValue}
      hoverValue={hoverValue()}
      onHoverValueChange={setHoverValue}
      allowHalf
      allowClear
      class="flex flex-col items-start gap-2"
    >
      <div class="flex items-center gap-3">
        <Rating.Label class="text-sm font-bold text-neutral-950 select-none dark:text-white">
          Half-star precision
        </Rating.Label>
        <Rating.Value class="text-xs font-mono text-neutral-600 dark:text-neutral-400">
          {activeLabel()}
        </Rating.Value>
      </div>
      <Rating.Control class="inline-flex items-center gap-1">
        <For each={ITEMS}>
          {(index) => (
            <Rating.Item
              index={index}
              class="group relative inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-none focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-neutral-950 dark:focus-visible:outline-white"
            >
              <Rating.ItemIndicator class="relative inline-flex h-6 w-6 items-center justify-center">
                <StarIcon class="text-neutral-300 dark:text-neutral-700" />
                <span class="pointer-events-none absolute inset-y-0 start-0 inline-flex w-0 items-center justify-start overflow-hidden text-amber-500 opacity-0 group-data-[filled]:w-full group-data-[filled]:opacity-100 group-data-[half]:w-1/2 group-data-[half]:opacity-100 dark:text-amber-400">
                  <StarIcon class="shrink-0" />
                </span>
              </Rating.ItemIndicator>
            </Rating.Item>
          )}
        </For>
      </Rating.Control>
    </Rating.Root>
  )
}

function StarIcon(props: { class?: string }) {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      class={['block shrink-0', props.class]}
    >
      <path d="M12 2.25l2.92 5.92 6.53.95-4.72 4.6 1.11 6.5L12 17.15l-5.84 3.07 1.11-6.5-4.72-4.6 6.53-.95L12 2.25z" />
    </svg>
  )
}

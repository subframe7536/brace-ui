import { Rating } from 'brace-ui/rating'
import { For } from 'solid-js'

const ITEMS = [1, 2, 3, 4, 5] as const

export function RatingBasicDemo() {
  return (
    <Rating.Root defaultValue={3} class="flex flex-col items-start gap-2">
      <div class="flex items-center gap-3">
        <Rating.Label class="text-sm font-bold text-neutral-950 select-none dark:text-white">
          Rate this component
        </Rating.Label>
        <Rating.Value class="text-xs font-mono text-neutral-600 dark:text-neutral-400">
          {(value, state) => `${value} / ${state.count}`}
        </Rating.Value>
      </div>
      <Rating.Control class="inline-flex items-center gap-1">
        <For each={ITEMS}>
          {(index) => (
            <Rating.Item
              index={index}
              class="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-none text-neutral-300 transition-[color,transform] duration-100 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-neutral-950 data-[filled]:text-amber-500 data-[highlighted]:scale-110 data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50 dark:text-neutral-700 dark:focus-visible:outline-white dark:data-[filled]:text-amber-400"
            >
              <Rating.ItemIndicator class="inline-flex items-center justify-center">
                <StarIcon />
              </Rating.ItemIndicator>
            </Rating.Item>
          )}
        </For>
      </Rating.Control>
    </Rating.Root>
  )
}

function StarIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      class="block shrink-0"
    >
      <path d="M12 2.25l2.92 5.92 6.53.95-4.72 4.6 1.11 6.5L12 17.15l-5.84 3.07 1.11-6.5-4.72-4.6 6.53-.95L12 2.25z" />
    </svg>
  )
}

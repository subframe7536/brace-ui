import { Rating } from 'brace-ui/rating'
import { createSignal, For } from 'solid-js'

const ITEMS = [1, 2, 3, 4, 5] as const

export function RatingClearDemo() {
  const [value, setValue] = createSignal(3)

  return (
    <div class="flex flex-col items-start gap-2">
      <Rating.Root
        value={value()}
        onValueChange={setValue}
        allowClear
        class="flex flex-col items-start gap-2"
      >
        <div class="flex items-center gap-3">
          <Rating.Label class="text-sm font-bold text-neutral-950 select-none dark:text-white">
            Clearable rating
          </Rating.Label>
          <Rating.Value class="text-xs font-mono text-neutral-600 dark:text-neutral-400">
            {(current, state) => (current === 0 ? 'Not rated' : `${current} / ${state.count}`)}
          </Rating.Value>
        </div>
        <div class="flex items-center gap-3">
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
          <button
            type="button"
            disabled={value() === 0}
            onClick={() => setValue(0)}
            class="inline-flex h-7 cursor-pointer items-center justify-center border border-neutral-950 bg-white px-2.5 text-xs font-medium text-neutral-950 hover:bg-neutral-100 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-neutral-950 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white dark:bg-neutral-950 dark:text-white dark:hover:bg-neutral-800 dark:focus-visible:outline-white"
          >
            Clear
          </button>
        </div>
      </Rating.Root>
      <p class="m-0 text-xs text-neutral-600 dark:text-neutral-400">
        Click the selected star again or press Backspace, Delete, or 0 to clear.
      </p>
    </div>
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

import { Field } from 'brace-ui/field'
import { Form } from 'brace-ui/form'
import { Rating } from 'brace-ui/rating'
import { createSignal, For, Show } from 'solid-js'

const ITEMS = [1, 2, 3, 4, 5] as const

export function RatingFormDemo() {
  const [submitted, setSubmitted] = createSignal<string | null>(null)

  return (
    <div class="flex flex-col items-start gap-6">
      <div class="flex flex-col items-start gap-1.5">
        <span class="text-xs font-medium tracking-wide text-neutral-500 uppercase dark:text-neutral-400">
          Read-only summary
        </span>
        <Rating.Root defaultValue={4.5} allowHalf readOnly class="flex items-center gap-2">
          <Rating.Control
            aria-label="Average customer rating"
            class="inline-flex items-center gap-0.5"
          >
            <For each={ITEMS}>
              {(index) => (
                <Rating.Item
                  index={index}
                  class="group relative inline-flex h-5 w-5 items-center justify-center"
                >
                  <Rating.ItemIndicator class="relative inline-flex h-5 w-5 items-center justify-center">
                    <StarIcon class="text-neutral-300 dark:text-neutral-700" />
                    <span class="pointer-events-none absolute inset-y-0 start-0 inline-flex w-0 items-center justify-start overflow-hidden text-amber-500 opacity-0 group-data-[filled]:w-full group-data-[filled]:opacity-100 group-data-[half]:w-1/2 group-data-[half]:opacity-100 dark:text-amber-400">
                      <StarIcon class="shrink-0" />
                    </span>
                  </Rating.ItemIndicator>
                </Rating.Item>
              )}
            </For>
          </Rating.Control>
          <Rating.Value class="text-xs font-mono text-neutral-600 dark:text-neutral-400">
            {(value, state) => `${value.toFixed(1)} / ${state.count}`}
          </Rating.Value>
        </Rating.Root>
      </div>

      <Form
        onSubmit={(event) => {
          event.preventDefault()
          const formData = new FormData(event.currentTarget)
          setSubmitted(String(formData.get('reviewRating') ?? ''))
        }}
        onReset={() => setSubmitted(null)}
        class="flex flex-col items-start gap-3"
      >
        <Field.Root name="reviewRating" class="flex flex-col items-start gap-1.5">
          <Field.Label class="text-sm font-bold text-neutral-950 select-none dark:text-white">
            Your review rating
          </Field.Label>
          <Rating.Root defaultValue={4} required>
            <Rating.Control class="inline-flex items-center gap-1">
              <For each={ITEMS}>
                {(index) => (
                  <Rating.Item
                    index={index}
                    class="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-none text-neutral-300 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-neutral-950 data-[filled]:text-amber-500 dark:text-neutral-700 dark:focus-visible:outline-white dark:data-[filled]:text-amber-400"
                  >
                    <Rating.ItemIndicator class="inline-flex items-center justify-center">
                      <StarIcon />
                    </Rating.ItemIndicator>
                  </Rating.Item>
                )}
              </For>
            </Rating.Control>
          </Rating.Root>
          <Field.Description class="text-xs text-neutral-600 dark:text-neutral-400">
            Select a score and submit or reset the form.
          </Field.Description>
        </Field.Root>

        <div class="flex items-center gap-2">
          <button
            type="submit"
            class="inline-flex h-8 items-center justify-center border border-neutral-950 bg-neutral-950 px-3 text-xs font-medium text-white hover:bg-neutral-800 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-neutral-950 dark:border-white dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200 dark:focus-visible:outline-white"
          >
            Submit
          </button>
          <button
            type="reset"
            class="inline-flex h-8 items-center justify-center border border-neutral-950 bg-white px-3 text-xs font-medium text-neutral-950 hover:bg-neutral-100 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-neutral-950 dark:border-white dark:bg-neutral-950 dark:text-white dark:hover:bg-neutral-800 dark:focus-visible:outline-white"
          >
            Reset
          </button>
          <Show when={submitted() !== null}>
            <span class="text-xs font-mono text-neutral-600 dark:text-neutral-400">
              Submitted: {submitted()}
            </span>
          </Show>
        </div>
      </Form>
    </div>
  )
}

function StarIcon(props: { class?: string }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      class={['block shrink-0', props.class]}
    >
      <path d="M12 2.25l2.92 5.92 6.53.95-4.72 4.6 1.11 6.5L12 17.15l-5.84 3.07 1.11-6.5-4.72-4.6 6.53-.95L12 2.25z" />
    </svg>
  )
}

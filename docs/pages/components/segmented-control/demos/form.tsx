import { Field } from 'brace-ui/field'
import { Form } from 'brace-ui/form'
import { SegmentedControl } from 'brace-ui/segmented-control'
import { createSignal, Show } from 'solid-js'

const rootClass =
  'relative isolate inline-flex items-center border border-neutral-950 bg-neutral-100 p-0.5 dark:border-white dark:bg-neutral-900'

const indicatorClass =
  'pointer-events-none absolute -z-1 border border-neutral-950 bg-white top-(--segmented-control-indicator-top) left-(--segmented-control-indicator-left) w-(--segmented-control-indicator-width) h-(--segmented-control-indicator-height) transition-[top,left,width,height] duration-200 ease-out data-[activation-direction=none]:transition-none opacity-0 data-[visible]:opacity-100 dark:border-white dark:bg-neutral-950'

const itemClass =
  'relative z-1 flex h-8 items-center justify-center bg-transparent px-3 text-sm font-medium text-neutral-600 outline-none select-none transition-colors hover:text-neutral-950 focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-2 focus-visible:outline-neutral-950 data-[checked]:text-neutral-950 dark:text-neutral-400 dark:hover:text-white dark:focus-visible:outline-white dark:data-[checked]:text-white'

export function SegmentedControlFormDemo() {
  const [submitted, setSubmitted] = createSignal<string | null>(null)

  return (
    <Form
      class="flex w-full max-w-sm flex-col items-start gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        const formData = new FormData(event.currentTarget)
        setSubmitted(
          `theme=${String(formData.get('theme'))}, density=${String(formData.get('density'))}`,
        )
      }}
      onReset={() => setSubmitted(null)}
    >
      <Field.Root name="theme" class="flex flex-col items-start gap-1.5">
        <Field.Label class="text-sm font-bold text-neutral-950 select-none dark:text-white">
          Theme
        </Field.Label>
        <SegmentedControl.Root defaultValue="light" required class={rootClass}>
          <SegmentedControl.Indicator class={indicatorClass} />
          <SegmentedControl.Item value="light" class={itemClass}>
            Light
          </SegmentedControl.Item>
          <SegmentedControl.Item value="dark" class={itemClass}>
            Dark
          </SegmentedControl.Item>
        </SegmentedControl.Root>
      </Field.Root>

      <Field.Root name="density" class="flex flex-col items-start gap-1.5">
        <Field.Label class="text-sm font-bold text-neutral-950 select-none dark:text-white">
          Density
        </Field.Label>
        <SegmentedControl.Root defaultValue="comfortable" class={rootClass}>
          <SegmentedControl.Indicator class={indicatorClass} />
          <SegmentedControl.Item value="comfortable" class={itemClass}>
            Comfortable
          </SegmentedControl.Item>
          <SegmentedControl.Item value="compact" class={itemClass}>
            Compact
          </SegmentedControl.Item>
        </SegmentedControl.Root>
      </Field.Root>

      <div class="flex items-center gap-2">
        <button
          type="submit"
          class="inline-flex h-8 items-center justify-center border border-neutral-950 bg-neutral-950 px-3 text-xs font-medium text-white hover:bg-neutral-800 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-neutral-950 dark:border-white dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200 dark:focus-visible:outline-white"
        >
          Save
        </button>
        <button
          type="reset"
          class="inline-flex h-8 items-center justify-center border border-neutral-950 bg-white px-3 text-xs font-medium text-neutral-950 hover:bg-neutral-100 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-neutral-950 dark:border-white dark:bg-neutral-950 dark:text-white dark:hover:bg-neutral-800 dark:focus-visible:outline-white"
        >
          Reset
        </button>
      </div>

      <p
        class="min-h-4 text-xs leading-4 text-neutral-600 dark:text-neutral-400"
        aria-live="polite"
      >
        <Show when={submitted()} fallback="Not submitted yet.">
          {(value) => (
            <>
              Submitted: <span class="font-mono text-neutral-950 dark:text-white">{value()}</span>
            </>
          )}
        </Show>
      </p>
    </Form>
  )
}

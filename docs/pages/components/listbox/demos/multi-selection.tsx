import { Listbox } from 'brace-ui/listbox'
import { createSignal, For } from 'solid-js'

const LABELS = [
  { label: 'Bug', value: 'bug' },
  { label: 'Design', value: 'design' },
  { label: 'Docs', value: 'docs' },
  { label: 'Feature', value: 'feature' },
  { label: 'Good first issue', value: 'good-first-issue' },
  { label: 'Performance', value: 'performance' },
  { label: 'Question', value: 'question' },
  { label: 'Security', value: 'security' },
  { label: 'Tests', value: 'tests' },
] as const

export default function ExampleListboxMultiSelection() {
  const [value, setValue] = createSignal<Array<string>>(['bug', 'performance'])

  return (
    <Listbox.Root multiple value={value()} onValueChange={setValue}>
      <div class="w-64 border border-neutral-950 bg-white text-neutral-950 dark:border-white dark:bg-neutral-950 dark:text-white has-[[role=listbox]:focus-visible]:outline-2 has-[[role=listbox]:focus-visible]:-outline-offset-1 has-[[role=listbox]:focus-visible]:outline-neutral-950 dark:has-[[role=listbox]:focus-visible]:outline-white">
        <div class="flex items-baseline justify-between gap-4 border-b border-neutral-200 px-3.5 py-3 dark:border-neutral-800">
          <Listbox.Label class="cursor-default text-sm font-bold">Labels</Listbox.Label>
          <span class="text-sm tabular-nums">
            {value().length} of {LABELS.length} selected
          </span>
        </div>
        <Listbox.List class="max-h-80 overflow-y-auto outline-hidden">
          <For each={LABELS}>
            {(item) => (
              <Listbox.Item
                value={item.value}
                class="grid cursor-default grid-cols-[1rem_1fr] items-center gap-3 px-3.5 py-1.5 text-sm outline-0 select-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white hover:bg-neutral-100 dark:hover:bg-neutral-800 data-disabled:text-neutral-500 dark:data-disabled:text-neutral-400"
              >
                <Listbox.ItemIndicator class="col-start-1">
                  <CheckIcon />
                </Listbox.ItemIndicator>
                <span class="col-start-2">{item.label}</span>
              </Listbox.Item>
            )}
          </For>
        </Listbox.List>
      </div>
    </Listbox.Root>
  )
}

function CheckIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      style={{ display: 'block' }}
    >
      <path d="m2.5 8.5 4 4 7-9" />
    </svg>
  )
}

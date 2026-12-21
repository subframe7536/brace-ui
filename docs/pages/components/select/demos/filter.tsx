import type { JSX } from '@solidjs/web'
import { Select } from 'brace-ui/select'
import { For } from 'solid-js'

const countries = [
  { value: 'ar', label: 'Argentina' },
  { value: 'au', label: 'Australia' },
  { value: 'br', label: 'Brazil' },
  { value: 'ca', label: 'Canada' },
  { value: 'fr', label: 'France' },
  { value: 'de', label: 'Germany' },
  { value: 'in', label: 'India' },
  { value: 'jp', label: 'Japan' },
  { value: 'mx', label: 'Mexico' },
  { value: 'nl', label: 'Netherlands' },
  { value: 'es', label: 'Spain' },
  { value: 'gb', label: 'United Kingdom' },
]

const languages = [
  { value: 'en', label: 'English' },
  { value: 'fr', label: 'French' },
  { value: 'de', label: 'German' },
  { value: 'hi', label: 'Hindi' },
  { value: 'ja', label: 'Japanese' },
  { value: 'pt', label: 'Portuguese' },
  { value: 'es', label: 'Spanish' },
]

function renderLanguages(value: unknown) {
  const list = Array.isArray(value) ? (value as Array<string>) : []
  if (list.length === 0) {
    return 'Select languages'
  }

  const first = languages.find((language) => language.value === list[0])?.label
  const additional = list.length > 1 ? ` (+${list.length - 1} more)` : ''
  return `${first ?? list[0]}${additional}`
}

export default function ExampleSelectFilter(): JSX.Element {
  return (
    <div class="flex flex-wrap gap-4">
      <div class="flex flex-col items-start gap-1">
        <Select.FilterProvider>
          <Select.Root items={countries}>
            <Select.Label class="cursor-default text-sm font-bold text-neutral-950 dark:text-white">
              Country
            </Select.Label>
            <Select.Trigger class="flex h-8 min-w-48 items-center justify-between gap-3 pl-2 pr-1 text-sm leading-none whitespace-nowrap border border-neutral-950 dark:border-white bg-white dark:bg-neutral-950 text-neutral-950 dark:text-white select-none hover:not-data-disabled:bg-neutral-100 dark:hover:not-data-disabled:bg-neutral-800 active:not-data-disabled:bg-neutral-200 dark:active:not-data-disabled:bg-neutral-700 data-disabled:border-neutral-500 data-disabled:text-neutral-500 disabled:border-neutral-500 disabled:text-neutral-500 dark:data-disabled:border-neutral-400 dark:data-disabled:text-neutral-400 data-pressed:bg-neutral-100 dark:data-pressed:bg-neutral-800 font-normal focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-neutral-950 dark:focus-visible:outline-white">
              <Select.Value
                class="data-placeholder:text-neutral-500 dark:data-placeholder:text-neutral-400"
                placeholder="Select country"
              />
              <Select.Icon>
                <CaretUpDownIcon />
              </Select.Icon>
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner class="z-10 outline-hidden" sideOffset={4}>
                <FilterablePopup
                  items={countries}
                  inputLabel="Filter countries"
                  placeholder="e.g. Japan"
                  emptyText="No countries found."
                />
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </Select.FilterProvider>
      </div>

      <div class="flex flex-col items-start gap-1">
        <Select.FilterProvider>
          <Select.Root multiple items={languages} defaultValue={['en']}>
            <Select.Label class="cursor-default text-sm font-bold text-neutral-950 dark:text-white">
              Languages
            </Select.Label>
            <Select.Trigger class="flex h-8 min-w-48 items-center justify-between gap-3 pl-2 pr-1 text-sm leading-none whitespace-nowrap border border-neutral-950 dark:border-white bg-white dark:bg-neutral-950 text-neutral-950 dark:text-white select-none hover:not-data-disabled:bg-neutral-100 dark:hover:not-data-disabled:bg-neutral-800 active:not-data-disabled:bg-neutral-200 dark:active:not-data-disabled:bg-neutral-700 data-disabled:border-neutral-500 data-disabled:text-neutral-500 disabled:border-neutral-500 disabled:text-neutral-500 dark:data-disabled:border-neutral-400 dark:data-disabled:text-neutral-400 data-pressed:bg-neutral-100 dark:data-pressed:bg-neutral-800 font-normal focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-neutral-950 dark:focus-visible:outline-white">
              <Select.Value class="data-placeholder:text-neutral-500 dark:data-placeholder:text-neutral-400">
                {renderLanguages}
              </Select.Value>
              <Select.Icon>
                <CaretUpDownIcon />
              </Select.Icon>
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner class="z-10 outline-hidden" sideOffset={4}>
                <FilterablePopup
                  items={languages}
                  inputLabel="Filter languages"
                  placeholder="e.g. French"
                  emptyText="No languages found."
                />
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </Select.FilterProvider>
      </div>
    </div>
  )
}

interface FilterablePopupProps {
  items: ReadonlyArray<{ value: string; label: string }>
  inputLabel: string
  placeholder: string
  emptyText: string
}

function FilterablePopup(props: FilterablePopupProps) {
  return (
    <Select.Popup class="min-w-[var(--anchor-width)] origin-[var(--transform-origin)] bg-clip-padding border border-neutral-950 bg-white text-neutral-950 outline-hidden shadow-[0.25rem_0.25rem_0] shadow-black/12 transition-[scale,opacity] duration-100 ease-out data-ending-style:scale-[0.98] data-ending-style:opacity-0 data-starting-style:scale-[0.98] data-starting-style:opacity-0 dark:border-white dark:bg-neutral-950 dark:text-white dark:shadow-none">
      <div class="flex items-center border-b border-neutral-300 has-data-highlighted:border-neutral-950 has-data-highlighted:ring-1 has-data-highlighted:ring-neutral-950 has-data-highlighted:ring-inset dark:border-neutral-700 dark:has-data-highlighted:border-white dark:has-data-highlighted:ring-white">
        <Select.Input
          class="min-h-8 w-0 flex-1 bg-transparent px-2.5 text-sm leading-none outline-hidden placeholder:text-neutral-500 dark:placeholder:text-neutral-400"
          aria-label={props.inputLabel}
          placeholder={props.placeholder}
        />
        <Select.Clear class="flex size-8 items-center justify-center bg-transparent">
          <ClearIcon />
        </Select.Clear>
      </div>
      <Select.Empty class="p-3 text-sm text-neutral-500 dark:text-neutral-400">
        {props.emptyText}
      </Select.Empty>
      <Select.List class="relative max-h-[min(16rem,calc(var(--available-height)-2.0625rem))] overflow-y-auto py-1 outline-hidden scroll-py-1 empty:py-0">
        <For each={props.items}>
          {({ label, value }) => (
            <Select.Item
              value={value}
              class="grid cursor-default grid-cols-[1rem_1fr] items-center gap-2 py-1.5 pr-4 pl-2.5 text-sm outline-hidden select-none data-highlighted:bg-neutral-950 data-highlighted:text-white dark:data-highlighted:bg-white dark:data-highlighted:text-neutral-950"
            >
              <Select.ItemIndicator class="col-start-1">
                <CheckIcon />
              </Select.ItemIndicator>
              <Select.ItemText class="col-start-2">{label}</Select.ItemText>
            </Select.Item>
          )}
        </For>
      </Select.List>
    </Select.Popup>
  )
}

function CaretUpDownIcon(props: JSX.IntrinsicElements['svg']) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="currentColor"
      style={{ display: 'block' }}
      {...props}
    >
      <path d="M11 10H5l3 3.5zm0-4H5l3-3.5z" />
    </svg>
  )
}

function CheckIcon(props: JSX.IntrinsicElements['svg']) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      style={{ display: 'block' }}
      {...props}
    >
      <path d="m2.5 8.5 4 4 7-9" />
    </svg>
  )
}

function ClearIcon(props: JSX.IntrinsicElements['svg']) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      style={{ display: 'block' }}
      {...props}
    >
      <path d="m3.5 3.5 9 9m0-9-9 9" />
    </svg>
  )
}

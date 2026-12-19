import { ListboxPreview as Listbox } from 'brace-ui/listbox'
import { For } from 'solid-js'

const FONTS = [
  { value: 'sans', label: 'Sans-serif' },
  { value: 'serif', label: 'Serif' },
  { value: 'mono', label: 'Monospace' },
  { value: 'cursive', label: 'Cursive' },
] as const

export function ListboxHeroDemo() {
  return (
    <div class="flex w-full max-w-64 flex-col gap-1.5">
      <Listbox.Root defaultValue="sans">
        <Listbox.Label class="text-sm font-bold text-neutral-950 select-none dark:text-white">
          Font
        </Listbox.Label>
        <Listbox.List class="flex flex-col border border-neutral-950 bg-white p-1 text-neutral-950 outline-none dark:border-white dark:bg-neutral-950 dark:text-white">
          <For each={FONTS}>
            {(font) => (
              <Listbox.Item
                value={font.value}
                class="flex cursor-default items-center gap-2 px-2 py-1.5 text-sm select-none outline-none hover:bg-neutral-100 data-[highlighted]:outline-2 data-[highlighted]:-outline-offset-2 data-[highlighted]:outline-neutral-950 data-[selected]:font-bold dark:hover:bg-neutral-900 dark:data-[highlighted]:outline-white"
              >
                <span class="grid h-4 w-4 shrink-0 place-items-center">
                  <Listbox.ItemIndicator>
                    <CheckIcon />
                  </Listbox.ItemIndicator>
                </span>
                <span>{font.label}</span>
              </Listbox.Item>
            )}
          </For>
        </Listbox.List>
      </Listbox.Root>
    </div>
  )
}

function CheckIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" class="block">
      <path
        d="M2.25 6.5L4.75 9L9.75 3.25"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linecap="square"
      />
    </svg>
  )
}

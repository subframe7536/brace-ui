import { ListboxPreview as Listbox } from 'brace-ui/listbox'
import { For } from 'solid-js'

const GROUPS = [
  {
    label: 'Fruits',
    items: [
      { value: 'apple', label: 'Apple' },
      { value: 'banana', label: 'Banana' },
      { value: 'cherry', label: 'Cherry' },
    ],
  },
  {
    label: 'Vegetables',
    items: [
      { value: 'carrot', label: 'Carrot' },
      { value: 'spinach', label: 'Spinach' },
    ],
  },
] as const

export function ListboxGroupedDemo() {
  return (
    <div class="flex w-full max-w-64 flex-col gap-1.5">
      <Listbox.Root defaultValue="apple">
        <Listbox.Label class="text-sm font-bold text-neutral-950 select-none dark:text-white">
          Produce
        </Listbox.Label>
        <Listbox.List class="flex flex-col gap-1 border border-neutral-950 bg-white p-1 text-neutral-950 outline-none dark:border-white dark:bg-neutral-950 dark:text-white">
          <For each={GROUPS}>
            {(group) => (
              <Listbox.Group class="flex flex-col">
                <Listbox.GroupLabel class="px-2 py-1 text-xs font-bold tracking-wider text-neutral-500 uppercase select-none dark:text-neutral-400">
                  {group.label}
                </Listbox.GroupLabel>
                <For each={group.items}>
                  {(item) => (
                    <Listbox.Item
                      value={item.value}
                      class="flex cursor-default items-center gap-2 px-2 py-1.5 text-sm select-none outline-none hover:bg-neutral-100 data-[highlighted]:outline-2 data-[highlighted]:-outline-offset-2 data-[highlighted]:outline-neutral-950 data-[selected]:font-bold dark:hover:bg-neutral-900 dark:data-[highlighted]:outline-white"
                    >
                      <span class="grid h-4 w-4 shrink-0 place-items-center">
                        <Listbox.ItemIndicator>
                          <CheckIcon />
                        </Listbox.ItemIndicator>
                      </span>
                      <span>{item.label}</span>
                    </Listbox.Item>
                  )}
                </For>
              </Listbox.Group>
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

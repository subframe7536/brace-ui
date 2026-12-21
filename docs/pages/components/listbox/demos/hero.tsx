import { Listbox } from 'brace-ui/listbox'
import { For } from 'solid-js'

const SONGS = [
  { title: 'Billie Jean', value: 'billie-jean' },
  { title: 'Dancing Queen', value: 'dancing-queen' },
  { title: 'Hotel California', value: 'hotel-california' },
  { title: 'Heroes', value: 'heroes' },
  { title: 'Superstition', value: 'superstition' },
  { title: 'Respect', value: 'respect' },
  { title: 'Blue Monday', value: 'blue-monday' },
  { title: 'Around the World', value: 'around-the-world' },
] as const

export default function ExampleListbox() {
  return (
    <Listbox.Root defaultValue="billie-jean">
      <div class="w-64 border border-neutral-950 bg-white text-neutral-950 dark:border-white dark:bg-neutral-950 dark:text-white has-[[role=listbox]:focus-visible]:outline-2 has-[[role=listbox]:focus-visible]:-outline-offset-1 has-[[role=listbox]:focus-visible]:outline-neutral-950 dark:has-[[role=listbox]:focus-visible]:outline-white">
        <div class="border-b border-neutral-200 px-3.5 py-3 dark:border-neutral-800">
          <Listbox.Label class="cursor-default text-sm font-bold">Playlist</Listbox.Label>
        </div>
        <Listbox.List class="max-h-72 overflow-y-auto outline-hidden">
          <For each={SONGS}>
            {(song) => (
              <Listbox.Item
                value={song.value}
                class="grid cursor-default grid-cols-[1rem_1fr] items-center gap-3 px-3.5 py-1.5 text-sm outline-0 select-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white hover:bg-neutral-100 dark:hover:bg-neutral-800 data-disabled:text-neutral-500 dark:data-disabled:text-neutral-400"
              >
                <Listbox.ItemIndicator class="col-start-1">
                  <CheckIcon />
                </Listbox.ItemIndicator>
                <span class="col-start-2">{song.title}</span>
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

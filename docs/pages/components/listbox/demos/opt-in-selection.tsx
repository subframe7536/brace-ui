import { Listbox } from 'brace-ui/listbox'
import { createSignal, For } from 'solid-js'

const SONGS = [
  { title: 'Billie Jean', value: 'billie-jean' },
  { title: 'Dancing Queen', value: 'dancing-queen' },
  { title: 'Like a Prayer', value: 'like-a-prayer' },
  { title: 'Running Up That Hill', value: 'running-up-that-hill' },
  { title: 'Hotel California', value: 'hotel-california' },
  { title: 'London Calling', value: 'london-calling' },
  { title: 'Heroes', value: 'heroes' },
  { title: 'Bohemian Rhapsody', value: 'bohemian-rhapsody' },
] as const

export function ListboxOptInSelectionDemo() {
  const [value, setValue] = createSignal<Array<string>>(['billie-jean'])

  return (
    <Listbox.Root multiple="opt-in" activateOnFocus value={value()} onValueChange={setValue}>
      <div class="w-64 border border-neutral-950 bg-white text-neutral-950 dark:border-white dark:bg-neutral-950 dark:text-white has-[[role=listbox]:focus-visible]:outline-2 has-[[role=listbox]:focus-visible]:-outline-offset-1 has-[[role=listbox]:focus-visible]:outline-neutral-950 dark:has-[[role=listbox]:focus-visible]:outline-white">
        <div class="flex items-baseline justify-between gap-4 border-b border-neutral-200 px-3.5 py-3 dark:border-neutral-800">
          <Listbox.Label class="cursor-default text-sm font-bold">Songs</Listbox.Label>
          <span class="text-sm tabular-nums">
            {value().length} of {SONGS.length} selected
          </span>
        </div>
        <Listbox.List class="max-h-80 overflow-y-auto outline-hidden">
          <For each={SONGS}>
            {(song) => (
              <Listbox.Item
                value={song.value}
                class="block cursor-default px-3.5 py-1.5 text-sm outline-0 select-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white data-[selected]:focus-visible:outline-2 data-[selected]:focus-visible:-outline-offset-4 data-[selected]:focus-visible:outline-current dark:data-[selected]:focus-visible:outline-current [@media(hover:hover)]:hover:not-data-[selected]:bg-neutral-100 dark:[@media(hover:hover)]:hover:not-data-[selected]:bg-neutral-800 data-[selected]:bg-neutral-950 data-[selected]:text-white dark:data-[selected]:bg-white dark:data-[selected]:text-neutral-950 data-[disabled]:text-neutral-500 dark:data-[disabled]:text-neutral-400"
              >
                {song.title}
              </Listbox.Item>
            )}
          </For>
        </Listbox.List>
      </div>
    </Listbox.Root>
  )
}

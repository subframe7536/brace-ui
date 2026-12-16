import type { JSX } from '@solidjs/web'
import { ContextMenu } from 'brace-ui/context-menu'
import { For, Show } from 'solid-js'

const MENU_GROUPS = [
  ['Add to Library', 'Add to Playlist'],
  ['Play Next', 'Play Last'],
  ['Favorite', 'Share'],
] as const

export function BasicContextMenuDemo(): JSX.Element {
  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger class="flex aspect-5/3 w-full max-w-64 items-center justify-center rounded-none border border-neutral-950 bg-white text-neutral-950 select-none text-sm dark:border-white dark:bg-neutral-950 dark:text-white">
        Right click here
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner class="z-50 outline-hidden">
          <ContextMenu.Popup class="origin-(--transform-origin) border border-neutral-950 bg-white py-1 text-neutral-950 shadow-[0.25rem_0.25rem_0] shadow-black/12 outline-hidden transition-[scale,opacity] duration-100 ease-out data-[ending-style]:scale-[0.98] data-[ending-style]:opacity-0 data-[starting-style]:scale-[0.98] data-[starting-style]:opacity-0 dark:border-white dark:bg-neutral-950 dark:text-white dark:shadow-none">
            <For each={MENU_GROUPS}>
              {(group, groupIndex) => (
                <>
                  <Show when={groupIndex() > 0}>
                    <ContextMenu.Separator class="mx-1 my-1 h-px bg-neutral-950 dark:bg-white" />
                  </Show>
                  <For each={group}>
                    {(label) => <ContextMenu.Item class={itemClass}>{label}</ContextMenu.Item>}
                  </For>
                </>
              )}
            </For>
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}

const itemClass =
  "flex cursor-default py-2 pr-8 pl-4 text-sm leading-4 outline-hidden select-none data-[highlighted]:relative data-[highlighted]:z-0 data-[highlighted]:text-white data-[highlighted]:before:absolute data-[highlighted]:before:inset-x-1 data-[highlighted]:before:inset-y-0 data-[highlighted]:before:z-[-1] data-[highlighted]:before:bg-neutral-950 data-[highlighted]:before:content-[''] data-[disabled]:text-neutral-500 dark:data-[highlighted]:text-neutral-950 dark:data-[highlighted]:before:bg-white dark:data-[disabled]:text-neutral-400"

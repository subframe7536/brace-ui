import type { JSX } from '@solidjs/web'
import { Breadcrumbs } from 'brace-ui/breadcrumbs'
import { Menu } from 'brace-ui/menu'
import { createSignal, For } from 'solid-js'

const LINK_CLASS =
  'text-sm text-neutral-600 no-underline transition-colors hover:text-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 data-[current]:font-medium data-[current]:text-neutral-950 dark:text-neutral-400 dark:hover:text-white dark:focus-visible:outline-white dark:data-[current]:text-white'

const MENU_ITEM_CLASS =
  "flex cursor-default py-1.5 pr-6 pl-3 text-sm leading-4 outline-hidden select-none data-[highlighted]:relative data-[highlighted]:z-0 data-[highlighted]:text-white data-[highlighted]:before:absolute data-[highlighted]:before:inset-x-1 data-[highlighted]:before:inset-y-0 data-[highlighted]:before:z-[-1] data-[highlighted]:before:bg-neutral-950 data-[highlighted]:before:content-[''] dark:data-[highlighted]:text-neutral-950 dark:data-[highlighted]:before:bg-white"

const COLLAPSED_ITEMS = ['Documentation', 'Handbook', 'Primitives'] as const

export function BreadcrumbsCollapsedDemo(): JSX.Element {
  const [selected, setSelected] = createSignal<string>('Breadcrumbs')

  return (
    <div class="flex flex-col items-center gap-3">
      <Breadcrumbs.Root aria-label="Collapsed breadcrumb">
        <Breadcrumbs.List class="m-0 flex list-none flex-wrap items-center gap-1.5 p-0">
          <Breadcrumbs.Item class="inline-flex items-center">
            <Breadcrumbs.Link
              href="#home"
              class={LINK_CLASS}
              onClick={(e) => {
                e.preventDefault()
                setSelected('Home')
              }}
            >
              Home
            </Breadcrumbs.Link>
          </Breadcrumbs.Item>
          <Breadcrumbs.Separator class="inline-flex items-center text-neutral-400 select-none dark:text-neutral-600">
            <ChevronRightIcon />
          </Breadcrumbs.Separator>
          <Breadcrumbs.Item class="inline-flex items-center">
            <Menu.Root>
              <Breadcrumbs.Ellipsis
                aria-hidden={undefined}
                render={(props) => (
                  <Menu.Trigger
                    {...props}
                    aria-label="Show collapsed breadcrumbs"
                    class="inline-flex h-6 w-6 items-center justify-center rounded-none border border-neutral-950 bg-white text-neutral-950 select-none hover:bg-neutral-100 active:bg-neutral-200 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-neutral-950 data-[popup-open]:bg-neutral-100 dark:border-white dark:bg-neutral-950 dark:text-white dark:hover:bg-neutral-800 dark:active:bg-neutral-700 dark:focus-visible:outline-white dark:data-[popup-open]:bg-neutral-800"
                  >
                    <EllipsisIcon />
                  </Menu.Trigger>
                )}
              />
              <Menu.Portal>
                <Menu.Positioner class="outline-hidden" sideOffset={6} align="start">
                  <Menu.Popup class="relative origin-(--transform-origin) border border-neutral-950 bg-white py-1 text-neutral-950 shadow-[0.25rem_0.25rem_0] shadow-black/12 outline-hidden transition-[scale,opacity] duration-100 ease-out data-[ending-style]:scale-[0.98] data-[ending-style]:opacity-0 data-[starting-style]:scale-[0.98] data-[starting-style]:opacity-0 dark:border-white dark:bg-neutral-950 dark:text-white dark:shadow-none">
                    <For each={COLLAPSED_ITEMS}>
                      {(label) => (
                        <Menu.Item class={MENU_ITEM_CLASS} onClick={() => setSelected(label)}>
                          {label}
                        </Menu.Item>
                      )}
                    </For>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
          </Breadcrumbs.Item>
          <Breadcrumbs.Separator class="inline-flex items-center text-neutral-400 select-none dark:text-neutral-600">
            <ChevronRightIcon />
          </Breadcrumbs.Separator>
          <Breadcrumbs.Item class="inline-flex items-center">
            <Breadcrumbs.Link
              href="#components"
              class={LINK_CLASS}
              onClick={(e) => {
                e.preventDefault()
                setSelected('Components')
              }}
            >
              Components
            </Breadcrumbs.Link>
          </Breadcrumbs.Item>
          <Breadcrumbs.Separator class="inline-flex items-center text-neutral-400 select-none dark:text-neutral-600">
            <ChevronRightIcon />
          </Breadcrumbs.Separator>
          <Breadcrumbs.Item class="inline-flex items-center">
            <Breadcrumbs.Link current class={LINK_CLASS}>
              Breadcrumbs
            </Breadcrumbs.Link>
          </Breadcrumbs.Item>
        </Breadcrumbs.List>
      </Breadcrumbs.Root>
      <div class="text-xs text-neutral-600 dark:text-neutral-400">
        Last selected: <code class="text-neutral-950 dark:text-white">{selected()}</code>
      </div>
    </div>
  )
}

function ChevronRightIcon(): JSX.Element {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      stroke-width="1.5"
      stroke-linecap="square"
      stroke-linejoin="miter"
      aria-hidden="true"
      class="block shrink-0"
    >
      <path d="M6 3.5 10.5 8 6 12.5" />
    </svg>
  )
}

function EllipsisIcon(): JSX.Element {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <circle cx="3" cy="8" r="1.25" />
      <circle cx="8" cy="8" r="1.25" />
      <circle cx="13" cy="8" r="1.25" />
    </svg>
  )
}

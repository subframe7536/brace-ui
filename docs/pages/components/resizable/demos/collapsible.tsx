import type { JSX } from '@solidjs/web'
import { Resizable } from 'brace-ui/resizable'
import { createSignal, Show, For } from 'solid-js'

const HANDLE_CLASS =
  "w-1.5 shrink-0 cursor-ew-resize bg-neutral-200 transition-colors after:absolute after:-inset-x-2 after:inset-y-0 after:content-[''] hover:bg-neutral-400 data-[active]:bg-neutral-500 focus-visible:outline-2 focus-visible:outline-neutral-950 dark:bg-neutral-800 dark:hover:bg-neutral-600 dark:data-[active]:bg-neutral-400 dark:focus-visible:outline-white"

interface NavItem {
  id: string
  label: string
  icon: () => JSX.Element
}

const NAV_ITEMS: Array<NavItem> = [
  {
    id: 'home',
    label: 'Home',
    icon: () => (
      <svg
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linecap="round"
        stroke-linejoin="round"
        class="size-4 shrink-0"
        aria-hidden="true"
      >
        <path d="M2.5 7.25 8 2.5l5.5 4.75" />
        <path d="M4 6.5v6.5h8V6.5" />
      </svg>
    ),
  },
  {
    id: 'inbox',
    label: 'Inbox',
    icon: () => (
      <svg
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linecap="round"
        stroke-linejoin="round"
        class="size-4 shrink-0"
        aria-hidden="true"
      >
        <rect x="2" y="3" width="12" height="10" rx="1.5" />
        <path d="M2 9.5h3.25l1.25 1.75h3l1.25-1.75H14" />
      </svg>
    ),
  },
  {
    id: 'projects',
    label: 'Projects',
    icon: () => (
      <svg
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linecap="round"
        stroke-linejoin="round"
        class="size-4 shrink-0"
        aria-hidden="true"
      >
        <path d="M2 4.5A1.5 1.5 0 0 1 3.5 3h2.8l1.4 1.5h4.8A1.5 1.5 0 0 1 14 6v5.5a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 2 11.5v-7Z" />
      </svg>
    ),
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: () => (
      <svg
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linecap="round"
        stroke-linejoin="round"
        class="size-4 shrink-0"
        aria-hidden="true"
      >
        <circle cx="8" cy="8" r="2.25" />
        <path d="M8 2v1.5M8 12.5V14M2 8h1.5M12.5 8H14M3.76 3.76l1.06 1.06M11.18 11.18l1.06 1.06M12.24 3.76l-1.06 1.06M4.82 11.18l-1.06 1.06" />
      </svg>
    ),
  },
]

function SidebarToggleIcon(props: { collapsed: boolean }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      stroke-width="1.5"
      stroke-linecap="round"
      stroke-linejoin="round"
      class="size-4 shrink-0"
      aria-hidden="true"
    >
      <rect x="2" y="2.5" width="12" height="11" rx="1.5" />
      <path d="M6 2.5v11" />
      <Show when={props.collapsed} fallback={<path d="M11 6.5 9.5 8l1.5 1.5" />}>
        <path d="M9.5 6.5 11 8l-1.5 1.5" />
      </Show>
    </svg>
  )
}

function CollapsibleSidebar(props: { active: string; onSelect: (id: string) => void }) {
  const panel = Resizable.usePanel()

  return (
    <div class="flex h-full w-full flex-col bg-neutral-50 p-1.5 dark:bg-neutral-900">
      <div
        class={[
          'mb-1.5 flex h-8 items-center',
          panel.collapsed() ? 'justify-start' : 'justify-between pl-2',
        ]}
      >
        <Show when={!panel.collapsed()}>
          <span class="truncate text-xs font-semibold text-neutral-900 dark:text-neutral-100">
            Workspace
          </span>
        </Show>
        <button
          type="button"
          onClick={() => (panel.collapsed() ? panel.expand() : panel.collapse())}
          aria-label={panel.collapsed() ? 'Expand sidebar' : 'Collapse sidebar'}
          title={panel.collapsed() ? 'Expand sidebar' : 'Collapse sidebar'}
          class="flex size-8 shrink-0 items-center justify-center rounded text-neutral-600 hover:bg-neutral-200/70 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
        >
          <SidebarToggleIcon collapsed={panel.collapsed()} />
        </button>
      </div>

      <nav aria-label="Sidebar" class="flex flex-1 flex-col gap-0.5">
        <For each={NAV_ITEMS}>
          {(item) => {
            const isActive = () => props.active === item.id
            return (
              <button
                type="button"
                onClick={() => props.onSelect(item.id)}
                title={item.label}
                aria-label={panel.collapsed() ? item.label : undefined}
                aria-current={isActive() ? 'page' : undefined}
                class={[
                  'flex h-8 w-full items-center gap-2 overflow-hidden rounded px-2 text-xs font-medium transition-colors',
                  isActive()
                    ? 'bg-neutral-200 text-neutral-950 dark:bg-neutral-800 dark:text-white'
                    : 'text-neutral-600 hover:bg-neutral-200/60 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800/60 dark:hover:text-neutral-100',
                ]}
              >
                {item.icon()}
                <Show when={!panel.collapsed()}>
                  <span class="truncate">{item.label}</span>
                </Show>
              </button>
            )
          }}
        </For>
      </nav>
    </div>
  )
}

export function ResizableCollapsibleDemo() {
  const [active, setActive] = createSignal('home')
  const activeItem = () => NAV_ITEMS.find((item) => item.id === active()) ?? NAV_ITEMS[0]!

  return (
    <div class="h-56 w-full max-w-lg overflow-hidden border border-neutral-300 dark:border-neutral-700">
      <Resizable.Root defaultValue={{ sidebar: 32, main: 68 }} class="h-full w-full">
        <Resizable.Panel
          id="sidebar"
          min={24}
          max={45}
          collapsible
          collapsedSize={9}
          class="overflow-hidden"
        >
          <CollapsibleSidebar active={active()} onSelect={setActive} />
        </Resizable.Panel>
        <Resizable.Handle aria-label="Resize panels" class={HANDLE_CLASS} />
        <Resizable.Panel
          id="main"
          min={40}
          class="flex flex-col items-center justify-center gap-1 bg-white p-4 text-center dark:bg-neutral-950"
        >
          <span class="text-sm font-medium text-neutral-900 dark:text-neutral-100">
            {activeItem().label}
          </span>
          <span class="text-xs text-neutral-500 dark:text-neutral-400">
            Drag handle or toggle to collapse to icons
          </span>
        </Resizable.Panel>
      </Resizable.Root>
    </div>
  )
}

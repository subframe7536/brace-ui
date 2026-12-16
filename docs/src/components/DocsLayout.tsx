import { useIsRouting, useLocation } from '@solidjs/router'
import type { JSX } from '@solidjs/web'
import { Drawer } from 'brace-ui/drawer'
import {
  For,
  Show,
  children,
  createEffect,
  createMemo,
  createSignal,
  isPending,
  latest,
} from 'solid-js'

import { stripBase, withBase } from '../base'
import { useTheme } from '../hooks/use-theme'
import { DOCS_NAV } from '../nav'

import { SearchDialog } from './SearchDialog'
import { DocsTocProvider, OnThisPagePopover } from './Toc'

export function GridNode(props: { class: string }): JSX.Element {
  return (
    <span
      aria-hidden="true"
      class={`pointer-events-none absolute z-10 size-2 border border-(--gray-p1) bg-(--color-content) ${props.class}`}
    />
  )
}

export function BrandLogo(): JSX.Element {
  return (
    <span class="inline-flex items-center gap-2 text-base font-bold tracking-tight text-(--color-foreground)">
      <span class="size-5">
        <img src={withBase('/favicon.svg')} alt="" />
      </span>
      <span>brace-ui</span>
    </span>
  )
}

function SidebarNav(props: { onNavigate?: () => void }): JSX.Element {
  const location = useLocation()
  const isCurrent = (href: string) =>
    stripBase(latest(() => location.pathname)).replace(/\/+$/, '') === href

  return (
    <nav aria-label="Documentation" class="text-sm leading-snug">
      <For each={DOCS_NAV}>
        {(section, index) => (
          <div class={index() > 0 ? 'mt-5' : ''}>
            <div class="inline-flex py-1 font-mono text-xs uppercase tracking-wider text-(--gray-t1)">
              {section.title}
            </div>
            <ul class="mt-1">
              <For each={section.items}>
                {(item) => (
                  <li class="flex">
                    <a
                      href={withBase(item.href)}
                      rel={item.external ? 'external' : undefined}
                      onClick={() => props.onNavigate?.()}
                      data-active={!item.external && isCurrent(item.href) ? '' : undefined}
                      class="-mx-2 block grow px-2 py-1.5 font-normal text-(--gray-t1) select-none transition-colors hover:text-(--color-foreground) hover:(underline decoration-1 underline-offset-4) data-[active]:bg-(--gray-c1)/80 data-[active]:font-medium data-[active]:text-(--color-foreground) focus-visible:(z-1 outline-2 -outline-offset-2) focus-visible:outline-(--gray-t2)"
                    >
                      <span>{item.title}</span>
                      <Show when={item.badge}>
                        <span class="ml-1 inline-block -translate-y-0.5 px-0.5 align-middle text-xs font-bold uppercase tracking-wider text-(--poppy-t1) select-none">
                          {item.badge}
                        </span>
                      </Show>
                    </a>
                  </li>
                )}
              </For>
            </ul>
          </div>
        )}
      </For>
    </nav>
  )
}

export function DocsLayout(props: { children?: JSX.Element }): JSX.Element {
  const location = useLocation()
  const { theme, toggleTheme } = useTheme()
  const [mobileOpen, setMobileOpen] = createSignal(false)
  const [searchOpen, setSearchOpen] = createSignal(false)

  const isLanding = () => stripBase(location.pathname) === '/'
  const isRouting = useIsRouting()
  const resolvedChildren = children(() => props.children)
  const isChildrenPending = createMemo(() => isPending(resolvedChildren))
  const isNavigating = createMemo(() => {
    const routing = isRouting()
    const pending = isChildrenPending()
    return routing || pending
  })

  function handleSearchKeyDown(event: KeyboardEvent) {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault()
      setSearchOpen((prev) => !prev)
    }
  }

  createEffect(
    () => true,
    () => {
      if (typeof window === 'undefined') {
        return
      }
      window.addEventListener('keydown', handleSearchKeyDown, true)
      return () => {
        window.removeEventListener('keydown', handleSearchKeyDown, true)
      }
    },
  )

  return (
    <DocsTocProvider>
      <div class="relative z-0 flex min-h-dvh flex-col overflow-x-clip bg-(--color-content) text-(--color-foreground)">
        <header class="fixed inset-x-0 top-0 z-30 h-(--header-height) border-b border-(--color-border) bg-(--color-content)/95 backdrop-blur-sm">
          <div class="relative mx-auto flex h-full max-w-(--breakpoint-max-layout-width) items-center justify-between border-x border-(--color-border) px-6 xl:pr-0">
            <GridNode class="-bottom-1 -left-1" />
            <GridNode class="-bottom-1 -right-1" />

            <a
              href={withBase('/')}
              class="inline-flex items-center hover:underline underline-offset-4 decoration-1 focus-visible:(outline-2 outline-offset-4) focus-visible:outline-(--gray-t2)"
            >
              <BrandLogo />
            </a>

            <div class="flex items-center gap-1.5 sm:gap-1 xl:w-(--sidebar-width) xl:justify-between xl:px-6">
              <div class="flex items-center gap-1.5 sm:gap-1">
                <OnThisPagePopover />

                <button
                  type="button"
                  onClick={() => setSearchOpen(true)}
                  aria-label="Search documentation"
                  class="docs-ghost-btn xl:-ml-2"
                >
                  <span class="i-lucide:search size-4" />
                  <span class="hidden sm:inline">Search</span>
                  <span class="hidden text-xs text-(--gray-p1) sm:inline">
                    (<span class="docs-shortcut-mac">⌘k</span>
                    <span class="docs-shortcut-other">Ctrl+k</span>)
                  </span>
                </button>
              </div>

              <div class="flex items-center gap-1.5 sm:gap-1">
                <a
                  href="https://github.com/subframe7536/brace-ui"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="GitHub repository"
                  class="docs-ghost-icon-btn"
                >
                  <span class="i-lucide:github size-4" />
                </a>

                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label="Toggle color theme"
                  class="docs-ghost-icon-btn"
                >
                  <span
                    class={theme() === 'dark' ? 'i-lucide:sun size-4' : 'i-lucide:moon size-4'}
                  />
                </button>

                <Drawer.Root
                  swipeDirection="left"
                  open={mobileOpen()}
                  onOpenChange={(next) => setMobileOpen(next)}
                >
                  <Drawer.Trigger
                    aria-label="Open navigation menu"
                    class="docs-ghost-icon-btn -mr-2 min-[769px]:hidden"
                  >
                    <span class="i-lucide:menu size-4" />
                  </Drawer.Trigger>
                  <Drawer.Portal>
                    <Drawer.Backdrop class="[--backdrop-opacity:0.25] fixed inset-0 z-40 bg-black backdrop-blur-xs opacity-[calc(var(--backdrop-opacity)*(1-var(--drawer-swipe-progress)))] transition-opacity duration-[350ms] ease-[cubic-bezier(0.32,0.72,0,1)] data-[swiping]:duration-0 data-[starting-style]:opacity-0 data-[ending-style]:opacity-0 data-[ending-style]:duration-[calc(var(--drawer-swipe-strength)*350ms)] supports-[-webkit-touch-callout:none]:absolute supports-[-webkit-touch-callout:none]:min-h-dvh" />
                    <Drawer.Viewport class="fixed inset-0 z-50 flex items-stretch justify-start">
                      <Drawer.Popup class="[--bleed:3rem] -ml-(--bleed) flex h-full w-[calc(18rem+var(--bleed))] max-w-[calc(100vw-3rem+var(--bleed))] flex-col border-r border-(--color-border) bg-(--color-content) py-4 pl-[calc(1.5rem+var(--bleed))] pr-6 shadow-(--shadow-4) outline-none overscroll-contain touch-auto [transform:translateX(var(--drawer-swipe-movement-x))] transition-transform duration-[350ms] ease-[cubic-bezier(0.32,0.72,0,1)] data-[swiping]:select-none data-[swiping]:duration-0 data-[starting-style]:[transform:translateX(calc(-100%+var(--bleed)-2px))] data-[ending-style]:[transform:translateX(calc(-100%+var(--bleed)-2px))] data-[ending-style]:duration-[calc(var(--drawer-swipe-strength)*350ms)]">
                        <Drawer.Content class="flex min-h-0 flex-1 flex-col">
                          <div class="mb-4 flex items-center justify-between border-b border-(--color-border) pb-3">
                            <Drawer.Title class="font-mono text-xs font-bold uppercase tracking-wider text-(--color-foreground)">
                              Navigation
                            </Drawer.Title>
                            <Drawer.Close
                              aria-label="Close navigation menu"
                              class="docs-ghost-icon-btn"
                            >
                              <span class="i-lucide:x size-4" />
                            </Drawer.Close>
                          </div>
                          <div class="docs-scroll -mx-2 flex-1 overflow-y-auto px-2 pb-8">
                            <SidebarNav onNavigate={() => setMobileOpen(false)} />
                          </div>
                        </Drawer.Content>
                      </Drawer.Popup>
                    </Drawer.Viewport>
                  </Drawer.Portal>
                </Drawer.Root>
              </div>
            </div>
          </div>
        </header>

        <SearchDialog open={searchOpen()} onOpenChange={setSearchOpen} />

        <div class="mx-auto flex w-full max-w-(--breakpoint-max-layout-width) flex-1 border-x border-(--color-border) pt-(--header-height)">
          <Show when={!isLanding()}>
            <aside class="hidden w-(--sidebar-width) shrink-0 border-r border-(--color-border) min-[769px]:block">
              <div class="docs-scroll sticky top-(--header-height) h-[calc(100dvh-var(--header-height))] overflow-y-auto px-6 py-6">
                <SidebarNav />
              </div>
            </aside>
          </Show>

          <main
            aria-busy={isNavigating() ? 'true' : undefined}
            class={[
              'flex min-w-0 flex-1 flex-col transition-opacity duration-150',
              { 'opacity-60': isNavigating() },
            ]}
          >
            {resolvedChildren()}
          </main>
        </div>
      </div>
    </DocsTocProvider>
  )
}

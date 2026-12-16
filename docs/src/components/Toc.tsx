import { useLocation } from '@solidjs/router'
import type { JSX } from '@solidjs/web'
import { Collapsible } from 'brace-ui/collapsible'
import { Popover } from 'brace-ui/popover'
import type { MdxHeading } from 'solid-file-router/mdx'
import {
  For,
  Show,
  createContext,
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
  useContext,
} from 'solid-js'
import type { Accessor } from 'solid-js'

export interface TocEntry {
  id: string
  label: string
  level: number
}

export interface DocsTocState {
  pageTitle: Accessor<string>
  entries: Accessor<ReadonlyArray<TocEntry>>
  activeIds: Accessor<ReadonlyArray<string>>
  primaryActiveId: Accessor<string>
  progress: Accessor<number>
}

interface DocsTocContextValue {
  toc: Accessor<DocsTocState | undefined>
  registerToc: (state: DocsTocState) => () => void
}

const DocsTocContext = createContext<DocsTocContextValue | null>(null)

export function DocsTocProvider(props: { children?: JSX.Element }): JSX.Element {
  const [toc, setToc] = createSignal<DocsTocState | undefined>(undefined)

  const registerToc = (state: DocsTocState) => {
    setToc(() => state)
    return () => {
      setToc((current) => (current === state ? undefined : current))
    }
  }

  return <DocsTocContext value={{ toc, registerToc }}>{props.children}</DocsTocContext>
}

export function useDocsToc(): DocsTocContextValue | null {
  return useContext(DocsTocContext)
}

function decodeHashAnchor(hash: string): string {
  try {
    return decodeURIComponent(hash.startsWith('#') ? hash.slice(1) : hash)
  } catch {
    return ''
  }
}

export function toTocEntries(headings?: ReadonlyArray<MdxHeading>): Array<TocEntry> {
  if (!headings || headings.length === 0) {
    return []
  }
  const minDepth = headings.reduce((min, h) => Math.min(min, h.depth), headings[0]!.depth)
  return headings.map((h) => ({
    id: h.slug,
    label: h.text,
    level: Math.max(1, h.depth - minDepth + 1),
  }))
}

function getHeaderOffset(): number {
  const raw = getComputedStyle(document.documentElement).getPropertyValue('--header-height').trim()
  const rootFontSize = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
  if (raw.endsWith('rem')) {
    return Number.parseFloat(raw) * rootFontSize + 16
  }
  const px = Number.parseFloat(raw)
  return Number.isFinite(px) ? px + 16 : 80
}

export function useTableOfContents(getEntries: Accessor<ReadonlyArray<TocEntry>>): {
  activeIds: Accessor<ReadonlyArray<string>>
  primaryActiveId: Accessor<string>
  progress: Accessor<number>
} {
  const location = useLocation()
  const [activeIds, setActiveIds] = createSignal<Array<string>>([])
  const [entryIds, setEntryIds] = createSignal<Set<string>>(new Set())

  const update = (next: Array<string>) => {
    setActiveIds((current) =>
      current.length === next.length && current.every((id, index) => id === next[index])
        ? current
        : next,
    )
  }

  createEffect(getEntries, (entries) => {
    const ids = new Set(entries.map((entry) => entry.id))
    setEntryIds(ids)
    update([])

    if (
      typeof window === 'undefined' ||
      entries.length === 0 ||
      typeof IntersectionObserver !== 'function'
    ) {
      return
    }

    const targets = entries.map((entry) => document.getElementById(entry.id))
    const intersecting = new Set<string>()
    let fallbackFrame = 0

    const sync = () => {
      const visible = entries.filter((entry) => intersecting.has(entry.id)).map((entry) => entry.id)
      if (visible.length > 0) {
        update(visible)
        return
      }

      const top = getHeaderOffset()
      let nearest: { id: string; distance: number } | undefined
      for (const [index, entry] of entries.entries()) {
        const target = targets[index]
        if (!target) {
          continue
        }
        const distance = Math.abs(target.getBoundingClientRect().top - top)
        if (!nearest || distance < nearest.distance) {
          nearest = { id: entry.id, distance }
        }
      }
      update(nearest ? [nearest.id] : [])
    }

    const headerOffset = Math.round(getHeaderOffset())
    const observer = new IntersectionObserver(
      (changes) => {
        for (const change of changes) {
          const id = (change.target as HTMLElement).id
          if (!ids.has(id)) {
            continue
          }
          if (change.isIntersecting && change.intersectionRatio >= 0.9) {
            intersecting.add(id)
          } else {
            intersecting.delete(id)
          }
        }
        sync()
      },
      { rootMargin: `-${headerOffset}px 0px 0px 0px`, threshold: 0.9 },
    )

    for (const target of targets) {
      if (target) {
        observer.observe(target)
      }
    }

    const onScroll = () => {
      if (intersecting.size > 0 || fallbackFrame) {
        return
      }
      fallbackFrame = requestAnimationFrame(() => {
        fallbackFrame = 0
        sync()
      })
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(fallbackFrame)
    }
  })

  const primaryActiveId = createMemo(() => {
    const observed = activeIds()[0]
    if (observed) {
      return observed
    }
    const hash = decodeHashAnchor(location.hash)
    return entryIds().has(hash) ? hash : ''
  })

  const progress = createMemo(() => {
    const entries = getEntries()
    if (entries.length === 0) {
      return 0
    }
    const activeId = primaryActiveId()
    if (!activeId) {
      return 0
    }
    const index = entries.findIndex((entry) => entry.id === activeId)
    return index >= 0 ? (index + 1) / entries.length : 0
  })

  return { activeIds, primaryActiveId, progress }
}

const PROGRESS_RADIUS = 9
const PROGRESS_CIRCUMFERENCE = 2 * Math.PI * PROGRESS_RADIUS

function TocProgressCircle(props: { progress: number }): JSX.Element {
  const clamped = createMemo(() => Math.min(1, Math.max(0, props.progress)))
  const percent = createMemo(() => Math.round(clamped() * 100))
  const dashOffset = createMemo(() => PROGRESS_CIRCUMFERENCE * (1 - clamped()))

  return (
    <svg
      role="progressbar"
      aria-label="Reading progress"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent()}
      viewBox="0 0 24 24"
      fill="none"
      stroke-width={2}
      class="size-4 shrink-0 text-(--color-foreground)"
    >
      <circle cx="12" cy="12" r={PROGRESS_RADIUS} class="stroke-current opacity-25" />
      <circle
        cx="12"
        cy="12"
        r={PROGRESS_RADIUS}
        stroke-dasharray={String(PROGRESS_CIRCUMFERENCE)}
        stroke-dashoffset={String(dashOffset())}
        transform="rotate(-90 12 12)"
        class="stroke-current transition-[stroke-dashoffset] duration-150 motion-reduce:transition-none"
      />
    </svg>
  )
}

const TOC_SCROLL_PADDING = 8

function findScrollContainer(element: HTMLElement): HTMLElement | null {
  let parent = element.parentElement
  while (parent) {
    const { overflowY } = getComputedStyle(parent)
    if (overflowY === 'auto' || overflowY === 'scroll') {
      return parent
    }
    parent = parent.parentElement
  }
  return null
}

function scrollRangeIntoContainer(
  listElement: HTMLElement,
  firstAnchor: HTMLAnchorElement,
  lastAnchor: HTMLAnchorElement,
  instant: boolean,
): boolean {
  const container = findScrollContainer(listElement)
  if (!container) {
    return false
  }

  const containerRect = container.getBoundingClientRect()
  const firstRect = firstAnchor.getBoundingClientRect()
  const lastRect = lastAnchor.getBoundingClientRect()
  if (containerRect.height <= 0 || firstRect.height <= 0 || lastRect.height <= 0) {
    return false
  }

  const rangeTop = firstRect.top
  const rangeBottom = lastRect.bottom
  const rangeHeight = rangeBottom - rangeTop
  const paddedTop = containerRect.top + TOC_SCROLL_PADDING
  const paddedBottom = containerRect.bottom - TOC_SCROLL_PADDING
  const availableHeight = paddedBottom - paddedTop

  let targetTop: number | undefined

  if (rangeHeight > availableHeight) {
    if (instant || rangeTop < paddedTop || rangeTop > paddedBottom) {
      targetTop = Math.max(0, container.scrollTop + (rangeTop - paddedTop))
    }
  } else if (rangeTop < paddedTop || rangeBottom > paddedBottom) {
    if (instant) {
      const rangeCenter = (rangeTop + rangeBottom) / 2
      const containerCenter = (containerRect.top + containerRect.bottom) / 2
      const maxScrollTop = Math.max(0, container.scrollHeight - container.clientHeight)
      targetTop = Math.min(
        maxScrollTop,
        Math.max(0, container.scrollTop + (rangeCenter - containerCenter)),
      )
    } else if (rangeTop < paddedTop) {
      targetTop = Math.max(0, container.scrollTop + (rangeTop - paddedTop))
    } else {
      targetTop = container.scrollTop + (rangeBottom - paddedBottom)
    }
  }

  if (targetTop !== undefined) {
    container.scrollTop = targetTop
  }

  return true
}

function EntryLabel(props: { label: string }): JSX.Element {
  return (
    <Show when={props.label.startsWith('`') && props.label.endsWith('`')} fallback={props.label}>
      <code class="docs-inline-code">{props.label.slice(1, -1)}</code>
    </Show>
  )
}

interface TocListProps {
  entries: ReadonlyArray<TocEntry>
  activeIds: Accessor<ReadonlyArray<string>>
  primaryActiveId: Accessor<string>
  class?: string
  itemClass: string
  onItemClick?: (event: MouseEvent) => void
}

function TocList(props: TocListProps): JSX.Element {
  const [list, setList] = createSignal<HTMLElement>()
  const [positions, setPositions] = createSignal(new Map<string, [number, number]>())
  const [listHeight, setListHeight] = createSignal(0)
  const [loaded, setLoaded] = createSignal(false)
  let loadedFrame: number | undefined
  let hasInitialScrolled = false

  onCleanup(() => {
    if (loadedFrame !== undefined) {
      cancelAnimationFrame(loadedFrame)
    }
  })

  const measure = (element: HTMLElement) => {
    const rootRect = element.getBoundingClientRect()
    const useRect = rootRect.height > 0
    const next = new Map<string, [number, number]>()
    for (const anchor of element.querySelectorAll<HTMLAnchorElement>('a[data-toc-id]')) {
      const tocId = anchor.dataset.tocId
      if (!tocId) {
        continue
      }
      if (useRect) {
        const rect = anchor.getBoundingClientRect()
        const top = rect.top - rootRect.top
        next.set(tocId, [top, top + rect.height])
      } else {
        next.set(tocId, [anchor.offsetTop, anchor.offsetTop + anchor.offsetHeight])
      }
    }
    setPositions(next)
    setListHeight(useRect ? rootRect.height : element.offsetHeight)
  }

  const syncScrollPosition = (
    element: HTMLElement,
    ids: ReadonlyArray<string>,
    primaryId: string,
    instant: boolean,
  ) => {
    const firstId = ids[0] || primaryId
    const lastId = ids.at(-1) || firstId
    if (!firstId) {
      return
    }
    let firstAnchor: HTMLAnchorElement | undefined
    let lastAnchor: HTMLAnchorElement | undefined
    for (const anchor of element.querySelectorAll<HTMLAnchorElement>('a[data-toc-id]')) {
      const tocId = anchor.dataset.tocId
      if (tocId === firstId) {
        firstAnchor = anchor
      }
      if (tocId === lastId) {
        lastAnchor = anchor
      }
    }
    if (!firstAnchor) {
      return
    }
    if (scrollRangeIntoContainer(element, firstAnchor, lastAnchor ?? firstAnchor, instant)) {
      hasInitialScrolled = true
    }
  }

  createEffect(list, (element) => {
    if (!element || typeof ResizeObserver !== 'function') {
      return
    }
    const resizeObserver = new ResizeObserver(() => {
      measure(element)
      if (!hasInitialScrolled) {
        syncScrollPosition(element, props.activeIds(), props.primaryActiveId(), true)
      }
    })
    resizeObserver.observe(element)
    return () => resizeObserver.disconnect()
  })

  createEffect(
    () => [props.entries, list()] as const,
    ([, element]) => {
      hasInitialScrolled = false
      if (element) {
        measure(element)
      }
    },
  )

  const blockStyle = createMemo((): JSX.CSSProperties | undefined => {
    const ids = props.activeIds()
    const cached = positions()
    const firstId = ids[0]
    const lastId = ids.at(-1)
    const first = firstId ? cached.get(firstId) : undefined
    const last = lastId ? cached.get(lastId) : undefined
    const height = listHeight()
    if (!first || !last || height <= 0) {
      return undefined
    }
    return {
      'clip-path': `inset(${Math.max(0, first[0])}px 0 ${Math.max(0, height - last[1])}px 0)`,
    }
  })

  createEffect(
    () => [blockStyle(), loaded()] as const,
    ([style, isLoaded]) => {
      if (
        style &&
        !isLoaded &&
        loadedFrame === undefined &&
        typeof requestAnimationFrame === 'function'
      ) {
        loadedFrame = requestAnimationFrame(() => {
          loadedFrame = undefined
          setLoaded(true)
        })
      }
    },
  )

  createEffect(
    () => [props.activeIds(), props.primaryActiveId(), list()] as const,
    ([ids, primaryId, element]) => {
      if (!element) {
        return
      }
      syncScrollPosition(element, ids, primaryId, !hasInitialScrolled)
    },
  )

  return (
    <div ref={setList} class={['relative flex flex-col', props.class]}>
      <Show when={blockStyle()}>
        {(style) => (
          <div
            aria-hidden="true"
            data-loaded={loaded() ? '' : undefined}
            class="pointer-events-none absolute inset-0 bg-(--gray-c1)/80 motion-reduce:transition-none data-[loaded]:(transition-[clip-path] duration-150 ease-out)"
            style={style()}
          />
        )}
      </Show>
      <For each={props.entries}>
        {(entry) => (
          <a
            href={`#${encodeURIComponent(entry.id)}`}
            data-toc-id={entry.id}
            aria-current={props.primaryActiveId() === entry.id ? 'location' : undefined}
            data-active={props.activeIds().includes(entry.id) ? '' : undefined}
            class={[
              'relative text-(--gray-t1) transition-colors hover:text-(--color-foreground) data-[active]:font-medium data-[active]:text-(--color-foreground) focus-visible:(z-1 outline-2 -outline-offset-2) focus-visible:outline-(--gray-t2)',
              props.itemClass,
            ]}
            onClick={(event) => props.onItemClick?.(event)}
          >
            <span
              class="block truncate"
              style={{ 'padding-inline-start': `${Math.max(0, entry.level - 1) * 0.75}rem` }}
            >
              <EntryLabel label={entry.label} />
            </span>
          </a>
        )}
      </For>
    </div>
  )
}

/**
 * Wide (`xl+`) right sidebar table of contents.
 */
export function OnThisPage(props: {
  entries: ReadonlyArray<TocEntry>
  activeIds: Accessor<ReadonlyArray<string>>
  primaryActiveId: Accessor<string>
}): JSX.Element {
  return (
    <Show when={props.entries.length > 0}>
      <div class="hidden w-(--sidebar-width) shrink-0 border-l border-(--color-border) xl:block">
        <nav
          aria-label="On this page"
          class="docs-scroll sticky top-(--header-height) max-h-[calc(100dvh-var(--header-height))] overflow-y-auto px-6 py-6 text-sm leading-snug"
        >
          <div class="mb-2.5 flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-(--gray-t1)">
            <span class="i-lucide:text-align-start size-3.5 shrink-0" />
            <span>On this page</span>
          </div>
          <TocList
            entries={props.entries}
            activeIds={props.activeIds}
            primaryActiveId={props.primaryActiveId}
            class="-mx-2"
            itemClass="px-2 py-1.5 text-xs leading-5"
          />
        </nav>
      </div>
    </Show>
  )
}

/**
 * Mobile (`< lg`) sticky collapsible table of contents bar.
 */
export function CompactOnThisPage(props: {
  pageTitle: string
  entries: ReadonlyArray<TocEntry>
  activeIds: Accessor<ReadonlyArray<string>>
  primaryActiveId: Accessor<string>
  progress: Accessor<number>
}): JSX.Element {
  const [open, setOpen] = createSignal(false)
  let containerRef: HTMLDivElement | undefined

  const current = createMemo(() =>
    props.entries.find((entry) => entry.id === props.primaryActiveId()),
  )

  const onPointerDown = (event: MouseEvent) => {
    if (containerRef && event.target instanceof Node && !containerRef.contains(event.target)) {
      setOpen(false)
    }
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      setOpen(false)
    }
  }

  createEffect(open, (isOpen) => {
    if (!isOpen || typeof window === 'undefined') {
      return
    }
    window.addEventListener('click', onPointerDown, true)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('click', onPointerDown, true)
      window.removeEventListener('keydown', onKeyDown)
    }
  })

  return (
    <Show when={props.entries.length > 0}>
      <div
        ref={(el) => {
          containerRef = el
        }}
        class="sticky top-(--header-height) z-20 border-b border-(--color-border) bg-(--color-content)/95 backdrop-blur-sm min-[769px]:hidden [overflow-anchor:none]"
      >
        <Collapsible.Root open={open()} onOpenChange={setOpen}>
          <Collapsible.Trigger class="flex h-10 w-full cursor-default items-center gap-2 px-6 text-sm text-(--gray-t1) select-none transition-colors hover:text-(--color-foreground) focus-visible:(outline-2 -outline-offset-2) focus-visible:outline-(--gray-t2)">
            <TocProgressCircle progress={props.progress()} />
            <span class="flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden text-left">
              <span
                class={
                  current()
                    ? 'shrink-0 text-(--gray-t1)'
                    : 'min-w-0 truncate font-medium text-(--color-foreground)'
                }
              >
                {props.pageTitle}
              </span>
              <Show when={current()}>
                {(entry) => (
                  <>
                    <span class="i-lucide:chevron-right size-3.5 shrink-0 text-(--gray-p1)" />
                    <span class="min-w-0 truncate font-medium text-(--color-foreground)">
                      <EntryLabel label={entry().label} />
                    </span>
                  </>
                )}
              </Show>
            </span>
            <span
              class={[
                'i-lucide:chevron-down size-4 shrink-0 text-(--gray-t1) transition-transform duration-150',
                { 'rotate-180': open() },
              ]}
            />
          </Collapsible.Trigger>

          <Collapsible.Panel class="h-(--collapsible-panel-height) overflow-hidden transition-[height] duration-150 ease-out [&[hidden]:not([hidden='until-found'])]:hidden data-[starting-style]:h-0 data-[ending-style]:h-0 motion-reduce:transition-none">
            <nav
              aria-label="On this page"
              class="docs-scroll max-h-[33dvh] overflow-y-auto overscroll-contain border-t border-(--color-border) px-6 py-2"
            >
              <TocList
                entries={props.entries}
                activeIds={props.activeIds}
                primaryActiveId={props.primaryActiveId}
                class="-mx-2"
                itemClass="px-2 py-1.5 text-sm leading-5"
                onItemClick={() => setOpen(false)}
              />
            </nav>
          </Collapsible.Panel>
        </Collapsible.Root>
      </div>
    </Show>
  )
}

/**
 * Medium (`lg` to `xl`) header popover table of contents button.
 */
export function OnThisPagePopover(): JSX.Element {
  const docsToc = useDocsToc()
  const [open, setOpen] = createSignal(false)

  const entries = () => docsToc?.toc()?.entries() ?? []
  const activeIds = () => docsToc?.toc()?.activeIds() ?? []
  const primaryActiveId = () => docsToc?.toc()?.primaryActiveId() ?? ''
  const progress = () => docsToc?.toc()?.progress() ?? 0
  const current = createMemo(() => entries().find((entry) => entry.id === primaryActiveId()))

  createEffect(
    () => docsToc?.toc(),
    () => {
      setOpen(false)
    },
  )

  return (
    <Show when={entries().length > 0}>
      <Popover.Root open={open()} onOpenChange={setOpen}>
        <Popover.Trigger class="docs-ghost-btn max-w-56 max-[768px]:hidden xl:hidden">
          <TocProgressCircle progress={progress()} />
          <Show
            when={current()}
            fallback={<span class="min-w-0 truncate text-(--gray-t1)">On this page</span>}
          >
            {(entry) => (
              <span class="min-w-0 truncate font-medium text-(--color-foreground)">
                <EntryLabel label={entry().label} />
              </span>
            )}
          </Show>
          <span class="i-lucide:chevron-down size-3.5 shrink-0 text-(--gray-t1)" />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner side="bottom" align="end" sideOffset={6} class="z-40 outline-none">
            <Popover.Popup class="docs-scroll max-h-[min(60dvh,24rem)] w-72 max-w-[calc(100vw-2rem)] overflow-y-auto overscroll-contain border border-(--color-border) bg-(--color-popup) p-2 text-(--color-foreground) shadow-(--shadow-4) outline-none">
              <nav aria-label="On this page">
                <TocList
                  entries={entries()}
                  activeIds={activeIds}
                  primaryActiveId={primaryActiveId}
                  itemClass="px-3 py-1.5 text-sm leading-5"
                  onItemClick={() => setOpen(false)}
                />
              </nav>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </Show>
  )
}

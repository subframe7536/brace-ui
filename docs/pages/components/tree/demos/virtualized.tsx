import type { JSX } from '@solidjs/web'
import {
  Virtualizer,
  elementScroll,
  observeElementOffset,
  observeElementRect,
} from '@tanstack/virtual-core'
import type { VirtualItem } from '@tanstack/virtual-core'
import { Tree } from 'brace-ui/tree'
import {
  For,
  Match,
  Show,
  Switch,
  createEffect,
  createMemo,
  createSignal,
  createStore,
  flush,
  onSettled,
  reconcile,
} from 'solid-js'

type DemoVirtualizer = ReturnType<typeof createVirtualizer>

interface VirtualNode {
  id: string
  name: string
  children?: Array<VirtualNode>
}

const GROUPS: Array<VirtualNode> = Array.from({ length: 200 }, (_, group) => ({
  id: `group-${group}`,
  name: `Group ${group + 1}`,
  children: Array.from({ length: 50 }, (_, index) => ({
    id: `group-${group}-item-${index}`,
    name: `Item ${group + 1}.${index + 1}`,
  })),
}))

export function TreeVirtualizedDemo(): JSX.Element {
  const [scrollElement, setScrollElement] = createSignal<HTMLDivElement | null>(null)
  let virtualizer: DemoVirtualizer | null = null

  return (
    <div class="w-full max-w-xs space-y-2">
      <Tree.Root
        virtualized
        aria-label="Ten thousand rows"
        items={GROUPS}
        defaultExpandedValue={['group-0']}
        ref={(el) => setScrollElement(el)}
        onItemFocused={(_item, { index }) => {
          if (index >= 0) {
            virtualizer?.scrollToIndex(index)
          }
        }}
        class="h-72 overflow-auto border border-neutral-200 p-1 text-sm text-neutral-900 select-none dark:border-neutral-800 dark:text-neutral-100"
      >
        <VirtualizedTreeBody
          scrollElement={scrollElement}
          onVirtualizer={(v) => {
            virtualizer = v
          }}
        />
      </Tree.Root>
      <p class="text-xs text-neutral-500 dark:text-neutral-400">
        Expand any group to flatten its 50 children into the same virtualized list.
      </p>
    </div>
  )
}

function VirtualizedTreeBody(props: {
  scrollElement: () => HTMLDivElement | null
  onVirtualizer: (virtualizer: DemoVirtualizer | null) => void
}) {
  const flattened = createMemo(() => Tree.useFlattenedItems<VirtualNode>())

  const virtualizer = createVirtualizer({
    count: () => flattened().length,
    getScrollElement: () => props.scrollElement(),
    estimateSize: () => 28,
    overscan: 8,
  })

  createEffect(
    () => props.onVirtualizer,
    (onVirtualizer) => {
      onVirtualizer(virtualizer)
      return () => {
        onVirtualizer(null)
      }
    },
  )

  return (
    <div
      role="presentation"
      class="relative w-full"
      style={{ height: `${virtualizer.totalSize()}px` }}
    >
      <For each={virtualizer.virtualItems}>
        {(virtualItem) => {
          const item = () => flattened()[virtualItem.index]
          return (
            <Show when={item()}>
              {(resolvedItem) => (
                <Tree.Item
                  item={resolvedItem()}
                  data-index={virtualItem.index}
                  ref={virtualizer.measureElement}
                  class="outline-none"
                  style={{
                    position: 'absolute',
                    top: '0px',
                    left: '0px',
                    width: '100%',
                    height: `${virtualItem.size}px`,
                    transform: `translateY(${virtualItem.start}px)`,
                  }}
                >
                  <Tree.ItemRow class="flex h-7 w-full cursor-pointer items-center px-2 hover:bg-neutral-100 data-[selected]:bg-neutral-200 [:focus-visible>&]:outline-2 [:focus-visible>&]:-outline-offset-2 [:focus-visible>&]:outline-neutral-950 dark:hover:bg-neutral-800 dark:data-[selected]:bg-neutral-700 dark:[:focus-visible>&]:outline-white">
                    <Tree.IndentGuide class="inline-flex w-4 shrink-0 self-stretch items-stretch justify-center before:w-px before:bg-neutral-200 before:content-[''] dark:before:bg-neutral-800" />
                    <Tree.ItemIndicator class="group inline-flex size-4 shrink-0 items-center justify-center text-neutral-500 data-[leaf]:invisible">
                      <ChevronRightIcon class="size-3.5 transition-transform duration-100 group-data-[open]:rotate-90" />
                    </Tree.ItemIndicator>
                    <Switch fallback={<FileIcon class="ml-1.5 size-4 shrink-0 text-neutral-500" />}>
                      <Match when={!resolvedItem().leaf && resolvedItem().open}>
                        <FolderOpenIcon class="ml-1.5 size-4 shrink-0 text-neutral-500" />
                      </Match>
                      <Match when={!resolvedItem().leaf}>
                        <FolderIcon class="ml-1.5 size-4 shrink-0 text-neutral-500" />
                      </Match>
                    </Switch>
                    <Tree.ItemLabel class="ml-1.5 truncate" />
                  </Tree.ItemRow>
                </Tree.Item>
              )}
            </Show>
          )
        }}
      </For>
    </div>
  )
}

function createVirtualizer(options: {
  count: () => number
  getScrollElement: () => HTMLDivElement | null
  estimateSize: () => number
  overscan?: number
  paddingStart?: number
  paddingEnd?: number
  scrollPaddingStart?: number
  scrollPaddingEnd?: number
}) {
  const [mounted, setMounted] = createSignal(false)
  const [virtualItems, setVirtualItems] = createStore<Array<VirtualItem>>([])
  const [totalSize, setTotalSize] = createSignal(0)
  let updating = false

  const sync = (v: Virtualizer<HTMLDivElement, HTMLElement>) => {
    setVirtualItems(reconcile(v.getVirtualItems(), 'index'))
    setTotalSize(v.getTotalSize())
  }

  const instance = new Virtualizer<HTMLDivElement, HTMLElement>({
    count: 0,
    getScrollElement: () => null,
    estimateSize: options.estimateSize,
    observeElementRect,
    observeElementOffset,
    scrollToFn: elementScroll,
  })

  createEffect(
    () => ({
      count: options.count(),
      scrollElement: mounted() ? options.getScrollElement() : null,
    }),
    ({ count, scrollElement }) => {
      updating = true
      instance.setOptions({
        ...options,
        count,
        getScrollElement: () => scrollElement,
        observeElementRect,
        observeElementOffset,
        scrollToFn: elementScroll,
        onChange: (v) => {
          if (!updating) {
            sync(v)
          }
        },
      })
      if (scrollElement) {
        instance._willUpdate()
      }
      updating = false
      sync(instance)
    },
  )

  onSettled(() => {
    const cleanup = instance._didMount()
    let active = true
    queueMicrotask(() => {
      if (active) {
        flush(() => setMounted(true))
      }
    })
    return () => {
      active = false
      cleanup()
    }
  })

  return {
    virtualItems,
    totalSize,
    count: options.count,
    measureElement: (el: HTMLElement) => instance.measureElement(el),
    scrollToIndex: instance.scrollToIndex.bind(instance),
  }
}

function ChevronRightIcon(props: JSX.SvgSVGAttributes<SVGSVGElement>) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      stroke-width="1.5"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      {...props}
      class={['block', props.class]}
    >
      <path d="m6 4 4 4-4 4" />
    </svg>
  )
}

function FolderIcon(props: JSX.SvgSVGAttributes<SVGSVGElement>) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      stroke-width="1.5"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      {...props}
      class={['block', props.class]}
    >
      <path d="M2 4.5A1.5 1.5 0 0 1 3.5 3h2.38a1.5 1.5 0 0 1 1.06.44l.87.87c.28.28.66.44 1.06.44H12.5A1.5 1.5 0 0 1 14 6.25v5.25A1.5 1.5 0 0 1 12.5 13h-9A1.5 1.5 0 0 1 2 11.5v-7Z" />
    </svg>
  )
}

function FolderOpenIcon(props: JSX.SvgSVGAttributes<SVGSVGElement>) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      stroke-width="1.5"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      {...props}
      class={['block', props.class]}
    >
      <path d="M2 11.5v-7A1.5 1.5 0 0 1 3.5 3h2.38a1.5 1.5 0 0 1 1.06.44l.87.87c.28.28.66.44 1.06.44H12.5A1.5 1.5 0 0 1 14 6.25V7" />
      <path d="M2 11.5 3.6 7.4A1 1 0 0 1 4.53 6.75h9.2a.75.75 0 0 1 .72.97l-1.35 4.28A1.5 1.5 0 0 1 11.67 13H3.5A1.5 1.5 0 0 1 2 11.5Z" />
    </svg>
  )
}

function FileIcon(props: JSX.SvgSVGAttributes<SVGSVGElement>) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      stroke-width="1.5"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      {...props}
      class={['block', props.class]}
    >
      <path d="M4.5 2h4.75L12.5 5.25V13a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1Z" />
      <path d="M9 2v3.5h3.5" />
    </svg>
  )
}

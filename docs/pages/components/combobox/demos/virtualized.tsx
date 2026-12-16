import type { JSX } from '@solidjs/web'
import {
  Virtualizer,
  elementScroll,
  observeElementOffset,
  observeElementRect,
} from '@tanstack/virtual-core'
import type { VirtualItem } from '@tanstack/virtual-core'
import { Combobox } from 'brace-ui/combobox'
import {
  For,
  Show,
  createEffect,
  createMemo,
  createSignal,
  createStore,
  flush,
  onSettled,
  reconcile,
} from 'solid-js'

type DemoVirtualizer = ReturnType<typeof createVirtualizer>

export function VirtualizedComboboxDemo(): JSX.Element {
  const [open, setOpen] = createSignal(false)
  let virtualizer: DemoVirtualizer | null = null

  return (
    <Combobox.Root
      virtualized
      items={virtualizedItems}
      open={open()}
      onOpenChange={setOpen}
      itemToStringLabel={getItemLabel}
      onItemHighlighted={(item, { reason, index }) => {
        if (!item || !virtualizer) {
          return
        }

        const isStart = index === 0
        const isEnd = index === virtualizer.count() - 1
        const shouldScroll = reason === 'none' || (reason === 'keyboard' && (isStart || isEnd))

        if (shouldScroll) {
          queueMicrotask(() => {
            virtualizer?.scrollToIndex(index, { align: isEnd ? 'start' : 'end' })
          })
        }
      }}
    >
      <label class="flex flex-col gap-1 text-sm leading-5 font-bold text-neutral-950 dark:text-white">
        Search 10,000 items
        <Combobox.Input class="h-8 w-64 border border-neutral-950 bg-white dark:bg-neutral-950 px-2 text-sm any-pointer-coarse:text-base font-normal text-neutral-950 focus:outline-2 focus:-outline-offset-1 focus:outline-neutral-950 dark:focus:outline-white dark:border-white dark:text-white" />
      </label>

      <Combobox.Portal>
        <Combobox.Positioner class="z-50 outline-none" sideOffset={4}>
          <Combobox.Popup class="w-(--anchor-width) max-w-(--available-width) border border-neutral-950 bg-white text-neutral-950 shadow-[0.25rem_0.25rem_0_rgb(0_0_0_/_12%)] dark:border-white dark:bg-neutral-950 dark:text-white dark:shadow-none">
            <Combobox.Empty>
              <div class="py-3 px-2 text-sm leading-4 text-neutral-500 dark:text-neutral-400">
                No items found.
              </div>
            </Combobox.Empty>
            <Combobox.List class="p-0">
              <VirtualizedList
                open={open()}
                onVirtualizer={(v) => {
                  virtualizer = v
                }}
              />
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  )
}

function VirtualizedList(props: {
  open: boolean
  onVirtualizer: (virtualizer: DemoVirtualizer | null) => void
}) {
  const filteredItems = createMemo(() => Combobox.useFilteredItems<VirtualizedItem>())
  const [scrollElement, setScrollElement] = createSignal<HTMLDivElement | null>(null)

  const virtualizer = createVirtualizer({
    count: () => (props.open ? filteredItems().length : 0),
    getScrollElement: scrollElement,
    estimateSize: () => 32,
    overscan: 20,
    paddingStart: 4,
    paddingEnd: 4,
    scrollPaddingEnd: 4,
    scrollPaddingStart: 4,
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
    <Show when={filteredItems().length > 0}>
      <div
        role="presentation"
        ref={(el) => setScrollElement(el)}
        class="h-[min(22.5rem,var(--total-size))] max-h-(--available-height) overflow-auto overscroll-contain scroll-py-1"
        style={{ '--total-size': `${virtualizer.totalSize()}px` }}
      >
        <div
          role="presentation"
          class="relative w-full"
          style={{ height: `${virtualizer.totalSize()}px` }}
        >
          <For each={virtualizer.virtualItems}>
            {(virtualItem) => {
              const item = () => filteredItems()[virtualItem.index]
              return (
                <Show when={item()}>
                  {(resolvedItem) => (
                    <Combobox.Item
                      index={virtualItem.index}
                      data-index={virtualItem.index}
                      ref={virtualizer.measureElement}
                      value={resolvedItem()}
                      class="grid cursor-default grid-cols-[1rem_1fr] items-center gap-2 p-2 text-sm leading-4 outline-none select-none data-[highlighted]:relative data-[highlighted]:z-0 data-[highlighted]:text-white data-[highlighted]:before:content-[''] data-[highlighted]:before:absolute data-[highlighted]:before:inset-0 data-[highlighted]:before:z-[-1] data-[highlighted]:before:bg-neutral-950 dark:data-[highlighted]:text-neutral-950 dark:data-[highlighted]:before:bg-white"
                      aria-setsize={filteredItems().length}
                      aria-posinset={virtualItem.index + 1}
                      style={{
                        position: 'absolute',
                        top: '0px',
                        left: '0px',
                        width: '100%',
                        height: `${virtualItem.size}px`,
                        transform: `translateY(${virtualItem.start}px)`,
                      }}
                    >
                      <Combobox.ItemIndicator class="col-start-1">
                        <CheckIcon />
                      </Combobox.ItemIndicator>
                      <span class="col-start-2">{resolvedItem().name}</span>
                    </Combobox.Item>
                  )}
                </Show>
              )
            }}
          </For>
        </div>
      </div>
    </Show>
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

function CheckIcon(props: JSX.SvgSVGAttributes<SVGSVGElement>) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      class="block"
      {...props}
    >
      <path d="m2.5 8.5 4 4 7-9" />
    </svg>
  )
}

interface VirtualizedItem {
  id: string
  name: string
}

function getItemLabel(item: VirtualizedItem | null) {
  return item ? item.name : ''
}

const virtualizedItems: Array<VirtualizedItem> = Array.from({ length: 10_000 }, (_, index) => {
  const id = String(index + 1)
  const indexLabel = id.padStart(4, '0')
  return { id, name: `Item ${indexLabel}` }
})

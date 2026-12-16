import { SegmentedControl } from 'brace-ui/segmented-control'
import { For } from 'solid-js'

const POSITIONS = [
  { value: 'top', label: 'Top' },
  { value: 'middle', label: 'Middle' },
  { value: 'bottom', label: 'Bottom' },
] as const

const rootClass =
  'relative isolate inline-flex flex-col border border-neutral-950 bg-neutral-100 p-0.5 dark:border-white dark:bg-neutral-900'

const indicatorClass =
  'pointer-events-none absolute -z-1 border border-neutral-950 bg-white top-(--segmented-control-indicator-top) left-(--segmented-control-indicator-left) w-(--segmented-control-indicator-width) h-(--segmented-control-indicator-height) transition-[top,left,width,height] duration-200 ease-out data-[activation-direction=none]:transition-none opacity-0 data-[visible]:opacity-100 dark:border-white dark:bg-neutral-950'

const itemClass =
  'relative z-1 flex h-8 min-w-28 items-center justify-center bg-transparent px-3 text-sm font-medium text-neutral-600 outline-none select-none transition-colors hover:text-neutral-950 focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-2 focus-visible:outline-neutral-950 data-[checked]:text-neutral-950 dark:text-neutral-400 dark:hover:text-white dark:focus-visible:outline-white dark:data-[checked]:text-white'

export function SegmentedControlVerticalDemo() {
  return (
    <SegmentedControl.Root
      aria-label="Alignment"
      orientation="vertical"
      defaultValue="top"
      class={rootClass}
    >
      <SegmentedControl.Indicator class={indicatorClass} />
      <For each={POSITIONS}>
        {(item) => (
          <SegmentedControl.Item value={item.value} class={itemClass}>
            {item.label}
          </SegmentedControl.Item>
        )}
      </For>
    </SegmentedControl.Root>
  )
}

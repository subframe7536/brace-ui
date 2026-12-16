import { SegmentedControl } from 'brace-ui/segmented-control'

const rootClass =
  'relative isolate inline-flex items-center border border-neutral-950 bg-neutral-100 p-0.5 data-[disabled]:opacity-50 dark:border-white dark:bg-neutral-900'

const indicatorClass =
  'pointer-events-none absolute -z-1 border border-neutral-950 bg-white top-(--segmented-control-indicator-top) left-(--segmented-control-indicator-left) w-(--segmented-control-indicator-width) h-(--segmented-control-indicator-height) transition-[top,left,width,height] duration-200 ease-out data-[activation-direction=none]:transition-none opacity-0 data-[visible]:opacity-100 dark:border-white dark:bg-neutral-950'

const itemClass =
  'relative z-1 flex h-8 items-center justify-center bg-transparent px-3 text-sm font-medium text-neutral-600 outline-none select-none transition-colors hover:text-neutral-950 focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-2 focus-visible:outline-neutral-950 data-[checked]:text-neutral-950 data-[disabled]:cursor-not-allowed data-[disabled]:opacity-40 dark:text-neutral-400 dark:hover:text-white dark:focus-visible:outline-white dark:data-[checked]:text-white'

export function SegmentedControlDisabledDemo() {
  return (
    <div class="flex flex-col items-start gap-4">
      <div class="flex flex-col gap-1.5">
        <span class="text-xs font-medium text-neutral-500 dark:text-neutral-400">
          Disabled control
        </span>
        <SegmentedControl.Root aria-label="Theme" defaultValue="system" disabled class={rootClass}>
          <SegmentedControl.Indicator class={indicatorClass} />
          <SegmentedControl.Item value="light" class={itemClass}>
            Light
          </SegmentedControl.Item>
          <SegmentedControl.Item value="dark" class={itemClass}>
            Dark
          </SegmentedControl.Item>
          <SegmentedControl.Item value="system" class={itemClass}>
            System
          </SegmentedControl.Item>
        </SegmentedControl.Root>
      </div>

      <div class="flex flex-col gap-1.5">
        <span class="text-xs font-medium text-neutral-500 dark:text-neutral-400">
          Disabled item
        </span>
        <SegmentedControl.Root aria-label="Billing period" defaultValue="monthly" class={rootClass}>
          <SegmentedControl.Indicator class={indicatorClass} />
          <SegmentedControl.Item value="monthly" class={itemClass}>
            Monthly
          </SegmentedControl.Item>
          <SegmentedControl.Item value="yearly" class={itemClass}>
            Yearly
          </SegmentedControl.Item>
          <SegmentedControl.Item value="lifetime" disabled class={itemClass}>
            Lifetime
          </SegmentedControl.Item>
        </SegmentedControl.Root>
      </div>
    </div>
  )
}

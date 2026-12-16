import { SegmentedControl } from 'brace-ui/segmented-control'
import type { SegmentedControlRootActions } from 'brace-ui/segmented-control'
import { createSignal } from 'solid-js'

type Range = 'day' | 'week' | 'month'

const rootClass =
  'relative isolate inline-flex items-center border border-neutral-950 bg-neutral-100 p-0.5 dark:border-white dark:bg-neutral-900'

const indicatorClass =
  'pointer-events-none absolute -z-1 border border-neutral-950 bg-white top-(--segmented-control-indicator-top) left-(--segmented-control-indicator-left) w-(--segmented-control-indicator-width) h-(--segmented-control-indicator-height) transition-[top,left,width,height] duration-200 ease-out data-[activation-direction=none]:transition-none opacity-0 data-[visible]:opacity-100 dark:border-white dark:bg-neutral-950'

const itemClass =
  'relative z-1 flex h-8 items-center justify-center bg-transparent px-3 text-sm font-medium text-neutral-600 outline-none select-none transition-colors hover:text-neutral-950 focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-2 focus-visible:outline-neutral-950 data-[checked]:text-neutral-950 dark:text-neutral-400 dark:hover:text-white dark:focus-visible:outline-white dark:data-[checked]:text-white'

export function SegmentedControlControlledDemo() {
  const [value, setValue] = createSignal<Range | null>('week')
  const [lastReason, setLastReason] = createSignal<string>('initial')
  let actions: SegmentedControlRootActions<Range> | undefined

  return (
    <div class="flex flex-col items-start gap-3">
      <div class="flex flex-wrap items-center gap-3">
        <SegmentedControl.Root<Range>
          aria-label="Date range"
          value={value()}
          onValueChange={(next, details) => {
            setValue(next)
            setLastReason(details.reason)
          }}
          actionsRef={(api) => {
            actions = api
          }}
          class={rootClass}
        >
          <SegmentedControl.Indicator class={indicatorClass} />
          <SegmentedControl.Item value="day" class={itemClass}>
            Day
          </SegmentedControl.Item>
          <SegmentedControl.Item value="week" class={itemClass}>
            Week
          </SegmentedControl.Item>
          <SegmentedControl.Item value="month" class={itemClass}>
            Month
          </SegmentedControl.Item>
        </SegmentedControl.Root>

        <button
          type="button"
          class="inline-flex h-8 items-center justify-center border border-neutral-950 bg-white px-3 text-xs font-medium text-neutral-950 hover:bg-neutral-100 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-neutral-950 dark:border-white dark:bg-neutral-950 dark:text-white dark:hover:bg-neutral-800 dark:focus-visible:outline-white"
          onClick={() => actions?.setValue('month')}
        >
          Show Month
        </button>
      </div>

      <p class="text-xs text-neutral-600 dark:text-neutral-400">
        Value: <span class="font-mono text-neutral-950 dark:text-white">{value() ?? 'null'}</span>{' '}
        (reason: <span class="font-mono">{lastReason()}</span>)
      </p>
    </div>
  )
}

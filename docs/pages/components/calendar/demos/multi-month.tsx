import type { JSX } from '@solidjs/web'
import { Calendar } from '@subf/ui/calendar'
import type { CalendarDate, CalendarDateRange } from '@subf/ui/calendar'
import { createSignal } from 'solid-js'

const TODAY: CalendarDate = { year: 2026, month: 12, day: 9 }

const NAV_BTN =
  'inline-flex size-8 items-center justify-center border border-neutral-950 bg-white text-sm text-neutral-950 select-none hover:not-data-[disabled]:bg-neutral-100 active:not-data-[disabled]:bg-neutral-200 disabled:pointer-events-none disabled:border-neutral-400 disabled:text-neutral-400 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-neutral-950 dark:border-white dark:bg-neutral-950 dark:text-white dark:hover:not-data-[disabled]:bg-neutral-800 dark:active:not-data-[disabled]:bg-neutral-700 dark:disabled:border-neutral-600 dark:disabled:text-neutral-600 dark:focus-visible:outline-white'

const CELL_BTN =
  'inline-flex size-9 items-center justify-center text-sm text-neutral-950 select-none transition-colors hover:not-data-[disabled]:not-data-[unavailable]:not-data-[range-start]:not-data-[range-end]:bg-neutral-100 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-neutral-950 data-[outside-month]:invisible data-[in-range]:bg-neutral-200 data-[in-range]:text-neutral-950 data-[highlighted]:bg-neutral-100 data-[range-start]:bg-neutral-950 data-[range-start]:text-white data-[range-start]:hover:bg-neutral-800 data-[range-end]:bg-neutral-950 data-[range-end]:text-white data-[range-end]:hover:bg-neutral-800 dark:text-white dark:hover:not-data-[disabled]:not-data-[unavailable]:not-data-[range-start]:not-data-[range-end]:bg-neutral-800 dark:focus-visible:outline-white dark:data-[in-range]:bg-neutral-800 dark:data-[in-range]:text-white dark:data-[highlighted]:bg-neutral-800 dark:data-[range-start]:bg-white dark:data-[range-start]:text-neutral-950 dark:data-[range-start]:hover:bg-neutral-200 dark:data-[range-end]:bg-white dark:data-[range-end]:text-neutral-950 dark:data-[range-end]:hover:bg-neutral-200'

function MonthGrid(props: { monthIndex: number }) {
  return (
    <div>
      <Calendar.Heading
        monthIndex={props.monthIndex}
        class="mb-2 text-center text-xs font-medium text-neutral-600 dark:text-neutral-400"
      />
      <Calendar.Grid monthIndex={props.monthIndex} class="border-collapse">
        <Calendar.GridHead>
          <Calendar.GridHeadRow>
            {(day) => (
              <Calendar.GridHeadCell
                weekday={day()}
                class="h-8 w-9 text-center text-xs font-medium text-neutral-500 dark:text-neutral-400"
              />
            )}
          </Calendar.GridHeadRow>
        </Calendar.GridHead>
        <Calendar.GridBody>
          {(weekIndex) => (
            <Calendar.GridRow weekIndex={weekIndex()}>
              {(date) => (
                <Calendar.GridBodyCell date={date()} class="p-0 text-center">
                  <Calendar.GridBodyCellTrigger class={CELL_BTN} />
                </Calendar.GridBodyCell>
              )}
            </Calendar.GridRow>
          )}
        </Calendar.GridBody>
      </Calendar.Grid>
    </div>
  )
}

export function CalendarMultiMonthDemo() {
  const [range, setRange] = createSignal<CalendarDateRange | null>({
    start: { year: 2026, month: 12, day: 22 },
    end: { year: 2027, month: 1, day: 5 },
  })

  return (
    <Calendar.Root
      mode="range"
      numberOfMonths={2}
      pagedNavigation
      fixedWeeks
      today={TODAY}
      locale="en-US"
      value={range()}
      onValueChange={setRange}
      class="inline-block border border-neutral-950 bg-white p-4 text-neutral-950 dark:border-white dark:bg-neutral-950 dark:text-white"
    >
      <Calendar.Header class="mb-4 flex items-center justify-between gap-2">
        <Calendar.PrevTrigger class={NAV_BTN}>
          <ChevronLeftIcon />
        </Calendar.PrevTrigger>
        <Calendar.Heading class="text-sm font-bold text-neutral-950 dark:text-white" />
        <Calendar.NextTrigger class={NAV_BTN}>
          <ChevronRightIcon />
        </Calendar.NextTrigger>
      </Calendar.Header>

      <div class="flex flex-wrap gap-6">
        <MonthGrid monthIndex={0} />
        <MonthGrid monthIndex={1} />
      </div>
    </Calendar.Root>
  )
}

function ChevronLeftIcon(props: JSX.SvgSVGAttributes<SVGSVGElement>) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      stroke-width="1.5"
      aria-hidden="true"
      class="block"
      {...props}
    >
      <path stroke-linecap="square" stroke-linejoin="miter" d="M10 3.5 5.5 8l4.5 4.5" />
    </svg>
  )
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
      aria-hidden="true"
      class="block"
      {...props}
    >
      <path stroke-linecap="square" stroke-linejoin="miter" d="M6 3.5 10.5 8 6 12.5" />
    </svg>
  )
}

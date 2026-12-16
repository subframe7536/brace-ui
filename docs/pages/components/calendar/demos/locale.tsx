import type { JSX } from '@solidjs/web'
import { Calendar } from 'brace-ui/calendar'
import type { CalendarDate } from 'brace-ui/calendar'
import { For, createSignal } from 'solid-js'

const TODAY: CalendarDate = { year: 2026, month: 12, day: 9 }

const LOCALES = [
  { value: 'en-US', label: 'English (en-US)' },
  { value: 'zh-CN', label: '简体中文 (zh-CN)' },
] as const

const NAV_BTN =
  'inline-flex size-8 items-center justify-center border border-neutral-950 bg-white text-sm text-neutral-950 select-none hover:not-data-[disabled]:bg-neutral-100 active:not-data-[disabled]:bg-neutral-200 disabled:pointer-events-none disabled:border-neutral-400 disabled:text-neutral-400 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-neutral-950 dark:border-white dark:bg-neutral-950 dark:text-white dark:hover:not-data-[disabled]:bg-neutral-800 dark:active:not-data-[disabled]:bg-neutral-700 dark:disabled:border-neutral-600 dark:disabled:text-neutral-600 dark:focus-visible:outline-white'

const CELL_BTN =
  'inline-flex size-9 items-center justify-center text-sm text-neutral-950 select-none transition-colors hover:not-data-[disabled]:not-data-[unavailable]:not-data-[selected]:bg-neutral-100 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-neutral-950 data-[outside-month]:text-neutral-400 data-[today]:font-bold data-[today]:underline data-[today]:underline-offset-2 data-[selected]:bg-neutral-950 data-[selected]:text-white data-[selected]:hover:bg-neutral-800 dark:text-white dark:hover:not-data-[disabled]:not-data-[unavailable]:not-data-[selected]:bg-neutral-800 dark:focus-visible:outline-white dark:data-[outside-month]:text-neutral-600 dark:data-[selected]:bg-white dark:data-[selected]:text-neutral-950 dark:data-[selected]:hover:bg-neutral-200'

const LOCALE_BTN =
  'inline-flex h-8 flex-1 items-center justify-center px-2.5 text-xs font-medium text-neutral-950 select-none transition-colors hover:not-data-[active]:bg-neutral-100 data-[active]:bg-neutral-950 data-[active]:text-white focus-visible:relative focus-visible:z-1 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-neutral-950 dark:text-white dark:hover:not-data-[active]:bg-neutral-800 dark:data-[active]:bg-white dark:data-[active]:text-neutral-950 dark:focus-visible:outline-white'

export function CalendarLocaleDemo() {
  const [locale, setLocale] = createSignal<(typeof LOCALES)[number]['value']>('zh-CN')

  return (
    <div class="flex w-min flex-col gap-3">
      <div
        role="group"
        aria-label="Locale"
        class="flex gap-px border border-neutral-950 bg-white p-px dark:border-white dark:bg-neutral-950"
      >
        <For each={LOCALES}>
          {(item) => (
            <button
              type="button"
              aria-pressed={locale() === item.value ? 'true' : 'false'}
              data-active={locale() === item.value ? '' : undefined}
              class={LOCALE_BTN}
              onClick={() => setLocale(item.value)}
            >
              {item.label}
            </button>
          )}
        </For>
      </div>

      <Calendar.Root
        today={TODAY}
        defaultValue={TODAY}
        locale={locale()}
        class="inline-block border border-neutral-950 bg-white p-4 text-neutral-950 dark:border-white dark:bg-neutral-950 dark:text-white"
      >
        <Calendar.Header class="mb-3 flex items-center justify-between gap-2">
          <Calendar.PrevTrigger class={NAV_BTN}>
            <ChevronLeftIcon />
          </Calendar.PrevTrigger>
          <Calendar.Heading class="text-sm font-bold text-neutral-950 dark:text-white" />
          <Calendar.NextTrigger class={NAV_BTN}>
            <ChevronRightIcon />
          </Calendar.NextTrigger>
        </Calendar.Header>

        <Calendar.Grid class="border-collapse">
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
                  <Calendar.GridBodyCell date={date()} class="p-0.5 text-center">
                    <Calendar.GridBodyCellTrigger class={CELL_BTN} />
                  </Calendar.GridBodyCell>
                )}
              </Calendar.GridRow>
            )}
          </Calendar.GridBody>
        </Calendar.Grid>
      </Calendar.Root>
    </div>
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

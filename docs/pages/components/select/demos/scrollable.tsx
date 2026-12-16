import type { JSX } from '@solidjs/web'
import { Select } from 'brace-ui/select'
import { For } from 'solid-js'

const TIMEZONES = [
  { label: 'UTC-11:00 — Pago Pago', value: 'Pacific/Pago_Pago' },
  { label: 'UTC-10:00 — Honolulu', value: 'Pacific/Honolulu' },
  { label: 'UTC-08:00 — Los Angeles', value: 'America/Los_Angeles' },
  { label: 'UTC-07:00 — Denver', value: 'America/Denver' },
  { label: 'UTC-06:00 — Chicago', value: 'America/Chicago' },
  { label: 'UTC-05:00 — New York', value: 'America/New_York' },
  { label: 'UTC-03:00 — São Paulo', value: 'America/Sao_Paulo' },
  { label: 'UTC+00:00 — London', value: 'Europe/London' },
  { label: 'UTC+01:00 — Berlin', value: 'Europe/Berlin' },
  { label: 'UTC+02:00 — Cairo', value: 'Africa/Cairo' },
  { label: 'UTC+04:00 — Dubai', value: 'Asia/Dubai' },
  { label: 'UTC+05:30 — Kolkata', value: 'Asia/Kolkata' },
  { label: 'UTC+07:00 — Bangkok', value: 'Asia/Bangkok' },
  { label: 'UTC+08:00 — Shanghai', value: 'Asia/Shanghai' },
  { label: 'UTC+09:00 — Tokyo', value: 'Asia/Tokyo' },
  { label: 'UTC+10:00 — Sydney', value: 'Australia/Sydney' },
  { label: 'UTC+12:00 — Auckland', value: 'Pacific/Auckland' },
] as const

export function ScrollableSelectDemo(): JSX.Element {
  return (
    <div class="flex flex-col items-start gap-1">
      <Select.Root items={TIMEZONES} defaultValue="Asia/Shanghai">
        <Select.Label class="cursor-default text-sm font-bold text-neutral-950 dark:text-white">
          Time zone
        </Select.Label>
        <Select.Trigger class="flex h-8 min-w-60 items-center justify-between gap-3 pl-2 pr-1 text-sm leading-none whitespace-nowrap border border-neutral-950 dark:border-white bg-white dark:bg-neutral-950 text-neutral-950 dark:text-white select-none hover:not-data-[disabled]:bg-neutral-100 dark:hover:not-data-[disabled]:bg-neutral-800 active:not-data-[disabled]:bg-neutral-200 dark:active:not-data-[disabled]:bg-neutral-700 data-[disabled]:border-neutral-500 data-[disabled]:text-neutral-500 disabled:border-neutral-500 disabled:text-neutral-500 dark:data-[disabled]:border-neutral-400 dark:data-[disabled]:text-neutral-400 data-[pressed]:bg-neutral-100 dark:data-[pressed]:bg-neutral-800 font-normal focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-neutral-950 dark:focus-visible:outline-white">
          <Select.Value
            class="data-[placeholder]:text-neutral-500 dark:data-[placeholder]:text-neutral-400"
            placeholder="Choose a time zone"
          />
          <Select.Icon>
            <CaretUpDownIcon />
          </Select.Icon>
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner class="outline-hidden z-10" sideOffset={4}>
            <Select.Popup class="group min-w-(--anchor-width) origin-(--transform-origin) bg-clip-padding border border-neutral-950 bg-white text-neutral-950 outline-hidden shadow-[0.25rem_0.25rem_0] shadow-black/12 transition-[scale,opacity] duration-100 ease-out data-[ending-style]:scale-[0.98] data-[ending-style]:opacity-0 data-[side=none]:translate-y-px data-[side=none]:min-w-[calc(var(--anchor-width)+1.75rem)] data-[side=none]:data-[ending-style]:transition-none data-[starting-style]:scale-[0.98] data-[starting-style]:opacity-0 data-[side=none]:data-[starting-style]:scale-100 data-[side=none]:data-[starting-style]:opacity-100 data-[side=none]:data-[starting-style]:transition-none dark:border-white dark:bg-neutral-950 dark:text-white dark:shadow-none">
              <Select.ScrollUpArrow class="top-0 z-[1] flex h-4 w-full cursor-default items-center justify-center bg-white text-center text-xs before:absolute data-[side=none]:before:top-[-100%] before:left-0 before:h-full before:w-full before:content-[''] dark:bg-neutral-950">
                <CaretUpIcon />
              </Select.ScrollUpArrow>
              <Select.List class="relative py-1 scroll-py-6 overflow-y-auto max-h-[min(14rem,var(--available-height))]">
                <For each={TIMEZONES}>
                  {(item) => (
                    <Select.Item
                      value={item.value}
                      class="grid cursor-default grid-cols-[1rem_1fr] items-center gap-2 py-1.5 pr-4 pl-2.5 text-sm outline-hidden select-none data-[highlighted]:bg-neutral-950 data-[highlighted]:text-white dark:data-[highlighted]:bg-white dark:data-[highlighted]:text-neutral-950"
                    >
                      <Select.ItemIndicator class="col-start-1">
                        <CheckIcon />
                      </Select.ItemIndicator>
                      <Select.ItemText class="col-start-2">{item.label}</Select.ItemText>
                    </Select.Item>
                  )}
                </For>
              </Select.List>
              <Select.ScrollDownArrow class="bottom-0 z-[1] flex h-4 w-full cursor-default items-center justify-center bg-white text-center text-xs before:absolute before:left-0 before:h-full before:w-full before:content-[''] data-[side=none]:before:bottom-[-100%] dark:bg-neutral-950">
                <CaretDownIcon />
              </Select.ScrollDownArrow>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    </div>
  )
}

function CaretUpDownIcon(props: JSX.IntrinsicElements['svg']) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="currentColor"
      style={{ display: 'block' }}
      {...props}
    >
      <path d="M11 10H5l3 3.5zm0-4H5l3-3.5z" />
    </svg>
  )
}

function CheckIcon(props: JSX.IntrinsicElements['svg']) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      style={{ display: 'block' }}
      {...props}
    >
      <path d="m2.5 8.5 4 4 7-9" />
    </svg>
  )
}

function CaretUpIcon(props: JSX.IntrinsicElements['svg']) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="currentColor"
      style={{ display: 'block' }}
      {...props}
    >
      <path d="M12 10H4l4-4.5z" />
    </svg>
  )
}

function CaretDownIcon(props: JSX.IntrinsicElements['svg']) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="currentColor"
      style={{ display: 'block' }}
      {...props}
    >
      <path d="M12 6H4l4 4.5z" />
    </svg>
  )
}

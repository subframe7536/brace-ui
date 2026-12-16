import type { JSX } from '@solidjs/web'
import { Toggle } from 'brace-ui/toggle'
import { ToggleGroup } from 'brace-ui/toggle-group'
import { For } from 'solid-js'

const ALIGNMENTS = [
  { value: 'left', label: 'Align left', icon: AlignLeftIcon },
  { value: 'center', label: 'Align center', icon: AlignCenterIcon },
  { value: 'right', label: 'Align right', icon: AlignRightIcon },
] as const

const toggleClass =
  'flex size-8 items-center justify-center rounded-none border-none bg-transparent text-neutral-950 select-none hover:not-data-[disabled]:bg-neutral-100 active:not-data-[disabled]:not-data-[pressed]:bg-neutral-200 data-[pressed]:bg-neutral-950 data-[pressed]:text-white data-[pressed]:hover:not-data-[disabled]:bg-neutral-950 data-[pressed]:hover:not-data-[disabled]:text-white focus-visible:relative focus-visible:z-1 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-neutral-950 dark:text-white dark:hover:not-data-[disabled]:bg-neutral-800 dark:active:not-data-[disabled]:not-data-[pressed]:bg-neutral-700 dark:data-[pressed]:bg-white dark:data-[pressed]:text-neutral-950 dark:data-[pressed]:hover:not-data-[disabled]:bg-white dark:data-[pressed]:hover:not-data-[disabled]:text-neutral-950 dark:focus-visible:outline-white'

export function ToggleGroupBasicDemo() {
  return (
    <ToggleGroup
      aria-label="Text alignment"
      defaultValue={['left']}
      class="flex gap-px border border-neutral-950 p-px dark:border-white"
    >
      <For each={ALIGNMENTS}>
        {(item) => (
          <Toggle aria-label={item.label} value={item.value} class={toggleClass}>
            <item.icon />
          </Toggle>
        )}
      </For>
    </ToggleGroup>
  )
}

function AlignLeftIcon(props: JSX.SvgSVGAttributes<SVGSVGElement>) {
  return (
    <svg
      width="16"
      height="16"
      fill="none"
      viewBox="0 0 16 16"
      stroke="currentColor"
      class="block"
      {...props}
    >
      <path stroke-linecap="square" stroke-linejoin="round" d="M2.5 4.5h11m-11 7h9M2.5 8h5" />
    </svg>
  )
}

function AlignCenterIcon(props: JSX.SvgSVGAttributes<SVGSVGElement>) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" stroke="currentColor" class="block" {...props}>
      <path stroke-linecap="square" stroke-linejoin="round" d="M2.5 4.5h11m-10 7h9M5.5 8h5" />
    </svg>
  )
}

function AlignRightIcon(props: JSX.SvgSVGAttributes<SVGSVGElement>) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" stroke="currentColor" class="block" {...props}>
      <path stroke-linecap="square" stroke-linejoin="round" d="M2.5 4.5h11m-9 7h9M8.5 8h5" />
    </svg>
  )
}

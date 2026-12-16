import type { JSX } from '@solidjs/web'
import { Accordion } from 'brace-ui/accordion'
import { For } from 'solid-js'

const ITEMS = [
  {
    trigger: 'How long does shipping take?',
    content:
      'Standard shipping takes 3–5 business days. Express delivery arrives in 1–2 business days.',
  },
  {
    trigger: 'What is your return policy?',
    content:
      'You can return any item within 30 days of delivery. Opened items may be subject to a 10% restocking fee.',
  },
  {
    trigger: 'Do you ship internationally?',
    content:
      'Yes, we ship to over 40 countries. International orders typically arrive within 7–14 business days.',
  },
  {
    trigger: 'How can I track my order?',
    content:
      'Once your order ships, you’ll receive a tracking link by email. Tracking updates can take up to 24 hours to appear.',
  },
] as const

const triggerClass =
  'group flex w-full items-center justify-between gap-4 bg-transparent px-3 py-2 text-left text-sm font-normal text-neutral-950 select-none hover:not-data-[disabled]:bg-neutral-100 focus-visible:relative focus-visible:z-1 focus-visible:outline-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white dark:text-white dark:hover:not-data-[disabled]:bg-neutral-800'

const panelClass =
  'h-(--accordion-panel-height) overflow-hidden text-sm transition-[height] duration-150 ease-[ease-out] data-[ending-style]:h-0 data-[starting-style]:h-0'

export function AccordionHiddenUntilFoundDemo() {
  return (
    <Accordion.Root
      hiddenUntilFound
      class="flex w-full max-w-80 flex-col border border-neutral-950 text-neutral-950 dark:border-white dark:text-white"
    >
      <For each={ITEMS}>
        {(item, index) => (
          <Accordion.Item class={{ 'border-t border-neutral-950 dark:border-white': index() > 0 }}>
            <Accordion.Header>
              <Accordion.Trigger class={triggerClass}>
                {item.trigger}
                <PlusIcon class="shrink-0 transition-transform duration-100 ease-[ease-out] group-data-[panel-open]:rotate-45" />
              </Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel class={panelClass}>
              <div class="px-3 py-2">{item.content}</div>
            </Accordion.Panel>
          </Accordion.Item>
        )}
      </For>
    </Accordion.Root>
  )
}

function PlusIcon(props: JSX.SvgSVGAttributes<SVGSVGElement>) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      stroke-linecap="square"
      stroke-linejoin="round"
      {...props}
      class={['block', props.class]}
    >
      <path d="M1.5 8h13M8 14.5v-13" />
    </svg>
  )
}

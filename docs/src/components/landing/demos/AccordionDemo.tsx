import type { JSX } from '@solidjs/web'
import { Accordion } from 'brace-ui/accordion'
import { For } from 'solid-js'

const DISCLOSURE_ITEMS = [
  {
    title: 'Works with any CSS setup',
    body: 'Zero stylesheets shipped. Use UnoCSS, Tailwind CSS, CSS Modules, or plain CSS via data-* state attributes.',
  },
  {
    title: 'Keyboard & screen reader ready',
    body: 'Arrow-key navigation, focus containment, and WAI-ARIA roles come built into every primitive.',
  },
  {
    title: 'Import only what you need',
    body: 'Subpath exports like brace-ui/dialog keep your bundle lean with only @floating-ui/dom as a dependency.',
  },
] as const

export default function AccordionDemo(): JSX.Element {
  return (
    <div class="flex flex-1 flex-col p-6">
      <Accordion.Root
        defaultValue={[DISCLOSURE_ITEMS[0].title]}
        class="border-y border-(--color-border)"
      >
        <For each={DISCLOSURE_ITEMS}>
          {(item) => (
            <Accordion.Item
              value={item.title}
              class="border-b border-(--color-border) last:border-b-0"
            >
              <Accordion.Header>
                <Accordion.Trigger class="group flex w-full items-center justify-between gap-3 py-3 text-left text-sm font-medium text-(--color-foreground) select-none transition-colors hover:text-(--gray-t1) focus-visible:(outline-2 -outline-offset-2) focus-visible:outline-(--gray-t2)">
                  <span>{item.title}</span>
                  <span class="i-lucide:plus size-3.5 shrink-0 text-(--gray-t1) transition-transform duration-150 group-data-[panel-open]:rotate-45" />
                </Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Panel class="h-(--accordion-panel-height) overflow-hidden transition-[height] duration-150 ease-out data-[starting-style]:h-0 data-[ending-style]:h-0">
                <p class="pb-3 text-sm leading-5 text-(--gray-t1)">{item.body}</p>
              </Accordion.Panel>
            </Accordion.Item>
          )}
        </For>
      </Accordion.Root>
    </div>
  )
}

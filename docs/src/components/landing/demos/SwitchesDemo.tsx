import type { JSX } from '@solidjs/web'
import { Switch } from 'brace-ui/switch'
import { For, createSignal } from 'solid-js'

import { hairlineButton } from './styles'

const NOTIFICATIONS = [
  {
    title: 'Disputes',
    description: 'Alert when a payment is disputed.',
    defaultChecked: true,
  },
  {
    title: 'Mentions',
    description: 'Notify when someone tags you in a thread.',
    defaultChecked: true,
  },
  {
    title: 'Product updates',
    description: 'Monthly release notes and guides.',
    defaultChecked: false,
  },
] as const

export default function SwitchesDemo(): JSX.Element {
  const [savedNote, setSavedNote] = createSignal(false)

  return (
    <div class="flex flex-1 flex-col justify-between p-6">
      <div>
        <p class="text-sm leading-5 text-(--gray-t1)">Choose when you want to hear from us.</p>
        <div class="mt-4 border-y border-(--color-border)">
          <For each={NOTIFICATIONS}>
            {(item) => (
              <label class="flex cursor-pointer items-center justify-between gap-4 border-b border-(--color-border) py-3 last:border-b-0 select-none">
                <div>
                  <div class="text-sm font-medium text-(--color-foreground)">{item.title}</div>
                  <div class="text-xs text-(--gray-t1)">{item.description}</div>
                </div>
                <Switch.Root
                  defaultChecked={item.defaultChecked}
                  class="flex h-5 w-9 shrink-0 items-center border border-neutral-400 bg-neutral-300 p-0.5 transition-colors duration-150 data-[checked]:(border-neutral-900 bg-neutral-900) dark:border-neutral-600 dark:bg-neutral-600 dark:data-[checked]:(border-white bg-white) focus-visible:(outline-2 outline-offset-2) focus-visible:outline-(--gray-t2)"
                >
                  <Switch.Thumb class="size-3.5 bg-white transition-transform duration-150 data-[checked]:translate-x-4 dark:bg-neutral-950" />
                </Switch.Root>
              </label>
            )}
          </For>
        </div>
      </div>

      <div class="mt-5 flex items-center justify-between gap-3">
        <span class="text-xs text-(--gray-t1)">
          {savedNote() ? 'Preferences saved.' : 'Changes apply immediately.'}
        </span>
        <button
          type="button"
          onClick={() => {
            setSavedNote(true)
            if (typeof window !== 'undefined') {
              window.setTimeout(() => setSavedNote(false), 1800)
            }
          }}
          class={hairlineButton}
        >
          Save
        </button>
      </div>
    </div>
  )
}

import type { JSX } from '@solidjs/web'
import { Dialog } from 'brace-ui/dialog'
import { For } from 'solid-js'

interface ActionPayload {
  title: string
  description: string
}

const ACTIONS: ReadonlyArray<{ id: string; label: string; payload: ActionPayload }> = [
  {
    id: 'rename',
    label: 'Rename project',
    payload: {
      title: 'Rename project',
      description: 'Update the display name without changing existing repository URLs.',
    },
  },
  {
    id: 'archive',
    label: 'Archive project',
    payload: {
      title: 'Archive project',
      description: 'Archived projects become read-only until restored by an administrator.',
    },
  },
]

const buttonClass =
  'flex h-8 items-center justify-center gap-2 border border-neutral-950 dark:border-white bg-white dark:bg-neutral-950 px-3 text-sm leading-none whitespace-nowrap font-normal text-neutral-950 dark:text-white select-none hover:not-data-[disabled]:bg-neutral-100 dark:hover:not-data-[disabled]:bg-neutral-800 active:not-data-[disabled]:bg-neutral-200 dark:active:not-data-[disabled]:bg-neutral-700 data-[disabled]:border-neutral-500 data-[disabled]:text-neutral-500 disabled:border-neutral-500 disabled:text-neutral-500 dark:data-[disabled]:border-neutral-400 dark:data-[disabled]:text-neutral-400 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-neutral-950 dark:focus-visible:outline-white'

export function DetachedTriggersDialogDemo(): JSX.Element {
  const handle = Dialog.createHandle<ActionPayload>()

  return (
    <div class="flex flex-wrap items-center gap-3">
      <For each={ACTIONS}>
        {(action) => (
          <Dialog.Trigger
            handle={handle}
            id={action.id}
            payload={action.payload}
            class={buttonClass}
          >
            {action.label}
          </Dialog.Trigger>
        )}
      </For>

      <Dialog.Root handle={handle}>
        {({ payload }) => (
          <Dialog.Portal>
            <Dialog.Backdrop class="fixed inset-0 z-40 bg-black opacity-20 transition-opacity duration-150 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0 dark:opacity-50 supports-[-webkit-touch-callout:none]:absolute supports-[-webkit-touch-callout:none]:min-h-dvh" />
            <Dialog.Popup class="fixed top-1/2 left-1/2 z-50 -mt-8 flex w-96 max-w-[calc(100%-3rem)] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 bg-white dark:bg-neutral-950 p-4 text-neutral-950 dark:text-white border border-neutral-950 dark:border-white shadow-[0.25rem_0.25rem_0] shadow-black/12 dark:shadow-none transition-[scale,opacity] duration-100 ease-out data-[ending-style]:scale-[0.98] data-[ending-style]:opacity-0 data-[starting-style]:scale-[0.98] data-[starting-style]:opacity-0">
              <div class="flex flex-col gap-1">
                <Dialog.Title class="text-base font-bold">
                  {payload?.title ?? 'Project action'}
                </Dialog.Title>
                <Dialog.Description class="text-sm text-neutral-600 dark:text-neutral-400">
                  {payload?.description}
                </Dialog.Description>
              </div>
              <div class="flex justify-end gap-3">
                <Dialog.Close class={buttonClass}>Close</Dialog.Close>
              </div>
            </Dialog.Popup>
          </Dialog.Portal>
        )}
      </Dialog.Root>
    </div>
  )
}

import type { JSX } from '@solidjs/web'
import { Dialog } from 'brace-ui/dialog'
import { createSignal } from 'solid-js'

const buttonClass =
  'flex h-8 items-center justify-center gap-2 border border-neutral-950 dark:border-white bg-white dark:bg-neutral-950 px-3 text-sm leading-none whitespace-nowrap font-normal text-neutral-950 dark:text-white select-none hover:not-data-[disabled]:bg-neutral-100 dark:hover:not-data-[disabled]:bg-neutral-800 active:not-data-[disabled]:bg-neutral-200 dark:active:not-data-[disabled]:bg-neutral-700 data-[disabled]:border-neutral-500 data-[disabled]:text-neutral-500 disabled:border-neutral-500 disabled:text-neutral-500 dark:data-[disabled]:border-neutral-400 dark:data-[disabled]:text-neutral-400 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-neutral-950 dark:focus-visible:outline-white'

export function ControlledDialogDemo(): JSX.Element {
  const [open, setOpen] = createSignal(false)
  const [preventOutside, setPreventOutside] = createSignal(true)
  const [lastReason, setLastReason] = createSignal<string>('none')

  return (
    <div class="flex flex-col items-center gap-4">
      <div class="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => setOpen(true)} class={buttonClass}>
          Open controlled dialog
        </button>

        <label class="inline-flex cursor-pointer items-center gap-2 text-sm text-neutral-950 dark:text-white">
          <input
            type="checkbox"
            checked={preventOutside()}
            onChange={(e) => setPreventOutside(e.currentTarget.checked)}
            class="size-4 accent-neutral-950 dark:accent-white"
          />
          <span>Cancel outside-press dismissal</span>
        </label>
      </div>

      <div class="font-mono text-xs text-neutral-600 dark:text-neutral-400">
        Last reason: <span class="text-neutral-950 dark:text-white">{lastReason()}</span>
      </div>

      <Dialog.Root
        open={open()}
        onOpenChange={(nextOpen, details) => {
          setLastReason(details.reason)
          if (!nextOpen && preventOutside() && details.reason === 'outside-press') {
            details.cancel()
            return
          }
          setOpen(nextOpen)
        }}
      >
        <Dialog.Portal>
          <Dialog.Backdrop class="fixed inset-0 z-40 bg-black opacity-20 transition-opacity duration-150 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0 dark:opacity-50 supports-[-webkit-touch-callout:none]:absolute supports-[-webkit-touch-callout:none]:min-h-dvh" />
          <Dialog.Popup class="fixed top-1/2 left-1/2 z-50 -mt-8 flex w-96 max-w-[calc(100%-3rem)] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 bg-white dark:bg-neutral-950 p-4 text-neutral-950 dark:text-white border border-neutral-950 dark:border-white shadow-[0.25rem_0.25rem_0] shadow-black/12 dark:shadow-none transition-[scale,opacity] duration-100 ease-out data-[ending-style]:scale-[0.98] data-[ending-style]:opacity-0 data-[starting-style]:scale-[0.98] data-[starting-style]:opacity-0">
            <div class="flex flex-col gap-1">
              <Dialog.Title class="text-base font-bold">Controlled state</Dialog.Title>
              <Dialog.Description class="text-sm text-neutral-600 dark:text-neutral-400">
                Inspect <code>details.reason</code> in <code>onOpenChange</code> and call{' '}
                <code>details.cancel()</code> to intercept specific dismissal sources.
              </Dialog.Description>
            </div>
            <div class="flex justify-end gap-3">
              <Dialog.Close class={buttonClass}>Close</Dialog.Close>
            </div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  )
}

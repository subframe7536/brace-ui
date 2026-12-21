import type { JSX } from '@solidjs/web'
import { AlertDialog } from 'brace-ui/alert-dialog'
import { Dialog } from 'brace-ui/dialog'

import { hairlineButton } from './styles'

export default function DialogsDemo(): JSX.Element {
  return (
    <div class="flex flex-1 flex-col justify-between p-6">
      <p class="text-sm leading-5 text-(--gray-t1)">
        Focus trapping, Escape dismissal, and CSS enter/exit transitions out of the box.
      </p>

      <div class="my-6 flex flex-col gap-2.5">
        <Dialog.Root>
          <Dialog.Trigger class={`${hairlineButton} w-full justify-between`}>
            <span>Open modal dialog</span>
            <span class="font-mono text-xs text-(--gray-p1)">Dialog</span>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Backdrop class="fixed inset-0 z-40 bg-black/35 transition-opacity duration-150 data-[starting-style]:opacity-0 data-[ending-style]:opacity-0" />
            <Dialog.Viewport class="fixed inset-0 z-50 flex items-center justify-center p-4">
              <Dialog.Popup class="w-full max-w-md border border-(--color-foreground) bg-(--color-popup) p-6 text-(--color-foreground) shadow-(--shadow-4) transition-[scale,opacity] duration-150 ease-out data-[starting-style]:(scale-95 opacity-0) data-[ending-style]:(scale-95 opacity-0)">
                <Dialog.Title class="text-base font-bold">
                  Keyboard &amp; focus handled
                </Dialog.Title>
                <Dialog.Description class="mt-2 text-sm leading-6 text-(--gray-t1)">
                  Tab stays trapped inside this dialog while open, and focus returns to the trigger
                  when closed.
                </Dialog.Description>
                <div class="mt-6 flex justify-end gap-2">
                  <Dialog.Close class={hairlineButton}>Close</Dialog.Close>
                </div>
              </Dialog.Popup>
            </Dialog.Viewport>
          </Dialog.Portal>
        </Dialog.Root>

        <AlertDialog.Root>
          <AlertDialog.Trigger class="inline-flex h-8 w-full items-center justify-between gap-1.5 border border-red-300 bg-red-50 px-3 text-sm font-medium text-red-700 select-none transition-colors hover:bg-red-100 active:bg-red-200 dark:(border-red-800 bg-red-950/60 text-red-300 hover:bg-red-950 active:bg-red-900/70) focus-visible:(outline-2 outline-red-600 -outline-offset-1)">
            <span>Confirm destructive action</span>
            <span class="font-mono text-xs text-red-600/80 dark:text-red-400/80">AlertDialog</span>
          </AlertDialog.Trigger>
          <AlertDialog.Portal>
            <AlertDialog.Backdrop class="fixed inset-0 z-40 bg-black/35 transition-opacity duration-150 data-[starting-style]:opacity-0 data-[ending-style]:opacity-0" />
            <AlertDialog.Popup class="fixed top-1/2 left-1/2 z-50 w-full max-w-md -translate-x-1/2 -translate-y-1/2 border border-red-600 bg-red-50 p-6 text-red-950 shadow-(--shadow-4) transition-[scale,opacity] duration-150 ease-out data-[starting-style]:(scale-95 opacity-0) data-[ending-style]:(scale-95 opacity-0) dark:(border-red-500 bg-red-950 text-red-100)">
              <AlertDialog.Title class="text-base font-bold text-red-700 dark:text-red-300">
                Discard unsaved changes?
              </AlertDialog.Title>
              <AlertDialog.Description class="mt-2 text-sm leading-6 text-red-800/90 dark:text-red-200/85">
                AlertDialog requires an explicit choice — clicking outside will not dismiss it.
              </AlertDialog.Description>
              <div class="mt-6 flex justify-end gap-2">
                <AlertDialog.Close class="inline-flex h-8 items-center justify-center border border-red-300 bg-transparent px-3 text-sm font-medium text-red-800 select-none transition-colors hover:bg-red-100 dark:(border-red-800 text-red-200 hover:bg-red-900/60) focus-visible:(outline-2 outline-red-600 -outline-offset-1)">
                  Cancel
                </AlertDialog.Close>
                <AlertDialog.Close class="inline-flex h-8 items-center justify-center border border-red-600 bg-red-600 px-3 text-sm font-medium text-white select-none transition-colors hover:bg-red-700 dark:(border-red-500 bg-red-600 hover:bg-red-500) focus-visible:(outline-2 outline-red-600 outline-offset-2)">
                  Discard
                </AlertDialog.Close>
              </div>
            </AlertDialog.Popup>
          </AlertDialog.Portal>
        </AlertDialog.Root>
      </div>

      <div class="border-t border-(--color-border) pt-3 text-xs text-(--gray-t1)">
        Press <kbd class="font-mono text-(--color-foreground)">Esc</kbd> to dismiss dialogs cleanly.
      </div>
    </div>
  )
}

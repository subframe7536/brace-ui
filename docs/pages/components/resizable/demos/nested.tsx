import { Resizable } from 'brace-ui/resizable'

const HORIZONTAL_HANDLE_CLASS =
  "w-1.5 shrink-0 cursor-ew-resize data-[cross]:cursor-move [&>[data-resizable-start-target]]:cursor-move [&>[data-resizable-end-target]]:cursor-move bg-neutral-200 transition-colors after:absolute after:-inset-x-2 after:inset-y-0 after:content-[''] hover:bg-neutral-400 data-[active]:bg-neutral-500 data-[cross]:bg-neutral-500 focus-visible:outline-2 focus-visible:outline-neutral-950 dark:bg-neutral-800 dark:hover:bg-neutral-600 dark:data-[active]:bg-neutral-400 dark:data-[cross]:bg-neutral-400 dark:focus-visible:outline-white"

const VERTICAL_HANDLE_CLASS =
  "h-1.5 shrink-0 cursor-ns-resize data-[cross]:cursor-move [&>[data-resizable-start-target]]:cursor-move [&>[data-resizable-end-target]]:cursor-move bg-neutral-200 transition-colors after:absolute after:-inset-y-2 after:inset-x-0 after:content-[''] hover:bg-neutral-400 data-[active]:bg-neutral-500 data-[cross]:bg-neutral-500 focus-visible:outline-2 focus-visible:outline-neutral-950 dark:bg-neutral-800 dark:hover:bg-neutral-600 dark:data-[active]:bg-neutral-400 dark:data-[cross]:bg-neutral-400 dark:focus-visible:outline-white"

export function ResizableNestedDemo() {
  return (
    <div class="h-64 w-full max-w-lg overflow-hidden border border-neutral-300 dark:border-neutral-700">
      <Resizable.Root defaultValue={{ explorer: 32, workspace: 68 }} class="h-full w-full">
        <Resizable.Panel
          id="explorer"
          min={20}
          class="flex items-center justify-center bg-neutral-50 text-sm font-medium text-neutral-900 dark:bg-neutral-900 dark:text-neutral-100"
        >
          Explorer
        </Resizable.Panel>
        <Resizable.Handle intersection aria-label="Resize panels" class={HORIZONTAL_HANDLE_CLASS} />
        <Resizable.Panel id="workspace" min={35}>
          <Resizable.Root
            orientation="vertical"
            defaultValue={{ editor: 60, terminal: 40 }}
            class="h-full w-full"
          >
            <Resizable.Panel
              id="editor"
              min={25}
              class="flex items-center justify-center bg-white text-sm font-medium text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100"
            >
              Editor
            </Resizable.Panel>
            <Resizable.Handle
              intersection
              aria-label="Resize panels"
              class={VERTICAL_HANDLE_CLASS}
            />
            <Resizable.Panel
              id="terminal"
              min={20}
              class="flex items-center justify-center bg-neutral-50 text-sm font-medium text-neutral-900 dark:bg-neutral-900 dark:text-neutral-100"
            >
              Terminal
            </Resizable.Panel>
          </Resizable.Root>
        </Resizable.Panel>
      </Resizable.Root>
    </div>
  )
}

import { Resizable } from 'brace-ui/resizable'

const VERTICAL_HANDLE_CLASS =
  "h-1.5 shrink-0 cursor-ns-resize bg-neutral-200 transition-colors after:absolute after:-inset-y-2 after:inset-x-0 after:content-[''] hover:bg-neutral-400 data-[active]:bg-neutral-500 focus-visible:outline-2 focus-visible:outline-neutral-950 dark:bg-neutral-800 dark:hover:bg-neutral-600 dark:data-[active]:bg-neutral-400 dark:focus-visible:outline-white"

export function ResizableVerticalDemo() {
  return (
    <div class="h-64 w-full max-w-lg overflow-hidden border border-neutral-300 dark:border-neutral-700">
      <Resizable.Root
        orientation="vertical"
        defaultValue={{ top: 40, bottom: 60 }}
        class="h-full w-full"
      >
        <Resizable.Panel
          id="top"
          min={20}
          class="flex items-center justify-center bg-neutral-50 text-sm font-medium text-neutral-900 dark:bg-neutral-900 dark:text-neutral-100"
        >
          Top
        </Resizable.Panel>
        <Resizable.Handle aria-label="Resize panels" class={VERTICAL_HANDLE_CLASS} />
        <Resizable.Panel
          id="bottom"
          min={20}
          class="flex items-center justify-center bg-white text-sm font-medium text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100"
        >
          Bottom
        </Resizable.Panel>
      </Resizable.Root>
    </div>
  )
}

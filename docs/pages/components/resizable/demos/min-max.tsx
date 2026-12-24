import { Resizable } from 'brace-ui/resizable'
import { Show } from 'solid-js'

const HANDLE_CLASS =
  "w-1.5 shrink-0 cursor-ew-resize bg-neutral-200 transition-colors after:absolute after:-inset-x-2 after:inset-y-0 after:content-[''] hover:bg-neutral-400 data-[active]:bg-neutral-500 focus-visible:outline-2 focus-visible:outline-neutral-950 dark:bg-neutral-800 dark:hover:bg-neutral-600 dark:data-[active]:bg-neutral-400 dark:focus-visible:outline-white"

function PanelSizeLabel(props: { label: string; hint?: string }) {
  const panel = Resizable.usePanel()

  return (
    <div class="flex h-full w-full flex-col items-center justify-center gap-1 p-2 text-center">
      <span class="text-sm font-medium text-neutral-900 dark:text-neutral-100">
        {props.label} ({Math.round(panel.size())}%)
      </span>
      <Show when={props.hint}>
        <span class="text-xs text-neutral-500 dark:text-neutral-400">{props.hint}</span>
      </Show>
    </div>
  )
}

export function ResizableMinMaxDemo() {
  return (
    <div class="h-48 w-full max-w-lg overflow-hidden border border-neutral-300 dark:border-neutral-700">
      <Resizable.Root defaultValue={{ constrained: 35, flexible: 65 }} class="h-full w-full">
        <Resizable.Panel
          id="constrained"
          min={20}
          max={50}
          class="bg-neutral-50 dark:bg-neutral-900"
        >
          <PanelSizeLabel label="Panel A" hint="min 20% / max 50%" />
        </Resizable.Panel>
        <Resizable.Handle aria-label="Resize panels" class={HANDLE_CLASS} />
        <Resizable.Panel id="flexible" min={30} class="bg-white dark:bg-neutral-950">
          <PanelSizeLabel label="Panel B" hint="min 30%" />
        </Resizable.Panel>
      </Resizable.Root>
    </div>
  )
}

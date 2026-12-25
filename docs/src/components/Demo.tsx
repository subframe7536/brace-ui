import type { JSX } from '@solidjs/web'
import { Show, createSignal } from 'solid-js'

export interface DemoProps {
  preview: JSX.Element
  title?: string
  code?: string
  defaultOpen?: boolean
  children?: JSX.Element
}

export function Demo(props: DemoProps): JSX.Element {
  const [open, setOpen] = createSignal(Boolean(props.defaultOpen))
  const [copied, setCopied] = createSignal(false)

  const handleToggle = () => {
    setOpen((prev) => !prev)
  }

  const handleCopy = async () => {
    if (!props.code || typeof navigator === 'undefined' || !navigator.clipboard) {
      return
    }
    try {
      await navigator.clipboard.writeText(props.code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // Ignore clipboard failures in non-secure contexts.
    }
  }

  return (
    <div class="my-6 border border-(--color-border) bg-(--color-content)">
      <div class="overflow-x-auto overscroll-x-contain bg-(--color-content) focus-visible:(outline-2 -outline-offset-1) focus-visible:outline-(--gray-t2)">
        <div class="flex min-h-36 min-w-fit items-center justify-center px-6 py-8 sm:px-8">
          {props.preview}
        </div>
      </div>

      <Show when={props.children}>
        <div class="flex h-9 items-center justify-between gap-2 border-y border-(--color-border) bg-(--gray-s2) pl-3 pr-1 text-sm leading-none text-(--gray-t2) select-none">
          <span class="min-w-0 truncate font-mono text-sm text-(--gray-t2)">
            {props.title ?? 'index.tsx'}
          </span>
          <Show when={props.code}>
            <button
              type="button"
              onClick={() => void handleCopy()}
              aria-label={copied() ? 'Copied' : 'Copy code'}
              title={copied() ? 'Copied' : 'Copy'}
              class="docs-ghost-icon-btn shrink-0"
            >
              <span
                class={
                  copied() ? 'i-lucide:check size-3.5 text-(--green-t1)' : 'i-lucide:copy size-3.5'
                }
              />
            </button>
          </Show>
        </div>

        <div class="demo-code-container relative flex flex-col bg-(--gray-s1)">
          <div
            data-open={open() ? '' : undefined}
            class={['demo-code-viewport', open() ? 'pb-12' : 'demo-code-collapsed']}
          >
            {props.children}
          </div>

          <button
            type="button"
            onClick={handleToggle}
            aria-expanded={open() ? 'true' : 'false'}
            class={
              open()
                ? 'sticky bottom-3 z-2 -mt-10 mb-3 self-center cursor-default appearance-none border-0 bg-transparent p-0 text-sm font-medium leading-none text-(--color-foreground) select-none focus-visible:outline-none'
                : 'absolute inset-0 z-2 flex cursor-default appearance-none items-end justify-center border-0 bg-transparent pb-3 text-sm font-medium leading-none text-(--color-foreground) select-none focus-visible:outline-none'
            }
          >
            <span class="demo-collapse-pill">
              <span>{open() ? 'Hide code' : 'Show code'}</span>
            </span>
          </button>
        </div>
      </Show>
    </div>
  )
}

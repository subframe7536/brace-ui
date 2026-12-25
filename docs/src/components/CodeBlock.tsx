/* oxlint-disable subf/solid-no-innerhtml -- renders build-time Shiki HTML */
import type { JSX } from '@solidjs/web'
import { Show, createSignal } from 'solid-js'

export interface CodeBlockProps {
  html?: string
  code?: string
  lang?: string
  title?: string
  embedded?: boolean
}

export function CodeBlock(props: CodeBlockProps): JSX.Element {
  const [copied, setCopied] = createSignal(false)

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

  const showPanel = () => !props.embedded && Boolean(props.title || props.lang)

  return (
    <div
      class={
        props.embedded
          ? 'codeblock-root relative w-full'
          : 'codeblock-root my-5 self-stretch border border-(--color-border) bg-(--color-content)'
      }
    >
      <Show when={showPanel()}>
        <div class="codeblock-header flex h-9 items-center justify-between gap-4 overflow-x-auto whitespace-nowrap border-b border-(--color-border) bg-(--gray-s2) pl-3 pr-1 text-sm leading-none text-(--gray-t2)">
          <span class="font-normal text-(--gray-t2)">{props.title ?? props.lang}</span>
          <Show when={props.code}>
            <button
              type="button"
              onClick={() => void handleCopy()}
              aria-label={copied() ? 'Copied' : 'Copy code'}
              title={copied() ? 'Copied' : 'Copy'}
              class="docs-ghost-icon-btn"
            >
              <span
                class={
                  copied() ? 'i-lucide:check size-3.5 text-(--green-t1)' : 'i-lucide:copy size-3.5'
                }
              />
            </button>
          </Show>
        </div>
      </Show>

      <div class="relative">
        <Show when={props.code}>
          <button
            type="button"
            onClick={() => void handleCopy()}
            aria-label={copied() ? 'Copied' : 'Copy code'}
            title={copied() ? 'Copied' : 'Copy'}
            class={
              showPanel()
                ? 'codeblock-floating-copy docs-ghost-icon-btn hidden absolute right-2 top-2 z-10'
                : 'codeblock-floating-copy docs-ghost-icon-btn absolute right-2 top-2 z-10'
            }
          >
            <span
              class={
                copied() ? 'i-lucide:check size-3.5 text-(--green-t1)' : 'i-lucide:copy size-3.5'
              }
            />
          </button>
        </Show>

        <Show
          when={props.html}
          fallback={
            <pre class="overflow-x-auto overscroll-x-contain py-2 font-mono text-sm leading-5 text-(--color-foreground)">
              <code class="block px-3">{props.code}</code>
            </pre>
          }
        >
          {(html) => <div class="overflow-x-auto overscroll-x-contain" innerHTML={html()} />}
        </Show>
      </div>
    </div>
  )
}

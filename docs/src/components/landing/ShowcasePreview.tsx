import type { JSX } from '@solidjs/web'
import { For, Show, createSignal, onSettled } from 'solid-js'
import type { Component } from 'solid-js'

type PreviewKind = '1' | '2' | '3' | '4' | '5' | '6'

const rows: Record<PreviewKind, ReadonlyArray<string>> = {
  '1': ['w-2/5', 'w-full', 'w-full', 'w-full'],
  '2': ['w-3/5', 'w-full', 'w-full'],
  '3': ['w-3/4', 'w-full', 'w-full', 'w-full'],
  '4': ['w-2/5', 'w-full', 'w-2/5', 'w-full'],
  '5': ['w-3/4', 'w-full', 'w-full'],
  '6': ['w-full', 'w-3/4', 'w-full', 'w-full'],
}

export function ShowcasePreview(props: {
  load: () => Promise<{ default: Component }>
  height: number
  variant: PreviewKind
}): JSX.Element {
  const [preview, setPreview] = createSignal<Component>()
  const [failed, setFailed] = createSignal(false)
  let root: HTMLDivElement | undefined

  onSettled(() => {
    const element = root
    if (!element) {
      return
    }

    const load = props.load
    let active = true
    let started = false
    const observer =
      typeof IntersectionObserver === 'undefined'
        ? undefined
        : new IntersectionObserver(
            (entries) => {
              if (entries.some((entry) => entry.isIntersecting)) {
                start()
              }
            },
            { rootMargin: '240px' },
          )

    function start() {
      if (started || !active) {
        return
      }

      started = true
      observer?.disconnect()
      void load().then(
        ({ default: Demo }) => {
          if (active) {
            setPreview(() => Demo)
          }
        },
        () => {
          if (active) {
            setFailed(true)
          }
        },
      )
    }

    if (observer) {
      observer.observe(element)
    } else {
      start()
    }

    // The docs link comes immediately before the demo in tab order.
    const card = element.parentElement
    const handleFocus = () => start()
    card?.addEventListener('focusin', handleFocus)

    return () => {
      active = false
      observer?.disconnect()
      card?.removeEventListener('focusin', handleFocus)
    }
  })

  return (
    <div
      ref={(element) => {
        root = element
      }}
      class="flex flex-1 flex-col"
      style={{ 'min-block-size': `${props.height - 43}px` }}
      aria-busy={!preview() && !failed() ? 'true' : undefined}
    >
      <Show
        when={preview()}
        keyed
        fallback={
          <Show
            when={!failed()}
            fallback={
              <p role="status" class="p-6 text-sm">
                Preview unavailable. Open Docs for the example.
              </p>
            }
          >
            <div aria-hidden="true" class="flex flex-col gap-4 p-6" data-preview-skeleton="">
              <For each={rows[props.variant]}>
                {(width, index) => (
                  <div
                    class={[
                      width,
                      'border border-(--color-border) bg-(--gray-s2)',
                      index() === 0 ? 'h-4' : 'h-8',
                    ]}
                  />
                )}
              </For>
            </div>
          </Show>
        }
      >
        {(Demo) => <Demo />}
      </Show>
    </div>
  )
}

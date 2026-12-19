/* oxlint-disable subf/solid-no-innerhtml -- inlines the static, trusted pre-hydration script during SSR */
import { isServer } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { Show, createEffect, createSignal, isHydrating } from 'solid-js'

import { useCSPContext } from './csp-context'

export interface PrehydrationScriptProps {
  script: string
}

/**
 * Renders an inline script during SSR and the client hydration matching pass,
 * then removes it once hydration completes. Pure client-side renders do not
 * emit the script element.
 */
export function PrehydrationScript(props: PrehydrationScriptProps): JSX.Element {
  const csp = useCSPContext()
  const [shouldRender, setShouldRender] = createSignal(isServer || isHydrating())

  createEffect(shouldRender, (visible) => {
    if (!isServer && visible) {
      setShouldRender(false)
    }
  })

  return (
    <Show when={shouldRender()}>
      <Show when={isServer} fallback={<script nonce={csp.nonce()} />}>
        <script nonce={csp.nonce()} innerHTML={props.script} />
      </Show>
    </Show>
  )
}

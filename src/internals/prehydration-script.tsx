/* oxlint-disable subf/solid-no-innerhtml -- inlines the static, trusted pre-hydration script during SSR */
import { isServer } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { isHydrating } from 'solid-js'

import { useCSPContext } from './csp-context'

export interface PrehydrationScriptProps {
  script: string
}

/**
 * Renders an inline script during SSR and claims the same script node during
 * client hydration before removing it. Pure client-side renders skip the script
 * element entirely.
 */
export function PrehydrationScript(props: PrehydrationScriptProps): JSX.Element {
  if (!isServer && !isHydrating()) {
    // oxlint-disable-next-line subf/solid-components-return-once -- evaluated once to skip pure CSR without altering SSR/hydration keys
    return null
  }

  const csp = useCSPContext()

  return (
    <script
      nonce={csp.nonce()}
      innerHTML={isServer ? props.script : undefined}
      ref={(el) => {
        if (!isServer) {
          el.remove()
        }
      }}
    />
  )
}

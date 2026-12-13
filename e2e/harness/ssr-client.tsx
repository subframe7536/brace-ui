import { hydrate } from '@solidjs/web'

import { SsrApp } from './SsrApp'

declare global {
  interface Window {
    __PRE_HYDRATE_NODES__?: {
      input: HTMLInputElement | null
      selectTrigger: HTMLElement | null
      switchRoot: HTMLElement | null
    }
  }
}

const root = document.getElementById('ssr-root')
if (!root) {
  throw new Error('Missing #ssr-root element')
}

const uInput = document.querySelector<HTMLInputElement>('[data-testid="ssr-u-input"]')
window.__PRE_HYDRATE_NODES__ = {
  input: uInput,
  selectTrigger: document.querySelector<HTMLElement>('[data-testid="ssr-select-trigger"]'),
  switchRoot: document.querySelector<HTMLElement>('[data-testid="ssr-switch"]'),
}

if (uInput) {
  uInput.value = 'typed-before-hydrate'
}

hydrate(() => <SsrApp />, root)
document.documentElement.dataset.hydrated = 'true'

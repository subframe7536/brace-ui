import type { JSX } from '@solidjs/web'
import { defineRoute } from 'solid-file-router'

import { withBase } from '../src/base'

export const route = defineRoute({
  metadata: {
    title: 'Page Not Found — brace-ui',
  },
})

export default function NotFoundPage(): JSX.Element {
  return (
    <div class="mx-auto flex max-w-lg flex-col items-center justify-center px-6 py-28 text-center">
      <div class="mb-3 font-mono text-xs font-semibold uppercase tracking-widest text-(--fg-subtle)">
        404
      </div>
      <h1 class="text-2xl font-semibold tracking-tight text-(--fg)">Page not found</h1>
      <p class="mt-2 text-sm text-(--fg-muted)">
        The documentation page you requested does not exist or has been moved.
      </p>
      <a
        href={withBase('/overview/quick-start')}
        class="mt-6 inline-flex h-10 items-center gap-2 border border-(--color-foreground) bg-(--color-foreground) px-4 text-sm font-medium text-(--color-content) transition-opacity hover:opacity-90 focus-visible:(outline-2 outline-offset-2) focus-visible:outline-(--gray-t2)"
      >
        <span>Back to Quick Start</span>
        <span class="i-lucide:arrow-right size-4" />
      </a>
    </div>
  )
}

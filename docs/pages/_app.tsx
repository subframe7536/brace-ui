import type { JSX } from '@solidjs/web'
import { defineRoute } from 'solid-file-router'

import { DocsLayout } from '../src/components/DocsLayout'

const SITE_TITLE = 'brace-ui — Unstyled SolidJS 2.0 UI Primitives'
const SITE_DESCRIPTION =
  'Unstyled, accessible SolidJS 2.0 UI components aligned with Base UI semantics, built for fine-grained reactivity.'
const SITE_URL = 'https://brace-ui.subf.dev/'

export const route = defineRoute({
  metadata: {
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    // Social card defaults; X/Twitter needs a title tag to render the `og:image` card.
    meta: [
      { property: 'og:title', content: SITE_TITLE },
      { property: 'og:description', content: SITE_DESCRIPTION },
      { property: 'og:url', content: SITE_URL },
      { name: 'twitter:title', content: SITE_TITLE },
      { name: 'twitter:description', content: SITE_DESCRIPTION },
      { name: 'twitter:url', content: SITE_URL },
    ],
  },
})

export default function AppLayout(props: { children?: JSX.Element }): JSX.Element {
  return <DocsLayout>{props.children}</DocsLayout>
}

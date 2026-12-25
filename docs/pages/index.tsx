import type { JSX } from '@solidjs/web'
import { defineRoute } from 'solid-file-router'
import { createSignal } from 'solid-js'

import { withBase } from '../src/base'
import { BrandLogo, GridNode } from '../src/components/DocsLayout'
import { ShowcaseGrid } from '../src/components/landing/ShowcaseGrid'

const LANDING_TITLE = 'brace-ui — Unstyled UI Components for SolidJS 2.0'
const LANDING_DESCRIPTION =
  'Accessible, unstyled UI components built natively for SolidJS 2.0. Keep full control over your styles while keyboard navigation, focus management, and ARIA semantics work out of the box.'

export const route = defineRoute({
  metadata: {
    title: LANDING_TITLE,
    description: LANDING_DESCRIPTION,
    // X/Twitter requires a title (`twitter:title` or `og:title`) to render a card; it ignores <title>.
    meta: [
      { property: 'og:title', content: LANDING_TITLE },
      { property: 'og:description', content: LANDING_DESCRIPTION },
      { property: 'og:url', content: 'https://brace-ui.subf.dev/' },
      { name: 'twitter:title', content: LANDING_TITLE },
      { name: 'twitter:description', content: LANDING_DESCRIPTION },
      { name: 'twitter:url', content: 'https://brace-ui.subf.dev/' },
    ],
    links: [{ rel: 'canonical', href: 'https://brace-ui.subf.dev/' }],
  },
})

const INSTALL_CMD = 'pnpm add brace-ui solid-js @solidjs/web'

export default function LandingPage(): JSX.Element {
  const [copied, setCopied] = createSignal(false)

  const handleCopy = async () => {
    if (typeof navigator === 'undefined' || !navigator.clipboard) {
      return
    }
    try {
      await navigator.clipboard.writeText(INSTALL_CMD)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // Ignore clipboard errors in restricted environments.
    }
  }

  return (
    <div class="flex flex-1 flex-col bg-(--color-content)">
      <section class="relative border-b border-(--color-border) px-6 py-10 sm:py-14">
        <GridNode class="-bottom-1 -left-1" />
        <GridNode class="-bottom-1 -right-1" />

        <div class="mx-auto flex max-w-3xl flex-col items-center text-center">
          <div class="mb-4 inline-flex items-center gap-1.5 border border-(--color-border) px-2.5 py-0.5 text-xs text-(--gray-t1) select-none">
            <span class="size-1.5 bg-(--poppy-t1)" />
            <span class="font-mono text-(--color-foreground)">Beta</span>
            <span class="text-(--gray-p1)">/</span>
            <span>Work in progress for SolidJS 2.0</span>
          </div>

          <h1 class="text-4xl font-bold tracking-tight text-(--color-foreground) sm:text-5xl sm:leading-tight [text-wrap:balance]">
            Unstyled UI components for SolidJS 2.0
          </h1>

          <p class="mt-4 max-w-2xl text-base leading-7 text-(--gray-t1) [text-wrap:pretty]">
            With built-in{' '}
            <a
              href={withBase('/overview/accessibility')}
              class="text-(--color-foreground) underline decoration-(--gray-p1) decoration-1 underline-offset-4 transition-colors hover:decoration-(--color-foreground) focus-visible:(outline-2 outline-offset-2) focus-visible:outline-(--gray-t2)"
            >
              accessibility
            </a>
            , flexible{' '}
            <a
              href={withBase('/handbook/composition')}
              class="text-(--color-foreground) underline decoration-(--gray-p1) decoration-1 underline-offset-4 transition-colors hover:decoration-(--color-foreground) focus-visible:(outline-2 outline-offset-2) focus-visible:outline-(--gray-t2)"
            >
              composition
            </a>
            , and seamless form{' '}
            <a
              href={withBase('/handbook/forms')}
              class="text-(--color-foreground) underline decoration-(--gray-p1) decoration-1 underline-offset-4 transition-colors hover:decoration-(--color-foreground) focus-visible:(outline-2 outline-offset-2) focus-visible:outline-(--gray-t2)"
            >
              integration
            </a>
            , <span class="font-semibold text-(--color-foreground)">brace-ui</span> is an open
            source library of unstyled components for design systems and web apps, leaving{' '}
            <a
              href={withBase('/handbook/styling')}
              class="text-(--color-foreground) underline decoration-(--gray-p1) decoration-1 underline-offset-4 transition-colors hover:decoration-(--color-foreground) focus-visible:(outline-2 outline-offset-2) focus-visible:outline-(--gray-t2)"
            >
              styling
            </a>{' '}
            and{' '}
            <a
              href={withBase('/handbook/animation')}
              class="text-(--color-foreground) underline decoration-(--gray-p1) decoration-1 underline-offset-4 transition-colors hover:decoration-(--color-foreground) focus-visible:(outline-2 outline-offset-2) focus-visible:outline-(--gray-t2)"
            >
              animation
            </a>{' '}
            entirely up to you.
          </p>

          <div class="mt-7 flex flex-wrap items-center justify-center gap-3">
            <a
              href={withBase('/overview/quick-start')}
              class="inline-flex h-10 items-center gap-2 border border-(--color-foreground) bg-(--color-foreground) px-4 text-sm font-medium text-(--color-content) transition-opacity hover:opacity-90 focus-visible:(outline-2 outline-offset-2) focus-visible:outline-(--gray-t2)"
            >
              <span>Get Started</span>
              <span class="i-lucide:arrow-right size-4" />
            </a>
            <a
              href={withBase('/components/accordion')}
              class="inline-flex h-10 items-center gap-2 border border-(--color-border) bg-(--color-content) px-4 text-sm font-medium text-(--color-foreground) transition-colors hover:bg-(--gray-s2) focus-visible:(outline-2 outline-offset-2) focus-visible:outline-(--gray-t2)"
            >
              <span>Browse Components</span>
            </a>
          </div>
        </div>
      </section>

      <section
        aria-label="Installation and stats"
        class="relative grid grid-cols-1 border-b border-(--color-border) md:grid-cols-12"
      >
        <GridNode class="-bottom-1 -left-1" />
        <GridNode class="-bottom-1 -right-1" />

        <div class="relative flex min-w-0 items-center gap-3 border-b border-(--color-border) px-6 py-3.5 md:col-span-6 md:border-b-0 md:border-r">
          <GridNode class="hidden md:block -bottom-1 -right-1" />
          <GridNode class="hidden md:block -top-1 -right-1" />

          <span class="hidden shrink-0 items-center gap-1.5 border-r border-(--color-border) pr-3.5 font-mono text-xs uppercase tracking-wider text-(--gray-t1) select-none xl:inline-flex">
            <span class="i-lucide:terminal size-3.5" />
            <span>Install</span>
          </span>

          <div class="docs-scroll min-w-0 flex-1 overflow-x-auto font-mono text-sm leading-5 text-(--color-foreground)">
            <code class="whitespace-nowrap">
              <span class="mr-2 select-none text-(--gray-p1)">$</span>
              {INSTALL_CMD}
            </code>
          </div>

          <button
            type="button"
            onClick={() => void handleCopy()}
            aria-label={copied() ? 'Copied install command' : 'Copy install command'}
            title={copied() ? 'Copied' : 'Copy install command'}
            class="docs-ghost-btn shrink-0"
          >
            <span
              class={
                copied() ? 'i-lucide:check size-3.5 text-(--green-t1)' : 'i-lucide:copy size-3.5'
              }
            />
            <span class="hidden text-xs sm:inline">{copied() ? 'Copied' : 'Copy'}</span>
          </button>
        </div>

        <div class="grid min-w-0 grid-cols-3 text-center md:col-span-6">
          <div class="flex flex-col items-center justify-center border-r border-(--color-border) px-3 py-4">
            <div class="font-mono text-base font-semibold text-(--color-foreground)">ARIA</div>
            <div class="mt-0.5 text-xs text-(--gray-t1)">Accessible</div>
          </div>
          <div class="flex flex-col items-center justify-center border-r border-(--color-border) px-3 py-4">
            <div class="font-mono text-base font-semibold text-(--color-foreground)">ESM</div>
            <div class="mt-0.5 text-xs text-(--gray-t1)">Modern</div>
          </div>
          <div class="flex flex-col items-center justify-center px-3 py-4">
            <div class="font-mono text-base font-semibold text-(--color-foreground)">MIT</div>
            <div class="mt-0.5 text-xs text-(--gray-t1)">Open source</div>
          </div>
        </div>
      </section>

      <div class="relative flex-1 border-b border-(--color-border)">
        <ShowcaseGrid />
        <GridNode class="-bottom-1 -left-1" />
        <GridNode class="-bottom-1 -right-1" />
      </div>

      <footer class="flex flex-col items-start justify-between gap-3 px-6 py-5 text-sm text-(--gray-t1) sm:flex-row sm:items-center">
        <div class="flex items-center gap-2">
          <BrandLogo />
          <span class="text-(--gray-p1)">·</span>
          <span>MIT Licensed</span>
        </div>
        <div class="flex flex-wrap items-center gap-5">
          <a
            href={withBase('/overview/quick-start')}
            class="transition-colors hover:(underline underline-offset-4 decoration-1) hover:text-(--color-foreground)"
          >
            Quick Start
          </a>
          <a
            href={withBase('/components/accordion')}
            class="transition-colors hover:(underline underline-offset-4 decoration-1) hover:text-(--color-foreground)"
          >
            Components
          </a>
          <a
            href="https://github.com/subframe7536/brace-ui/releases"
            target="_blank"
            rel="noopener noreferrer"
            class="transition-colors hover:(underline underline-offset-4 decoration-1) hover:text-(--color-foreground)"
          >
            Releases
          </a>
          <a
            href="https://github.com/subframe7536/brace-ui"
            target="_blank"
            rel="noopener noreferrer"
            class="transition-colors hover:(underline underline-offset-4 decoration-1) hover:text-(--color-foreground)"
          >
            GitHub
          </a>
          <a
            href="https://www.npmjs.com/package/brace-ui"
            target="_blank"
            rel="noopener noreferrer"
            class="transition-colors hover:(underline underline-offset-4 decoration-1) hover:text-(--color-foreground)"
          >
            npm
          </a>
        </div>
      </footer>
    </div>
  )
}

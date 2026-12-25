import lucideIcons from '@iconify-json/lucide/icons.json' with { type: 'json' }
import { defineConfig, presetIcons, presetWind4, transformerVariantGroup } from '@subf/unocss'
import type { PresetWind4Theme } from '@subf/unocss'

import { normalizeDataVariants } from './build/data-variants.ts'
import { getDocsShikiCss } from './build/shiki.ts'

const prose =
  'mb-4 max-w-[65ch] text-base leading-relaxed text-[var(--color-foreground)] [text-wrap:pretty]'

const shortcuts = {
  'docs-h1':
    'mb-4 text-4xl leading-tight font-bold tracking-tight text-[var(--color-foreground)] [text-wrap:balance]',
  'docs-h2':
    'mt-10 mb-4 text-xl leading-snug font-bold tracking-tight text-[var(--color-foreground)] scroll-mt-[calc(var(--header-height)+1rem)] [text-wrap:balance]',
  'docs-h3':
    'mt-8 mb-1.5 text-lg leading-7 font-semibold tracking-tight text-[var(--color-foreground)] scroll-mt-[calc(var(--header-height)+1rem)] [text-wrap:balance]',
  'docs-h4':
    'mt-8 mb-1.5 text-base leading-6 font-semibold text-[var(--color-foreground)] scroll-mt-[calc(var(--header-height)+1rem)] [text-wrap:balance]',
  'docs-p': prose,
  'docs-ul': `${prose} ml-4 list-disc space-y-0.5`,
  'docs-ol': `${prose} ml-7 list-decimal space-y-0.5`,
  'docs-li': 'mb-0.5 [&>p]:mb-2',
  'docs-a':
    'inline w-fit text-current underline decoration-1 underline-offset-4 hover:no-underline active:(bg-[var(--gray-t2)] text-[var(--gray-s1)]) focus-visible:(outline-2 outline-current outline-offset-2)',
  'docs-blockquote':
    'my-5 border border-[var(--color-border)] bg-[var(--gray-s2)] px-4 py-3 text-sm leading-5 text-[var(--gray-t1)]',
  'docs-inline-code':
    'bg-sky-50 border-1 border-sky-200 px-1 font-mono text-sm leading-normal text-sky-800 dark:(bg-sky-900/50 border-sky-600/50 text-sky-100) [-webkit-box-decoration-break:clone]',
  'docs-strong': 'font-bold text-[var(--color-foreground)]',
  'docs-hr': 'my-8 border-0 border-t border-[var(--color-border)]',
  'docs-ghost-btn':
    'relative inline-flex h-8 cursor-default items-center gap-1.5 border border-transparent px-2 text-sm leading-none text-[var(--gray-t1)] select-none transition-colors hover:(border-[var(--color-border)] bg-[var(--gray-s2)] text-[var(--color-foreground)]) focus-visible:(outline-2 outline-[var(--gray-t2)] -outline-offset-1)',
  'docs-ghost-icon-btn':
    'relative inline-flex size-8 cursor-default items-center justify-center border border-transparent text-sm leading-none text-[var(--gray-t1)] select-none transition-colors hover:(border-[var(--color-border)] bg-[var(--gray-s2)] text-[var(--color-foreground)]) focus-visible:(outline-2 outline-[var(--gray-t2)] -outline-offset-1)',
}

export default defineConfig<PresetWind4Theme>({
  shortcuts,
  safelist: Object.keys(shortcuts),
  preprocess: normalizeDataVariants,
  postprocess: (util) => {
    // Tailwind creates the pseudo-element even when no content utility is written.
    if (
      /::(?:before|after)\b/.test(util.selector) &&
      !util.entries.some(([name]) => name === 'content')
    ) {
      util.entries.unshift(['content', 'var(--un-content, "")'])
    }
  },
  rules: [
    [/^will-change-\[(.+)\]$/, ([, value]) => ({ 'will-change': value?.replaceAll('_', ' ') })],
    [/^transform-\[(.+)\]$/, ([, value]) => ({ transform: value?.replaceAll('_', ' ') })],
    [
      /^transition-\[(.+)\]$/,
      ([, props]) => ({
        'transition-property': (props ?? '').replaceAll('_', ' '),
        'transition-timing-function': 'var(--un-ease, var(--default-transition-timingFunction))',
        'transition-duration': 'var(--un-duration, var(--default-transition-duration))',
      }),
    ],
  ],
  variants: [
    (matcher) =>
      matcher.startsWith('any-pointer-coarse:')
        ? {
            matcher: matcher.slice('any-pointer-coarse:'.length),
            parent: '@media (any-pointer: coarse)',
          }
        : undefined,
    (matcher) =>
      matcher.startsWith('pointer-coarse:')
        ? {
            matcher: matcher.slice('pointer-coarse:'.length),
            parent: '@media (pointer: coarse)',
          }
        : undefined,
  ],
  presets: [
    presetWind4(),
    presetIcons({
      scale: 1.15,
      collections: {
        lucide: () => lucideIcons,
      },
    }),
  ],
  transformers: [transformerVariantGroup({ separators: [':'] })],
  theme: {
    font: {
      sans: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      mono: '"Maple Mono NF CN", "Maple Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    },
  },
  content: {
    filesystem: [
      'App.tsx',
      'Document.tsx',
      'mdx-components.tsx',
      'src/**/*.{ts,tsx}',
      'routes/**/*.{ts,tsx}',
      'pages/**/*.{ts,tsx,md,mdx}',
    ],
    pipeline: {
      include: [/\.(?:ts|tsx|md|mdx)(?:\?|$)/],
    },
  },
  preflights: [
    {
      getCSS: () => getDocsShikiCss(),
    },
    {
      getCSS: () => `
:root {
  /* Base UI docs gray & accent palette (light) */
  --gray-s1: hsl(0deg 0% 99%);
  --gray-s2: hsl(0deg 0% 97.5%);
  --gray-c1: hsl(0deg 0% 95.25%);
  --gray-c2: hsl(0deg 0% 94%);
  --gray-c3: hsl(0deg 0% 88%);
  --gray-p1: hsl(0deg 0% 55%);
  --gray-p2: hsl(0deg 0% 51%);
  --gray-t1: hsl(0deg 0% 46.4%);
  --gray-t2: hsl(0deg 0% 18%);

  --blackA-1: hsl(0deg 0% 0% / 4%);
  --blackA-2: hsl(0deg 0% 0% / 8%);
  --blackA-3: hsl(0deg 0% 0% / 12%);
  --blackA-4: hsl(0deg 0% 0% / 16%);
  --blackA-5: hsl(0deg 0% 0% / 24%);
  --blackA-6: hsl(0deg 0% 0% / 64%);

  --whiteA-1: hsl(0deg 0% 100% / 4%);
  --whiteA-2: hsl(0deg 0% 100% / 8%);
  --whiteA-3: hsl(0deg 0% 100% / 12%);
  --whiteA-4: hsl(0deg 0% 100% / 16%);
  --whiteA-5: hsl(0deg 0% 100% / 24%);
  --whiteA-6: hsl(0deg 0% 100% / 64%);

  --poppy-t1: hsl(10deg 86% 48%);
  --blue-t1: hsl(211deg 100% 49%);
  --green-t1: hsl(156deg 81% 29%);

  /* Base UI functional tokens */
  --color-content: #ffffff;
  --color-background: var(--gray-s2);
  --color-foreground: var(--gray-t2);
  --color-border: hsl(0deg 0% 83%);
  --color-popup: #ffffff;
  --color-selection: hsl(0deg 0% 92%);
  --color-line-highlight: hsl(205deg 100% 96%);
  --color-line-highlight-strong: hsl(205deg 100% 90%);
  --color-line-highlight-strong-mark: hsl(205deg 100% 80%);
  --color-trigger-hover: hsl(0deg 0% 99%);
  --color-open-trigger-shadow: var(--gray-c3);

  /* Syntax & reference code colors */
  --color-blue: oklch(45% 0.22 264deg);
  --color-red: oklch(50% 0.22 31deg);
  --color-gray: var(--gray-t1);
  --color-navy: oklch(31% 0.14 264deg);
  --color-green: oklch(46% 0.14 150deg);
  --color-violet: oklch(40% 0.22 300deg);

  /* Layout metrics */
  --header-height: 3.5rem;
  --sidebar-width: clamp(12.5rem, 19vw, 17.5rem);
  --breakpoint-max-layout-width: 89rem;
  --root-layout-padding-x: 0rem;

  /* Shadows */
  --shadow-1: 0 1px 1px 0 var(--blackA-1), 0 2px 1px -1px var(--blackA-1), 0 1px 3px 0 var(--blackA-1);
  --shadow-2: 0 1px 1px 0 var(--blackA-1), 0 1px 3px -1px var(--blackA-1), 0 4px 8px -2px var(--blackA-1);
  --shadow-4: 0 1px 1px 0 var(--blackA-1), 0 2px 4px -1px var(--blackA-1), 0 4px 8px -2px var(--blackA-1), 0 12px 32px -6px var(--blackA-3), 0 20px 48px -10px var(--blackA-1);

  /* Legacy aliases for existing demo components */
  --bg: var(--color-content);
  --bg-subtle: var(--gray-s2);
  --bg-elevated: var(--color-popup);
  --bg-hover: var(--gray-c1);
  --fg: var(--color-foreground);
  --fg-muted: var(--gray-t1);
  --fg-subtle: var(--gray-p1);
  --border: var(--color-border);
  --border-strong: var(--gray-c3);
  --accent: var(--gray-t2);
  --accent-fg: var(--color-content);
  --ring: var(--gray-t2);
  --shadow-sm: var(--shadow-1);
  --shadow-md: var(--shadow-4);

  color-scheme: light;
}

@media (min-width: 64rem) {
  :root {
    --header-height: 4rem;
    --root-layout-padding-x: 3rem;
  }
}

.dark {
  --gray-s1: hsl(0deg 0% 7.5%);
  --gray-s2: hsl(0deg 0% 10%);
  --gray-c1: hsl(0deg 0% 13%);
  --gray-c2: hsl(0deg 0% 16%);
  --gray-c3: hsl(0deg 0% 32%);
  --gray-p1: hsl(0deg 0% 60%);
  --gray-p2: hsl(0deg 0% 64%);
  --gray-t1: hsl(0deg 0% 70%);
  --gray-t2: hsl(0deg 0% 90%);

  --poppy-t1: hsl(10deg 96% 63%);
  --blue-t1: hsl(210deg 98% 66%);
  --green-t1: hsl(156deg 68% 54%);

  --color-content: #000000;
  --color-background: #000000;
  --color-foreground: var(--gray-t2);
  --color-border: hsl(0deg 0% 25%);
  --color-popup: var(--gray-s1);
  --color-selection: hsl(0deg 0% 18%);
  --color-line-highlight: hsl(205deg 45% 12%);
  --color-line-highlight-strong: hsl(205deg 55% 16%);
  --color-line-highlight-strong-mark: hsl(205deg 65% 20%);
  --color-trigger-hover: hsl(0deg 0% 9%);
  --color-open-trigger-shadow: hsl(0deg 0% 5%);

  --color-blue: oklch(69% 0.18 264deg);
  --color-red: oklch(80% 0.18 31deg);
  --color-green: oklch(75% 0.15 150deg);
  --color-navy: oklch(85% 0.12 264deg);
  --color-violet: oklch(80% 0.18 280deg);

  --shadow-1: 0 0 0 0 transparent;
  --shadow-2: 0 0 0 0 transparent;
  --shadow-4: 0 16px 40px -12px rgba(0, 0, 0, 0.75);

  color-scheme: dark;
}

html {
  background-color: var(--color-content);
  color: var(--color-foreground);
  font-family: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  word-break: break-word;
}

body {
  background-color: var(--color-content);
  color: var(--color-foreground);
  margin: 0;
  min-height: 100dvh;
  min-width: 320px;
  line-height: 1.5;
  overflow-y: scroll;
}

::selection {
  background-color: var(--color-selection);
}

.docs-h2 + .docs-h3,
.docs-h3 + .docs-h4 {
  margin-top: 1rem;
}

.docs-blockquote > .docs-p {
  margin-bottom: 0;
  font-size: inherit;
  line-height: inherit;
  color: inherit;
}

/* Base UI link with inline code */
.docs-a:has(code) {
  text-decoration-color: var(--color-blue);
}

/* Collapsible demo code preview */
.demo-code-viewport {
  position: relative;
  overflow: hidden;
}

.demo-code-viewport[data-open] {
  max-height: min(65dvh, 36rem);
  overflow: auto;
  overscroll-behavior-x: contain;
  overscroll-behavior-y: auto;
}

.demo-code-viewport,
.demo-code-viewport * {
  scrollbar-width: none;
}

.demo-code-viewport::-webkit-scrollbar,
.demo-code-viewport *::-webkit-scrollbar {
  display: none;
}

.demo-code-viewport::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  background: linear-gradient(
    to bottom,
    transparent 0%,
    color-mix(in srgb, var(--gray-s1), transparent 5%) 100%
  );
  opacity: 0;
}

.demo-code-collapsed {
  max-height: calc(5.7 * 1.25rem + 0.5rem);
}

.demo-code-collapsed::after {
  opacity: 1;
}

/* Floating toggle button on demo code block */
.demo-collapse-pill {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  height: 1.75rem;
  padding-inline: 0.75rem;
  border: 1px solid var(--color-border);
  background: var(--color-content);
  white-space: nowrap;
  box-shadow: var(--shadow-1);
}

button:hover > .demo-collapse-pill {
  background: var(--gray-s2);
  border-color: var(--gray-p1);
}

/* Base UI ReferenceAccordion <details> styling */
.ref-accordion-item > summary::-webkit-details-marker {
  display: none;
}

.ref-accordion-item > summary {
  list-style: none;
}

.ref-accordion-item[open] > summary {
  box-shadow: 0 2px 4px -3px var(--color-open-trigger-shadow);
}

.ref-accordion-item[open] .ref-accordion-chevron {
  transform: rotate(180deg);
}

.ref-accordion-item[open] > .ref-accordion-panel {
  background-color: var(--gray-s2);
  box-shadow: inset 0 1px 0 0 var(--gray-c1);
}

/* Embedded CodeBlock inside Demo wrapper (avoids Solid eager-children context timing) */
.demo-code-container .codeblock-root {
  margin: 0;
  border: 0;
  background-color: transparent;
}

.demo-code-container .codeblock-header {
  display: none;
}

.demo-code-container .codeblock-floating-copy {
  display: none;
}

/* Shiki code blocks matching Base UI 13px / 20px metrics */
.shiki {
  color: var(--shiki-light);
  background-color: transparent !important;
  margin: 0;
  padding: 0;
  font-size: 0.8125rem;
  line-height: 1.25rem;
  overflow-x: auto;
  overscroll-behavior-x: contain;
}

.shiki span {
  color: var(--shiki-light);
  font-style: var(--shiki-light-font-style, inherit);
  font-weight: var(--shiki-light-font-weight, inherit);
  text-decoration: var(--shiki-light-text-decoration, inherit);
}

.dark .shiki {
  color: var(--shiki-dark);
  background-color: transparent !important;
}

.dark .shiki span {
  color: var(--shiki-dark);
  font-style: var(--shiki-dark-font-style, inherit);
  font-weight: var(--shiki-dark-font-weight, inherit);
  text-decoration: var(--shiki-dark-text-decoration, inherit);
}

.shiki code {
  display: flex;
  flex-direction: column;
  min-width: max-content;
  padding: 0.5rem 0;
  font-family: "Maple Mono NF CN", "Maple Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}

.shiki .line {
  display: block;
  min-height: 1.25rem;
  padding-inline: 0.75rem;
  white-space: pre;
}

.shiki .line[data-hl] {
  background-color: var(--color-line-highlight);
}

.shiki .line[data-hl='strong'] {
  background-color: var(--color-line-highlight-strong);
}

.shiki mark {
  display: inline-flex;
  background-color: var(--color-line-highlight);
  color: var(--color-blue);
}

.shiki mark > *,
.shiki mark span,
.dark .shiki mark,
.dark .shiki mark > *,
.dark .shiki mark span {
  color: var(--color-blue);
}

.shiki mark[data-hl] {
  background-color: var(--color-line-highlight-strong);
}

.shiki mark[data-hl='strong'] {
  background-color: var(--color-line-highlight-strong-mark);
}

.demo-code-collapsed .shiki[data-has-focus] .line:not([data-focus-visible]) {
  display: none;
}

/* Subtle thin scrollbars for sidebars */
.docs-scroll {
  scrollbar-width: thin;
  scrollbar-color: transparent transparent;
}

.docs-scroll:hover {
  scrollbar-color: var(--gray-p2) transparent;
}

/* Platform-aware keyboard shortcut label (set pre-hydration via data-platform="mac") */
.docs-shortcut-mac {
  display: none;
}

.docs-shortcut-other {
  display: inline;
}

:root[data-platform='mac'] .docs-shortcut-mac {
  display: inline;
}

:root[data-platform='mac'] .docs-shortcut-other {
  display: none;
}
      `,
    },
  ],
})

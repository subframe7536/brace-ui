import type { JSX } from '@solidjs/web'

import { withBase } from '../../base'
import { GridNode } from '../DocsLayout'

import { ShowcasePreview } from './ShowcasePreview'

function CellHeader(props: { index: string; title: string; href: string }): JSX.Element {
  return (
    <div class="flex items-center justify-between border-b border-(--color-border) px-6 py-3">
      <div class="flex items-center gap-2.5">
        <span class="font-mono text-xs text-(--gray-p1)">{props.index}</span>
        <span class="text-sm font-medium text-(--color-foreground)">{props.title}</span>
      </div>
      <a
        href={withBase(props.href)}
        class="inline-flex items-center gap-1 text-xs text-(--gray-t1) transition-colors hover:(underline underline-offset-4 decoration-1) hover:text-(--color-foreground) focus-visible:(outline-2 outline-offset-2) focus-visible:outline-(--gray-t2)"
      >
        <span>Docs</span>
        <span class="i-lucide:arrow-up-right size-3" />
      </a>
    </div>
  )
}

export function ShowcaseGrid(): JSX.Element {
  return (
    <section aria-label="Live component previews">
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
        <div class="relative flex min-w-0 flex-col border-b border-(--color-border) md:border-r">
          <GridNode class="hidden md:block -bottom-1 -right-1" />
          <CellHeader index="01" title="Switches & State" href="/components/switch" />
          <ShowcasePreview load={() => import('./demos/SwitchesDemo')} height={366} variant="1" />
        </div>

        <div class="relative flex min-w-0 flex-col border-b border-(--color-border) lg:border-r">
          <GridNode class="hidden lg:block -bottom-1 -right-1" />
          <CellHeader index="02" title="Tabs & Forms" href="/components/tabs" />
          <ShowcasePreview load={() => import('./demos/TabsDemo')} height={348} variant="2" />
        </div>

        <div class="relative flex min-w-0 flex-col border-b border-(--color-border) md:border-r lg:border-r-0">
          <GridNode class="hidden md:block lg:hidden -bottom-1 -right-1" />
          <CellHeader index="03" title="Select & Popover" href="/components/select" />
          <ShowcasePreview load={() => import('./demos/SelectDemo')} height={353} variant="3" />
        </div>

        <div class="relative flex min-w-0 flex-col border-b border-(--color-border) lg:border-b-0 lg:border-r">
          <GridNode class="hidden lg:block -bottom-1 -right-1" />
          <CellHeader index="04" title="Sliders & Signals" href="/components/slider" />
          <ShowcasePreview load={() => import('./demos/SlidersDemo')} height={331} variant="4" />
        </div>

        <div class="relative flex min-w-0 flex-col border-b border-(--color-border) md:border-b-0 md:border-r">
          <GridNode class="hidden md:block -bottom-1 -right-1" />
          <CellHeader index="05" title="Dialogs & Overlays" href="/components/dialog" />
          <ShowcasePreview load={() => import('./demos/DialogsDemo')} height={284} variant="5" />
        </div>

        <div class="flex min-w-0 flex-col">
          <CellHeader index="06" title="Accordion" href="/components/accordion" />
          <ShowcasePreview load={() => import('./demos/AccordionDemo')} height={301} variant="6" />
        </div>
      </div>
    </section>
  )
}

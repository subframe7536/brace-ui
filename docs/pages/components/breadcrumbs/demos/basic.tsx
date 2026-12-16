import type { JSX } from '@solidjs/web'
import { Breadcrumbs } from 'brace-ui/breadcrumbs'

const LINK_CLASS =
  'text-sm text-neutral-600 no-underline transition-colors hover:text-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 data-[current]:font-medium data-[current]:text-neutral-950 data-[disabled]:cursor-not-allowed data-[disabled]:text-neutral-400 dark:text-neutral-400 dark:hover:text-white dark:focus-visible:outline-white dark:data-[current]:text-white dark:data-[disabled]:text-neutral-600'

export function BreadcrumbsBasicDemo(): JSX.Element {
  return (
    <Breadcrumbs.Root>
      <Breadcrumbs.List class="m-0 flex list-none flex-wrap items-center gap-2 p-0">
        <Breadcrumbs.Item class="inline-flex items-center">
          <Breadcrumbs.Link href="#home" class={LINK_CLASS} onClick={(e) => e.preventDefault()}>
            Home
          </Breadcrumbs.Link>
        </Breadcrumbs.Item>
        <Breadcrumbs.Separator class="text-sm text-neutral-400 select-none dark:text-neutral-600">
          /
        </Breadcrumbs.Separator>
        <Breadcrumbs.Item class="inline-flex items-center">
          <Breadcrumbs.Link
            href="#components"
            class={LINK_CLASS}
            onClick={(e) => e.preventDefault()}
          >
            Components
          </Breadcrumbs.Link>
        </Breadcrumbs.Item>
        <Breadcrumbs.Separator class="text-sm text-neutral-400 select-none dark:text-neutral-600">
          /
        </Breadcrumbs.Separator>
        <Breadcrumbs.Item class="inline-flex items-center">
          <Breadcrumbs.Link current class={LINK_CLASS}>
            Breadcrumbs
          </Breadcrumbs.Link>
        </Breadcrumbs.Item>
      </Breadcrumbs.List>
    </Breadcrumbs.Root>
  )
}

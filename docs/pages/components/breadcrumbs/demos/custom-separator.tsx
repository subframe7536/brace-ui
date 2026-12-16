import type { JSX } from '@solidjs/web'
import { Breadcrumbs } from 'brace-ui/breadcrumbs'

const LINK_CLASS =
  'text-sm text-neutral-600 no-underline transition-colors hover:not-data-[disabled]:text-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 data-[current]:font-medium data-[current]:text-neutral-950 data-[disabled]:cursor-not-allowed data-[disabled]:text-neutral-400 dark:text-neutral-400 dark:hover:not-data-[disabled]:text-white dark:focus-visible:outline-white dark:data-[current]:text-white dark:data-[disabled]:text-neutral-600'

export function BreadcrumbsCustomSeparatorDemo(): JSX.Element {
  return (
    <Breadcrumbs.Root aria-label="Workspace path">
      <Breadcrumbs.List class="m-0 flex list-none flex-wrap items-center gap-1.5 p-0">
        <Breadcrumbs.Item class="inline-flex items-center">
          <Breadcrumbs.Link
            href="#workspace"
            class={LINK_CLASS}
            onClick={(e) => e.preventDefault()}
          >
            Workspace
          </Breadcrumbs.Link>
        </Breadcrumbs.Item>
        <Breadcrumbs.Separator class="inline-flex items-center text-neutral-400 select-none dark:text-neutral-600">
          <ChevronRightIcon />
        </Breadcrumbs.Separator>
        <Breadcrumbs.Item class="inline-flex items-center">
          <Breadcrumbs.Link href="#archived" disabled class={LINK_CLASS}>
            Archived
          </Breadcrumbs.Link>
        </Breadcrumbs.Item>
        <Breadcrumbs.Separator class="inline-flex items-center text-neutral-400 select-none dark:text-neutral-600">
          <ChevronRightIcon />
        </Breadcrumbs.Separator>
        <Breadcrumbs.Item class="inline-flex items-center">
          <Breadcrumbs.Link href="#design" class={LINK_CLASS} onClick={(e) => e.preventDefault()}>
            Design System
          </Breadcrumbs.Link>
        </Breadcrumbs.Item>
        <Breadcrumbs.Separator class="inline-flex items-center text-neutral-400 select-none dark:text-neutral-600">
          <ChevronRightIcon />
        </Breadcrumbs.Separator>
        <Breadcrumbs.Item class="inline-flex items-center">
          <Breadcrumbs.Link current class={LINK_CLASS}>
            Tokens
          </Breadcrumbs.Link>
        </Breadcrumbs.Item>
      </Breadcrumbs.List>
    </Breadcrumbs.Root>
  )
}

function ChevronRightIcon(): JSX.Element {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      stroke-width="1.5"
      stroke-linecap="square"
      stroke-linejoin="miter"
      aria-hidden="true"
      class="block shrink-0"
    >
      <path d="M6 3.5 10.5 8 6 12.5" />
    </svg>
  )
}

import { useInRouter, useLocation } from '@solidjs/router'
import type { JSX } from '@solidjs/web'
import { Breadcrumbs } from 'brace-ui/breadcrumbs'

const LINK_CLASS =
  'text-sm text-neutral-600 no-underline transition-colors hover:text-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 data-[current]:font-medium data-[current]:text-neutral-950 dark:text-neutral-400 dark:hover:text-white dark:focus-visible:outline-white dark:data-[current]:text-white'

export function BreadcrumbsRouterDemo(): JSX.Element {
  const inRouter = useInRouter()
  const location = inRouter ? useLocation() : undefined

  return (
    <div class="flex flex-col items-center gap-3">
      <Breadcrumbs.Root aria-label="Docs navigation">
        <Breadcrumbs.List class="m-0 flex list-none flex-wrap items-center gap-2 p-0">
          <Breadcrumbs.Item class="inline-flex items-center">
            <Breadcrumbs.Link
              href="/overview/quick-start"
              class={LINK_CLASS}
              render={(props) => <a {...props} noscroll />}
            >
              Overview
            </Breadcrumbs.Link>
          </Breadcrumbs.Item>
          <Breadcrumbs.Separator class="text-sm text-neutral-400 select-none dark:text-neutral-600">
            /
          </Breadcrumbs.Separator>
          <Breadcrumbs.Item class="inline-flex items-center">
            <Breadcrumbs.Link
              href="/components/pagination"
              class={LINK_CLASS}
              render={(props) => <a {...props} noscroll />}
            >
              Components
            </Breadcrumbs.Link>
          </Breadcrumbs.Item>
          <Breadcrumbs.Separator class="text-sm text-neutral-400 select-none dark:text-neutral-600">
            /
          </Breadcrumbs.Separator>
          <Breadcrumbs.Item class="inline-flex items-center">
            <Breadcrumbs.Link
              href="/components/breadcrumbs"
              current
              class={LINK_CLASS}
              render={(props) => <a {...props} noscroll />}
            >
              Breadcrumbs
            </Breadcrumbs.Link>
          </Breadcrumbs.Item>
        </Breadcrumbs.List>
      </Breadcrumbs.Root>
      <div class="text-xs text-neutral-600 dark:text-neutral-400">
        Current route:{' '}
        <code class="text-neutral-950 dark:text-white">
          {location?.pathname ?? '/components/breadcrumbs'}
        </code>
      </div>
    </div>
  )
}

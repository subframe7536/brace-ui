import { useInRouter, useLocation, useSearchParams } from '@solidjs/router'
import { Pagination } from '@subf/ui/pagination'
import { createMemo } from 'solid-js'

const LINK_CLASS =
  'inline-flex h-7 min-w-7 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-none border border-neutral-950 bg-white px-1.5 text-xs leading-none font-normal text-neutral-950 no-underline select-none hover:not-data-[disabled]:not-data-[current]:bg-neutral-100 active:not-data-[disabled]:not-data-[current]:bg-neutral-200 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-neutral-950 data-[current]:bg-neutral-950 data-[current]:text-white data-[disabled]:cursor-not-allowed data-[disabled]:border-neutral-500 data-[disabled]:text-neutral-500 sm:h-8 sm:min-w-8 sm:px-2 sm:text-sm dark:border-white dark:bg-neutral-950 dark:text-white dark:hover:not-data-[disabled]:not-data-[current]:bg-neutral-800 dark:active:not-data-[disabled]:not-data-[current]:bg-neutral-700 dark:focus-visible:outline-white dark:data-[current]:bg-white dark:data-[current]:text-neutral-950 dark:data-[disabled]:border-neutral-400 dark:data-[disabled]:text-neutral-400'

export function PaginationLinksDemo() {
  const inRouter = useInRouter()
  const location = inRouter ? useLocation() : undefined
  const [searchParams] = inRouter ? useSearchParams<{ page?: string }>() : [undefined]

  const page = createMemo(() => {
    if (!searchParams) {
      return undefined
    }
    const raw = Number(searchParams.page)
    return Number.isInteger(raw) && raw >= 1 ? raw : 1
  })

  const getHref = (targetPage: number) => {
    const pathname = location?.pathname ?? '/components/pagination'
    const params = new URLSearchParams(location?.search ?? '')
    if (targetPage <= 1) {
      params.delete('page')
    } else {
      params.set('page', String(targetPage))
    }
    const query = params.toString()
    return query ? `${pathname}?${query}` : pathname
  }

  return (
    <div class="flex flex-col items-center gap-3">
      <div class="text-xs text-neutral-600 sm:text-sm dark:text-neutral-400">
        URL:{' '}
        <code class="text-neutral-950 dark:text-white">
          {(location?.pathname ?? '/components/pagination') + (location?.search ?? '')}
        </code>
      </div>
      <Pagination.Root pageCount={8} defaultPage={1} page={page()} getHref={getHref}>
        <Pagination.List class="flex flex-wrap items-center justify-center gap-1">
          <Pagination.Previous class={LINK_CLASS} render={(props) => <a {...props} noscroll />}>
            <ChevronLeftIcon />
            <span class="sr-only sm:not-sr-only">Prev</span>
          </Pagination.Previous>
          <Pagination.Items>
            {(item) => {
              if (typeof item !== 'number') {
                return (
                  <Pagination.Ellipsis class="inline-flex h-7 w-6 shrink-0 items-center justify-center text-xs text-neutral-500 select-none sm:h-8 sm:w-8 sm:text-sm dark:text-neutral-400">
                    …
                  </Pagination.Ellipsis>
                )
              }
              return (
                <Pagination.Item
                  page={item}
                  class={LINK_CLASS}
                  render={(props) => <a {...props} noscroll />}
                >
                  {item}
                </Pagination.Item>
              )
            }}
          </Pagination.Items>
          <Pagination.Next class={LINK_CLASS} render={(props) => <a {...props} noscroll />}>
            <span class="sr-only sm:not-sr-only">Next</span>
            <ChevronRightIcon />
          </Pagination.Next>
        </Pagination.List>
      </Pagination.Root>
    </div>
  )
}

function ChevronLeftIcon() {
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
      <path d="M10 3.5 5.5 8l4.5 4.5" />
    </svg>
  )
}

function ChevronRightIcon() {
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

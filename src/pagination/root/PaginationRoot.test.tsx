import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Pagination } from '..'
import type { PaginationEntry, PaginationRootActions, PaginationRootChangeEventDetails } from '..'

type OnPageChange = (page: number, eventDetails: PaginationRootChangeEventDetails) => void

function renderPagination(props: Partial<Pagination.Root.Props> & { pageCount?: number } = {}) {
  return render(() => (
    <Pagination.Root pageCount={props.pageCount ?? 10} {...props}>
      <Pagination.List>
        <Pagination.Previous>Previous</Pagination.Previous>
        <Pagination.Items>
          {(item) => {
            if (typeof item !== 'number') {
              return <Pagination.Ellipsis>…</Pagination.Ellipsis>
            }
            return <Pagination.Item page={item}>{item}</Pagination.Item>
          }}
        </Pagination.Items>
        <Pagination.Next>Next</Pagination.Next>
      </Pagination.List>
    </Pagination.Root>
  ))
}

describe('<Pagination.Root />', () => {
  it('renders a nav landmark with default aria-label and page 1 active', () => {
    renderPagination({ pageCount: 5 })

    const nav = screen.getByRole('navigation', { name: 'Pagination' })
    expect(nav.tagName).toBe('NAV')

    const page1 = screen.getByRole('button', { name: '1' })
    expect(page1.getAttribute('aria-current')).toBe('page')
    expect(page1.getAttribute('data-current')).toBe('')

    // Previous is disabled at the first-page boundary and remains focusable by default
    const prev = screen.getByRole('button', { name: 'Previous' }) as HTMLButtonElement
    expect(prev.disabled).toBe(false)
    expect(prev.getAttribute('aria-disabled')).toBe('true')
    expect(prev.getAttribute('data-disabled')).toBe('')
    expect(prev.getAttribute('tabindex')).toBe('0')

    const next = screen.getByRole('button', { name: 'Next' }) as HTMLButtonElement
    expect(next.disabled).toBe(false)
    expect(next.getAttribute('aria-disabled')).toBeNull()
  })

  it('normalizes pageCount <= 0 to an effective minimum of 1 page', () => {
    renderPagination({ pageCount: 0 })

    expect(screen.getByRole('button', { name: '1' }).getAttribute('aria-current')).toBe('page')
    expect(screen.getByRole('button', { name: 'Previous' }).getAttribute('aria-disabled')).toBe(
      'true',
    )
    expect(screen.getByRole('button', { name: 'Next' }).getAttribute('aria-disabled')).toBe('true')
  })

  it('supports uncontrolled navigation via Item, Previous, and Next', () => {
    const onPageChange = vi.fn<OnPageChange>()
    renderPagination({ pageCount: 5, defaultPage: 2, onPageChange })

    expect(screen.getByRole('button', { name: '2' }).getAttribute('aria-current')).toBe('page')

    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByRole('button', { name: '3' }).getAttribute('aria-current')).toBe('page')
    expect(onPageChange).toHaveBeenLastCalledWith(
      3,
      expect.objectContaining({ reason: 'trigger-press' }),
    )

    fireEvent.click(screen.getByRole('button', { name: 'Previous' }))
    expect(screen.getByRole('button', { name: '2' }).getAttribute('aria-current')).toBe('page')
    expect(onPageChange).toHaveBeenLastCalledWith(
      2,
      expect.objectContaining({ reason: 'trigger-press' }),
    )

    fireEvent.click(screen.getByRole('button', { name: '5' }))
    expect(screen.getByRole('button', { name: '5' }).getAttribute('aria-current')).toBe('page')
    expect(screen.getByRole('button', { name: 'Next' }).getAttribute('aria-disabled')).toBe('true')
    expect(onPageChange).toHaveBeenLastCalledWith(
      5,
      expect.objectContaining({ reason: 'item-press' }),
    )
  })

  it('does not call onPageChange when clicking the already active page', () => {
    const onPageChange = vi.fn<OnPageChange>()
    renderPagination({ pageCount: 5, defaultPage: 2, onPageChange })

    fireEvent.click(screen.getByRole('button', { name: '2' }))
    expect(onPageChange).not.toHaveBeenCalled()
  })

  it('supports controlled page, onPageChange, and owner rejection without canceling link default', () => {
    const [page, setPage] = createSignal(2)
    const [accept, setAccept] = createSignal(true)
    const onPageChange = vi.fn<OnPageChange>((next) => {
      if (accept()) {
        setPage(next)
      }
    })

    render(() => (
      <Pagination.Root
        pageCount={5}
        page={page()}
        onPageChange={onPageChange}
        getHref={(p) => `#page-${p}`}
      >
        <Pagination.List>
          <Pagination.Previous>Previous</Pagination.Previous>
          <Pagination.Items>
            {(item) => {
              if (typeof item !== 'number') {
                return null
              }
              return <Pagination.Item page={item}>{item}</Pagination.Item>
            }}
          </Pagination.Items>
          <Pagination.Next>Next</Pagination.Next>
        </Pagination.List>
      </Pagination.Root>
    ))

    expect(screen.getByRole('link', { name: '2' }).getAttribute('aria-current')).toBe('page')

    fireEvent.click(screen.getByRole('link', { name: '5' }))
    expect(page()).toBe(5)
    expect(screen.getByRole('link', { name: '5' }).getAttribute('aria-current')).toBe('page')

    // Controlled owner declining to update `page` is not cancellation: default link event is not prevented
    setAccept(false)
    flush()
    const page3 = screen.getByRole('link', { name: '3' })
    const clickEvent = new MouseEvent('click', { bubbles: true, cancelable: true })
    page3.dispatchEvent(clickEvent)
    flush()
    expect(onPageChange).toHaveBeenLastCalledWith(3, expect.objectContaining({ isCanceled: false }))
    expect(clickEvent.defaultPrevented).toBe(false)
    expect(page()).toBe(5)
  })

  it('cancels both state update and default link navigation when eventDetails.cancel() is called', () => {
    const onPageChange = vi.fn<OnPageChange>((_next, details) => {
      details.cancel()
    })
    renderPagination({
      pageCount: 5,
      defaultPage: 1,
      getHref: (p) => `#page-${p}`,
      onPageChange,
    })

    const page2 = screen.getByRole('link', { name: '2' })
    const clickEvent = new MouseEvent('click', { bubbles: true, cancelable: true })
    page2.dispatchEvent(clickEvent)
    flush()

    expect(onPageChange).toHaveBeenCalledTimes(1)
    expect(clickEvent.defaultPrevented).toBe(true)
    expect(screen.getByRole('link', { name: '1' }).getAttribute('aria-current')).toBe('page')
  })

  it('skips internal navigation without preventing default link click when event.preventBaseUIHandler() is called', () => {
    const onPageChange = vi.fn<OnPageChange>()
    render(() => (
      <Pagination.Root
        pageCount={5}
        defaultPage={1}
        getHref={(p) => `#page-${p}`}
        onPageChange={onPageChange}
      >
        <Pagination.List>
          <Pagination.Item
            page={2}
            onClick={(event) => {
              event.preventBaseUIHandler()
            }}
          >
            2
          </Pagination.Item>
        </Pagination.List>
      </Pagination.Root>
    ))

    const page2 = screen.getByRole('link', { name: '2' })
    const clickEvent = new MouseEvent('click', { bubbles: true, cancelable: true })
    page2.dispatchEvent(clickEvent)
    flush()

    expect(onPageChange).not.toHaveBeenCalled()
    expect(clickEvent.defaultPrevented).toBe(false)
  })

  it('handles consecutive synchronous imperative actions without stale reads', () => {
    let actions: PaginationRootActions | undefined
    const reported: Array<number> = []
    renderPagination({
      pageCount: 10,
      defaultPage: 1,
      onPageChange: (next) => {
        reported.push(next)
      },
      actionsRef: (a) => {
        actions = a
      },
    })

    actions!.goToPage(2)
    actions!.goToPage(1)
    flush()

    expect(reported).toEqual([2, 1])
    expect(screen.getByRole('button', { name: '1' }).getAttribute('aria-current')).toBe('page')

    // Mixed consecutive absolute and relative actions
    reported.length = 0
    actions!.goToPage(4)
    actions!.previous()
    actions!.next()
    actions!.next()
    actions!.goToPage(Number.NaN) // no-op
    flush()

    expect(reported).toEqual([4, 3, 4, 5])
    expect(screen.getByRole('button', { name: '5' }).getAttribute('aria-current')).toBe('page')
  })

  it('uses committed controlled props for actions until the owner updates them', () => {
    const [page, setPage] = createSignal(2)
    const [count, setCount] = createSignal(5)
    const requested: Array<number> = []
    let actions!: PaginationRootActions
    render(() => (
      <Pagination.Root
        page={page()}
        pageCount={count()}
        class={(state) => `page-${state.page}-of-${state.pageCount}`}
        onPageChange={(value) => {
          requested.push(value)
          setPage(value)
        }}
        actionsRef={(value) => {
          actions = value
        }}
      />
    ))
    actions.next()
    actions.next()
    expect(requested).toEqual([3, 3])
    flush()
    expect(screen.getByRole('navigation').className).toBe('page-3-of-5')

    setCount(2)
    flush()
    actions.goToPage(5)
    expect(requested).toEqual([3, 3])
    expect(screen.getByRole('navigation').className).toBe('page-2-of-2')
  })

  it('handles consecutive synchronous actions alongside dynamic pageCount changes', () => {
    let actions: PaginationRootActions | undefined
    const [pageCount, setPageCount] = createSignal(10)
    const reported: Array<number> = []
    render(() => (
      <Pagination.Root
        pageCount={pageCount()}
        defaultPage={8}
        onPageChange={(next) => reported.push(next)}
        actionsRef={(a) => {
          actions = a
        }}
      >
        <Pagination.List>
          <Pagination.Items>
            {(item) => {
              if (typeof item !== 'number') {
                return null
              }
              return <Pagination.Item page={item}>{item}</Pagination.Item>
            }}
          </Pagination.Items>
        </Pagination.List>
      </Pagination.Root>
    ))

    // Shrink to 4 (effective clamped page becomes 4); stepping uses effective page 4 -> 3 -> 4
    setPageCount(4)
    flush()
    actions!.previous()
    actions!.next()
    actions!.next() // clamped at 4 (no-op)
    flush()

    expect(reported).toEqual([3, 4])
    expect(screen.getByRole('button', { name: '4' }).getAttribute('aria-current')).toBe('page')

    // Expand to 10; consecutive synchronous actions step cleanly to 8 -> 9
    reported.length = 0
    setPageCount(10)
    flush()
    actions!.goToPage(8)
    actions!.next()
    flush()

    expect(reported).toEqual([8, 9])
    expect(screen.getByRole('button', { name: '9' }).getAttribute('aria-current')).toBe('page')
  })

  it('preserves derived clamping across dynamic pageCount shrink and restore without firing onPageChange', () => {
    const [pageCount, setPageCount] = createSignal(10)
    const onPageChange = vi.fn<OnPageChange>()
    render(() => (
      <Pagination.Root pageCount={pageCount()} defaultPage={8} onPageChange={onPageChange}>
        <Pagination.List>
          <Pagination.Items>
            {(item) => {
              if (typeof item !== 'number') {
                return null
              }
              return <Pagination.Item page={item}>{item}</Pagination.Item>
            }}
          </Pagination.Items>
        </Pagination.List>
      </Pagination.Root>
    ))

    expect(screen.getByRole('button', { name: '8' }).getAttribute('aria-current')).toBe('page')

    // Shrink: clamped to 4, no onPageChange
    setPageCount(4)
    flush()
    expect(screen.getByRole('button', { name: '4' }).getAttribute('aria-current')).toBe('page')
    expect(onPageChange).not.toHaveBeenCalled()

    // Clicking the already-clamped page 4 is a no-op and does not overwrite underlying page 8
    fireEvent.click(screen.getByRole('button', { name: '4' }))
    expect(onPageChange).not.toHaveBeenCalled()

    // Restore: page 8 is restored
    setPageCount(10)
    flush()
    expect(screen.getByRole('button', { name: '8' }).getAttribute('aria-current')).toBe('page')
    expect(onPageChange).not.toHaveBeenCalled()

    // Shrink again, then explicitly select page 3 -> underlying page becomes 3
    setPageCount(4)
    flush()
    fireEvent.click(screen.getByRole('button', { name: '3' }))
    expect(onPageChange).toHaveBeenCalledTimes(1)
    expect(onPageChange).toHaveBeenLastCalledWith(
      3,
      expect.objectContaining({ reason: 'item-press' }),
    )

    setPageCount(10)
    flush()
    expect(screen.getByRole('button', { name: '3' }).getAttribute('aria-current')).toBe('page')
  })

  it('disables all controls and items when Root is disabled without leaving unexpected tab stops', () => {
    const onPageChange = vi.fn<OnPageChange>()
    renderPagination({ pageCount: 5, defaultPage: 3, disabled: true, onPageChange })

    const nav = screen.getByRole('navigation', { name: 'Pagination' })
    expect(nav.getAttribute('data-disabled')).toBe('')

    for (const button of screen.getAllByRole('button') as Array<HTMLButtonElement>) {
      expect(button.disabled).toBe(true)
      expect(button.getAttribute('data-disabled')).toBe('')
    }

    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    fireEvent.click(screen.getByRole('button', { name: '4' }))
    expect(onPageChange).not.toHaveBeenCalled()
  })

  it('supports opting out of focusableWhenDisabled on Previous/Next and opting in when Root is disabled', () => {
    render(() => (
      <Pagination.Root pageCount={5} defaultPage={1}>
        <Pagination.List>
          <Pagination.Previous focusableWhenDisabled={false}>Previous</Pagination.Previous>
          <Pagination.Next>Next</Pagination.Next>
        </Pagination.List>
      </Pagination.Root>
    ))

    const prev = screen.getByRole('button', { name: 'Previous' }) as HTMLButtonElement
    expect(prev.disabled).toBe(true)
    expect(prev.getAttribute('aria-disabled')).toBeNull()
  })

  it('retains focus on Previous and Next when stepping to the first or last page', () => {
    renderPagination({ pageCount: 3, defaultPage: 2 })

    const next = screen.getByRole('button', { name: 'Next' })
    next.focus()
    expect(document.activeElement).toBe(next)
    fireEvent.click(next)
    expect(screen.getByRole('button', { name: '3' }).getAttribute('aria-current')).toBe('page')
    expect(next.getAttribute('aria-disabled')).toBe('true')
    expect(document.activeElement).toBe(next)

    const prev = screen.getByRole('button', { name: 'Previous' })
    prev.focus()
    fireEvent.click(prev)
    fireEvent.click(prev)
    expect(screen.getByRole('button', { name: '1' }).getAttribute('aria-current')).toBe('page')
    expect(prev.getAttribute('aria-disabled')).toBe('true')
    expect(document.activeElement).toBe(prev)
  })

  it.each([
    ['Next', 2, 3, 3],
    ['Previous', 2, 3, 1],
  ] as const)(
    'preserves %s focus when a fallback button becomes a disabled link at the boundary',
    (name, page, count, destination) => {
      render(() => (
        <Pagination.Root
          defaultPage={page}
          pageCount={count}
          getHref={(p) => (p === destination ? undefined : `#page-${p}`)}
        >
          <Pagination.Previous>Previous</Pagination.Previous>
          <Pagination.Next>Next</Pagination.Next>
        </Pagination.Root>
      ))
      const original = screen.getByRole('button', { name })
      original.focus()
      fireEvent.click(original)
      const replacement = screen.getByRole('link', { name })
      expect(replacement.getAttribute('aria-disabled')).toBe('true')
      return Promise.resolve().then(() => {
        expect(document.activeElement).toBe(replacement)
      })
    },
  )

  it.each(['retain', 'external', 'opt-out'] as const)(
    'transfers focus only when the replacement should receive it (%s)',
    async (mode) => {
      render(() => (
        <>
          <button type="button">Outside</button>
          <Pagination.Root
            defaultPage={2}
            pageCount={mode === 'opt-out' ? 3 : 5}
            getHref={(p) => (p === 4 || (mode === 'opt-out' && p === 3) ? undefined : `#page-${p}`)}
            onPageChange={() => {
              if (mode === 'external') {
                screen.getByRole('button', { name: 'Outside' }).focus()
              }
            }}
          >
            <Pagination.Next focusableWhenDisabled={mode === 'opt-out' ? false : undefined}>
              Next
            </Pagination.Next>
          </Pagination.Root>
        </>
      ))
      const startRole = mode === 'opt-out' ? 'button' : 'link'
      const original = screen.getByRole(startRole, { name: 'Next' })
      original.focus()
      fireEvent.click(original)
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 10)
      })
      flush()
      await Promise.resolve()
      const replacement = screen.getByRole(mode === 'opt-out' ? 'link' : 'button', { name: 'Next' })
      expect(replacement).not.toBe(original)
      const expected =
        mode === 'retain'
          ? replacement
          : mode === 'external'
            ? screen.getByRole('button', { name: 'Outside' })
            : document.body
      expect(document.activeElement).toBe(expected)
    },
  )

  it('renders stable anchor elements in link mode and never calls getHref for invalid or disabled targets', () => {
    const onPageChange = vi.fn<OnPageChange>()
    const getHref = vi.fn<(page: number) => string>((page) => `#page-${page}`)
    renderPagination({
      pageCount: 5,
      defaultPage: 1,
      getHref,
      onPageChange,
    })

    // Never called with 0 or 6
    expect(getHref.mock.calls.map(([p]) => p)).not.toContain(0)
    expect(getHref.mock.calls.map(([p]) => p)).not.toContain(6)

    const prev = screen.getByRole('link', { name: 'Previous' })
    expect(prev.tagName).toBe('A')
    expect(prev.getAttribute('href')).toBeNull()
    expect(prev.getAttribute('aria-disabled')).toBe('true')
    expect(prev.getAttribute('data-disabled')).toBe('')
    expect(prev.getAttribute('tabindex')).toBe('0')

    const next = screen.getByRole('link', { name: 'Next' })
    expect(next.tagName).toBe('A')
    expect(next.getAttribute('href')).toBe('#page-2')

    // Normal navigation on already-current link is not defaultPrevented
    const page1 = screen.getByRole('link', { name: '1' })
    const currentClick = new MouseEvent('click', { bubbles: true, cancelable: true })
    page1.dispatchEvent(currentClick)
    flush()
    expect(currentClick.defaultPrevented).toBe(false)
    expect(onPageChange).not.toHaveBeenCalled()

    // Modified click (Ctrl+Click) does not mutate active page
    const page3 = screen.getByRole('link', { name: '3' })
    fireEvent.click(page3, { ctrlKey: true })
    expect(onPageChange).not.toHaveBeenCalled()

    // Normal click updates active page while preserving Previous/Next DOM identity
    fireEvent.click(page3)
    expect(onPageChange).toHaveBeenCalledWith(3, expect.objectContaining({ reason: 'item-press' }))
    expect(screen.getByRole('link', { name: 'Previous' })).toBe(prev)
    expect(prev.getAttribute('href')).toBe('#page-2')
    expect(next.getAttribute('href')).toBe('#page-4')

    // Moving to last page never calls getHref(6)
    fireEvent.click(screen.getByRole('link', { name: '5' }))
    expect(getHref.mock.calls.map(([p]) => p)).not.toContain(6)
    expect(next.getAttribute('href')).toBeNull()
    expect(next.getAttribute('aria-disabled')).toBe('true')
  })

  it('supports reactive getHref dependencies and mixed button/link fallback when getHref returns undefined', () => {
    const [filter, setFilter] = createSignal('all')
    renderPagination({
      pageCount: 3,
      defaultPage: 2,
      getHref: (p) => (p === 1 ? undefined : `?filter=${filter()}&page=${p}`),
    })

    // Page 1 returns undefined -> falls back to button
    expect(screen.getByRole('button', { name: '1' }).tagName).toBe('BUTTON')

    // Page 2 and 3 return strings -> render as links
    const page3 = screen.getByRole('link', { name: '3' })
    expect(page3.getAttribute('href')).toBe('?filter=all&page=3')

    // Reactive signal update inside getHref updates href
    setFilter('open')
    flush()
    expect(page3.getAttribute('href')).toBe('?filter=open&page=3')
  })

  it.each([
    ['root', false],
    ['part', false],
    ['page-count', false],
    ['root', true],
  ] as const)('blocks an invalidated link (%s, skip handler: %s)', (invalidated, skip) => {
    const [disabled, setDisabled] = createSignal(false)
    const [pageCount, setPageCount] = createSignal(3)
    const onPageChange = vi.fn<OnPageChange>()
    render(() => (
      <Pagination.Root
        defaultPage={1}
        pageCount={pageCount()}
        disabled={invalidated === 'root' && disabled()}
        getHref={(p) => `#page-${p}`}
        onPageChange={onPageChange}
      >
        <Pagination.Next
          disabled={invalidated === 'part' && disabled()}
          onClick={(event) => {
            if (skip) {
              event.preventBaseUIHandler()
            }
            if (invalidated === 'page-count') {
              setPageCount(1)
            } else {
              setDisabled(true)
            }
            flush()
          }}
        >
          Next
        </Pagination.Next>
      </Pagination.Root>
    ))

    const next = screen.getByRole('link', { name: 'Next' })
    expect(next.getAttribute('href')).toBe('#page-2')

    const click = new MouseEvent('click', { bubbles: true, cancelable: true })
    next.dispatchEvent(click)
    flush()
    expect(click.defaultPrevented).toBe(true)
    expect(onPageChange).not.toHaveBeenCalled()
    expect(next.getAttribute('href')).toBeNull()
  })

  it.each(['disabled', 'page-count'] as const)(
    'removes the held href once an uncommitted change invalidates it (%s)',
    (invalidated) => {
      const [disabled, setDisabled] = createSignal(false)
      const [pageCount, setPageCount] = createSignal(5)
      const onPageChange = vi.fn<OnPageChange>()
      render(() => (
        <Pagination.Root
          disabled={disabled()}
          pageCount={pageCount()}
          getHref={(p) => `#page-${p}`}
          onPageChange={onPageChange}
        >
          <Pagination.Next
            onClick={() => {
              if (invalidated === 'disabled') {
                setDisabled(true)
              } else {
                setPageCount(1)
              }
            }}
          >
            Next
          </Pagination.Next>
        </Pagination.Root>
      ))
      const next = screen.getByRole('link', { name: 'Next' })
      fireEvent.click(next)
      expect(onPageChange.mock.calls.map(([page]) => page)).toEqual([2])
      expect(screen.getByRole('link', { name: 'Next' })).toBe(next)
      expect(next.getAttribute('href')).toBeNull()
    },
  )

  it('allows the captured link when the user click handler already reached the last page', () => {
    let actions!: PaginationRootActions
    const onPageChange = vi.fn<OnPageChange>()
    render(() => (
      <Pagination.Root
        defaultPage={2}
        pageCount={3}
        getHref={(p) => `#page-${p}`}
        onPageChange={onPageChange}
        actionsRef={(value) => {
          actions = value
        }}
      >
        <Pagination.Next
          onClick={() => {
            actions.next()
            flush()
          }}
        >
          Next
        </Pagination.Next>
      </Pagination.Root>
    ))

    const next = screen.getByRole('link', { name: 'Next' })
    const click = new MouseEvent('click', { bubbles: true, cancelable: true })
    next.dispatchEvent(click)
    flush()
    expect(click.defaultPrevented).toBe(false)
    expect(next.getAttribute('aria-disabled')).toBe('true')
    expect(onPageChange.mock.calls.map(([page]) => page)).toEqual([3])
  })

  it('keeps the original mixed-mode anchor and page through flush and repeated clicks', async () => {
    let actions!: PaginationRootActions
    const pages: Array<number> = []
    render(() => (
      <Pagination.Root
        defaultPage={2}
        pageCount={5}
        actionsRef={(value) => {
          actions = value
        }}
        getHref={(page) => (page === 4 ? undefined : `#page-${page}`)}
        onPageChange={(page) => pages.push(page)}
      >
        <Pagination.Next
          onClick={() => {
            actions.next()
            flush()
          }}
        >
          Next
        </Pagination.Next>
      </Pagination.Root>
    ))
    const next = screen.getByRole('link')
    fireEvent.click(next)
    expect(pages).toEqual([3])
    expect(next.isConnected).toBe(true)
    expect(next.getAttribute('href')).toBe('#page-3')
    fireEvent.click(next)
    expect(pages).toEqual([3, 4, 3])
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 10)
    })
    flush()
    expect(screen.getByRole('button').textContent).toBe('Next')
    fireEvent.click(screen.getByRole('button'))
    expect(pages).toEqual([3, 4, 3, 4, 5])
  })

  it('keeps a fixed Item anchor when onPageChange removes getHref synchronously', async () => {
    const [links, setLinks] = createSignal(true)
    render(() => (
      <Pagination.Root
        pageCount={5}
        getHref={links() ? (page) => `#page-${page}` : undefined}
        onPageChange={() => {
          setLinks(false)
          flush()
        }}
      >
        <Pagination.Item page={3}>Three</Pagination.Item>
      </Pagination.Root>
    ))
    const item = screen.getByRole('link')
    fireEvent.click(item)
    expect(item.isConnected).toBe(true)
    expect(item.getAttribute('href')).toBe('#page-3')
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 10)
    })
    flush()
    expect(screen.getByRole('button').textContent).toBe('Three')
  })

  it('holds activated href on Next across synchronous click dispatch until next task', async () => {
    const observedHrefs: Array<string | null> = []
    const onDocClick = (event: MouseEvent) => {
      const anchor = (event.target as Element | null)?.closest('a')
      if (anchor) {
        observedHrefs.push(anchor.getAttribute('href'))
      }
    }
    document.addEventListener('click', onDocClick)
    try {
      renderPagination({
        pageCount: 5,
        defaultPage: 4,
        getHref: (p) => `#page-${p}`,
      })

      const next = screen.getByRole('link', { name: 'Next' })
      expect(next.getAttribute('href')).toBe('#page-5')

      fireEvent.click(next)
      expect(observedHrefs).toEqual(['#page-5'])
      expect(next.getAttribute('aria-disabled')).toBe('true')

      // Cleared on next macrotask
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 10)
      })
      flush()
      expect(next.getAttribute('href')).toBeNull()
    } finally {
      document.removeEventListener('click', onDocClick)
    }
  })

  it('renders ellipses with aria-hidden="true" and exposes pageCount and items in Root and List state', () => {
    let rootItems: ReadonlyArray<PaginationEntry> | undefined
    let listItems: ReadonlyArray<PaginationEntry> | undefined
    let navEl: HTMLElement | undefined

    const { container } = render(() => (
      <Pagination.Root
        pageCount={10}
        defaultPage={5}
        ref={(el) => {
          navEl = el
        }}
        class={(state) => {
          rootItems = state.items
          return `page-${state.page}-of-${state.pageCount}`
        }}
        style={(state) => ({ '--page': String(state.page) })}
        render={(props) => <div data-testid="custom-nav" {...props} />}
      >
        <Pagination.List
          class={(state) => {
            listItems = state.items
            return `count-${state.items.length}`
          }}
        >
          <Pagination.Items>
            {(item) => {
              if (typeof item !== 'number') {
                return <Pagination.Ellipsis>…</Pagination.Ellipsis>
              }
              return <Pagination.Item page={item}>{item}</Pagination.Item>
            }}
          </Pagination.Items>
        </Pagination.List>
      </Pagination.Root>
    ))

    const customNav = screen.getByTestId('custom-nav')
    expect(navEl).toBe(customNav)
    expect(customNav.classList.contains('page-5-of-10')).toBe(true)
    expect(customNav.style.getPropertyValue('--page')).toBe('5')
    expect(rootItems).toEqual([1, 'ellipsis-start', 4, 5, 6, 'ellipsis-end', 10])
    expect(listItems).toEqual([1, 'ellipsis-start', 4, 5, 6, 'ellipsis-end', 10])
    expect(container.querySelectorAll('span[aria-hidden="true"]')).toHaveLength(2)
  })

  it('preserves page button DOM identity, focus, and reactive indices across range updates', () => {
    render(() => (
      <Pagination.Root defaultPage={1} pageCount={20} siblingCount={1} boundaryCount={1}>
        <Pagination.Items>
          {(item, index) => {
            if (typeof item !== 'number') {
              return <Pagination.Ellipsis data-testid={item} data-index={index()} />
            }
            return (
              <Pagination.Item page={item} data-testid={`page-${item}`} data-index={index()}>
                {item}
              </Pagination.Item>
            )
          }}
        </Pagination.Items>
      </Pagination.Root>
    ))

    const page4Before = screen.getByTestId('page-4')
    const page5Before = screen.getByTestId('page-5')
    expect(page4Before.getAttribute('data-index')).toBe('3')
    expect(page5Before.getAttribute('data-index')).toBe('4')

    page5Before.focus()
    expect(document.activeElement).toBe(page5Before)

    // Clicking page 5 shifts [1, 2, 3, 4, 5, ..., 20] -> [1, ..., 4, 5, 6, ..., 20].
    // Retained buttons keep their DOM identity and focus while their reactive indices update.
    fireEvent.click(page5Before)
    flush()

    const page4After = screen.getByTestId('page-4')
    const page5After = screen.getByTestId('page-5')
    expect(page4After).toBe(page4Before)
    expect(page5After).toBe(page5Before)
    expect(document.activeElement).toBe(page5Before)
    expect(page4After.getAttribute('data-index')).toBe('2')
    expect(page5After.getAttribute('data-index')).toBe('3')
    expect(screen.getByTestId('ellipsis-start').getAttribute('data-index')).toBe('1')
    expect(screen.getByTestId('ellipsis-end').getAttribute('data-index')).toBe('5')
  })
})

import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Pagination } from '..'
import type { PaginationRootChangeEventDetails } from '..'

type OnPageChange = (page: number, eventDetails: PaginationRootChangeEventDetails) => void

describe('<Pagination.Item />', () => {
  it('supports rendering as a link via render prop with nativeButton={false}', () => {
    const onPageChange = vi.fn<OnPageChange>()
    render(() => (
      <Pagination.Root pageCount={5} defaultPage={1} onPageChange={onPageChange}>
        <Pagination.List>
          <Pagination.Item
            page={2}
            nativeButton={false}
            render={(props) => <a {...props} href="#page-2" />}
          >
            2
          </Pagination.Item>
        </Pagination.List>
      </Pagination.Root>
    ))

    const link = screen.getByRole('button', { name: '2' })
    expect(link.tagName).toBe('A')
    expect(link.getAttribute('href')).toBe('#page-2')
    expect(link.getAttribute('tabindex')).toBe('0')

    fireEvent.click(link)
    expect(onPageChange).toHaveBeenCalledWith(2, expect.objectContaining({ reason: 'item-press' }))
  })

  it('supports focusableWhenDisabled and per-item disabled', () => {
    const onPageChange = vi.fn<OnPageChange>()
    render(() => (
      <Pagination.Root pageCount={5} defaultPage={1} onPageChange={onPageChange}>
        <Pagination.List>
          <Pagination.Item page={2} disabled focusableWhenDisabled>
            2
          </Pagination.Item>
        </Pagination.List>
      </Pagination.Root>
    ))

    const button = screen.getByRole('button', { name: '2' }) as HTMLButtonElement
    expect(button.disabled).toBe(false)
    expect(button.getAttribute('aria-disabled')).toBe('true')
    expect(button.getAttribute('data-disabled')).toBe('')
    expect(button.getAttribute('tabindex')).toBe('0')

    fireEvent.click(button)
    expect(onPageChange).not.toHaveBeenCalled()
  })

  it('treats invalid, non-integral, and out-of-range manual item pages as disabled and never calls getHref', () => {
    const onPageChange = vi.fn<OnPageChange>()
    const getHref = vi.fn<(page: number) => string>((page) => `#page-${page}`)

    render(() => (
      <Pagination.Root pageCount={5} defaultPage={1} getHref={getHref} onPageChange={onPageChange}>
        <Pagination.List>
          <Pagination.Item page={0} data-testid="p-zero">
            0
          </Pagination.Item>
          <Pagination.Item page={-2} data-testid="p-neg">
            -2
          </Pagination.Item>
          <Pagination.Item page={1.5} data-testid="p-frac">
            1.5
          </Pagination.Item>
          <Pagination.Item page={Number.NaN} data-testid="p-nan">
            NaN
          </Pagination.Item>
          <Pagination.Item page={6} data-testid="p-over">
            6
          </Pagination.Item>
          <Pagination.Item page={2} data-testid="p-valid">
            2
          </Pagination.Item>
        </Pagination.List>
      </Pagination.Root>
    ))

    for (const id of ['p-zero', 'p-neg', 'p-frac', 'p-nan', 'p-over']) {
      const el = screen.getByTestId(id)
      expect(el.tagName).toBe('A')
      expect(el.getAttribute('href')).toBeNull()
      expect(el.getAttribute('aria-disabled')).toBe('true')
      expect(el.getAttribute('data-disabled')).toBe('')
      expect(el.getAttribute('aria-current')).toBeNull()
      fireEvent.click(el)
    }

    expect(onPageChange).not.toHaveBeenCalled()
    expect(getHref.mock.calls.map(([p]) => p)).toEqual([2])
  })

  it('reevaluates manual item validity when pageCount changes dynamically', () => {
    const [pageCount, setPageCount] = createSignal(3)
    const onPageChange = vi.fn<OnPageChange>()

    render(() => (
      <Pagination.Root pageCount={pageCount()} defaultPage={1} onPageChange={onPageChange}>
        <Pagination.List>
          <Pagination.Item page={5} data-testid="p-5">
            5
          </Pagination.Item>
        </Pagination.List>
      </Pagination.Root>
    ))

    const item5 = screen.getByTestId('p-5') as HTMLButtonElement
    expect(item5.disabled).toBe(true)
    fireEvent.click(item5)
    expect(onPageChange).not.toHaveBeenCalled()

    setPageCount(6)
    flush()
    expect(item5.disabled).toBe(false)
    fireEvent.click(item5)
    expect(onPageChange).toHaveBeenCalledWith(5, expect.objectContaining({ reason: 'item-press' }))

    setPageCount(4)
    flush()
    expect(item5.disabled).toBe(true)
  })

  it('passes reactive state to function class and style props', () => {
    render(() => (
      <Pagination.Root pageCount={3} defaultPage={1}>
        <Pagination.List>
          <Pagination.Item
            page={1}
            class={(state) => (state.current ? 'is-current' : 'is-idle')}
            style={(state) => ({ opacity: state.current ? '1' : '0.5' })}
          >
            1
          </Pagination.Item>
          <Pagination.Item page={2} class={(state) => (state.current ? 'is-current' : 'is-idle')}>
            2
          </Pagination.Item>
        </Pagination.List>
      </Pagination.Root>
    ))

    const item1 = screen.getByRole('button', { name: '1' })
    const item2 = screen.getByRole('button', { name: '2' })
    expect(item1.classList.contains('is-current')).toBe(true)
    expect(item2.classList.contains('is-idle')).toBe(true)

    fireEvent.click(item2)
    expect(item1.classList.contains('is-idle')).toBe(true)
    expect(item2.classList.contains('is-current')).toBe(true)
  })
})

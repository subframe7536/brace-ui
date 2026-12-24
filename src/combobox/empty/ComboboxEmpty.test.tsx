import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Combobox } from '../index'

describe('<Combobox.Empty />', () => {
  it('renders children when there are no filtered items', () => {
    render(() => (
      <Combobox.Root items={[]} defaultOpen>
        <Combobox.Input />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.Empty data-testid="empty">No results</Combobox.Empty>
              <Combobox.List>
                {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    const empty = screen.getByTestId('empty')
    expect(empty.textContent?.replace('\u2060', '')).toBe('No results')
    expect(empty.getAttribute('role')).toBe('status')
    expect(empty.getAttribute('aria-live')).toBe('polite')
    expect(empty.getAttribute('aria-atomic')).toBe('true')
  })

  it('does not render children when there are items', () => {
    render(() => (
      <Combobox.Root items={['a']} defaultOpen>
        <Combobox.Input />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.Empty data-testid="empty">No results</Combobox.Empty>
              <Combobox.List>
                {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    expect(screen.getByTestId('empty').textContent).toBe('')
    expect(screen.queryByText(/No results/)).toBeNull()
  })

  it('renders when the search query matches no items', () => {
    render(() => (
      <Combobox.Root items={['a', 'b', 'c']} defaultInputValue="d" defaultOpen>
        <Combobox.Input />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.Empty data-testid="empty">No results</Combobox.Empty>
              <Combobox.List>
                {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    expect(screen.getByTestId('empty').textContent?.replace('\u2060', '')).toBe('No results')
  })

  it('does not render when the search query matches an item', () => {
    render(() => (
      <Combobox.Root items={['a', 'b', 'c']} defaultInputValue="c" defaultOpen>
        <Combobox.Input />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.Empty data-testid="empty">No results</Combobox.Empty>
              <Combobox.List>
                {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    expect(screen.queryByText(/No results/)).toBeNull()
  })

  it('updates live region content when items become empty dynamically', () => {
    const [items, setItems] = createSignal(['a'])
    render(() => (
      <Combobox.Root items={items()} defaultOpen>
        <Combobox.Input />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.Empty data-testid="empty">No results</Combobox.Empty>
              <Combobox.List>
                {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    expect(screen.getByTestId('empty').textContent).toBe('')
    expect(screen.getByRole('status')).toBe(screen.getByTestId('empty'))

    setItems([])
    flush()

    expect(screen.getByTestId('empty').textContent).toBe('No results')
  })

  it('toggles empty message as user types a non-matching and matching query', () => {
    render(() => (
      <Combobox.Root items={['Apple', 'Banana']} defaultOpen>
        <Combobox.Input />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.Empty data-testid="empty">Nothing found</Combobox.Empty>
              <Combobox.List>
                {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    const input = screen.getByRole('combobox')
    expect(screen.getByTestId('empty').textContent).toBe('')

    fireEvent.input(input, { target: { value: 'zzz' } })
    flush()
    expect(screen.getByTestId('empty').textContent).toBe('Nothing found')

    fireEvent.input(input, { target: { value: 'App' } })
    flush()
    expect(screen.getByTestId('empty').textContent).toBe('')
  })

  it('preserves a custom render prop on the element', () => {
    render(() => (
      <Combobox.Root items={[]} defaultOpen>
        <Combobox.Input />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.Empty render={(props) => <p {...props} data-testid="custom-empty" />}>
                No results
              </Combobox.Empty>
              <Combobox.List />
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    const empty = screen.getByTestId('custom-empty')
    expect(empty.tagName).toBe('P')
    expect(screen.getByRole('status')).toBe(empty)
    expect(empty.textContent?.replace('\u2060', '')).toBe('No results')
  })

  describe('initial live region mutation', () => {
    afterEach(() => {
      vi.useRealTimers()
      vi.restoreAllMocks()
    })

    function renderEmpty(items: () => Array<string>) {
      return (
        <Combobox.Root items={items()} defaultOpen>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.Empty data-testid="empty">No results</Combobox.Empty>
                <Combobox.List />
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      )
    }

    it('removes the initial text mutation after the reset delay', () => {
      vi.useFakeTimers()
      render(() => renderEmpty(() => []))
      flush()

      expect(screen.getByTestId('empty').textContent).toBe('No results\u2060')
      vi.advanceTimersByTime(200)
      expect(screen.getByTestId('empty').textContent).toBe('No results')
    })

    it('updates immediately without a marker when the empty content appears after mount', () => {
      vi.useFakeTimers()
      const [items, setItems] = createSignal(['a'])
      render(() => renderEmpty(items))
      flush()
      expect(screen.getByTestId('empty').textContent).toBe('')

      setItems([])
      flush()
      expect(screen.getByTestId('empty').textContent).toBe('No results')
    })

    it('skips the marker on iOS', () => {
      vi.useFakeTimers()
      vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15',
      )
      render(() => renderEmpty(() => []))
      flush()

      expect(screen.getByTestId('empty').textContent).toBe('No results')
    })
  })
})

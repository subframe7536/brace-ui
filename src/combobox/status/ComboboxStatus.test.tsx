import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Combobox } from '../index'

describe('<Combobox.Status />', () => {
  it('renders a polite live region with role="status" and aria-atomic="true"', () => {
    render(() => (
      <Combobox.Root items={['A']} open>
        <Combobox.Status data-testid="status">3 results available</Combobox.Status>
      </Combobox.Root>
    ))
    flush()

    const status = screen.getByRole('status')
    expect(status).toBe(screen.getByTestId('status'))
    expect(status.getAttribute('aria-live')).toBe('polite')
    expect(status.getAttribute('aria-atomic')).toBe('true')
    expect(status.textContent?.replace('\u2060', '')).toBe('3 results available')
  })

  it('renders inside popup only when combobox opens', () => {
    render(() => (
      <Combobox.Root items={['a']}>
        <Combobox.Input data-testid="input" />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.Status data-testid="status">Searching…</Combobox.Status>
              <Combobox.List>
                <Combobox.Item value="a">a</Combobox.Item>
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    expect(screen.queryByTestId('status')).toBeNull()
    fireEvent.click(screen.getByTestId('input'))
    flush()
    expect(screen.getByTestId('status').textContent?.replace('\u2060', '')).toBe('Searching…')
  })

  it('updates content reactively after the live region has mounted', () => {
    const [message, setMessage] = createSignal('')
    render(() => (
      <Combobox.Root defaultOpen>
        <Combobox.Input />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.Status data-testid="status">{message()}</Combobox.Status>
              <Combobox.List>
                <Combobox.Item value="a">a</Combobox.Item>
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    expect(screen.getByTestId('status').textContent).toBe('')

    setMessage('Searching…')
    flush()
    expect(screen.getByTestId('status').textContent).toBe('Searching…')

    setMessage('2 results found')
    flush()
    expect(screen.getByTestId('status').textContent).toBe('2 results found')
  })

  it('preserves a custom render prop function on the element', () => {
    render(() => (
      <Combobox.Root defaultOpen>
        <Combobox.Input />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.Status render={(props) => <p {...props} data-testid="custom-status" />}>
                Searching…
              </Combobox.Status>
              <Combobox.List>
                <Combobox.Item value="a">a</Combobox.Item>
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    const status = screen.getByTestId('custom-status')
    expect(status.tagName).toBe('P')
    expect(screen.getByRole('status')).toBe(status)
    expect(status.textContent?.replace('\u2060', '')).toBe('Searching…')
  })

  it('supports render prop, class function, and style function', () => {
    render(() => (
      <Combobox.Root defaultOpen>
        <Combobox.Status
          render={(p) => <span {...p} />}
          data-testid="status"
          class={() => 'status-cls'}
          style={() => ({ 'font-size': '12px' })}
        >
          Ready
        </Combobox.Status>
      </Combobox.Root>
    ))
    flush()

    const status = screen.getByTestId('status')
    expect(status.tagName).toBe('SPAN')
    expect(status.className).toBe('status-cls')
    expect(status.style.fontSize).toBe('12px')
    expect(status.textContent?.replace('\u2060', '')).toBe('Ready')
  })
})

describe('<Combobox.Status /> initial live region mutation', () => {
  it('marks the first announcement with a word joiner and restores it after 200ms', () => {
    vi.useFakeTimers()
    try {
      render(() => (
        <Combobox.Root items={['A']} open>
          <Combobox.Status>Loading</Combobox.Status>
        </Combobox.Root>
      ))
      flush()

      const text = screen.getByRole('status').firstChild as Text
      expect(text.nodeValue).toBe('Loading\u2060')
      vi.advanceTimersByTime(200)
      expect(text.nodeValue).toBe('Loading')
    } finally {
      vi.useRealTimers()
    }
  })
})

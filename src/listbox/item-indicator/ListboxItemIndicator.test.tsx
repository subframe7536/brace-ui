import { fireEvent, render, screen } from '@solidjs/testing-library'
import { flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { ListboxPreview } from '../index'

describe('<ListboxPreview.ItemIndicator />', () => {
  it('renders default glyph ✔️, mounts only when selected, and supports keepMounted', () => {
    render(() => (
      <ListboxPreview.Root defaultValue="a">
        <ListboxPreview.List>
          <ListboxPreview.Item value="a">
            <ListboxPreview.ItemIndicator data-testid="ind-a" />
            Apple
          </ListboxPreview.Item>
          <ListboxPreview.Item value="b">
            <ListboxPreview.ItemIndicator data-testid="ind-b">custom</ListboxPreview.ItemIndicator>
            Banana
          </ListboxPreview.Item>
          <ListboxPreview.Item value="c">
            <ListboxPreview.ItemIndicator keepMounted data-testid="ind-c" />
            Cherry
          </ListboxPreview.Item>
        </ListboxPreview.List>
      </ListboxPreview.Root>
    ))

    expect(screen.getByTestId('ind-a').getAttribute('aria-hidden')).toBe('true')
    expect(screen.getByTestId('ind-a').getAttribute('data-selected')).toBe('')
    expect(screen.getByTestId('ind-a').textContent).toBe('✔️')
    expect(screen.queryByTestId('ind-b')).toBeNull()
    expect(screen.getByTestId('ind-c').hasAttribute('data-selected')).toBe(false)
    expect(screen.getByTestId('ind-c').textContent).toBe('✔️')

    const options = screen.getAllByRole('option')
    fireEvent.click(options[1]!)
    expect(screen.getByTestId('ind-b').getAttribute('data-selected')).toBe('')
    expect(screen.getByTestId('ind-b').textContent).toBe('custom')
    expect(screen.queryByTestId('ind-a')).toBeNull()
  })

  it('unmounts immediately on deselection without keepMounted even when a 4s CSS exit animation is active', () => {
    render(() => (
      <ListboxPreview.Root defaultValue="a">
        <ListboxPreview.List>
          <ListboxPreview.Item value="a">
            <ListboxPreview.ItemIndicator
              data-testid="ind-a"
              style={{ animation: 'fade-out 4s linear' }}
            />
            Apple
          </ListboxPreview.Item>
          <ListboxPreview.Item value="b">
            <ListboxPreview.ItemIndicator data-testid="ind-b" />
            Banana
          </ListboxPreview.Item>
        </ListboxPreview.List>
      </ListboxPreview.Root>
    ))

    const indicator = screen.getByTestId('ind-a')
    // Simulate a running 4s CSS exit animation that never finishes synchronously.
    Object.defineProperty(indicator, 'getAnimations', {
      configurable: true,
      value: vi.fn<() => Array<{ finished: Promise<unknown> }>>(() => [
        { finished: new Promise(() => {}) },
      ]),
    })

    const options = screen.getAllByRole('option')
    fireEvent.click(options[1]!)
    flush()

    expect(screen.queryByTestId('ind-a')).toBeNull()
    expect(screen.getByTestId('ind-b').getAttribute('data-selected')).toBe('')
  })

  it('supports custom render prop without overriding custom children', () => {
    render(() => (
      <ListboxPreview.Root defaultValue="a">
        <ListboxPreview.List>
          <ListboxPreview.Item value="a">
            <ListboxPreview.ItemIndicator
              data-testid="ind-render"
              render={(props) => <em {...props}>selected-mark</em>}
            />
            Apple
          </ListboxPreview.Item>
        </ListboxPreview.List>
      </ListboxPreview.Root>
    ))

    const el = screen.getByTestId('ind-render')
    expect(el.tagName).toBe('EM')
    expect(el.textContent).toBe('selected-mark')
    expect(el.getAttribute('aria-hidden')).toBe('true')
    expect(el.getAttribute('data-selected')).toBe('')
  })
})

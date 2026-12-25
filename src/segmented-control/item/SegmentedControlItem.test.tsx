import { fireEvent, render, screen } from '@solidjs/testing-library'
import { describe, expect, it, vi } from 'vitest'

import { SegmentedControl } from '../index'

describe('segmentedControl.Item', () => {
  it('renders a button with role="radio" and a hidden native radio input', () => {
    let inputEl: HTMLInputElement | undefined
    render(() => (
      <SegmentedControl.Root aria-label="View" name="view" defaultValue="list">
        <SegmentedControl.Item
          value="list"
          inputRef={(el) => {
            inputEl = el
          }}
        >
          List
        </SegmentedControl.Item>
        <SegmentedControl.Item value="grid">Grid</SegmentedControl.Item>
      </SegmentedControl.Root>
    ))

    const list = screen.getByRole('radio', { name: 'List' })
    expect(list.tagName).toBe('BUTTON')
    expect(list.getAttribute('type')).toBe('button')
    expect(list.getAttribute('aria-checked')).toBe('true')
    expect(list.hasAttribute('data-checked')).toBe(true)

    expect(inputEl).toBeInstanceOf(HTMLInputElement)
    expect(inputEl?.type).toBe('radio')
    expect(inputEl?.name).toBe('view')
    expect(inputEl?.value).toBe('list')
    expect(inputEl?.checked).toBe(true)
  })

  it('prevents checking when individual item is disabled', () => {
    const onValueChange = vi.fn<NonNullable<SegmentedControl.Root.Props['onValueChange']>>()
    render(() => (
      <SegmentedControl.Root
        aria-label="Billing"
        defaultValue="monthly"
        onValueChange={onValueChange}
      >
        <SegmentedControl.Item value="monthly">Monthly</SegmentedControl.Item>
        <SegmentedControl.Item value="lifetime" disabled>
          Lifetime
        </SegmentedControl.Item>
      </SegmentedControl.Root>
    ))

    const lifetime = screen.getByRole<HTMLButtonElement>('radio', { name: 'Lifetime' })
    expect(lifetime.disabled).toBe(true)
    expect(lifetime.getAttribute('aria-disabled')).toBe('true')
    expect(lifetime.hasAttribute('data-disabled')).toBe(true)

    fireEvent.click(lifetime)
    expect(onValueChange).not.toHaveBeenCalled()
    expect(lifetime.getAttribute('aria-checked')).toBe('false')
  })

  it('respects event.preventBaseUIHandler() on click', () => {
    const onValueChange = vi.fn<NonNullable<SegmentedControl.Root.Props['onValueChange']>>()
    render(() => (
      <SegmentedControl.Root aria-label="View" defaultValue="list" onValueChange={onValueChange}>
        <SegmentedControl.Item value="list">List</SegmentedControl.Item>
        <SegmentedControl.Item
          value="grid"
          onClick={(event) => {
            event.preventBaseUIHandler()
          }}
        >
          Grid
        </SegmentedControl.Item>
      </SegmentedControl.Root>
    ))

    fireEvent.click(screen.getByRole('radio', { name: 'Grid' }))
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('supports non-native button render prop and Space key activation', () => {
    render(() => (
      <SegmentedControl.Root aria-label="View" defaultValue="list">
        <SegmentedControl.Item value="list">List</SegmentedControl.Item>
        <SegmentedControl.Item
          value="grid"
          nativeButton={false}
          class={(state) => (state.checked ? 'is-on' : 'is-off')}
          render={(props) => <span {...props} />}
        >
          Grid
        </SegmentedControl.Item>
      </SegmentedControl.Root>
    ))

    const grid = screen.getByRole('radio', { name: 'Grid' })
    expect(grid.tagName).toBe('SPAN')
    expect(grid.className).toContain('is-off')

    fireEvent.keyDown(grid, { key: ' ' })
    fireEvent.keyUp(grid, { key: ' ' })
    expect(grid.getAttribute('aria-checked')).toBe('true')
    expect(grid.className).toContain('is-on')
  })
})

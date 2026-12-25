import { fireEvent, render, screen } from '@solidjs/testing-library'
import { flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Select } from '../index'

function TestSelect(props: { onValueChange?: Select.Root.Props['onValueChange'] }) {
  return (
    <Select.FilterProvider>
      <Select.Root onValueChange={props.onValueChange}>
        <Select.Trigger data-testid="trigger">
          <Select.Value placeholder="Country" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup data-testid="popup">
              <Select.Input aria-label="Filter countries" />
              <Select.List>
                <Select.Item value="au">Australia</Select.Item>
                <Select.Item value="fr">France</Select.Item>
              </Select.List>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    </Select.FilterProvider>
  )
}

describe('<Select.FilterProvider /> with a screen reader press', () => {
  it('opens the popup and focuses the filter input on trigger press', () => {
    render(() => <TestSelect />)

    fireEvent.click(screen.getByTestId('trigger'), { detail: 0 })
    flush()

    const input = screen.getByRole('searchbox', { name: 'Filter countries' })
    expect(document.activeElement).toBe(input)
  })

  it('does not highlight an option after an ordinary mouse press', () => {
    render(() => <TestSelect />)
    const trigger = screen.getByTestId('trigger')

    fireEvent.pointerDown(trigger, {
      pointerType: 'mouse',
      width: 1,
      height: 1,
      pressure: 0.5,
      detail: 1,
    })
    fireEvent.mouseDown(trigger, { detail: 1 })
    fireEvent.mouseUp(trigger, { detail: 1 })
    fireEvent.click(trigger, { detail: 1 })
    flush()

    const input = screen.getByRole('searchbox', { name: 'Filter countries' })
    expect(document.activeElement).toBe(input)
    expect(input.getAttribute('aria-activedescendant')).toBeNull()
  })

  it('selects an unhighlighted option pressed with a bare click (detail: 0)', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    render(() => <TestSelect onValueChange={onValueChange} />)

    fireEvent.click(screen.getByTestId('trigger'))
    flush()

    const option = screen.getByRole('option', { name: 'France' })
    expect(option.hasAttribute('data-highlighted')).toBe(false)

    fireEvent.click(option, { detail: 0 })
    flush()

    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange).toHaveBeenCalledWith('fr', expect.anything())
    expect(screen.queryByRole('listbox')).toBeNull()
  })
})

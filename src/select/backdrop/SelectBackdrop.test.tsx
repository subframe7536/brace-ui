import { fireEvent, render, screen } from '@solidjs/testing-library'
import { describe, expect, it } from 'vitest'

import { Select } from '../index'

describe('Select.Backdrop', () => {
  it('renders presentation role and updates open/closed state attributes', () => {
    render(() => (
      <Select.Root>
        <Select.Trigger>
          <Select.Value placeholder="Pick" />
        </Select.Trigger>
        <Select.Portal keepMounted>
          <Select.Backdrop
            data-testid="select-backdrop"
            class={(state) => (state.open ? 'backdrop-open' : 'backdrop-closed')}
          />
          <Select.Positioner>
            <Select.Popup>
              <Select.Item value="a">Alpha</Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))

    const backdrop = screen.getByTestId('select-backdrop')
    expect(backdrop.getAttribute('role')).toBe('presentation')
    expect(backdrop.hasAttribute('data-closed')).toBe(true)
    expect(backdrop.className).toBe('backdrop-closed')

    fireEvent.click(screen.getByRole('combobox'))
    expect(backdrop.hasAttribute('data-open')).toBe(true)
    expect(backdrop.className).toBe('backdrop-open')
  })
})

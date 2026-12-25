import { fireEvent, render, screen } from '@solidjs/testing-library'
import { describe, expect, it } from 'vitest'

import { Select } from '../index'

describe('Select.Icon', () => {
  it('renders default indicator, custom children, and data-popup-open state', () => {
    render(() => (
      <Select.Root>
        <Select.Trigger>
          <Select.Value placeholder="Pick" />
          <Select.Icon
            data-testid="icon"
            class={(state) => (state.open ? 'icon-open' : 'icon-closed')}
          />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Item value="a">Alpha</Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))

    const icon = screen.getByTestId('icon')
    expect(icon.getAttribute('aria-hidden')).toBe('true')
    expect(icon.textContent).toBe('▼')
    expect(icon.hasAttribute('data-popup-open')).toBe(false)
    expect(icon.className).toBe('icon-closed')

    fireEvent.click(screen.getByRole('combobox'))
    expect(icon.hasAttribute('data-popup-open')).toBe(true)
    expect(icon.className).toBe('icon-open')
  })
})

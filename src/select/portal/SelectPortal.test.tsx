import { render, screen } from '@solidjs/testing-library'
import { describe, expect, it } from 'vitest'

import { Select } from '../index'

describe('Select.Portal', () => {
  it('supports keepMounted and custom container', () => {
    const container = document.createElement('div')
    document.body.append(container)

    try {
      render(() => (
        <Select.Root>
          <Select.Trigger>
            <Select.Value placeholder="Pick" />
          </Select.Trigger>
          <Select.Portal container={container} keepMounted>
            <Select.Positioner>
              <Select.Popup data-testid="select-kept-popup">
                <Select.Item value="a">Alpha</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const popup = screen.getByTestId('select-kept-popup')
      expect(container.contains(popup)).toBe(true)
      expect(popup.hasAttribute('data-closed')).toBe(true)
    } finally {
      container.remove()
    }
  })
})

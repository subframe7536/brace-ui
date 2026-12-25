import { render, screen } from '@solidjs/testing-library'
import { describe, expect, it, vi } from 'vitest'

import { Select } from '../index'

describe('Select.ItemText', () => {
  it('throws a descriptive error when rendered outside <Select.Item>', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    try {
      expect(() =>
        render(() => (
          <Select.Root defaultOpen>
            <Select.ItemText>Orphan</Select.ItemText>
          </Select.Root>
        )),
      ).toThrow(/brace-ui: SelectItemContext is missing/)
    } finally {
      errorSpy.mockRestore()
    }
  })

  it('publishes text content as the item label and supports render prop', () => {
    render(() => (
      <Select.Root defaultOpen defaultValue="a">
        <Select.Trigger>
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Item value="a">
                <Select.ItemText render={(props) => <span {...props} data-testid="item-text" />}>
                  Alpha Label
                </Select.ItemText>
              </Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))

    const text = screen.getByTestId('item-text')
    expect(text.tagName).toBe('SPAN')
    expect(screen.getByRole('combobox', { hidden: true }).textContent).toBe('Alpha Label')
  })
})

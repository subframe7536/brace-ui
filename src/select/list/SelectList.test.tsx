import { render, screen } from '@solidjs/testing-library'
import { describe, expect, it } from 'vitest'

import { Select } from '../index'

describe('Select.List', () => {
  it('takes over role="listbox" and switches Select.Popup to role="presentation"', () => {
    render(() => (
      <Select.Root defaultOpen multiple readOnly>
        <Select.Trigger>
          <Select.Value placeholder="Pick" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup data-testid="popup">
              <Select.List id="explicit-list" class={() => 'list-cls'}>
                <Select.Item value="a">Alpha</Select.Item>
              </Select.List>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))

    const popup = screen.getByTestId('popup')
    const list = screen.getByRole('listbox')
    expect(popup.getAttribute('role')).toBe('presentation')
    expect(list.id).toBe('explicit-list')
    expect(list.className).toBe('list-cls')
    expect(list.getAttribute('aria-multiselectable')).toBe('true')
    expect(list.getAttribute('aria-readonly')).toBe('true')
  })
})

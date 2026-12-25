import { render, screen } from '@solidjs/testing-library'
import { describe, expect, it } from 'vitest'

import { Select } from '../index'

describe('Select.Separator', () => {
  it('renders role="separator" and supports function render prop', () => {
    render(() => (
      <Select.Root defaultOpen>
        <Select.Trigger>
          <Select.Value placeholder="Pick" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Item value="a">Alpha</Select.Item>
              <Select.Separator class={() => 'sep-cls'} render={(p) => <hr {...p} />} />
              <Select.Item value="b">Beta</Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))

    const sep = screen.getByRole('separator')
    expect(sep.tagName).toBe('HR')
    expect(sep.className).toBe('sep-cls')
  })

  it('supports orientation prop and passes orientation to state', () => {
    render(() => (
      <Select.Root defaultOpen>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Separator
                data-testid="sep-v"
                orientation="vertical"
                class={(state) => `sep-${state.orientation}`}
              />
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))
    const sep = screen.getByTestId('sep-v')
    expect(sep.getAttribute('aria-orientation')).toBe('vertical')
    expect(sep.className).toBe('sep-vertical')
  })
})

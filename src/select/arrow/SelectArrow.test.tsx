import { render, screen } from '@solidjs/testing-library'
import { describe, expect, it } from 'vitest'

import { Select } from '../index'

describe('Select.Arrow', () => {
  it('renders aria-hidden arrow with open, side, and align data attributes', () => {
    render(() => (
      <Select.Root defaultOpen>
        <Select.Trigger>
          <Select.Value placeholder="Pick" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner side="top" align="start" alignItemWithTrigger={false}>
            <Select.Popup>
              <Select.Arrow
                data-testid="arrow"
                class={(state) => `arrow-${state.side}-${state.align}`}
                render={(props) => <div {...props} data-custom="arrow" />}
              />
              <Select.Item value="a">Alpha</Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))

    const arrow = screen.getByTestId('arrow')
    expect(arrow.getAttribute('aria-hidden')).toBe('true')
    expect(arrow.getAttribute('data-custom')).toBe('arrow')
    expect(arrow.hasAttribute('data-open')).toBe(true)
    expect(arrow.getAttribute('data-side')).toBe('top')
    expect(arrow.getAttribute('data-align')).toBe('start')
    expect(arrow.className).toBe('arrow-top-start')
  })

  it('does not render when alignItemWithTrigger is active', () => {
    render(() => (
      <Select.Root defaultOpen>
        <Select.Trigger>
          <Select.Value placeholder="Pick" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Arrow data-testid="arrow" />
              <Select.Item value="a">Alpha</Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))

    expect(screen.queryByTestId('arrow')).toBeNull()
  })
})

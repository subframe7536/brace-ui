import { fireEvent, render, screen } from '@solidjs/testing-library'
import { describe, expect, it } from 'vitest'

import { Select } from '../index'

describe('Select.Group', () => {
  it('renders role="group" and associates aria-labelledby with Select.GroupLabel', () => {
    render(() => (
      <Select.Root defaultOpen>
        <Select.Trigger>
          <Select.Value placeholder="Pick" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Group class={() => 'group-cls'}>
                <Select.GroupLabel id="fruits-label">Fruits</Select.GroupLabel>
                <Select.Item value="apple">Apple</Select.Item>
              </Select.Group>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))

    const group = screen.getByRole('group')
    expect(group.className).toBe('group-cls')
    expect(group.getAttribute('aria-labelledby')).toBe('fruits-label')
  })

  it('respects explicit aria-labelledby over Select.GroupLabel id', () => {
    render(() => (
      <Select.Root defaultOpen>
        <Select.Trigger>
          <Select.Value placeholder="Pick" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Group aria-labelledby="custom-label-id">
                <Select.GroupLabel id="fruits-label">Fruits</Select.GroupLabel>
                <Select.Item value="apple">Apple</Select.Item>
              </Select.Group>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))

    expect(screen.getByRole('group').getAttribute('aria-labelledby')).toBe('custom-label-id')
  })

  it('supports custom render prop and style function', () => {
    render(() => (
      <Select.Root defaultOpen>
        <Select.Trigger>
          <Select.Value placeholder="Pick" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Group
                render={(p) => <section {...p} />}
                style={() => ({ 'padding-left': '8px' })}
                data-testid="custom-group"
              >
                <Select.GroupLabel>Fruits</Select.GroupLabel>
                <Select.Item value="apple">Apple</Select.Item>
              </Select.Group>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))

    const group = screen.getByTestId('custom-group')
    expect(group.tagName).toBe('SECTION')
    expect(group.getAttribute('role')).toBe('group')
    expect(group.style.paddingLeft).toBe('8px')
  })

  it('hides the group when filtering leaves no visible items inside it', () => {
    render(() => (
      <Select.FilterProvider>
        <Select.Root defaultOpen>
          <Select.Trigger>
            <Select.Value placeholder="Pick" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Input aria-label="Filter" />
                <Select.Group data-testid="fruits-group">
                  <Select.GroupLabel>Fruits</Select.GroupLabel>
                  <Select.Item value="apple">Apple</Select.Item>
                </Select.Group>
                <Select.Group data-testid="veggies-group">
                  <Select.GroupLabel>Veggies</Select.GroupLabel>
                  <Select.Item value="carrot">Carrot</Select.Item>
                </Select.Group>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      </Select.FilterProvider>
    ))

    const input = screen.getByLabelText('Filter')
    fireEvent.input(input, { target: { value: 'car' } })

    expect(screen.getByTestId('fruits-group').hidden).toBe(true)
    expect(screen.getByTestId('veggies-group').hidden).toBe(false)
  })
})

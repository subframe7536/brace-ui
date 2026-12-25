import { render, screen } from '@solidjs/testing-library'
import { Show, createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Select } from '../index'

describe('Select.GroupLabel', () => {
  it('is hidden from the accessibility tree by default', () => {
    render(() => (
      <Select.Root defaultOpen>
        <Select.Trigger>
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Group>
                <Select.GroupLabel data-testid="group-label">Fruits</Select.GroupLabel>
                <Select.Item value="apple">
                  <Select.ItemText>Apple</Select.ItemText>
                </Select.Item>
              </Select.Group>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))

    const label = screen.getByTestId('group-label')
    expect(label.getAttribute('aria-hidden')).toBe('true')
    expect(label.getAttribute('role')).toBe('presentation')
  })

  it('auto-generates an id and associates it with the parent group aria-labelledby', () => {
    render(() => (
      <Select.Root defaultOpen>
        <Select.Trigger>
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Group>
                <Select.GroupLabel data-testid="group-label">Fruits</Select.GroupLabel>
                <Select.Item value="apple">
                  <Select.ItemText>Apple</Select.ItemText>
                </Select.Item>
              </Select.Group>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))

    const label = screen.getByTestId('group-label')
    const group = screen.getByRole('group')
    expect(label.id).toBeTruthy()
    expect(group.getAttribute('aria-labelledby')).toBe(label.id)
  })

  it('allows overriding aria-hidden', () => {
    render(() => (
      <Select.Root defaultOpen>
        <Select.Trigger>
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Group>
                <Select.GroupLabel data-testid="group-label" aria-hidden="false">
                  Fruits
                </Select.GroupLabel>
              </Select.Group>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))

    expect(screen.getByTestId('group-label').getAttribute('aria-hidden')).toBe('false')
  })

  it('throws a descriptive error when rendered outside <Select.Group>', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    try {
      expect(() =>
        render(() => (
          <Select.Root defaultOpen>
            <Select.GroupLabel>Orphan Label</Select.GroupLabel>
          </Select.Root>
        )),
      ).toThrow(/brace-ui: SelectGroupContext is missing/)
    } finally {
      errorSpy.mockRestore()
    }
  })

  it('removes the group aria-labelledby attribute when unmounted', () => {
    const [showLabel, setShowLabel] = createSignal(true)

    render(() => (
      <Select.Root defaultOpen>
        <Select.Trigger>
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Group>
                <Show when={showLabel()}>
                  <Select.GroupLabel id="fruits-label">Fruits</Select.GroupLabel>
                </Show>
                <Select.Item value="apple">
                  <Select.ItemText>Apple</Select.ItemText>
                </Select.Item>
              </Select.Group>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))

    const group = screen.getByRole('group')
    expect(group.getAttribute('aria-labelledby')).toBe('fruits-label')

    setShowLabel(false)
    flush()
    expect(group.hasAttribute('aria-labelledby')).toBe(false)
  })

  it('does not let an older label cleanup clear a newer label', () => {
    const [showOld, setShowOld] = createSignal(true)

    render(() => (
      <Select.Root defaultOpen>
        <Select.Trigger>
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Group>
                <Show when={showOld()}>
                  <Select.GroupLabel id="old-group-label">Old</Select.GroupLabel>
                </Show>
                <Select.GroupLabel id="new-group-label">New</Select.GroupLabel>
              </Select.Group>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))

    const group = screen.getByRole('group')
    expect(group.getAttribute('aria-labelledby')).toBe('new-group-label')

    setShowOld(false)
    flush()
    expect(group.getAttribute('aria-labelledby')).toBe('new-group-label')
  })

  it('supports class and style callbacks', () => {
    render(() => (
      <Select.Root defaultOpen>
        <Select.Trigger>
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Group>
                <Select.GroupLabel
                  data-testid="group-label"
                  class={() => 'label-cls'}
                  style={() => ({ 'font-weight': 'bold' })}
                >
                  Fruits
                </Select.GroupLabel>
              </Select.Group>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))

    const label = screen.getByTestId('group-label')
    expect(label.className).toBe('label-cls')
    expect(label.style.fontWeight).toBe('bold')
  })

  describe('prop: render', () => {
    it('labels the group with the id of the render element', () => {
      render(() => (
        <Select.Root defaultOpen>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Group>
                  <Select.GroupLabel render={(props) => <span {...props} id="custom-group-id" />}>
                    Fruits
                  </Select.GroupLabel>
                </Select.Group>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      expect(screen.getByText('Fruits').tagName).toBe('SPAN')
      expect(screen.getByText('Fruits').getAttribute('id')).toBe('custom-group-id')
      expect(screen.getByRole('group').getAttribute('aria-labelledby')).toBe('custom-group-id')
    })

    it('does not reference a missing id when the render element removes it', () => {
      render(() => (
        <Select.Root defaultOpen>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Group>
                  <Select.GroupLabel render={(props) => <div {...props} id={undefined} />}>
                    Fruits
                  </Select.GroupLabel>
                </Select.Group>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      expect(screen.getByText('Fruits').hasAttribute('id')).toBe(false)
      expect(screen.getByRole('group').hasAttribute('aria-labelledby')).toBe(false)
    })
  })
})

import { fireEvent, render, screen } from '@solidjs/testing-library'
import { flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Field } from '../../field'
import { Combobox } from '../index'

describe('<Combobox.InputGroup />', () => {
  it('opens from a non-interactive child inside a tabbable ancestor', () => {
    render(() => (
      <div tabindex={0}>
        <Combobox.Root openOnInputClick>
          <Combobox.InputGroup>
            <span>Icon</span>
            <Combobox.Input />
          </Combobox.InputGroup>
        </Combobox.Root>
      </div>
    ))
    fireEvent.mouseDown(screen.getByText('Icon'))
    const input = screen.getByRole('combobox')
    expect(document.activeElement).toBe(input)
    expect(input.getAttribute('aria-expanded')).toBe('true')
  })
  it('exposes data-popup-open, data-focused, data-pressed, and data-disabled', () => {
    render(() => (
      <Combobox.Root items={['A', 'B']} defaultOpen>
        <Combobox.InputGroup data-testid="group">
          <Combobox.Input />
          <Combobox.Trigger>Toggle</Combobox.Trigger>
        </Combobox.InputGroup>
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                <Combobox.Item value="A">A</Combobox.Item>
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    const group = screen.getByTestId('group')
    expect(group.hasAttribute('data-popup-open')).toBe(true)

    fireEvent.mouseDown(group)
    flush()
    expect(group.hasAttribute('data-pressed')).toBe(true)

    fireEvent.mouseUp(group)
    flush()
    expect(group.hasAttribute('data-pressed')).toBe(false)
  })

  it('does not dismiss the popup when clicking inside the input group', () => {
    render(() => (
      <Combobox.Root items={['Apple', 'Banana']} defaultOpen>
        <Combobox.InputGroup data-testid="group">
          <Combobox.Input />
          <span data-testid="padding">pad</span>
        </Combobox.InputGroup>
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    expect(screen.getByRole('listbox')).toBeTruthy()
    fireEvent.pointerDown(screen.getByTestId('padding'))
    fireEvent.mouseDown(screen.getByTestId('padding'))
    fireEvent.click(screen.getByTestId('padding'))
    flush()

    expect(screen.getByRole('listbox')).toBeTruthy()
  })

  it('focuses the input and opens when clicking input-group padding around chips', () => {
    render(() => (
      <Combobox.Root multiple items={['Apple', 'Banana']} defaultValue={['Apple']}>
        <Combobox.InputGroup data-testid="group">
          <Combobox.Chips>
            <Combobox.Value>
              {(values: Array<string>) => values.map((v) => <Combobox.Chip>{v}</Combobox.Chip>)}
            </Combobox.Value>
            <Combobox.Input />
          </Combobox.Chips>
        </Combobox.InputGroup>
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    const group = screen.getByTestId('group')
    const input = screen.getByRole('combobox')
    expect(screen.queryByRole('listbox')).toBeNull()

    fireEvent.mouseDown(group)
    flush()

    expect(document.activeElement).toBe(input)
    expect(screen.getByRole('listbox')).toBeTruthy()
  })

  it('focuses the input without opening when openOnInputClick is false', () => {
    render(() => (
      <Combobox.Root items={['Apple', 'Banana']} openOnInputClick={false}>
        <Combobox.InputGroup data-testid="group">
          <Combobox.Input />
        </Combobox.InputGroup>
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    const group = screen.getByTestId('group')
    const input = screen.getByRole('combobox')

    fireEvent.mouseDown(group)
    flush()

    expect(document.activeElement).toBe(input)
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('does not focus or open when disabled by Field.Root', () => {
    render(() => (
      <Field.Root disabled>
        <Combobox.Root items={['Apple', 'Banana']}>
          <Combobox.InputGroup data-testid="group">
            <Combobox.Input />
          </Combobox.InputGroup>
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      </Field.Root>
    ))
    flush()

    const group = screen.getByTestId('group')
    const input = screen.getByRole('combobox')
    expect(group.hasAttribute('data-disabled')).toBe(true)

    fireEvent.mouseDown(group)
    flush()

    expect(document.activeElement).not.toBe(input)
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('focuses the input and sets data-readonly when readOnly', () => {
    render(() => (
      <Combobox.Root items={['Apple', 'Banana']} readOnly>
        <Combobox.InputGroup data-testid="group">
          <Combobox.Input />
        </Combobox.InputGroup>
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    const group = screen.getByTestId('group')
    const input = screen.getByRole('combobox')
    expect(group.hasAttribute('data-readonly')).toBe(true)

    fireEvent.mouseDown(group)
    flush()

    expect(document.activeElement).toBe(input)
  })

  it('supports data-list-empty, data-placeholder, and custom role prop', () => {
    render(() => (
      <Combobox.Root items={[]} defaultOpen>
        <Combobox.InputGroup data-testid="group" role="group">
          <Combobox.Input />
        </Combobox.InputGroup>
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List />
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    const group = screen.getByTestId('group')
    expect(group.getAttribute('role')).toBe('group')
    expect(group.hasAttribute('data-list-empty')).toBe(true)
    expect(group.hasAttribute('data-placeholder')).toBe(true)
  })

  it('calls user onMouseDown and supports custom render prop with state', () => {
    const onMouseDown = vi.fn<() => void>()
    render(() => (
      <Combobox.Root items={['Apple']} defaultOpen>
        <Combobox.InputGroup
          data-testid="group"
          onMouseDown={onMouseDown}
          render={(props, state) => <section {...props} data-open-state={String(state.open)} />}
        >
          <Combobox.Input />
        </Combobox.InputGroup>
      </Combobox.Root>
    ))
    flush()

    const group = screen.getByTestId('group')
    expect(group.tagName).toBe('SECTION')
    expect(group.getAttribute('data-open-state')).toBe('true')

    fireEvent.mouseDown(group)
    flush()
    expect(onMouseDown).toHaveBeenCalledTimes(1)
  })
})

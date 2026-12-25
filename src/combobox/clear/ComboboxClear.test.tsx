import { fireEvent, render, screen } from '@solidjs/testing-library'
import { flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Autocomplete } from '../../autocomplete'
import { Combobox } from '../index'

describe('<Combobox.Clear />', () => {
  it('renders in single mode when a value is selected', () => {
    render(() => (
      <Combobox.Root items={['Apple', 'Banana']} defaultValue="Apple">
        <Combobox.Input />
        <Combobox.Clear data-testid="clear">Clear</Combobox.Clear>
      </Combobox.Root>
    ))
    flush()

    const clear = screen.getByTestId('clear')
    expect(clear).toBeTruthy()
    expect(clear.hasAttribute('data-visible')).toBe(true)
  })

  it('does not render without a value by default', () => {
    render(() => (
      <Combobox.Root items={['Apple', 'Banana']}>
        <Combobox.Input />
        <Combobox.Clear data-testid="clear">Clear</Combobox.Clear>
      </Combobox.Root>
    ))
    flush()

    expect(screen.queryByTestId('clear')).toBeNull()
  })

  it('renders when keepMounted is true even without a value and sets aria-hidden', () => {
    render(() => (
      <Combobox.Root items={['Apple', 'Banana']}>
        <Combobox.Input />
        <Combobox.Clear keepMounted data-testid="clear">
          Clear
        </Combobox.Clear>
      </Combobox.Root>
    ))
    flush()

    const clear = screen.getByTestId('clear')
    expect(clear.getAttribute('aria-hidden')).toBe('true')
    expect(clear.hasAttribute('data-visible')).toBe(false)
  })

  it('renders and clears the typed value in no-selection (Autocomplete) mode', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <Autocomplete.Root
        items={['Apple', 'Banana']}
        defaultValue="App"
        onValueChange={onValueChange}
      >
        <Autocomplete.Input />
        <Autocomplete.Clear data-testid="clear">Clear</Autocomplete.Clear>
      </Autocomplete.Root>
    ))
    flush()

    const input = screen.getByRole<HTMLInputElement>('combobox')
    expect(input.value).toBe('App')

    fireEvent.click(screen.getByTestId('clear'))
    flush()

    expect(input.value).toBe('')
    expect(onValueChange).toHaveBeenCalledWith(
      '',
      expect.objectContaining({ reason: 'clear-press' }),
    )
  })

  it('renders and clears chips in multiple mode', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <Combobox.Root
        multiple
        items={['Apple', 'Banana']}
        defaultValue={['Apple', 'Banana']}
        onValueChange={onValueChange}
      >
        <Combobox.Chips>
          <Combobox.Value>
            {(values: Array<string>) =>
              values.map((v) => <Combobox.Chip data-testid={`chip-${v}`}>{v}</Combobox.Chip>)
            }
          </Combobox.Value>
          <Combobox.Input />
        </Combobox.Chips>
        <Combobox.Clear data-testid="clear">Clear</Combobox.Clear>
      </Combobox.Root>
    ))
    flush()

    expect(screen.getByTestId('chip-Apple')).toBeTruthy()
    expect(screen.getByTestId('chip-Banana')).toBeTruthy()

    fireEvent.click(screen.getByTestId('clear'))
    flush()

    expect(onValueChange).toHaveBeenCalledWith(
      [],
      expect.objectContaining({ reason: 'clear-press' }),
    )
    expect(screen.queryByTestId('chip-Apple')).toBeNull()
    expect(screen.queryByTestId('clear')).toBeNull()
  })

  it('click clears selected value, clears input, and focuses input', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <Combobox.Root items={['Apple', 'Banana']} defaultValue="Apple" onValueChange={onValueChange}>
        <Combobox.Input />
        <Combobox.Clear data-testid="clear">Clear</Combobox.Clear>
      </Combobox.Root>
    ))
    flush()

    const input = screen.getByRole<HTMLInputElement>('combobox')
    expect(input.value).toBe('Apple')

    fireEvent.click(screen.getByTestId('clear'))
    flush()

    expect(onValueChange).toHaveBeenCalledWith(
      null,
      expect.objectContaining({ reason: 'clear-press' }),
    )
    expect(input.value).toBe('')
    expect(document.activeElement).toBe(input)
    expect(screen.queryByTestId('clear')).toBeNull()
  })

  it('clears after pointer interaction marks keyboard navigation inactive', () => {
    render(() => (
      <Combobox.Root items={['Apple', 'Banana']} defaultOpen defaultValue="Apple">
        <Combobox.Input />
        <Combobox.Clear data-testid="clear">Clear</Combobox.Clear>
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

    fireEvent.mouseMove(screen.getByRole('option', { name: 'Banana' }))
    fireEvent.click(screen.getByTestId('clear'))
    flush()

    const input = screen.getByRole<HTMLInputElement>('combobox')
    expect(input.value).toBe('')
  })

  it('does not dismiss the popup on click', () => {
    render(() => (
      <Combobox.Root items={['Apple', 'Banana']} defaultOpen defaultValue="Apple">
        <Combobox.Input />
        <Combobox.Clear data-testid="clear">Clear</Combobox.Clear>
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
    fireEvent.pointerDown(screen.getByTestId('clear'))
    fireEvent.mouseDown(screen.getByTestId('clear'))
    fireEvent.click(screen.getByTestId('clear'))
    flush()

    expect(screen.getByRole('listbox')).toBeTruthy()
  })

  it('does not dismiss a popup input when the clear button is rendered outside it', () => {
    render(() => (
      <Combobox.Root items={['Apple', 'Banana']} defaultOpen defaultValue="Apple">
        <Combobox.Trigger>Open</Combobox.Trigger>
        <Combobox.Clear data-testid="clear">Clear</Combobox.Clear>
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.Input data-testid="popup-input" />
              <Combobox.List>
                {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    fireEvent.pointerDown(screen.getByTestId('clear'))
    fireEvent.click(screen.getByTestId('clear'))
    flush()

    expect(document.querySelector('[role="listbox"]')).toBeTruthy()
    expect(document.activeElement).toBe(screen.getByTestId('popup-input'))
  })

  it('is disabled when root disabled and does nothing on click', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <Combobox.Root
        items={['Apple', 'Banana']}
        defaultValue="Apple"
        disabled
        onValueChange={onValueChange}
      >
        <Combobox.Input />
        <Combobox.Clear data-testid="clear">Clear</Combobox.Clear>
      </Combobox.Root>
    ))
    flush()

    const clear = screen.getByTestId<HTMLButtonElement>('clear')
    expect(clear.disabled).toBe(true)
    expect(clear.hasAttribute('data-disabled')).toBe(true)

    fireEvent.click(clear)
    flush()
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('is disabled when local disabled prop is true and does nothing on click', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <Combobox.Root items={['Apple', 'Banana']} defaultValue="Apple" onValueChange={onValueChange}>
        <Combobox.Input />
        <Combobox.Clear disabled data-testid="clear">
          Clear
        </Combobox.Clear>
      </Combobox.Root>
    ))
    flush()

    const clear = screen.getByTestId<HTMLButtonElement>('clear')
    expect(clear.disabled).toBe(true)
    expect(clear.hasAttribute('data-disabled')).toBe(true)

    fireEvent.click(clear)
    flush()
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('does nothing on click when root is readOnly', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <Combobox.Root
        items={['Apple', 'Banana']}
        defaultValue="Apple"
        readOnly
        onValueChange={onValueChange}
      >
        <Combobox.Input />
        <Combobox.Clear data-testid="clear">Clear</Combobox.Clear>
      </Combobox.Root>
    ))
    flush()

    const clear = screen.getByTestId<HTMLButtonElement>('clear')
    fireEvent.click(clear)
    flush()
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('exposes data-popup-open and supports custom render prop with state', () => {
    render(() => (
      <Combobox.Root items={['Apple']} defaultOpen defaultValue="Apple">
        <Combobox.Input />
        <Combobox.Clear
          data-testid="clear"
          render={(props, state) => (
            <span
              {...props}
              data-open-state={String(state.open)}
              data-vis-state={String(state.visible)}
            />
          )}
        >
          Clear
        </Combobox.Clear>
      </Combobox.Root>
    ))
    flush()

    const clear = screen.getByTestId('clear')
    expect(clear.tagName).toBe('SPAN')
    expect(clear.hasAttribute('data-popup-open')).toBe(true)
    expect(clear.getAttribute('data-open-state')).toBe('true')
    expect(clear.getAttribute('data-vis-state')).toBe('true')
    expect(clear.getAttribute('tabindex')).toBe('-1')
  })
})

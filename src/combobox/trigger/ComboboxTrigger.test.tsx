import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush, Show } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Field } from '../../field'
import { Combobox } from '../index'

const FRUITS = ['Apple', 'Banana', 'Cherry']

function renderWithExternalInput(
  rootProps: Partial<Combobox.Root.Props<string, any>> = {},
  triggerProps: Combobox.Trigger.Props = {},
) {
  return render(() => (
    <Combobox.Root items={FRUITS} {...rootProps}>
      <Combobox.Input />
      <Combobox.Trigger data-testid="trigger" {...triggerProps}>
        Toggle
      </Combobox.Trigger>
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
}

function renderWithPopupInput(
  rootProps: Partial<Combobox.Root.Props<string, any>> = {},
  triggerProps: Combobox.Trigger.Props = {},
) {
  return render(() => (
    <Combobox.Root items={FRUITS} {...rootProps}>
      <Combobox.Trigger data-testid="trigger" {...triggerProps}>
        <Combobox.Value placeholder="Select fruit" />
      </Combobox.Trigger>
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
}

describe('<Combobox.Trigger />', () => {
  it('sets tabindex to -1 when input is rendered outside popup', () => {
    renderWithExternalInput()
    flush()
    expect(screen.getByTestId('trigger').getAttribute('tabindex')).toBe('-1')
  })

  it('sets tabindex to 0 when input is inside popup or absent', () => {
    renderWithPopupInput()
    flush()
    expect(screen.getByTestId('trigger').getAttribute('tabindex')).toBe('0')
  })

  it('defaults button type to "button"', () => {
    renderWithExternalInput()
    flush()
    expect((screen.getByTestId('trigger') as HTMLButtonElement).type).toBe('button')
  })

  it('allows overriding button type prop', () => {
    renderWithExternalInput({}, { type: 'submit' })
    flush()
    expect((screen.getByTestId('trigger') as HTMLButtonElement).type).toBe('submit')
  })

  describe('prop: disabled', () => {
    it('renders disabled and data-disabled attributes when local disabled is true', () => {
      renderWithExternalInput({}, { disabled: true })
      flush()

      const trigger = screen.getByTestId('trigger') as HTMLButtonElement
      expect(trigger.disabled).toBe(true)
      expect(trigger.hasAttribute('data-disabled')).toBe(true)
    })

    it('renders aria-disabled when non-native trigger is disabled', () => {
      renderWithExternalInput(
        {},
        { disabled: true, render: (p) => <div {...p} />, nativeButton: false },
      )
      flush()

      const trigger = screen.getByTestId('trigger')
      expect(trigger.getAttribute('aria-disabled')).toBe('true')
      expect(trigger.getAttribute('role')).toBe('button')
      expect(trigger.hasAttribute('data-disabled')).toBe(true)
    })

    it('inherits disabled state from Combobox.Root', () => {
      renderWithExternalInput({ disabled: true })
      flush()

      const trigger = screen.getByTestId('trigger') as HTMLButtonElement
      expect(trigger.disabled).toBe(true)
      expect(trigger.hasAttribute('data-disabled')).toBe(true)
    })

    it('inherits disabled state from Field.Root', () => {
      render(() => (
        <Field.Root disabled>
          <Combobox.Root items={FRUITS}>
            <Combobox.Input />
            <Combobox.Trigger data-testid="trigger">Toggle</Combobox.Trigger>
          </Combobox.Root>
        </Field.Root>
      ))
      flush()

      const trigger = screen.getByTestId('trigger') as HTMLButtonElement
      expect(trigger.disabled).toBe(true)
      expect(trigger.hasAttribute('data-disabled')).toBe(true)
    })

    it('does not open popup on click when disabled', () => {
      renderWithExternalInput({ disabled: true })
      flush()

      fireEvent.click(screen.getByTestId('trigger'))
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('does not open popup on ArrowDown or ArrowUp when disabled', () => {
      renderWithPopupInput({ disabled: true })
      flush()

      const trigger = screen.getByTestId('trigger')
      fireEvent.keyDown(trigger, { key: 'ArrowDown' })
      fireEvent.keyDown(trigger, { key: 'ArrowUp' })
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('ignores keydown events on a disabled non-native trigger', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      renderWithPopupInput(
        { onOpenChange },
        { disabled: true, render: (p) => <div {...p} />, nativeButton: false },
      )
      flush()

      const trigger = screen.getByTestId('trigger')
      fireEvent.keyDown(trigger, { key: 'Enter' })
      fireEvent.keyDown(trigger, { key: ' ' })
      fireEvent.keyDown(trigger, { key: 'ArrowDown' })
      flush()

      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('prioritizes local disabled when root is enabled', () => {
      renderWithExternalInput({ disabled: false }, { disabled: true })
      flush()

      const trigger = screen.getByTestId('trigger') as HTMLButtonElement
      expect(trigger.disabled).toBe(true)
      fireEvent.click(trigger)
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })
  })

  describe('prop: readOnly', () => {
    it('applies data-readonly and aria-readonly only when root is readOnly', () => {
      const [readOnly, setReadOnly] = createSignal(false)
      render(() => (
        <Combobox.Root items={FRUITS} readOnly={readOnly()}>
          <Combobox.Input />
          <Combobox.Trigger data-testid="trigger">Toggle</Combobox.Trigger>
        </Combobox.Root>
      ))
      flush()

      const trigger = screen.getByTestId('trigger')
      expect(trigger.hasAttribute('data-readonly')).toBe(false)
      expect(trigger.hasAttribute('aria-readonly')).toBe(false)

      setReadOnly(true)
      flush()
      expect(trigger.hasAttribute('data-readonly')).toBe(true)
      expect(trigger.getAttribute('aria-readonly')).toBe('true')
    })

    it('does not open popup on click when root is readOnly', () => {
      renderWithExternalInput({ readOnly: true })
      flush()

      fireEvent.click(screen.getByTestId('trigger'))
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('does not open popup on ArrowDown when root is readOnly', () => {
      renderWithPopupInput({ readOnly: true })
      flush()

      fireEvent.keyDown(screen.getByTestId('trigger'), { key: 'ArrowDown' })
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('allows toggling when readOnly is false', () => {
      renderWithExternalInput({ readOnly: false })
      flush()

      fireEvent.click(screen.getByTestId('trigger'))
      flush()
      expect(screen.getByRole('listbox')).toBeTruthy()
    })
  })

  describe('interaction behavior', () => {
    it('toggles popup open and closed on click when enabled', () => {
      renderWithExternalInput()
      flush()

      const trigger = screen.getByTestId('trigger')
      expect(screen.queryByRole('listbox')).toBeNull()

      fireEvent.click(trigger)
      flush()
      expect(screen.getByRole('listbox')).toBeTruthy()

      fireEvent.click(trigger)
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('focuses external input when opening popup via trigger click', () => {
      renderWithExternalInput()
      flush()

      fireEvent.click(screen.getByTestId('trigger'))
      flush()
      expect(document.activeElement).toBe(screen.getByRole('combobox'))
    })

    it('prevents default on mousedown when input is outside popup', () => {
      renderWithExternalInput()
      flush()

      const trigger = screen.getByTestId('trigger')
      const ev = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
      trigger.dispatchEvent(ev)
      expect(ev.defaultPrevented).toBe(true)
    })

    it('calls onOpenChange with reason trigger-press on click', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      renderWithExternalInput({ onOpenChange })
      flush()

      const trigger = screen.getByTestId('trigger')
      fireEvent.click(trigger)
      flush()

      expect(onOpenChange).toHaveBeenCalledWith(
        true,
        expect.objectContaining({ reason: 'trigger-press', trigger }),
      )
    })

    it('opens popup on ArrowDown with reason list-navigation', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      renderWithPopupInput({ onOpenChange })
      flush()

      const trigger = screen.getByTestId('trigger')
      fireEvent.keyDown(trigger, { key: 'ArrowDown' })
      flush()

      expect(onOpenChange).toHaveBeenCalledWith(
        true,
        expect.objectContaining({ reason: 'list-navigation' }),
      )
      expect(screen.getByRole('listbox', { hidden: true })).toBeTruthy()
    })

    it('opens popup on ArrowUp with reason list-navigation', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      renderWithPopupInput({ onOpenChange })
      flush()

      const trigger = screen.getByTestId('trigger')
      fireEvent.keyDown(trigger, { key: 'ArrowUp' })
      flush()

      expect(onOpenChange).toHaveBeenCalledWith(
        true,
        expect.objectContaining({ reason: 'list-navigation' }),
      )
      expect(screen.getByRole('listbox', { hidden: true })).toBeTruthy()
    })

    it('closes a popup opened with an arrow key on subsequent trigger click', () => {
      renderWithExternalInput()
      flush()

      const trigger = screen.getByTestId('trigger')
      fireEvent.keyDown(trigger, { key: 'ArrowDown' })
      flush()
      expect(screen.getByRole('listbox')).toBeTruthy()

      fireEvent.click(trigger)
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('focuses popup input when opening popup-input combobox via trigger', () => {
      renderWithPopupInput()
      flush()

      fireEvent.click(screen.getByTestId('trigger'))
      flush()

      expect(document.activeElement).toBe(screen.getByTestId('popup-input'))
    })

    it('respects user onClick preventBaseUIHandler to block opening', () => {
      renderWithExternalInput(
        {},
        {
          onClick: (e) => {
            e.preventBaseUIHandler()
          },
        },
      )
      flush()

      fireEvent.click(screen.getByTestId('trigger'))
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('respects user onKeyDown preventBaseUIHandler to block ArrowDown open', () => {
      renderWithPopupInput(
        {},
        {
          onKeyDown: (e) => {
            e.preventBaseUIHandler()
          },
        },
      )
      flush()

      fireEvent.keyDown(screen.getByTestId('trigger'), { key: 'ArrowDown' })
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('activates non-native trigger with Enter and Space', () => {
      renderWithExternalInput({}, { render: (p) => <div {...p} />, nativeButton: false })
      flush()

      const trigger = screen.getByTestId('trigger')
      fireEvent.keyDown(trigger, { key: 'Enter' })
      flush()
      expect(screen.getByRole('listbox')).toBeTruthy()

      fireEvent.keyDown(trigger, { key: ' ' })
      fireEvent.keyUp(trigger, { key: ' ' })
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('cancels open when onOpenChange calls details.cancel()', () => {
      renderWithExternalInput({
        onOpenChange: (_, details) => {
          details.cancel()
        },
      })
      flush()

      fireEvent.click(screen.getByTestId('trigger'))
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })
  })

  describe('aria attributes', () => {
    it('sets aria-expanded="false" when closed and "true" when open', () => {
      renderWithExternalInput()
      flush()

      const trigger = screen.getByTestId('trigger')
      expect(trigger.getAttribute('aria-expanded')).toBe('false')

      fireEvent.click(trigger)
      flush()
      expect(trigger.getAttribute('aria-expanded')).toBe('true')
    })

    it('references Field.Label in aria-labelledby', () => {
      render(() => (
        <Field.Root>
          <Field.Label data-testid="label">Fruit</Field.Label>
          <Combobox.Root items={FRUITS}>
            <Combobox.Input />
            <Combobox.Trigger data-testid="trigger">Toggle</Combobox.Trigger>
          </Combobox.Root>
        </Field.Root>
      ))
      flush()

      expect(screen.getByTestId('trigger').getAttribute('aria-labelledby')).toBe(
        screen.getByTestId('label').id,
      )
    })

    it('sets aria-haspopup="listbox" by default', () => {
      renderWithExternalInput()
      flush()
      expect(screen.getByTestId('trigger').getAttribute('aria-haspopup')).toBe('listbox')
    })

    it('sets aria-haspopup="grid" when grid is true', () => {
      render(() => (
        <Combobox.Root items={FRUITS} grid>
          <Combobox.Input />
          <Combobox.Trigger data-testid="trigger">Toggle</Combobox.Trigger>
        </Combobox.Root>
      ))
      flush()
      expect(screen.getByTestId('trigger').getAttribute('aria-haspopup')).toBe('grid')
    })

    it('sets aria-haspopup="dialog" when input is inside popup and open', () => {
      renderWithPopupInput({ defaultOpen: true })
      flush()
      expect(screen.getByTestId('trigger').getAttribute('aria-haspopup')).toBe('dialog')
    })

    it('sets aria-controls to list id when open with external input', () => {
      renderWithExternalInput()
      flush()

      const trigger = screen.getByTestId('trigger')
      expect(trigger.hasAttribute('aria-controls')).toBe(false)

      fireEvent.click(trigger)
      flush()
      expect(trigger.getAttribute('aria-controls')).toBe(screen.getByRole('listbox').id)
    })

    it('sets aria-controls to popup id when open with input inside popup', () => {
      renderWithPopupInput({ defaultOpen: true })
      flush()

      const trigger = screen.getByTestId('trigger')
      expect(trigger.getAttribute('aria-controls')).toBeTruthy()
      expect(trigger.getAttribute('aria-controls')).toContain('popup')
    })

    it('sets aria-labelledby when Combobox.Label is present', () => {
      render(() => (
        <Combobox.Root items={FRUITS}>
          <Combobox.Label id="my-lbl">Fruit</Combobox.Label>
          <Combobox.Trigger data-testid="trigger">Toggle</Combobox.Trigger>
        </Combobox.Root>
      ))
      flush()
      expect(screen.getByTestId('trigger').getAttribute('aria-labelledby')).toBe('my-lbl')
    })

    it('omits aria-controls when closed', () => {
      renderWithPopupInput()
      flush()
      expect(screen.getByTestId('trigger').hasAttribute('aria-controls')).toBe(false)
    })
  })

  describe('data state attributes', () => {
    it('sets data-popup-open and data-popup-side when open', () => {
      renderWithExternalInput()
      flush()

      const trigger = screen.getByTestId('trigger')
      expect(trigger.hasAttribute('data-popup-open')).toBe(false)

      fireEvent.click(trigger)
      flush()
      expect(trigger.hasAttribute('data-popup-open')).toBe(true)
      expect(trigger.getAttribute('data-popup-side')).toBe('bottom')
    })

    it('sets data-pressed on mousedown and clears on mouseup and blur', () => {
      renderWithExternalInput()
      flush()

      const trigger = screen.getByTestId('trigger')
      fireEvent.mouseDown(trigger)
      flush()
      expect(trigger.hasAttribute('data-pressed')).toBe(true)

      fireEvent.mouseUp(trigger)
      flush()
      expect(trigger.hasAttribute('data-pressed')).toBe(false)

      fireEvent.mouseDown(trigger)
      flush()
      expect(trigger.hasAttribute('data-pressed')).toBe(true)

      fireEvent.blur(trigger)
      flush()
      expect(trigger.hasAttribute('data-pressed')).toBe(false)
    })

    it('toggles data-list-empty when filtered list is empty', () => {
      renderWithExternalInput({ defaultOpen: true })
      flush()

      const trigger = screen.getByTestId('trigger')
      expect(trigger.hasAttribute('data-list-empty')).toBe(false)

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'zzzz' } })
      flush()
      expect(trigger.hasAttribute('data-list-empty')).toBe(true)
    })

    it('has data-placeholder when no value is selected', () => {
      renderWithExternalInput()
      flush()
      expect(screen.getByTestId('trigger').hasAttribute('data-placeholder')).toBe(true)
    })

    it('does not have data-placeholder when a value is selected', () => {
      renderWithExternalInput({ defaultValue: 'Apple' })
      flush()
      expect(screen.getByTestId('trigger').hasAttribute('data-placeholder')).toBe(false)
    })

    it('has data-placeholder when multiple mode has empty array', () => {
      renderWithExternalInput({ multiple: true, defaultValue: [] })
      flush()
      expect(screen.getByTestId('trigger').hasAttribute('data-placeholder')).toBe(true)
    })

    it('does not have data-placeholder when multiple mode has a default value', () => {
      renderWithExternalInput({ multiple: true, defaultValue: ['Apple'] })
      flush()
      expect(screen.getByTestId('trigger').hasAttribute('data-placeholder')).toBe(false)
    })

    it('sets data-required when root required is true', () => {
      renderWithExternalInput({ required: true })
      flush()
      expect(screen.getByTestId('trigger').hasAttribute('data-required')).toBe(true)
    })

    it('sets data-focused when focused inside Field.Root', () => {
      render(() => (
        <Field.Root>
          <Combobox.Root items={FRUITS}>
            <Combobox.Trigger data-testid="trigger">Toggle</Combobox.Trigger>
          </Combobox.Root>
        </Field.Root>
      ))
      flush()

      const trigger = screen.getByTestId('trigger')
      fireEvent.focus(trigger)
      flush()
      expect(trigger.hasAttribute('data-focused')).toBe(true)

      fireEvent.blur(trigger)
      flush()
      expect(trigger.hasAttribute('data-focused')).toBe(false)
    })

    it('marks the field touched and validates on blur', () => {
      render(() => (
        <Field.Root
          data-testid="field"
          validationMode="onBlur"
          validate={(value) => (value ? null : 'Pick a fruit')}
        >
          <Combobox.Root items={FRUITS}>
            <Combobox.Trigger data-testid="trigger">Toggle</Combobox.Trigger>
          </Combobox.Root>
        </Field.Root>
      ))
      flush()

      const field = screen.getByTestId('field')
      const trigger = screen.getByTestId('trigger')
      fireEvent.focus(trigger)
      expect(field.hasAttribute('data-touched')).toBe(false)

      fireEvent.blur(trigger)
      flush()
      expect(field.hasAttribute('data-touched')).toBe(true)
      expect(field.hasAttribute('data-invalid')).toBe(true)
    })

    it('supports custom render function, class function, and style function', () => {
      renderWithExternalInput(
        { defaultOpen: true },
        {
          class: (s) => (s.open ? 'trig-open' : 'trig-closed'),
          style: (s) => ({ opacity: s.open ? '1' : '0.8' }),
          render: (props, s) => (
            <button {...props} data-state-placeholder={String(s.placeholder)} />
          ),
        },
      )
      flush()

      const trigger = screen.getByTestId('trigger')
      expect(trigger.className).toBe('trig-open')
      expect(trigger.style.opacity).toBe('1')
      expect(trigger.getAttribute('data-state-placeholder')).toBe('true')
    })

    it('renders value via Combobox.Value inside trigger and updates on selection', () => {
      renderWithPopupInput()
      flush()

      const trigger = screen.getByTestId('trigger')
      expect(trigger.textContent).toBe('Select fruit')

      fireEvent.click(trigger)
      flush()
      fireEvent.click(screen.getByText('Cherry'))
      flush()

      expect(trigger.textContent).toBe('Cherry')
      expect(trigger.hasAttribute('data-placeholder')).toBe(false)
    })
  })
})

describe('audit regressions D8 & D11', () => {
  it('d8: keeps actual listbox relationship for Trigger+List without nested input and upgrades to dialog combobox only when nested input mounts', () => {
    render(() => (
      <>
        <Combobox.Root items={['Apple', 'Banana']} required>
          <Combobox.Trigger data-testid="list-only-trigger">
            <Combobox.Value placeholder="Pick list" />
          </Combobox.Trigger>
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup data-testid="list-only-popup">
                <Combobox.List data-testid="list-only-list">
                  {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>

        <Combobox.Root items={['Apple', 'Banana']} required>
          <Combobox.Trigger data-testid="nested-trigger">
            <Combobox.Value placeholder="Pick nested" />
          </Combobox.Trigger>
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup data-testid="nested-popup">
                <Combobox.Input data-testid="nested-input" />
                <Combobox.List>
                  {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>

        <Combobox.Root items={['Apple', 'Banana']} required>
          <Combobox.Input data-testid="ext-input" />
          <Combobox.Trigger data-testid="ext-trigger">Toggle</Combobox.Trigger>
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
      </>
    ))
    flush()

    // Trigger+List without nested input: not falsely identified as combobox controlling dialog
    const listOnlyTrigger = screen.getByTestId('list-only-trigger')
    expect(listOnlyTrigger.getAttribute('role')).toBeNull()
    expect(listOnlyTrigger.getAttribute('aria-haspopup')).toBe('listbox')
    expect(listOnlyTrigger.getAttribute('aria-required')).toBeNull()
    expect(listOnlyTrigger.getAttribute('tabindex')).toBe('0')

    fireEvent.click(listOnlyTrigger)
    flush()
    const listOnlyPopup = screen.getByTestId('list-only-popup')
    const listOnlyList = screen.getByTestId('list-only-list')
    expect(listOnlyPopup.getAttribute('role')).toBeNull()
    expect(listOnlyTrigger.getAttribute('role')).toBeNull()
    expect(listOnlyTrigger.getAttribute('aria-haspopup')).toBe('listbox')
    expect(listOnlyTrigger.getAttribute('aria-controls')).toBe(listOnlyList.id)

    // Nested input combobox: upgrades to combobox controlling dialog popup when nested input mounts
    const nestedTrigger = screen.getByTestId('nested-trigger')
    fireEvent.click(nestedTrigger)
    flush()
    const nestedPopup = screen.getByTestId('nested-popup')
    expect(nestedPopup.getAttribute('role')).toBe('dialog')
    expect(nestedTrigger.getAttribute('role')).toBe('combobox')
    expect(nestedTrigger.getAttribute('aria-haspopup')).toBe('dialog')
    expect(nestedTrigger.getAttribute('aria-controls')).toBe(nestedPopup.id)
    expect(nestedTrigger.getAttribute('aria-required')).toBe('true')

    // Negative control: external-input trigger is a plain button
    const extTrigger = screen.getByTestId('ext-trigger')
    expect(extTrigger.getAttribute('role')).toBeNull()
    expect(extTrigger.getAttribute('aria-haspopup')).toBe('listbox')
    expect(extTrigger.getAttribute('aria-required')).toBeNull()
    expect(extTrigger.getAttribute('tabindex')).toBe('-1')
  })

  it('d8: prevents native mousedown focus-steal on nested Combobox and handles deferred mount and remount of nested input', () => {
    const [showInput, setShowInput] = createSignal(false)
    const [inputKey, setInputKey] = createSignal(0)
    render(() => (
      <Combobox.Root items={['Apple', 'Banana']}>
        <Combobox.Trigger data-testid="deferred-trigger">Pick</Combobox.Trigger>
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup data-testid="deferred-popup">
              <Show when={showInput()}>
                <Show
                  when={inputKey() % 2 === 0}
                  fallback={<Combobox.Input data-testid="remounted-input" />}
                >
                  <Combobox.Input data-testid="initial-input" />
                </Show>
              </Show>
              <Combobox.List>
                {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    const trigger = screen.getByTestId('deferred-trigger')
    // Open while nested input is not yet mounted
    fireEvent.mouseDown(trigger, { button: 0 })
    flush()
    fireEvent.mouseUp(trigger, { button: 0 })
    flush()
    expect(screen.queryByTestId('initial-input')).toBeNull()

    // Deferred nested input mounts while open -> receives focus
    setShowInput(true)
    flush()
    const initialInput = screen.getByTestId('initial-input')
    expect(document.activeElement).toBe(initialInput)

    // Remount nested input while open -> new input receives focus
    setInputKey(1)
    flush()
    const remountedInput = screen.getByTestId('remounted-input')
    expect(document.activeElement).toBe(remountedInput)

    // Close and reopen via primary mousedown with input mounted -> mousedown defaultPrevented keeps focus on nested input
    fireEvent.keyDown(remountedInput, { key: 'Escape' })
    flush()
    const md = new MouseEvent('mousedown', { button: 0, bubbles: true, cancelable: true })
    trigger.dispatchEvent(md)
    flush()
    expect(md.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(screen.getByTestId('remounted-input'))
  })

  it('d8: preserves untouched explicit defaultInputValue across open/close and clears edited query for fresh search on reopen', () => {
    render(() => (
      <Combobox.Root items={['Apple', 'Banana', 'Cherry']} defaultInputValue="Ap">
        <Combobox.Trigger data-testid="default-val-trigger">Pick</Combobox.Trigger>
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.Input data-testid="default-val-input" />
              <Combobox.List>
                {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    const trigger = screen.getByTestId('default-val-trigger')
    // First open: untouched explicit defaultInputValue is preserved
    fireEvent.click(trigger)
    flush()
    let input = screen.getByTestId('default-val-input') as HTMLInputElement
    expect(input.value).toBe('Ap')

    // Close without editing -> reopen still preserves untouched defaultInputValue
    fireEvent.keyDown(input, { key: 'Escape' })
    flush()
    fireEvent.click(trigger)
    flush()
    input = screen.getByTestId('default-val-input') as HTMLInputElement
    expect(input.value).toBe('Ap')

    // User edits query -> close -> reopen starts with fresh empty search
    fireEvent.input(input, { target: { value: 'Ban' } })
    flush()
    expect(input.value).toBe('Ban')
    fireEvent.keyDown(input, { key: 'Escape' })
    flush()
    fireEvent.click(trigger)
    flush()
    input = screen.getByTestId('default-val-input') as HTMLInputElement
    expect(input.value).toBe('')
  })

  it('d8: supports closed trigger typeahead on unmounted items, skips disabled, respects readOnly, and highlights selection on reopen', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    const items = Combobox.createItems(
      [
        { id: 'a', label: 'Apple' },
        { id: 'b1', label: 'Blueberry', disabled: true },
        { id: 'b2', label: 'Banana' },
      ],
      { getValue: (x) => x.id, getLabel: (x) => x.label },
    )
    render(() => (
      <Combobox.Root items={items} onValueChange={onValueChange}>
        <Combobox.Trigger data-testid="ta-trigger">
          <Combobox.Value placeholder="Choose" />
        </Combobox.Trigger>
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.Input data-testid="ta-input" />
              <Combobox.List>
                {(item: { id: string; label: string; disabled?: boolean }) => (
                  <Combobox.Item value={item.id} disabled={item.disabled}>
                    {item.label}
                  </Combobox.Item>
                )}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    const trigger = screen.getByTestId('ta-trigger')
    // Type 'b' while closed -> skips disabled Blueberry, selects Banana
    fireEvent.keyDown(trigger, { key: 'b' })
    flush()
    expect(onValueChange).toHaveBeenCalledWith('b2', expect.objectContaining({ reason: 'none' }))
    expect(trigger.textContent).toBe('Banana')

    // Open popup -> input stays blank and Banana is highlighted
    fireEvent.click(trigger)
    flush()
    expect((screen.getByTestId('ta-input') as HTMLInputElement).value).toBe('')
    expect(screen.getByRole('option', { name: 'Banana' }).hasAttribute('data-highlighted')).toBe(
      true,
    )
  })

  it('d11: opens on primary mousedown, clears data-pressed & cancels on outside release, and commits once on drag-release over item', () => {
    const onOpenChange = vi.fn<(...args: Array<any>) => any>()
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <Combobox.Root
        items={['Apple', 'Banana']}
        onOpenChange={onOpenChange}
        onValueChange={onValueChange}
      >
        <Combobox.Trigger data-testid="drag-trigger">
          <Combobox.Value placeholder="Pick" />
        </Combobox.Trigger>
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup data-testid="drag-popup">
              <Combobox.Input />
              <Combobox.List>
                {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    const trigger = screen.getByTestId('drag-trigger')
    // Press on trigger -> opens immediately on primary mousedown
    fireEvent.mouseDown(trigger, { button: 0 })
    flush()
    expect(trigger.hasAttribute('data-pressed')).toBe(true)
    expect(screen.getByRole('listbox')).toBeTruthy()

    // Release outside -> clears data-pressed and closes with cancel-open
    fireEvent.mouseUp(document.body)
    flush()
    expect(trigger.hasAttribute('data-pressed')).toBe(false)
    expect(onOpenChange).toHaveBeenLastCalledWith(
      false,
      expect.objectContaining({ reason: 'cancel-open' }),
    )
    expect(screen.queryByRole('listbox')).toBeNull()

    // Next programmatic/AT click right after outside release still opens immediately
    trigger.click()
    flush()
    expect(screen.getByRole('listbox')).toBeTruthy()

    // Mousedown on popup padding -> move to Banana -> mouseup on Banana must NOT commit
    const popup = screen.getByTestId('drag-popup')
    const bananaInOpen = screen.getByRole('option', { name: 'Banana' })
    fireEvent.mouseDown(popup, { button: 0 })
    fireEvent.mouseMove(bananaInOpen)
    flush()
    fireEvent.mouseUp(bananaInOpen, { button: 0 })
    flush()
    expect(onValueChange).not.toHaveBeenCalled()

    // Close and test true trigger drag-release over item -> commits once
    fireEvent.keyDown(document.activeElement ?? trigger, { key: 'Escape' })
    flush()
    fireEvent.mouseDown(trigger, { button: 0 })
    flush()
    const banana = screen.getByRole('option', { name: 'Banana' })
    fireEvent.mouseMove(banana)
    flush()
    fireEvent.mouseUp(banana, { button: 0 })
    flush()
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange).toHaveBeenCalledWith(
      'Banana',
      expect.objectContaining({ reason: 'item-press' }),
    )
  })

  it('d11: scopes gesture to owning primary pointer, prevents commit after pointercancel, restores next activation, and cleans up listeners on cancel/unmount', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    const addSpy = vi.spyOn(document, 'addEventListener')
    const removeSpy = vi.spyOn(document, 'removeEventListener')
    const { unmount } = render(() => (
      <Combobox.Root items={['Apple', 'Banana']} onValueChange={onValueChange}>
        <Combobox.Trigger data-testid="cancel-trigger">Pick</Combobox.Trigger>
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

    const trigger = screen.getByTestId('cancel-trigger')
    // Start primary pointer gesture (pointerId: 1)
    trigger.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    fireEvent.mouseDown(trigger, { button: 0 })
    flush()
    expect(screen.getByRole('listbox')).toBeTruthy()

    // Canceled gesture via pointercancel must clear drag state so releasing on item does NOT commit
    const cancelEv = new Event('pointercancel', { bubbles: true })
    document.dispatchEvent(cancelEv)
    flush()
    expect(trigger.hasAttribute('data-pressed')).toBe(false)
    const banana = screen.getByRole('option', { name: 'Banana' })
    fireEvent.mouseMove(banana)
    flush()
    fireEvent.mouseUp(banana, { button: 0 })
    flush()
    expect(onValueChange).not.toHaveBeenCalled()

    // Next programmatic click works immediately (closes since it was open) and reopens cleanly
    trigger.click()
    flush()
    expect(screen.queryByRole('listbox')).toBeNull()
    trigger.click()
    flush()
    expect(screen.getByRole('listbox')).toBeTruthy()

    // Unmount mid-gesture removes document listeners cleanly
    fireEvent.keyDown(trigger, { key: 'Escape' })
    flush()
    fireEvent.mouseDown(trigger, { button: 0 })
    flush()
    const addedMouseUp = addSpy.mock.calls.filter(([type]) => type === 'mouseup').length
    const addedPointerCancel = addSpy.mock.calls.filter(([type]) => type === 'pointercancel').length
    unmount()
    const removedMouseUp = removeSpy.mock.calls.filter(([type]) => type === 'mouseup').length
    const removedPointerCancel = removeSpy.mock.calls.filter(
      ([type]) => type === 'pointercancel',
    ).length
    expect(removedMouseUp).toBeGreaterThanOrEqual(addedMouseUp)
    expect(removedPointerCancel).toBeGreaterThanOrEqual(addedPointerCancel)
    addSpy.mockRestore()
    removeSpy.mockRestore()
  })

  it('d11: real trigger onClick preventBaseUIHandler cannot be bypassed by mousedown opening', () => {
    const onOpenChange = vi.fn<(...args: Array<any>) => any>()
    let prevent = true
    render(() => (
      <Combobox.Root items={['Apple', 'Banana']} onOpenChange={onOpenChange}>
        <Combobox.Trigger
          data-testid="prevent-trigger"
          onClick={(event) => {
            if (prevent) {
              event.preventBaseUIHandler()
            }
          }}
        >
          Pick
        </Combobox.Trigger>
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

    const trigger = screen.getByTestId('prevent-trigger')
    // Full mouse sequence when preventBaseUIHandler() is called -> must NOT open
    fireEvent.mouseDown(trigger, { button: 0 })
    flush()
    expect(screen.queryByRole('listbox')).toBeNull()
    fireEvent.mouseUp(trigger, { button: 0 })
    fireEvent.click(trigger)
    flush()
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(onOpenChange).not.toHaveBeenCalled()

    // Negative control: when preventBaseUIHandler() is NOT called, click opens normally
    prevent = false
    fireEvent.mouseDown(trigger, { button: 0 })
    fireEvent.mouseUp(trigger, { button: 0 })
    fireEvent.click(trigger)
    flush()
    expect(screen.getByRole('listbox')).toBeTruthy()
    expect(onOpenChange).toHaveBeenCalledWith(
      true,
      expect.objectContaining({ reason: 'trigger-press' }),
    )
  })

  it('d11: ignores unrelated touch pointercancel (pointerId 7) during mouse drag (pointerId 1) and clears gesture on window blur', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <Combobox.Root items={['Apple', 'Banana']} onValueChange={onValueChange}>
        <Combobox.Trigger data-testid="ptr-trigger">
          <Combobox.Value placeholder="Pick" />
        </Combobox.Trigger>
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

    const trigger = screen.getByTestId('ptr-trigger')
    // Start mouse gesture with pointerId 1
    const pd1 = new Event('pointerdown', { bubbles: true })
    Object.defineProperty(pd1, 'isPrimary', { value: true })
    Object.defineProperty(pd1, 'pointerId', { value: 1 })
    Object.defineProperty(pd1, 'button', { value: 0 })
    trigger.dispatchEvent(pd1)
    fireEvent.mouseDown(trigger, { button: 0 })
    flush()
    expect(trigger.hasAttribute('data-pressed')).toBe(true)
    expect(screen.getByRole('listbox')).toBeTruthy()

    // Unrelated touch pointercancel with pointerId 7 must NOT abort mouse gesture 1
    const pc7 = new Event('pointercancel', { bubbles: true })
    Object.defineProperty(pc7, 'pointerId', { value: 7 })
    document.dispatchEvent(pc7)
    flush()
    expect(trigger.hasAttribute('data-pressed')).toBe(true)

    const banana = screen.getByRole('option', { name: 'Banana' })
    fireEvent.mouseMove(banana)
    flush()
    fireEvent.mouseUp(banana, { button: 0 })
    flush()
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange).toHaveBeenCalledWith(
      'Banana',
      expect.objectContaining({ reason: 'item-press' }),
    )

    // Window blur clears active gesture so later mouseup over item does NOT commit
    onValueChange.mockClear()
    const pd2 = new Event('pointerdown', { bubbles: true })
    Object.defineProperty(pd2, 'isPrimary', { value: true })
    Object.defineProperty(pd2, 'pointerId', { value: 1 })
    Object.defineProperty(pd2, 'button', { value: 0 })
    trigger.dispatchEvent(pd2)
    fireEvent.mouseDown(trigger, { button: 0 })
    flush()
    expect(trigger.hasAttribute('data-pressed')).toBe(true)

    window.dispatchEvent(new Event('blur'))
    flush()
    expect(trigger.hasAttribute('data-pressed')).toBe(false)

    const apple = screen.getByRole('option', { name: 'Apple' })
    fireEvent.mouseMove(apple)
    flush()
    fireEvent.mouseUp(apple, { button: 0 })
    flush()
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('d11: programmatic detail=0 click does not consume mouse dedupe and trailing physical click is deduped', () => {
    const onOpenChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <Combobox.Root items={['Apple', 'Banana']} onOpenChange={onOpenChange}>
        <Combobox.Trigger data-testid="dedupe-trigger">Pick</Combobox.Trigger>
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

    const trigger = screen.getByTestId('dedupe-trigger')
    // Mousedown opens popup and arms dedupeClickForGesture
    fireEvent.mouseDown(trigger, { button: 0 })
    flush()
    expect(screen.getByRole('listbox')).toBeTruthy()
    expect(onOpenChange).toHaveBeenCalledTimes(1)

    fireEvent.mouseUp(trigger, { button: 0 })
    flush()

    // Programmatic click (detail: 0) executes normally (closes) without consuming physical click dedupe
    trigger.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 0 }))
    flush()
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(onOpenChange).toHaveBeenCalledTimes(2)

    // Trailing physical click (detail: 1) from the same mousedown/mouseup is deduped (does not toggle back open)
    trigger.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }))
    flush()
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(onOpenChange).toHaveBeenCalledTimes(2)
  })

  it('suppresses compatibility mousedown default focus on accepted touch open when Popup receives focus, without blocking touch events or forcing focus for initialFocus=false', () => {
    const onOpenChange = vi.fn<(...args: Array<any>) => any>()
    const initialCalls: Array<string> = []

    const firstRender = render(() => (
      <Combobox.Root items={['Apple', 'Banana']} onOpenChange={onOpenChange}>
        <Combobox.Trigger data-testid="touch-trigger">
          <Combobox.Value placeholder="Pick" />
        </Combobox.Trigger>
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup
              data-testid="touch-popup"
              initialFocus={(interactionType) => {
                initialCalls.push(interactionType)
                return true
              }}
            >
              <Combobox.Input data-testid="touch-nested-input" />
              <Combobox.List>
                {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    const trigger = screen.getByTestId('touch-trigger')
    const pd = new Event('pointerdown', { bubbles: true, cancelable: true })
    Object.defineProperty(pd, 'isPrimary', { value: true })
    Object.defineProperty(pd, 'pointerType', { value: 'touch' })
    Object.defineProperty(pd, 'pointerId', { value: 1 })
    trigger.dispatchEvent(pd)
    expect(pd.defaultPrevented).toBe(false)

    const pu = new Event('pointerup', { bubbles: true, cancelable: true })
    Object.defineProperty(pu, 'isPrimary', { value: true })
    Object.defineProperty(pu, 'pointerType', { value: 'touch' })
    Object.defineProperty(pu, 'pointerId', { value: 1 })
    trigger.dispatchEvent(pu)
    expect(pu.defaultPrevented).toBe(false)

    const md = new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 })
    trigger.dispatchEvent(md)
    flush()

    const popup = screen.getByTestId('touch-popup')
    expect(md.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(popup)
    expect(initialCalls).toEqual(['touch'])
    expect(onOpenChange).toHaveBeenCalledTimes(1)

    const mu = new MouseEvent('mouseup', { bubbles: true, cancelable: true, button: 0 })
    trigger.dispatchEvent(mu)
    const click = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 })
    trigger.dispatchEvent(click)
    flush()
    expect(click.defaultPrevented).toBe(false)
    expect(document.activeElement).toBe(popup)
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    firstRender.unmount()

    // Negative control: initialFocus={false} must NOT preventDefault on touch mousedown or force focus
    const onOpenChangeNoFocus = vi.fn<(...args: Array<any>) => any>()
    const secondRender = render(() => (
      <Combobox.Root items={['Apple', 'Banana']} onOpenChange={onOpenChangeNoFocus}>
        <Combobox.Trigger data-testid="touch-nofocus-trigger">
          <Combobox.Value placeholder="Pick" />
        </Combobox.Trigger>
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup data-testid="touch-nofocus-popup" initialFocus={false}>
              <Combobox.Input data-testid="touch-nofocus-input" />
              <Combobox.List>
                {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    const trigger2 = screen.getByTestId('touch-nofocus-trigger')
    const pd2 = new Event('pointerdown', { bubbles: true, cancelable: true })
    Object.defineProperty(pd2, 'isPrimary', { value: true })
    Object.defineProperty(pd2, 'pointerType', { value: 'touch' })
    Object.defineProperty(pd2, 'pointerId', { value: 2 })
    trigger2.dispatchEvent(pd2)

    const md2 = new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 })
    trigger2.dispatchEvent(md2)
    flush()

    const popup2 = screen.getByTestId('touch-nofocus-popup')
    const input2 = screen.getByTestId('touch-nofocus-input')
    expect(md2.defaultPrevented).toBe(false)
    expect(document.activeElement).not.toBe(popup2)
    expect(document.activeElement).not.toBe(input2)
    expect(onOpenChangeNoFocus).toHaveBeenCalledTimes(1)
    secondRender.unmount()
  })

  it('preserves Popup focus on touch compatibility mousedown with keepMounted custom id and inside closed ShadowRoot', () => {
    const keepMountedRender = render(() => (
      <Combobox.Root items={['Apple', 'Banana']}>
        <Combobox.Trigger data-testid="km-touch-trigger">
          <Combobox.Value placeholder="Pick" />
        </Combobox.Trigger>
        <Combobox.Portal keepMounted>
          <Combobox.Positioner>
            <Combobox.Popup id="custom-km-popup" data-testid="km-touch-popup">
              <Combobox.Input data-testid="km-touch-input" />
              <Combobox.List>
                {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    const trigger = screen.getByTestId('km-touch-trigger')
    const pd = new Event('pointerdown', { bubbles: true, cancelable: true })
    Object.defineProperty(pd, 'isPrimary', { value: true })
    Object.defineProperty(pd, 'pointerType', { value: 'touch' })
    Object.defineProperty(pd, 'pointerId', { value: 3 })
    trigger.dispatchEvent(pd)

    const md = new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 })
    trigger.dispatchEvent(md)
    flush()

    const popup = screen.getByTestId('km-touch-popup')
    expect(md.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(popup)
    expect(trigger.getAttribute('aria-controls')).toBe('custom-km-popup')
    keepMountedRender.unmount()

    // Realm/root-safe check: closed ShadowRoot activeElement
    const host = document.createElement('div')
    document.body.append(host)
    const closedShadow = host.attachShadow({ mode: 'closed' })
    const mount = document.createElement('div')
    closedShadow.append(mount)

    const shadowRender = render(
      () => (
        <Combobox.Root items={['Apple', 'Banana']}>
          <Combobox.Trigger data-testid="sr-touch-trigger">
            <Combobox.Value placeholder="Pick" />
          </Combobox.Trigger>
          <Combobox.Portal container={mount}>
            <Combobox.Positioner>
              <Combobox.Popup data-testid="sr-touch-popup">
                <Combobox.Input data-testid="sr-touch-input" />
                <Combobox.List>
                  {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ),
      { container: mount },
    )
    flush()

    const srTrigger = closedShadow.querySelector<HTMLElement>('[data-testid="sr-touch-trigger"]')!
    const pdSr = new Event('pointerdown', { bubbles: true, cancelable: true, composed: true })
    Object.defineProperty(pdSr, 'isPrimary', { value: true })
    Object.defineProperty(pdSr, 'pointerType', { value: 'touch' })
    Object.defineProperty(pdSr, 'pointerId', { value: 4 })
    srTrigger.dispatchEvent(pdSr)

    const mdSr = new MouseEvent('mousedown', {
      bubbles: true,
      cancelable: true,
      composed: true,
      button: 0,
    })
    srTrigger.dispatchEvent(mdSr)
    flush()

    const srPopup = closedShadow.querySelector<HTMLElement>('[data-testid="sr-touch-popup"]')!
    expect(mdSr.defaultPrevented).toBe(true)
    expect(closedShadow.activeElement).toBe(srPopup)

    shadowRender.unmount()
    host.remove()
  })
})

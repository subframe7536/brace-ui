import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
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
  it('d8: infers popup-input trigger ARIA before first open and restores plain button for external input', () => {
    render(() => (
      <>
        <Combobox.Root items={['Apple', 'Banana']} required>
          <Combobox.Trigger data-testid="nested-trigger">
            <Combobox.Value placeholder="Pick" />
          </Combobox.Trigger>
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.Input />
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

    const nestedTrigger = screen.getByTestId('nested-trigger')
    expect(nestedTrigger.getAttribute('role')).toBe('combobox')
    expect(nestedTrigger.getAttribute('aria-haspopup')).toBe('dialog')
    expect(nestedTrigger.getAttribute('aria-required')).toBe('true')

    // Negative control: external-input trigger is a plain button
    const extTrigger = screen.getByTestId('ext-trigger')
    expect(extTrigger.getAttribute('role')).toBeNull()
    expect(extTrigger.getAttribute('aria-haspopup')).toBe('listbox')
    expect(extTrigger.getAttribute('aria-required')).toBeNull()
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
            <Combobox.Popup>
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

    // Press trigger -> hover Banana -> release on Banana -> commits exactly once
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
})

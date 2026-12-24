import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { DirectionProvider } from '../../direction-provider'
import { Field } from '../../field'
import { Combobox } from '../index'

const FRUITS = ['Apple', 'Banana', 'Cherry']

function renderCombobox(
  rootProps: Partial<Combobox.Root.Props<string, any>> = {},
  inputProps: Combobox.Input.Props = {},
) {
  return render(() => (
    <Combobox.Root items={FRUITS} {...rootProps}>
      <Combobox.Input {...inputProps} />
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

describe('<Combobox.Input />', () => {
  it('does not open the popup on autofill input events', () => {
    renderCombobox({ defaultValue: 'Banana' })
    flush()
    const input = screen.getByRole('combobox') as HTMLInputElement

    fireEvent.input(input, { target: { value: 'B' }, inputType: 'insertReplacementText' })
    flush()
    expect(input.value).toBe('B')
    expect(input.getAttribute('aria-expanded')).toBe('false')

    // Chrome autofill dispatches a plain `Event` without `inputType`.
    input.value = 'Ba'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    flush()
    expect(input.getAttribute('aria-expanded')).toBe('false')

    fireEvent.input(input, { target: { value: 'Ch' }, inputType: 'insertText' })
    flush()
    expect(input.getAttribute('aria-expanded')).toBe('true')
  })

  it('sets combobox ARIA attributes and navigates with keyboard', () => {
    renderCombobox()
    flush()

    const input = screen.getByRole('combobox') as HTMLInputElement
    expect(input.getAttribute('aria-autocomplete')).toBe('list')
    expect(input.getAttribute('aria-expanded')).toBe('false')
    expect(input.getAttribute('aria-haspopup')).toBe('listbox')
    expect(input.getAttribute('autocomplete')).toBe('off')

    fireEvent.keyDown(input, { key: 'ArrowDown' })
    flush()
    expect(input.getAttribute('aria-expanded')).toBe('true')
    expect(input.getAttribute('aria-controls')).toBeTruthy()

    fireEvent.keyDown(input, { key: 'ArrowDown' })
    flush()
    expect(input.getAttribute('aria-activedescendant')).toBeTruthy()

    fireEvent.keyDown(input, { key: 'Enter' })
    flush()
    expect(input.value).toBe('Banana')
  })

  it('sets aria-haspopup="grid" when root grid prop is true', () => {
    render(() => (
      <Combobox.Root items={FRUITS} grid>
        <Combobox.Input />
      </Combobox.Root>
    ))
    flush()
    expect(screen.getByRole('combobox').getAttribute('aria-haspopup')).toBe('grid')
  })

  it('is labelled by Field.Label', () => {
    render(() => (
      <Field.Root>
        <Field.Label>Fruit</Field.Label>
        <Combobox.Root items={FRUITS}>
          <Combobox.Input />
        </Combobox.Root>
      </Field.Root>
    ))
    flush()

    expect(screen.getByRole('combobox', { name: 'Fruit' })).toBeTruthy()
  })

  it('points Field.Label `for` at the input for generated and custom ids', () => {
    render(() => (
      <>
        <Field.Root>
          <Field.Label data-testid="label-auto">Auto</Field.Label>
          <Combobox.Root items={FRUITS}>
            <Combobox.Input data-testid="input-auto" />
          </Combobox.Root>
        </Field.Root>
        <Field.Root>
          <Field.Label data-testid="label-custom">Custom</Field.Label>
          <Combobox.Root items={FRUITS}>
            <Combobox.Input data-testid="input-custom" id="custom-input" />
          </Combobox.Root>
        </Field.Root>
      </>
    ))
    flush()

    const auto = screen.getByTestId('input-auto')
    expect(auto.id).not.toBe('')
    expect(screen.getByTestId('label-auto').getAttribute('for')).toBe(auto.id)
    expect(screen.getByTestId('label-custom').getAttribute('for')).toBe('custom-input')
  })

  it('supports custom id prop overriding root id', () => {
    renderCombobox({ id: 'root-id' }, { id: 'custom-input-id' })
    flush()
    expect(screen.getByRole('combobox').id).toBe('custom-input-id')
  })

  describe('prop: disabled', () => {
    it('renders disabled and data-disabled attributes when local disabled is true', () => {
      renderCombobox({}, { disabled: true })
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(input.disabled).toBe(true)
      expect(input.hasAttribute('data-disabled')).toBe(true)
    })

    it('inherits disabled state from Combobox.Root', () => {
      renderCombobox({ disabled: true })
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(input.disabled).toBe(true)
      expect(input.hasAttribute('data-disabled')).toBe(true)
    })

    it('inherits disabled state from Field.Root', () => {
      render(() => (
        <Field.Root disabled>
          <Combobox.Root items={FRUITS}>
            <Combobox.Input />
          </Combobox.Root>
        </Field.Root>
      ))
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(input.disabled).toBe(true)
      expect(input.hasAttribute('data-disabled')).toBe(true)
    })

    it('does not open popup on click, typing, or ArrowDown when disabled', () => {
      renderCombobox({ disabled: true })
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.click(input)
      fireEvent.input(input, { target: { value: 'a' } })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()

      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('prioritizes local disabled when root is enabled', () => {
      renderCombobox({ disabled: false }, { disabled: true })
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(input.disabled).toBe(true)
      fireEvent.click(input)
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })
  })

  describe('rendering as a different element', () => {
    it('renders as a <textarea> via render={(p) => <textarea {...p} />} and stays editable', () => {
      renderCombobox({}, { render: (p) => <textarea {...p} /> })
      flush()

      const el = screen.getByRole('combobox') as HTMLTextAreaElement
      expect(el.tagName).toBe('TEXTAREA')
      fireEvent.input(el, { target: { value: 'Ban' } })
      flush()
      expect(el.value).toBe('Ban')
      expect(screen.getByRole('option', { name: 'Banana' })).toBeTruthy()
    })

    it('supports render function with ComboboxInputState', () => {
      renderCombobox(
        { defaultOpen: true },
        {
          render: (props, state) => <input {...props} data-state-open={String(state.open)} />,
        },
      )
      flush()

      const input = screen.getByRole('combobox')
      expect(input.getAttribute('data-state-open')).toBe('true')
    })

    it('supports class and style as functions of state', () => {
      renderCombobox(
        { defaultOpen: true, required: true },
        {
          class: (s) => (s.open && s.required ? 'open-req' : 'closed'),
          style: (s) => ({ 'border-width': s.open ? '2px' : '1px' }),
        },
      )
      flush()

      const input = screen.getByRole('combobox')
      expect(input.className).toBe('open-req')
      expect(input.style.borderWidth).toBe('2px')
    })
  })

  describe('prop: readOnly', () => {
    it('renders aria-readonly, readonly, and data-readonly attributes when root is readOnly', () => {
      renderCombobox({ readOnly: true })
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(input.getAttribute('aria-readonly')).toBe('true')
      expect(input.readOnly).toBe(true)
      expect(input.hasAttribute('data-readonly')).toBe(true)
    })

    it('renders aria-readonly and readonly when local readonly is true', () => {
      renderCombobox({}, { readonly: true })
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(input.getAttribute('aria-readonly')).toBe('true')
      expect(input.readOnly).toBe(true)
      expect(input.hasAttribute('data-readonly')).toBe(true)
    })

    it('does not change input value when typing while readOnly', () => {
      const onInputValueChange = vi.fn<(...args: Array<any>) => any>()
      renderCombobox({ readOnly: true, defaultValue: 'Apple', onInputValueChange })
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.input(input, { target: { value: 'Banana' } })
      flush()

      expect(onInputValueChange).not.toHaveBeenCalled()
    })

    it('does not open popup on click while readOnly', () => {
      renderCombobox({ readOnly: true })
      flush()

      fireEvent.click(screen.getByRole('combobox'))
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('allows interactions when readOnly is false', () => {
      renderCombobox({ readOnly: false })
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(input.readOnly).toBe(false)
      expect(input.hasAttribute('aria-readonly')).toBe(false)

      fireEvent.click(input)
      flush()
      expect(screen.getByRole('listbox')).toBeTruthy()
    })
  })

  describe('prop: required', () => {
    it('sets aria-required and data-required without native required on visible search input when root required is true', () => {
      renderCombobox({ required: true })
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(input.getAttribute('aria-required')).toBe('true')
      expect(input.required).toBe(false)
      expect(input.hasAttribute('data-required')).toBe(true)
    })

    it('sets aria-required and required when local required prop is true', () => {
      renderCombobox({}, { required: true })
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(input.getAttribute('aria-required')).toBe('true')
      expect(input.required).toBe(true)
      expect(input.hasAttribute('data-required')).toBe(true)
    })

    it('omits aria-required when not required', () => {
      renderCombobox()
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(input.hasAttribute('aria-required')).toBe(false)
      expect(input.required).toBe(false)
    })
  })

  describe('onOpenChange reason', () => {
    it('fires with reason input-press when Input is clicked', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      renderCombobox({ onOpenChange })
      flush()

      fireEvent.click(screen.getByRole('combobox'))
      flush()

      expect(onOpenChange).toHaveBeenCalledWith(
        true,
        expect.objectContaining({ reason: 'input-press' }),
      )
    })

    it('fires with reason list-navigation when ArrowDown opens popup', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      renderCombobox({ onOpenChange })
      flush()

      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' })
      flush()

      expect(onOpenChange).toHaveBeenCalledWith(
        true,
        expect.objectContaining({ reason: 'list-navigation' }),
      )
    })

    it('fires with reason list-navigation when ArrowUp opens popup', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      renderCombobox({ onOpenChange })
      flush()

      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowUp' })
      flush()

      expect(onOpenChange).toHaveBeenCalledWith(
        true,
        expect.objectContaining({ reason: 'list-navigation' }),
      )
    })

    it('fires with reason input-change when typing opens popup', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      renderCombobox({ onOpenChange })
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'a' } })
      flush()

      expect(onOpenChange).toHaveBeenCalledWith(
        true,
        expect.objectContaining({ reason: 'input-change' }),
      )
    })

    it('fires with reason escape-key when Escape closes popup', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      renderCombobox({ defaultOpen: true, onOpenChange })
      flush()

      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Escape' })
      flush()

      expect(onOpenChange).toHaveBeenCalledWith(
        false,
        expect.objectContaining({ reason: 'escape-key' }),
      )
    })

    it('fires with reason focus-out when input blurs outside popup', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      renderCombobox({ defaultOpen: true, onOpenChange })
      flush()

      const input = screen.getByRole('combobox')
      input.focus()
      fireEvent.blur(input, { relatedTarget: document.body })
      flush()

      expect(onOpenChange).toHaveBeenCalledWith(
        false,
        expect.objectContaining({ reason: 'focus-out' }),
      )
    })

    it('stays open and keeps the query when the browser window loses focus', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      renderCombobox({ onOpenChange })
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      input.focus()
      fireEvent.input(input, { target: { value: 'a' } })
      expect(screen.getByRole('listbox')).toBeTruthy()
      onOpenChange.mockClear()

      const hasFocus = vi.spyOn(document, 'hasFocus').mockReturnValue(false)
      try {
        fireEvent.blur(input, { relatedTarget: null })
      } finally {
        hasFocus.mockRestore()
      }

      expect(screen.getByRole('listbox')).toBeTruthy()
      expect(input.value).toBe('a')
      expect(onOpenChange).not.toHaveBeenCalled()
    })
  })

  describe('interaction behavior', () => {
    it('clears selected value when input text is cleared in single mode', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      renderCombobox({ defaultValue: 'Apple', onValueChange })
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(input.value).toBe('Apple')

      fireEvent.input(input, { target: { value: '' } })
      flush()

      expect(onValueChange).toHaveBeenCalledWith(
        null,
        expect.objectContaining({ reason: 'input-clear' }),
      )
    })

    it('opens popup on typing when enabled', () => {
      renderCombobox()
      flush()

      expect(screen.queryByRole('listbox')).toBeNull()
      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'Ch' } })
      flush()

      expect(screen.getByRole('listbox')).toBeTruthy()
      expect(screen.getByRole('option', { name: 'Cherry' })).toBeTruthy()
    })

    it('does not open popup on click when openOnInputClick is false', () => {
      renderCombobox({ openOnInputClick: false })
      flush()

      fireEvent.click(screen.getByRole('combobox'))
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('moves input caret on Home and End instead of navigating the listbox', () => {
      renderCombobox({ defaultOpen: true, defaultInputValue: 'ap' })
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(screen.getByRole('option', { name: 'Apple' }).hasAttribute('data-highlighted')).toBe(
        true,
      )

      fireEvent.keyDown(input, { key: 'End' })
      flush()
      expect(input.selectionStart).toBe(2)
      expect(screen.getByRole('option', { name: 'Apple' }).hasAttribute('data-highlighted')).toBe(
        true,
      )

      fireEvent.keyDown(input, { key: 'Home' })
      flush()
      expect(input.selectionStart).toBe(0)
      expect(screen.getByRole('option', { name: 'Apple' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })

    it('handles Home/End by moving caret and preventing default', () => {
      renderCombobox({ defaultOpen: true, defaultInputValue: 'ab' })
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      input.setSelectionRange(2, 2)
      const homeEv = new KeyboardEvent('keydown', { key: 'Home', bubbles: true, cancelable: true })
      input.dispatchEvent(homeEv)
      expect(homeEv.defaultPrevented).toBe(true)
      expect(input.selectionStart).toBe(0)
    })

    it('defers committing input value during IME composition until compositionEnd', () => {
      const onInputValueChange = vi.fn<(...args: Array<any>) => any>()
      renderCombobox({ onInputValueChange })
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.compositionStart(input, { target: { value: '' } })
      fireEvent.input(input, { target: { value: 'に' } })
      flush()
      expect(onInputValueChange).not.toHaveBeenCalled()

      fireEvent.compositionEnd(input, { target: { value: '日本' } })
      flush()
      expect(onInputValueChange).toHaveBeenCalledWith(
        '日本',
        expect.objectContaining({ reason: 'input-change' }),
      )
    })

    it('ignores keydown events with keyCode 229 (IME)', () => {
      renderCombobox({ defaultOpen: true })
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.keyDown(input, { key: 'ArrowDown', keyCode: 229 })
      flush()

      expect(screen.getByRole('option', { name: 'Apple' }).hasAttribute('data-highlighted')).toBe(
        false,
      )
    })

    it('does not close popup on Escape when inline is true', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Combobox.Root items={FRUITS} inline open onOpenChange={onOpenChange}>
          <Combobox.Input />
          <Combobox.List>
            {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
          </Combobox.List>
        </Combobox.Root>
      ))
      flush()

      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Escape' })
      flush()

      expect(onOpenChange).not.toHaveBeenCalled()
      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    it('stops Escape propagation when closing popup unless allowPropagation is called', () => {
      const onParentKeyDown = vi.fn<() => void>()
      render(() => (
        <div onKeyDown={onParentKeyDown}>
          <Combobox.Root items={FRUITS} defaultOpen>
            <Combobox.Input />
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
        </div>
      ))
      flush()

      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Escape' })
      flush()
      expect(onParentKeyDown).not.toHaveBeenCalled()
    })

    it('allows Escape to propagate when onOpenChange calls allowPropagation', () => {
      const onParentKeyDown = vi.fn<() => void>()
      render(() => (
        <div onKeyDown={onParentKeyDown}>
          <Combobox.Root
            items={FRUITS}
            defaultOpen
            onOpenChange={(_, details) => {
              details.allowPropagation()
            }}
          >
            <Combobox.Input />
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
        </div>
      ))
      flush()

      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Escape' })
      flush()
      expect(onParentKeyDown).toHaveBeenCalledTimes(1)
    })

    it('restores selected item label on blur in single selection mode', () => {
      renderCombobox({ defaultValue: 'Apple', defaultOpen: true })
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.input(input, { target: { value: 'Ap' } })
      flush()
      expect(input.value).toBe('Ap')

      fireEvent.blur(input, { relatedTarget: document.body })
      flush()
      expect(input.value).toBe('Apple')
    })

    it('keeps popup open when blur moves focus to an element inside popup or trigger', () => {
      render(() => (
        <Combobox.Root items={FRUITS} defaultOpen>
          <Combobox.Input />
          <Combobox.Trigger data-testid="trigger">Toggle</Combobox.Trigger>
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

      const input = screen.getByRole('combobox')
      fireEvent.blur(input, { relatedTarget: screen.getByTestId('trigger') })
      flush()

      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    it('removes last chip on Backspace in empty input in multiple mode', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Combobox.Root
          multiple
          items={FRUITS}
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
        </Combobox.Root>
      ))
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'Backspace' })
      flush()

      expect(onValueChange).toHaveBeenCalledWith(['Apple'], expect.any(Object))
    })

    it('focuses last chip on ArrowLeft when caret is at start of input', () => {
      render(() => (
        <Combobox.Root multiple items={FRUITS} defaultValue={['Apple', 'Banana']}>
          <Combobox.Chips>
            <Combobox.Value>
              {(values: Array<string>) =>
                values.map((v) => <Combobox.Chip data-testid={`chip-${v}`}>{v}</Combobox.Chip>)
              }
            </Combobox.Value>
            <Combobox.Input />
          </Combobox.Chips>
        </Combobox.Root>
      ))
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      input.focus()
      input.setSelectionRange(0, 0)
      fireEvent.keyDown(input, { key: 'ArrowLeft' })
      flush()

      expect(document.activeElement).toBe(screen.getByTestId('chip-Banana'))
    })

    it('focuses last chip on ArrowRight in RTL mode when caret is at start', () => {
      render(() => (
        <DirectionProvider direction="rtl">
          <Combobox.Root multiple items={FRUITS} defaultValue={['Apple', 'Banana']}>
            <Combobox.Chips>
              <Combobox.Value>
                {(values: Array<string>) =>
                  values.map((v) => <Combobox.Chip data-testid={`chip-${v}`}>{v}</Combobox.Chip>)
                }
              </Combobox.Value>
              <Combobox.Input />
            </Combobox.Chips>
          </Combobox.Root>
        </DirectionProvider>
      ))
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      input.focus()
      input.setSelectionRange(0, 0)
      fireEvent.keyDown(input, { key: 'ArrowRight' })
      flush()

      expect(document.activeElement).toBe(screen.getByTestId('chip-Banana'))
    })

    it('does not remove chip on Backspace when readOnly or disabled', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Combobox.Root
          multiple
          readOnly
          items={FRUITS}
          defaultValue={['Apple']}
          onValueChange={onValueChange}
        >
          <Combobox.Chips>
            <Combobox.Value>
              {(values: Array<string>) => values.map((v) => <Combobox.Chip>{v}</Combobox.Chip>)}
            </Combobox.Value>
            <Combobox.Input />
          </Combobox.Chips>
        </Combobox.Root>
      ))
      flush()

      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Backspace' })
      flush()
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('keeps focus on input when pressing ArrowLeft with no chips rendered', () => {
      render(() => (
        <Combobox.Root multiple items={FRUITS} defaultValue={[]}>
          <Combobox.Chips>
            <Combobox.Value>
              {(values: Array<string>) => values.map((v) => <Combobox.Chip>{v}</Combobox.Chip>)}
            </Combobox.Value>
            <Combobox.Input />
          </Combobox.Chips>
        </Combobox.Root>
      ))
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      input.focus()
      input.setSelectionRange(0, 0)
      fireEvent.keyDown(input, { key: 'ArrowLeft' })
      flush()

      expect(document.activeElement).toBe(input)
    })

    it('handles onChange fallback when value differs from context inputValue', () => {
      const onInputValueChange = vi.fn<(...args: Array<any>) => any>()
      renderCombobox({ onInputValueChange })
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.change(input, { target: { value: 'Cher' } })
      flush()

      expect(onInputValueChange).toHaveBeenCalledWith(
        'Cher',
        expect.objectContaining({ reason: 'input-change' }),
      )
    })

    it('supports controlled inputValue updates without losing reactivity', () => {
      const [inputVal, setInputVal] = createSignal('App')
      render(() => (
        <Combobox.Root items={FRUITS} inputValue={inputVal()} onInputValueChange={setInputVal}>
          <Combobox.Input />
        </Combobox.Root>
      ))
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(input.value).toBe('App')

      setInputVal('Ban')
      flush()
      expect(input.value).toBe('Ban')
    })
  })

  describe('data state attributes', () => {
    it('sets data-popup-open, data-focused, and data-pressed appropriately', () => {
      renderCombobox()
      flush()

      const input = screen.getByRole('combobox')
      expect(input.hasAttribute('data-popup-open')).toBe(false)
      expect(input.hasAttribute('data-focused')).toBe(false)

      fireEvent.pointerDown(input)
      flush()
      expect(input.hasAttribute('data-pressed')).toBe(true)

      fireEvent.pointerUp(input)
      flush()
      expect(input.hasAttribute('data-pressed')).toBe(false)

      fireEvent.focus(input)
      flush()
      expect(input.hasAttribute('data-focused')).toBe(true)

      fireEvent.click(input)
      flush()
      expect(input.hasAttribute('data-popup-open')).toBe(true)
    })

    it('toggles data-list-empty when filtered list becomes empty and non-empty', () => {
      renderCombobox({ defaultOpen: true })
      flush()

      const input = screen.getByRole('combobox')
      expect(input.hasAttribute('data-list-empty')).toBe(false)

      fireEvent.input(input, { target: { value: 'zzzz' } })
      flush()
      expect(input.hasAttribute('data-list-empty')).toBe(true)

      fireEvent.input(input, { target: { value: 'App' } })
      flush()
      expect(input.hasAttribute('data-list-empty')).toBe(false)
    })

    it('marks Field as touched on blur and exposes data-touched', () => {
      render(() => (
        <Field.Root>
          <Combobox.Root items={FRUITS}>
            <Combobox.Input />
          </Combobox.Root>
        </Field.Root>
      ))
      flush()

      const input = screen.getByRole('combobox')
      expect(input.hasAttribute('data-touched')).toBe(false)

      fireEvent.focus(input)
      fireEvent.blur(input)
      flush()
      expect(input.hasAttribute('data-touched')).toBe(true)
    })

    it('does not overwrite DOM input value on synchronous input event without flush()', () => {
      render(() => (
        <Combobox.Root items={FRUITS}>
          <Combobox.Input />
        </Combobox.Root>
      ))
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      input.value = 'ap'
      // Dispatch native InputEvent directly without @solidjs/testing-library's automatic flush()
      input.dispatchEvent(new InputEvent('input', { bubbles: true, data: 'ap' }))
      expect(input.value).toBe('ap')
      flush()
      expect(input.value).toBe('ap')
    })
  })
})

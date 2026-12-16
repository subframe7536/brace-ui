import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { DirectionProvider } from '../../direction-provider'
import type { Orientation } from '../../internals/types'
import { NumberField } from '../../number-field'
import { Toolbar, ToolbarInputDataAttributes } from '../index'

describe('<Toolbar.Input />', () => {
  it('renders an input with defaultValue, data attributes, and forwards ref', () => {
    let capturedRef: HTMLInputElement | undefined

    render(() => (
      <Toolbar.Root>
        <Toolbar.Input
          defaultValue="hello"
          ref={(el) => {
            capturedRef = el
          }}
        />
      </Toolbar.Root>
    ))

    const input = screen.getByRole('textbox') as HTMLInputElement
    expect(input.tagName).toBe('INPUT')
    expect(input.value).toBe('hello')
    expect(input.defaultValue).toBe('hello')
    expect(input.getAttribute(ToolbarInputDataAttributes.orientation)).toBe('horizontal')
    expect(input.hasAttribute(ToolbarInputDataAttributes.focusable)).toBe(true)
    expect(input.hasAttribute(ToolbarInputDataAttributes.disabled)).toBe(false)
    expect(input.getAttribute('tabindex')).toBe('0')
    expect(capturedRef).toBe(input)
  })

  it('throws when rendered outside Toolbar.Root', () => {
    expect(() => render(() => <Toolbar.Input defaultValue="" />)).toThrow(
      'brace-ui: ToolbarRootContext is missing. Ensure it is rendered within <ToolbarRootProvider>.',
    )
  })

  describe('pointer interactions', () => {
    it('does not steal focus while disabled and becomes pointer-focusable when enabled', () => {
      const [disabled, setDisabled] = createSignal(true)

      render(() => (
        <Toolbar.Root>
          <Toolbar.Button data-testid="button">Action</Toolbar.Button>
          <Toolbar.Input data-testid="input" disabled={disabled()} />
        </Toolbar.Root>
      ))

      const button = screen.getByTestId('button')
      const input = screen.getByTestId('input')

      button.focus()
      expect(document.activeElement).toBe(button)

      // pointerDown is prevented while disabled so focus stays on button
      expect(fireEvent.pointerDown(input)).toBe(false)
      expect(document.activeElement).toBe(button)

      setDisabled(false)
      flush()

      expect(fireEvent.pointerDown(input)).toBe(true)
      input.focus()
      expect(document.activeElement).toBe(input)
    })

    it('prevents pointerDown and click default actions while disabled and allows them when enabled', () => {
      const [disabled, setDisabled] = createSignal(true)

      render(() => (
        <Toolbar.Root>
          <Toolbar.Input type="checkbox" disabled={disabled()} />
        </Toolbar.Root>
      ))

      const checkbox = screen.getByRole('checkbox') as HTMLInputElement
      expect(checkbox.hasAttribute('disabled')).toBe(false)
      expect(checkbox.getAttribute('aria-disabled')).toBe('true')
      expect(checkbox.hasAttribute(ToolbarInputDataAttributes.disabled)).toBe(true)

      expect(fireEvent.pointerDown(checkbox)).toBe(false)
      expect(fireEvent.click(checkbox)).toBe(false)
      expect(checkbox.checked).toBe(false)

      setDisabled(false)
      flush()

      expect(checkbox.hasAttribute('aria-disabled')).toBe(false)
      expect(fireEvent.pointerDown(checkbox)).toBe(true)
      fireEvent.click(checkbox)
      expect(checkbox.checked).toBe(true)
    })
  })

  describe('keyboard navigation', () => {
    it.each([
      ['ltr', 'ArrowRight', 'ArrowLeft'],
      ['rtl', 'ArrowLeft', 'ArrowRight'],
    ] as const)(
      'respects caret and selection boundaries in horizontal %s toolbars',
      (direction, nextKey, previousKey) => {
        render(() => (
          <DirectionProvider direction={direction}>
            <Toolbar.Root orientation="horizontal">
              <Toolbar.Button data-testid="before">Before</Toolbar.Button>
              <Toolbar.Input defaultValue="abcd" />
              <Toolbar.Button data-testid="after">After</Toolbar.Button>
            </Toolbar.Root>
          </DirectionProvider>
        ))

        const input = screen.getByRole('textbox') as HTMLInputElement
        const before = screen.getByTestId('before')
        const after = screen.getByTestId('after')

        before.focus()
        fireEvent.keyDown(before, { key: nextKey })
        expect(document.activeElement).toBe(input)
        expect(input.selectionStart).toBe(0)
        expect(input.selectionEnd).toBe(4)

        // Active text selection keeps focus in input
        input.setSelectionRange(1, 3)
        fireEvent.keyDown(input, { key: nextKey })
        expect(document.activeElement).toBe(input)

        // Shift+Arrow keeps focus in input
        input.setSelectionRange(2, 2)
        fireEvent.keyDown(input, { key: nextKey, shiftKey: true })
        expect(document.activeElement).toBe(input)

        // Caret in the middle of text does not leave the input
        input.setSelectionRange(2, 2)
        fireEvent.keyDown(input, { key: nextKey })
        expect(document.activeElement).toBe(input)

        // Caret at forward boundary moves to next toolbar item
        input.setSelectionRange(input.value.length, input.value.length)
        fireEvent.keyDown(input, { key: nextKey })
        expect(document.activeElement).toBe(after)

        // Moving back focuses input and selects text
        fireEvent.keyDown(after, { key: previousKey })
        expect(document.activeElement).toBe(input)
        expect(input.selectionStart).toBe(0)
        expect(input.selectionEnd).toBe(4)

        // Caret at start boundary moves to previous toolbar item
        input.setSelectionRange(0, 0)
        fireEvent.keyDown(input, { key: previousKey })
        expect(document.activeElement).toBe(before)
      },
    )

    it.each<{ orientation: Orientation; nextKey: string; prevKey: string }>([
      { orientation: 'horizontal', nextKey: 'ArrowRight', prevKey: 'ArrowLeft' },
      { orientation: 'vertical', nextKey: 'ArrowDown', prevKey: 'ArrowUp' },
    ])('navigates in $orientation orientation', ({ orientation, nextKey, prevKey }) => {
      render(() => (
        <Toolbar.Root orientation={orientation}>
          <Toolbar.Button>First</Toolbar.Button>
          <Toolbar.Input defaultValue="abcd" />
          <Toolbar.Button>Second</Toolbar.Button>
        </Toolbar.Root>
      ))

      const input = screen.getByRole('textbox') as HTMLInputElement
      const [button1, button2] = screen.getAllByRole('button')

      button1!.focus()
      fireEvent.keyDown(button1!, { key: nextKey })
      expect(document.activeElement).toBe(input)
      expect(input.selectionStart).toBe(0)
      expect(input.selectionEnd).toBe(4)

      // Collapse caret to end, then navigate forward
      input.setSelectionRange(4, 4)
      fireEvent.keyDown(input, { key: nextKey })
      expect(document.activeElement).toBe(button2)

      // Navigate back into input
      fireEvent.keyDown(button2!, { key: prevKey })
      expect(document.activeElement).toBe(input)

      // Collapse caret to start, then navigate backward
      input.setSelectionRange(0, 0)
      fireEvent.keyDown(input, { key: prevKey })
      expect(document.activeElement).toBe(button1)
    })
  })

  describe('disabled', () => {
    it('does not trap Tab focus when disabled', () => {
      render(() => (
        <div>
          <Toolbar.Root>
            <Toolbar.Button data-testid="button">One</Toolbar.Button>
            <Toolbar.Input defaultValue="abcd" disabled />
          </Toolbar.Root>
          <button type="button" data-testid="after">
            after
          </button>
        </div>
      ))

      const button = screen.getByTestId('button')
      const input = screen.getByRole('textbox')

      button.focus()
      fireEvent.keyDown(button, { key: 'ArrowRight' })
      expect(document.activeElement).toBe(input)

      // Tab keyDown must NOT be prevented
      expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(true)
    })

    it('prevents non-Tab keydown actions while allowing Tab and vertical roving focus', () => {
      render(() => (
        <Toolbar.Root orientation="vertical">
          <Toolbar.Button data-testid="button1">One</Toolbar.Button>
          <Toolbar.Input defaultValue="abcd" disabled />
          <Toolbar.Button data-testid="button2">Two</Toolbar.Button>
        </Toolbar.Root>
      ))

      const input = screen.getByRole('textbox')
      const button1 = screen.getByTestId('button1')
      const button2 = screen.getByTestId('button2')

      button1.focus()
      fireEvent.keyDown(button1, { key: 'ArrowDown' })
      expect(document.activeElement).toBe(input)

      // Typing is prevented, Tab is allowed
      expect(fireEvent.keyDown(input, { key: 'a' })).toBe(false)
      expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(true)

      // ArrowDown moves roving focus past the disabled input
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      expect(document.activeElement).toBe(button2)

      fireEvent.keyDown(button2, { key: 'ArrowUp' })
      expect(document.activeElement).toBe(input)

      fireEvent.keyDown(input, { key: 'ArrowUp' })
      expect(document.activeElement).toBe(button1)
    })
  })

  describe('rendering NumberField', () => {
    it('renders NumberField.Input', () => {
      render(() => (
        <Toolbar.Root>
          <NumberField.Root>
            <NumberField.Group>
              <Toolbar.Input render={(props) => <NumberField.Input {...(props as any)} />} />
            </NumberField.Group>
          </NumberField.Root>
        </Toolbar.Root>
      ))

      expect(screen.getByRole('textbox').getAttribute('aria-roledescription')).toBe('Number field')
    })

    it('handles interactions', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Toolbar.Root>
          <NumberField.Root min={1} max={10} defaultValue={5} onValueChange={onValueChange}>
            <NumberField.Group>
              <NumberField.Decrement />
              <Toolbar.Input render={(props) => <NumberField.Input {...(props as any)} />} />
              <NumberField.Increment />
            </NumberField.Group>
          </NumberField.Root>
        </Toolbar.Root>
      ))

      const input = screen.getByRole('textbox')
      input.focus()
      expect(input.getAttribute('tabindex')).toBe('0')

      fireEvent.keyDown(input, { key: 'ArrowUp' })
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]?.[0]).toBe(6)

      fireEvent.keyDown(input, { key: 'ArrowDown' })
      expect(onValueChange).toHaveBeenCalledTimes(2)
      expect(onValueChange.mock.calls[1]?.[0]).toBe(5)
    })

    it('disabled state', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Toolbar.Root>
          <NumberField.Root min={1} max={10} defaultValue={5} onValueChange={onValueChange}>
            <NumberField.Group>
              <NumberField.Decrement />
              <Toolbar.Input
                disabled
                render={(props) => <NumberField.Input {...(props as any)} />}
              />
              <NumberField.Increment />
            </NumberField.Group>
          </NumberField.Root>
        </Toolbar.Root>
      ))

      const input = screen.getByRole('textbox')
      expect(input.hasAttribute('disabled')).toBe(false)
      expect(input.hasAttribute('data-disabled')).toBe(true)
      expect(input.getAttribute('aria-disabled')).toBe('true')
      expect(input.getAttribute('tabindex')).toBe('0')

      input.focus()
      fireEvent.keyDown(input, { key: 'ArrowUp' })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      expect(onValueChange).toHaveBeenCalledTimes(0)
    })
  })

  describe('prop: render, class, style', () => {
    it('passes reactive state to functional class, style, and render', () => {
      const [disabled, setDisabled] = createSignal(false)
      const [focusable, setFocusable] = createSignal(true)

      render(() => (
        <Toolbar.Root orientation="vertical">
          <Toolbar.Input
            defaultValue="abc"
            disabled={disabled()}
            focusableWhenDisabled={focusable()}
            class={(state) => ['tb-input', { 'is-disabled': state.disabled }]}
            style={(state) => ({ opacity: state.disabled ? '0.5' : '1' })}
            render={(props, state) => (
              <input
                {...props}
                data-state-disabled={String(state.disabled)}
                data-state-focusable={String(state.focusable)}
                data-state-orient={state.orientation}
              />
            )}
          />
        </Toolbar.Root>
      ))

      const input = screen.getByRole('textbox')
      expect(input.classList.contains('tb-input')).toBe(true)
      expect(input.classList.contains('is-disabled')).toBe(false)
      expect(input.style.opacity).toBe('1')
      expect(input.getAttribute('data-state-disabled')).toBe('false')
      expect(input.getAttribute('data-state-focusable')).toBe('true')
      expect(input.getAttribute('data-state-orient')).toBe('vertical')

      setDisabled(true)
      setFocusable(false)
      flush()

      expect(input.classList.contains('is-disabled')).toBe(true)
      expect(input.style.opacity).toBe('0.5')
      expect(input.getAttribute('data-state-disabled')).toBe('true')
      expect(input.getAttribute('data-state-focusable')).toBe('false')
    })
  })
})

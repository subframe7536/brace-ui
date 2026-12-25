import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { REASONS } from '../internals/reasons'
import { ToggleGroupContextProvider } from '../internals/toggle-group-context'
import { ToggleGroup } from '../toggle-group'

import { Toggle, ToggleDataAttributes } from './index'

describe('<Toggle />', () => {
  it('renders a native button with type="button", aria-pressed="false", and forwards ref', () => {
    let capturedRef: HTMLButtonElement | undefined

    render(() => (
      <Toggle
        ref={(el) => {
          capturedRef = el
        }}
        form="ignored-form"
        type="submit"
      >
        Bold
      </Toggle>
    ))

    const button = screen.getByRole<HTMLButtonElement>('button', { name: 'Bold' })
    expect(button.tagName).toBe('BUTTON')
    expect(button.getAttribute('type')).toBe('button')
    expect(button.hasAttribute('form')).toBe(false)
    expect(button.getAttribute('aria-pressed')).toBe('false')
    expect(button.hasAttribute(ToggleDataAttributes.pressed)).toBe(false)
    expect(button.hasAttribute(ToggleDataAttributes.disabled)).toBe(false)
    expect(capturedRef).toBe(button)
  })

  describe('pressed state', () => {
    it('controlled', () => {
      function App() {
        const [pressed, setPressed] = createSignal(false)
        return (
          <div>
            <input
              type="checkbox"
              checked={pressed()}
              onChange={() => setPressed((prev) => !prev)}
            />
            <Toggle pressed={pressed()}>Bold</Toggle>
          </div>
        )
      }

      render(() => <App />)
      const checkbox = screen.getByRole('checkbox')
      const button = screen.getByRole('button', { name: 'Bold' })

      expect(button.getAttribute('aria-pressed')).toBe('false')
      expect(button.hasAttribute(ToggleDataAttributes.pressed)).toBe(false)

      fireEvent.click(checkbox)
      flush()

      expect(button.getAttribute('aria-pressed')).toBe('true')
      expect(button.hasAttribute(ToggleDataAttributes.pressed)).toBe(true)

      fireEvent.click(checkbox)
      flush()

      expect(button.getAttribute('aria-pressed')).toBe('false')
      expect(button.hasAttribute(ToggleDataAttributes.pressed)).toBe(false)
    })

    it('uncontrolled', () => {
      render(() => <Toggle defaultPressed={false}>Italic</Toggle>)

      const button = screen.getByRole('button', { name: 'Italic' })

      expect(button.getAttribute('aria-pressed')).toBe('false')
      expect(button.hasAttribute(ToggleDataAttributes.pressed)).toBe(false)

      fireEvent.click(button)
      flush()

      expect(button.getAttribute('aria-pressed')).toBe('true')
      expect(button.hasAttribute(ToggleDataAttributes.pressed)).toBe(true)

      fireEvent.click(button)
      flush()

      expect(button.getAttribute('aria-pressed')).toBe('false')
      expect(button.hasAttribute(ToggleDataAttributes.pressed)).toBe(false)
    })
  })

  describe('prop: onPressedChange', () => {
    it('is called when the pressed state changes', () => {
      const handlePressed = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Toggle defaultPressed={false} onPressedChange={handlePressed}>
          Underline
        </Toggle>
      ))

      const button = screen.getByRole('button', { name: 'Underline' })
      fireEvent.click(button)

      expect(handlePressed).toHaveBeenCalledTimes(1)
      expect(handlePressed.mock.calls[0]?.[0]).toBe(true)
      expect(handlePressed.mock.calls[0]?.[1]).toMatchObject({
        reason: REASONS.none,
        isCanceled: false,
      })
    })

    it('does not change the pressed state when the event is canceled', () => {
      render(() => (
        <Toggle
          defaultPressed={false}
          onPressedChange={(_pressed, eventDetails) => {
            eventDetails.cancel()
          }}
        >
          Cancelable
        </Toggle>
      ))

      const button = screen.getByRole('button', { name: 'Cancelable' })
      fireEvent.click(button)
      flush()

      expect(button.getAttribute('aria-pressed')).toBe('false')
      expect(button.hasAttribute(ToggleDataAttributes.pressed)).toBe(false)
    })

    it('canceling in a grouped Toggle prevents the group value from changing', () => {
      const setGroupValue = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <ToggleGroupContextProvider
          value={{
            value: () => [],
            setGroupValue,
            disabled: () => false,
          }}
        >
          <Toggle
            value="one"
            onPressedChange={(_pressed, eventDetails) => {
              eventDetails.cancel()
            }}
          >
            One
          </Toggle>
          <Toggle value="two">Two</Toggle>
        </ToggleGroupContextProvider>
      ))

      const button1 = screen.getByRole('button', { name: 'One' })
      fireEvent.click(button1)
      flush()

      expect(button1.getAttribute('aria-pressed')).toBe('false')
      expect(setGroupValue).not.toHaveBeenCalled()
    })

    it('allows skipping toggle via event.preventBaseUIHandler() in onClick', () => {
      const handlePressed = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Toggle
          onClick={(event) => {
            event.preventBaseUIHandler()
          }}
          onPressedChange={handlePressed}
        >
          Prevented
        </Toggle>
      ))

      const button = screen.getByRole('button', { name: 'Prevented' })
      fireEvent.click(button)
      flush()

      expect(handlePressed).not.toHaveBeenCalled()
      expect(button.getAttribute('aria-pressed')).toBe('false')
    })
  })

  describe('toggleGroupContext integration', () => {
    it('syncs pressed state with ToggleGroupContext value and invokes setGroupValue', () => {
      const [groupValue, setGroupValueSignal] = createSignal<ReadonlyArray<string>>(['left'])
      const setGroupValue = vi.fn<(...args: Array<any>) => any>(
        (newValue: string, nextPressed: boolean) => {
          setGroupValueSignal((prev) =>
            nextPressed ? [...prev, newValue] : prev.filter((item) => item !== newValue),
          )
        },
      )

      render(() => (
        <ToggleGroupContextProvider
          value={{
            value: groupValue,
            setGroupValue,
            disabled: () => false,
          }}
        >
          <Toggle value="left">Left</Toggle>
          <Toggle value="right">Right</Toggle>
        </ToggleGroupContextProvider>
      ))

      const left = screen.getByRole('button', { name: 'Left' })
      const right = screen.getByRole('button', { name: 'Right' })

      expect(left.getAttribute('aria-pressed')).toBe('true')
      expect(right.getAttribute('aria-pressed')).toBe('false')

      fireEvent.click(right)
      flush()

      expect(setGroupValue).toHaveBeenCalledTimes(1)
      expect(setGroupValue.mock.calls[0]?.[0]).toBe('right')
      expect(setGroupValue.mock.calls[0]?.[1]).toBe(true)
      expect(right.getAttribute('aria-pressed')).toBe('true')
      expect(right.hasAttribute(ToggleDataAttributes.pressed)).toBe(true)
    })
  })

  describe('prop: disabled', () => {
    it('disables the component', () => {
      const handlePressed = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Toggle disabled onPressedChange={handlePressed}>
          Disabled
        </Toggle>
      ))

      const button = screen.getByRole('button', { name: 'Disabled' })

      expect(button.hasAttribute('disabled')).toBe(true)
      expect(button.hasAttribute(ToggleDataAttributes.disabled)).toBe(true)
      expect(button.getAttribute('aria-pressed')).toBe('false')

      fireEvent.click(button)
      flush()

      expect(handlePressed).not.toHaveBeenCalled()
      expect(button.getAttribute('aria-pressed')).toBe('false')
    })

    it('inherits disabled state from ToggleGroupContext', () => {
      const setGroupValue = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <ToggleGroupContextProvider
          value={{
            value: () => [],
            setGroupValue,
            disabled: () => true,
          }}
        >
          <Toggle value="one">Group Disabled</Toggle>
        </ToggleGroupContextProvider>
      ))

      const button = screen.getByRole('button', { name: 'Group Disabled' })

      expect(button.hasAttribute('disabled')).toBe(true)
      expect(button.hasAttribute(ToggleDataAttributes.disabled)).toBe(true)

      fireEvent.click(button)
      expect(setGroupValue).not.toHaveBeenCalled()
    })
  })

  describe('prop: nativeButton, render, class, style', () => {
    it('supports non-button render functions with nativeButton=false and keyboard activation', () => {
      const handlePressed = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Toggle
          render={(p) => <span {...p} />}
          nativeButton={false}
          onPressedChange={handlePressed}
        >
          Span Toggle
        </Toggle>
      ))

      const button = screen.getByRole('button', { name: 'Span Toggle' })
      expect(button.tagName).toBe('SPAN')
      expect(button.getAttribute('role')).toBe('button')
      expect(button.getAttribute('tabindex')).toBe('0')
      expect(button.hasAttribute('type')).toBe(false)

      fireEvent.keyDown(button, { key: 'Enter' })
      flush()
      expect(button.getAttribute('aria-pressed')).toBe('true')

      fireEvent.keyDown(button, { key: ' ' })
      fireEvent.keyUp(button, { key: ' ' })
      flush()
      expect(button.getAttribute('aria-pressed')).toBe('false')
      expect(handlePressed).toHaveBeenCalledTimes(2)
    })

    it('supports functional class, style, and render function state', () => {
      render(() => (
        <Toggle
          class={(state) => ['toggle', { 'is-pressed': state.pressed }]}
          style={(state) => ({ opacity: state.pressed ? '1' : '0.5' })}
          render={(props, state) => (
            <button {...props} data-state-pressed={String(state.pressed)} />
          )}
        >
          Styled
        </Toggle>
      ))

      const button = screen.getByRole('button', { name: 'Styled' })
      expect(button.classList.contains('toggle')).toBe(true)
      expect(button.classList.contains('is-pressed')).toBe(false)
      expect(button.style.opacity).toBe('0.5')
      expect(button.getAttribute('data-state-pressed')).toBe('false')

      fireEvent.click(button)
      flush()

      expect(button.classList.contains('is-pressed')).toBe(true)
      expect(button.style.opacity).toBe('1')
      expect(button.getAttribute('data-state-pressed')).toBe('true')
    })
  })

  describe('prop: render', () => {
    it('passes composite props from ToggleGroup', () => {
      const renderSpy = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <ToggleGroup defaultValue={['left']}>
          <Toggle
            value="left"
            render={(renderProps) => {
              renderSpy(renderProps)
              return <button type="button" {...renderProps} />
            }}
          >
            Left
          </Toggle>
        </ToggleGroup>
      ))

      expect(renderSpy.mock.lastCall?.[0]).toHaveProperty('tabindex', 0)
    })
  })
})

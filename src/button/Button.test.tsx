import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Button, ButtonDataAttributes } from './index'

describe('<Button />', () => {
  it('renders a native button with default type="button"', () => {
    let capturedRef: HTMLButtonElement | undefined

    render(() => (
      <Button
        ref={(el) => {
          capturedRef = el
        }}
      >
        Click me
      </Button>
    ))

    const button = screen.getByRole('button', { name: 'Click me' }) as HTMLButtonElement
    expect(button.tagName).toBe('BUTTON')
    expect(button.type).toBe('button')
    expect(button.hasAttribute('role')).toBe(false)
    expect(button.hasAttribute('disabled')).toBe(false)
    expect(button.hasAttribute(ButtonDataAttributes.disabled)).toBe(false)
    expect(capturedRef).toBe(button)
  })

  it('forwards native button attributes such as type="submit" and form', () => {
    render(() => (
      <Button type="submit" form="signup-form" name="action">
        Submit
      </Button>
    ))

    const button = screen.getByRole('button', { name: 'Submit' }) as HTMLButtonElement
    expect(button.getAttribute('type')).toBe('submit')
    expect(button.getAttribute('form')).toBe('signup-form')
    expect(button.getAttribute('name')).toBe('action')
  })

  describe('prop: nativeButton', () => {
    it('supports nativeButton=false for non-button render functions', () => {
      const handleClick = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Button render={(p) => <span {...p} />} nativeButton={false} onClick={handleClick}>
          Save
        </Button>
      ))

      const button = screen.getByRole('button', { name: 'Save' })
      expect(button.tagName).toBe('SPAN')
      expect(button.getAttribute('role')).toBe('button')
      expect(button.getAttribute('tabindex')).toBe('0')
      expect(button.hasAttribute('type')).toBe(false)

      fireEvent.keyDown(button, { key: 'Enter' })
      expect(handleClick).toHaveBeenCalledTimes(1)

      fireEvent.keyDown(button, { key: ' ' })
      expect(handleClick).toHaveBeenCalledTimes(1)

      fireEvent.keyUp(button, { key: ' ' })
      expect(handleClick).toHaveBeenCalledTimes(2)
    })

    it('custom link element: Space activates the link without scrolling the page', () => {
      const handleClick = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Button
          nativeButton={false}
          render={(props) => <a {...props} href="#target" />}
          onClick={handleClick}
        >
          Go
        </Button>
      ))

      const link = screen.getByRole('button', { name: 'Go' })
      expect(link.tagName).toBe('A')
      expect(link.getAttribute('role')).toBe('button')
      expect(link.getAttribute('tabindex')).toBe('0')

      expect(fireEvent.keyDown(link, { key: ' ' })).toBe(false)
      fireEvent.keyUp(link, { key: ' ' })

      expect(handleClick).toHaveBeenCalledTimes(1)
    })

    it('custom element: applies button semantics and dispatches clicks to element and ancestors on keyboard activation', () => {
      const handleClick = vi.fn<(...args: Array<any>) => any>()
      const handleAncestorClick = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <div onClick={handleAncestorClick}>
          <Button
            nativeButton={false}
            render={(props) => <span {...props} />}
            onClick={handleClick}
          >
            Save
          </Button>
        </div>
      ))

      const button = screen.getByRole('button', { name: 'Save' })

      expect(button.tagName).toBe('SPAN')
      expect(button.getAttribute('role')).toBe('button')
      expect(button.getAttribute('tabindex')).toBe('0')

      fireEvent.keyDown(button, { key: 'Enter' })
      fireEvent.keyDown(button, { key: ' ' })
      fireEvent.keyUp(button, { key: ' ' })

      expect(handleClick).toHaveBeenCalledTimes(2)
      expect(handleAncestorClick).toHaveBeenCalledTimes(2)
    })

    it('allows skipping keyboard activation via event.preventBaseUIHandler()', () => {
      const handleClick = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Button
          nativeButton={false}
          render={(p) => <span {...p} />}
          onClick={handleClick}
          onKeyDown={(event) => {
            event.preventBaseUIHandler()
          }}
        >
          Prevented
        </Button>
      ))

      const button = screen.getByRole('button', { name: 'Prevented' })
      fireEvent.keyDown(button, { key: 'Enter' })

      expect(handleClick).not.toHaveBeenCalled()
    })
  })

  describe('prop: disabled', () => {
    it('native button: uses the disabled attribute and suppresses interactions', () => {
      const handleClick = vi.fn<(...args: Array<any>) => any>()
      const handleMouseDown = vi.fn<(...args: Array<any>) => any>()
      const handlePointerDown = vi.fn<(...args: Array<any>) => any>()
      const handleKeyDown = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Button
          disabled
          onClick={handleClick}
          onMouseDown={handleMouseDown}
          onPointerDown={handlePointerDown}
          onKeyDown={handleKeyDown}
        >
          Disabled
        </Button>
      ))

      const button = screen.getByRole('button', { name: 'Disabled' })

      expect(button.hasAttribute('disabled')).toBe(true)
      expect(button.hasAttribute(ButtonDataAttributes.disabled)).toBe(true)
      expect(button.hasAttribute('aria-disabled')).toBe(false)

      fireEvent.pointerDown(button)
      fireEvent.mouseDown(button)
      fireEvent.click(button)
      fireEvent.keyDown(button, { key: ' ' })
      fireEvent.keyDown(button, { key: 'Enter' })

      expect(handleClick).not.toHaveBeenCalled()
      expect(handleMouseDown).not.toHaveBeenCalled()
      expect(handlePointerDown).not.toHaveBeenCalled()
      expect(handleKeyDown).not.toHaveBeenCalled()
    })

    it('custom element: applies aria-disabled, sets tabindex=-1, and suppresses interactions', () => {
      const handleClick = vi.fn<(...args: Array<any>) => any>()
      const handleMouseDown = vi.fn<(...args: Array<any>) => any>()
      const handlePointerDown = vi.fn<(...args: Array<any>) => any>()
      const handleKeyDown = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Button
          disabled
          nativeButton={false}
          render={(p) => <span {...p} />}
          onClick={handleClick}
          onMouseDown={handleMouseDown}
          onPointerDown={handlePointerDown}
          onKeyDown={handleKeyDown}
        >
          Disabled Span
        </Button>
      ))

      const button = screen.getByRole('button', { name: 'Disabled Span' })

      expect(button.hasAttribute('disabled')).toBe(false)
      expect(button.hasAttribute(ButtonDataAttributes.disabled)).toBe(true)
      expect(button.getAttribute('aria-disabled')).toBe('true')
      expect(button.getAttribute('tabindex')).toBe('-1')

      fireEvent.pointerDown(button)
      fireEvent.mouseDown(button)
      fireEvent.click(button)
      expect(fireEvent.keyDown(button, { key: ' ' })).toBe(false)
      expect(fireEvent.keyDown(button, { key: 'Enter' })).toBe(false)
      fireEvent.keyUp(button, { key: ' ' })

      expect(handleClick).not.toHaveBeenCalled()
      expect(handleMouseDown).not.toHaveBeenCalled()
      expect(handlePointerDown).not.toHaveBeenCalled()
      expect(handleKeyDown).not.toHaveBeenCalled()
    })
  })

  describe('prop: focusableWhenDisabled', () => {
    it('native button: prevents interactions but remains focusable', () => {
      const handleClick = vi.fn<(...args: Array<any>) => any>()
      const handleMouseDown = vi.fn<(...args: Array<any>) => any>()
      const handlePointerDown = vi.fn<(...args: Array<any>) => any>()
      const handleKeyDown = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Button
          disabled
          focusableWhenDisabled
          onClick={handleClick}
          onMouseDown={handleMouseDown}
          onPointerDown={handlePointerDown}
          onKeyDown={handleKeyDown}
        >
          Focusable Disabled
        </Button>
      ))

      const button = screen.getByRole('button', { name: 'Focusable Disabled' })

      expect(button.hasAttribute('disabled')).toBe(false)
      expect(button.hasAttribute(ButtonDataAttributes.disabled)).toBe(true)
      expect(button.getAttribute('aria-disabled')).toBe('true')
      expect(button.getAttribute('tabindex')).toBe('0')

      button.focus()
      expect(document.activeElement).toBe(button)

      fireEvent.pointerDown(button)
      fireEvent.mouseDown(button)
      fireEvent.click(button)
      expect(fireEvent.keyDown(button, { key: ' ' })).toBe(false)
      expect(fireEvent.keyDown(button, { key: 'Enter' })).toBe(false)

      expect(handleClick).not.toHaveBeenCalled()
      expect(handleMouseDown).not.toHaveBeenCalled()
      expect(handlePointerDown).not.toHaveBeenCalled()
      expect(handleKeyDown).not.toHaveBeenCalled()
    })

    it('keeps focus and suppresses interactions after becoming disabled', () => {
      const handleClick = vi.fn<(...args: Array<any>) => any>()

      function TestButton() {
        const [disabled, setDisabled] = createSignal(false)

        return (
          <Button
            disabled={disabled()}
            focusableWhenDisabled
            onClick={(event) => {
              handleClick(event)
              setDisabled(true)
            }}
          >
            Save
          </Button>
        )
      }

      render(() => <TestButton />)

      const button = screen.getByRole('button', { name: 'Save' })
      button.focus()
      expect(document.activeElement).toBe(button)

      fireEvent.click(button)

      expect(handleClick).toHaveBeenCalledTimes(1)
      expect(document.activeElement).toBe(button)
      expect(button.getAttribute('aria-disabled')).toBe('true')
      expect(button.hasAttribute(ButtonDataAttributes.disabled)).toBe(true)

      fireEvent.click(button)
      fireEvent.keyDown(button, { key: 'Enter' })
      fireEvent.keyDown(button, { key: ' ' })

      expect(handleClick).toHaveBeenCalledTimes(1)
      expect(document.activeElement).toBe(button)
    })

    it('custom element: prevents interactions but remains focusable', () => {
      const handleClick = vi.fn<(...args: Array<any>) => any>()
      const handleMouseDown = vi.fn<(...args: Array<any>) => any>()
      const handlePointerDown = vi.fn<(...args: Array<any>) => any>()
      const handleKeyDown = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Button
          disabled
          focusableWhenDisabled
          nativeButton={false}
          render={(p) => <span {...p} />}
          onClick={handleClick}
          onMouseDown={handleMouseDown}
          onPointerDown={handlePointerDown}
          onKeyDown={handleKeyDown}
        >
          Custom Focusable Disabled
        </Button>
      ))

      const button = screen.getByRole('button', { name: 'Custom Focusable Disabled' })

      expect(button.hasAttribute('disabled')).toBe(false)
      expect(button.hasAttribute(ButtonDataAttributes.disabled)).toBe(true)
      expect(button.getAttribute('aria-disabled')).toBe('true')
      expect(button.getAttribute('tabindex')).toBe('0')

      button.focus()
      expect(document.activeElement).toBe(button)

      fireEvent.pointerDown(button)
      fireEvent.mouseDown(button)
      fireEvent.click(button)
      expect(fireEvent.keyDown(button, { key: ' ' })).toBe(false)
      expect(fireEvent.keyDown(button, { key: 'Enter' })).toBe(false)

      expect(handleClick).not.toHaveBeenCalled()
      expect(handleMouseDown).not.toHaveBeenCalled()
      expect(handlePointerDown).not.toHaveBeenCalled()
      expect(handleKeyDown).not.toHaveBeenCalled()
    })
  })

  describe('prop: class, style, render', () => {
    it('supports functional class, Solid 2 class array/object, and functional style reactively', () => {
      const [disabled, setDisabled] = createSignal(false)

      render(() => (
        <Button
          disabled={disabled()}
          class={(state) => ['btn', { 'is-disabled': state.disabled }]}
          style={(state) => ({ opacity: state.disabled ? '0.5' : '1' })}
        >
          Styled
        </Button>
      ))

      const button = screen.getByRole('button', { name: 'Styled' })
      expect(button.classList.contains('btn')).toBe(true)
      expect(button.classList.contains('is-disabled')).toBe(false)
      expect(button.style.opacity).toBe('1')

      setDisabled(true)
      flush()

      expect(button.classList.contains('is-disabled')).toBe(true)
      expect(button.style.opacity).toBe('0.5')
    })

    it('passes state to render function', () => {
      render(() => (
        <Button
          disabled
          nativeButton={false}
          render={(props, state) => <div {...props} data-state-disabled={String(state.disabled)} />}
        >
          Render Fn
        </Button>
      ))

      const button = screen.getByRole('button', { name: 'Render Fn' })
      expect(button.tagName).toBe('DIV')
      expect(button.getAttribute('data-state-disabled')).toBe('true')
    })
  })

  it('e11: keeps disabled non-native anchor out of tab order across reactive href changes with zero console warnings', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const [href, setHref] = createSignal<string | undefined>(undefined)

    try {
      render(() => (
        <div>
          <Button
            nativeButton={false}
            disabled
            render={(p) => (
              <a {...p} href={href()}>
                Disabled Reactive Link
              </a>
            )}
          />
          <Button
            nativeButton={false}
            render={(p) => (
              <a {...p} href={href()}>
                Enabled Reactive Link
              </a>
            )}
          />
          <Button
            nativeButton={false}
            disabled
            focusableWhenDisabled
            render={(p) => (
              <a {...p} href={href()}>
                Focusable Disabled Link
              </a>
            )}
          />
          <Button nativeButton={false} disabled render={(p) => <div {...p}>Div</div>} />
        </div>
      ))
      flush()

      const disabledLink = screen.getByRole('button', { name: 'Disabled Reactive Link' })
      const enabledLink = screen.getByRole('button', { name: 'Enabled Reactive Link' })
      const focusableDisabledLink = screen.getByRole('button', {
        name: 'Focusable Disabled Link',
      })
      const div = screen.getByRole('button', { name: 'Div' })

      expect(disabledLink.getAttribute('tabindex')).toBe('-1')
      expect(enabledLink.getAttribute('tabindex')).toBe('0')
      expect(focusableDisabledLink.getAttribute('tabindex')).toBe('0')
      expect(div.getAttribute('tabindex')).toBe('-1')

      // Transition reactive href from absent -> present
      setHref('/next')
      flush()

      expect(disabledLink.getAttribute('href')).toBe('/next')
      expect(disabledLink.getAttribute('tabindex')).toBe('-1')
      expect(enabledLink.getAttribute('href')).toBe('/next')
      expect(enabledLink.getAttribute('tabindex')).toBe('0')
      expect(focusableDisabledLink.getAttribute('tabindex')).toBe('0')
      expect(warnSpy).not.toHaveBeenCalled()
    } finally {
      warnSpy.mockRestore()
    }
  })
})

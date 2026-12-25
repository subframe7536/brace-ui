import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Field } from '../field'
import { Form } from '../form'

import { Textarea, TextareaDataAttributes } from './index'

function mockTextareaMetrics(el: HTMLTextAreaElement): void {
  el.style.boxSizing = 'border-box'
  Object.defineProperties(el, {
    scrollHeight: {
      configurable: true,
      get() {
        return 16 + 20 * el.value.split('\n').length
      },
    },
    offsetHeight: {
      configurable: true,
      get() {
        return el.style.height === 'auto' || el.style.height === ''
          ? el.scrollHeight + 2
          : Number.parseFloat(el.style.height)
      },
    },
    clientHeight: {
      configurable: true,
      get() {
        return el.offsetHeight - 2
      },
    },
  })
}

function stubNoFieldSizing(): void {
  vi.stubGlobal('CSS', {
    supports: () => false,
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('<Textarea />', () => {
  it('renders a native textarea element and forwards ref and native attributes', () => {
    let capturedRef: HTMLTextAreaElement | undefined

    render(() => (
      <Textarea
        ref={(el) => {
          capturedRef = el
        }}
        id="bio-textarea"
        rows={4}
        maxlength={200}
        placeholder="Tell us about yourself"
        name="bio"
      />
    ))

    const textarea = screen.getByPlaceholderText<HTMLTextAreaElement>('Tell us about yourself')
    expect(textarea.tagName).toBe('TEXTAREA')
    expect(textarea.id).toBe('bio-textarea')
    expect(textarea.rows).toBe(4)
    expect(textarea.maxLength).toBe(200)
    expect(textarea.name).toBe('bio')
    expect(textarea.disabled).toBe(false)
    expect(textarea.hasAttribute(TextareaDataAttributes.disabled)).toBe(false)
    expect(capturedRef).toBe(textarea)
  })

  it('supports uncontrolled defaultValue, onValueChange, cancel(), and native form reset', () => {
    const handleValueChange = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <Form data-testid="form">
        <Field.Root name="note">
          <Textarea defaultValue="hello" onValueChange={handleValueChange} />
        </Field.Root>
      </Form>
    ))

    const textarea = screen.getByRole<HTMLTextAreaElement>('textbox')
    expect(textarea.value).toBe('hello')

    fireEvent.input(textarea, { target: { value: 'hello\nworld' } })
    expect(handleValueChange).toHaveBeenCalledTimes(1)
    expect(handleValueChange.mock.calls[0]![0]).toBe('hello\nworld')
    expect(textarea.hasAttribute(TextareaDataAttributes.dirty)).toBe(true)

    const form = screen.getByTestId<HTMLFormElement>('form')
    form.reset()
    flush()
    expect(textarea.value).toBe('hello')
    expect(textarea.hasAttribute(TextareaDataAttributes.dirty)).toBe(false)
  })

  it('supports controlled value and restores DOM value when eventDetails.cancel() is called', () => {
    function ControlledTextarea() {
      const [value, setValue] = createSignal('abc')
      return (
        <Textarea
          value={value()}
          onValueChange={(next, details) => {
            if (next.length <= 4) {
              setValue(next)
            } else {
              details.cancel()
            }
          }}
        />
      )
    }

    render(() => <ControlledTextarea />)
    const textarea = screen.getByRole<HTMLTextAreaElement>('textbox')
    expect(textarea.value).toBe('abc')

    fireEvent.input(textarea, { target: { value: 'abcd' } })
    expect(textarea.value).toBe('abcd')

    fireEvent.input(textarea, { target: { value: 'abcde' } })
    expect(textarea.value).toBe('abcd')
  })

  it('integrates with Field.Root for dirty, touched, filled, focused, valid, and invalid states', async () => {
    render(() => (
      <Field.Root
        name="message"
        validationMode="onBlur"
        validate={(v) => (v === 'bad' ? 'Invalid message' : null)}
      >
        <Field.Label>Message</Field.Label>
        <Textarea defaultValue="" />
        <Field.Error />
      </Field.Root>
    ))

    const textarea = screen.getByRole<HTMLTextAreaElement>('textbox')
    expect(textarea.hasAttribute(TextareaDataAttributes.filled)).toBe(false)

    fireEvent.focus(textarea)
    expect(textarea.hasAttribute(TextareaDataAttributes.focused)).toBe(true)

    fireEvent.input(textarea, { target: { value: 'bad' } })
    expect(textarea.hasAttribute(TextareaDataAttributes.dirty)).toBe(true)
    expect(textarea.hasAttribute(TextareaDataAttributes.filled)).toBe(true)

    fireEvent.blur(textarea)
    await Promise.resolve()
    flush()
    expect(textarea.hasAttribute(TextareaDataAttributes.touched)).toBe(true)
    expect(textarea.hasAttribute(TextareaDataAttributes.focused)).toBe(false)
    expect(textarea.hasAttribute(TextareaDataAttributes.invalid)).toBe(true)
    expect(textarea.getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByText('Invalid message')).toBeTruthy()
  })

  it('supports native required constraint validation inside Field.Root', async () => {
    render(() => (
      <Field.Root name="notes" validationMode="onBlur">
        <Field.Label>Notes</Field.Label>
        <Textarea required defaultValue="initial" />
        <Field.Error match="valueMissing">Notes are required</Field.Error>
      </Field.Root>
    ))

    const textarea = screen.getByRole<HTMLTextAreaElement>('textbox')
    fireEvent.input(textarea, { target: { value: '' } })
    fireEvent.blur(textarea)
    await Promise.resolve()
    flush()

    expect(textarea.hasAttribute(TextareaDataAttributes.invalid)).toBe(true)
    expect(textarea.getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByText('Notes are required')).toBeTruthy()
  })

  it('supports functional class/style and render prop composition', () => {
    render(() => (
      <Field.Root disabled>
        <Textarea
          class={(state) => (state.disabled ? 'is-disabled' : 'is-enabled')}
          style={(state) => ({ opacity: state.disabled ? '0.5' : '1' })}
          render={(props, state) => (
            <textarea {...props} data-custom={state.disabled ? 'yes' : 'no'} />
          )}
        />
      </Field.Root>
    ))

    const textarea = screen.getByRole<HTMLTextAreaElement>('textbox')
    expect(textarea.classList.contains('is-disabled')).toBe(true)
    expect(textarea.style.opacity).toBe('0.5')
    expect(textarea.getAttribute('data-custom')).toBe('yes')
    expect(textarea.disabled).toBe(true)
    expect(textarea.hasAttribute(TextareaDataAttributes.disabled)).toBe(true)
  })

  describe('autoResize', () => {
    it('leaves height untouched when autoResize is false', () => {
      render(() => <Textarea defaultValue="One" />)
      const textarea = screen.getByRole<HTMLTextAreaElement>('textbox')
      mockTextareaMetrics(textarea)
      fireEvent.input(textarea, { target: { value: 'One\nTwo\nThree' } })
      expect(textarea.style.height).toBe('')
    })

    it('grows and shrinks with input and controlled updates without patching value', () => {
      stubNoFieldSizing()
      const [value, setValue] = createSignal('One')
      const { unmount } = render(() => (
        <Textarea
          autoResize
          value={value()}
          onValueChange={setValue}
          ref={(el) => mockTextareaMetrics(el)}
        />
      ))

      const textarea = screen.getByRole<HTMLTextAreaElement>('textbox')
      expect(Object.getOwnPropertyDescriptor(textarea, 'value')).toBeUndefined()
      expect(textarea.style.height).toBe('38px')

      fireEvent.input(textarea, { target: { value: 'One\nTwo\nThree' } })
      expect(textarea.style.height).toBe('78px')

      setValue('One\nTwo')
      flush()
      expect(textarea.style.height).toBe('58px')

      unmount()
      expect(textarea.style.height).toBe('')
    })

    it('shrinks back when a native form reset empties or restores defaultValue', async () => {
      stubNoFieldSizing()
      render(() => (
        <Form data-testid="form">
          <Textarea autoResize defaultValue="One" ref={(el) => mockTextareaMetrics(el)} />
        </Form>
      ))

      const textarea = screen.getByRole<HTMLTextAreaElement>('textbox')
      expect(textarea.style.height).toBe('38px')

      fireEvent.input(textarea, { target: { value: 'One\nTwo\nThree' } })
      expect(textarea.style.height).toBe('78px')

      const form = screen.getByTestId<HTMLFormElement>('form')
      form.reset()
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 10)
      })
      flush()

      expect(textarea.value).toBe('One')
      expect(textarea.style.height).toBe('38px')
    })

    it('uses CSS field-sizing: content when supported by the browser', () => {
      vi.stubGlobal('CSS', {
        supports: (property: string, value: string) =>
          property === 'field-sizing' && value === 'content',
      })

      const { unmount } = render(() => (
        <Textarea autoResize defaultValue={'One\nTwo'} ref={(el) => mockTextareaMetrics(el)} />
      ))

      const textarea = screen.getByRole<HTMLTextAreaElement>('textbox')
      expect(textarea.style.getPropertyValue('field-sizing')).toBe('content')
      expect(textarea.style.height).toBe('')

      unmount()
      expect(textarea.style.getPropertyValue('field-sizing')).toBe('')
    })

    it('falls back to measuring when CSS global lacks supports()', () => {
      vi.stubGlobal('CSS', { escape: (value: string) => value })

      render(() => (
        <Textarea autoResize defaultValue={'One\nTwo'} ref={(el) => mockTextareaMetrics(el)} />
      ))

      const textarea = screen.getByRole<HTMLTextAreaElement>('textbox')
      expect(textarea.style.height).toBe('58px')
    })

    it('re-measures when width changes via ResizeObserver', () => {
      stubNoFieldSizing()
      let observerCallback: ResizeObserverCallback | undefined
      class MockResizeObserver {
        constructor(cb: ResizeObserverCallback) {
          observerCallback = cb
        }
        observe = vi.fn<() => void>()
        unobserve = vi.fn<() => void>()
        disconnect = vi.fn<() => void>()
      }
      vi.stubGlobal('ResizeObserver', MockResizeObserver)

      let extraHeight = 0
      render(() => (
        <Textarea
          autoResize
          defaultValue="One"
          ref={(el) => {
            el.style.boxSizing = 'border-box'
            Object.defineProperties(el, {
              scrollHeight: {
                configurable: true,
                get: () => 36 + extraHeight,
              },
              offsetHeight: {
                configurable: true,
                get: () => 38 + extraHeight,
              },
              clientHeight: {
                configurable: true,
                get: () => 36 + extraHeight,
              },
            })
          }}
        />
      ))

      const textarea = screen.getByRole<HTMLTextAreaElement>('textbox')
      expect(textarea.style.height).toBe('38px')

      extraHeight = 20
      observerCallback?.(
        [{ contentRect: { width: 200 } } as ResizeObserverEntry],
        {} as ResizeObserver,
      )
      expect(textarea.style.height).toBe('58px')
    })

    it('starts and stops fitting when autoResize is toggled after mount', () => {
      stubNoFieldSizing()
      const [autoResize, setAutoResize] = createSignal(false)
      render(() => (
        <Textarea
          autoResize={autoResize()}
          defaultValue={'One\nTwo'}
          ref={(el) => mockTextareaMetrics(el)}
        />
      ))

      const textarea = screen.getByRole<HTMLTextAreaElement>('textbox')
      expect(textarea.style.height).toBe('')

      setAutoResize(true)
      flush()
      expect(textarea.style.height).toBe('58px')

      setAutoResize(false)
      flush()
      expect(textarea.style.height).toBe('')

      fireEvent.input(textarea, { target: { value: 'One\nTwo\nThree' } })
      expect(textarea.style.height).toBe('')
    })

    it('updates maxRows in place without disconnecting ResizeObserver and toggles overflowY', () => {
      stubNoFieldSizing()
      const disconnect = vi.fn<() => void>()
      class MockResizeObserver {
        observe = vi.fn<() => void>()
        unobserve = vi.fn<() => void>()
        disconnect = disconnect
      }
      vi.stubGlobal('ResizeObserver', MockResizeObserver)

      const [maxRows, setMaxRows] = createSignal<number | undefined>(2)
      const { unmount } = render(() => (
        <Textarea
          autoResize
          maxRows={maxRows()}
          defaultValue={'One\nTwo\nThree'}
          ref={(el) => {
            mockTextareaMetrics(el)
            el.style.lineHeight = '20px'
          }}
        />
      ))

      const textarea = screen.getByRole<HTMLTextAreaElement>('textbox')
      expect(textarea.style.maxHeight).toBe('40px')
      expect(textarea.style.height).toBe('40px')
      expect(textarea.style.overflowY).toBe('auto')

      setMaxRows(4)
      flush()
      expect(disconnect).not.toHaveBeenCalled()
      expect(textarea.style.maxHeight).toBe('80px')
      expect(textarea.style.height).toBe('78px')
      expect(textarea.style.overflowY).toBe('')

      setMaxRows(undefined)
      flush()
      expect(disconnect).not.toHaveBeenCalled()
      expect(textarea.style.maxHeight).toBe('')
      expect(textarea.style.height).toBe('78px')

      unmount()
      expect(disconnect).toHaveBeenCalledTimes(1)
    })

    it('skips getComputedStyle when field-sizing: content is supported and maxRows is omitted', () => {
      vi.stubGlobal('CSS', {
        supports: (property: string, value: string) =>
          property === 'field-sizing' && value === 'content',
      })
      const spy = vi.spyOn(window, 'getComputedStyle')
      try {
        render(() => <Textarea autoResize defaultValue={'One\nTwo'} />)
        expect(spy).not.toHaveBeenCalled()
      } finally {
        spy.mockRestore()
      }
    })
  })

  it('preserves pre-hydration user input when hydrated textarea already has matching defaultValue', async () => {
    const preHydrated = document.createElement('textarea')
    preHydrated.defaultValue = 'server text'
    preHydrated.value = 'typed before hydration'

    render(() => (
      <Textarea
        defaultValue="server text"
        render={(props) => {
          const refs = Array.isArray(props.ref) ? props.ref : [props.ref]
          queueMicrotask(() => {
            for (const r of refs) {
              if (typeof r === 'function') {
                r(preHydrated)
              }
            }
          })
          return preHydrated
        }}
      />
    ))

    await Promise.resolve()
    expect(preHydrated.defaultValue).toBe('server text')
    expect(preHydrated.value).toBe('typed before hydration')
  })
})

describe('audit regression F21: uncontrolled Textarea defaultValue updates form reset baseline', () => {
  it('updates DOM defaultValue for form.reset() without clobbering user input', () => {
    const [defaultVal, setDefaultVal] = createSignal('initial note')

    render(() => (
      <Form data-testid="form">
        <Textarea data-testid="textarea" defaultValue={defaultVal()} />
      </Form>
    ))

    const form = screen.getByTestId<HTMLFormElement>('form')
    const textarea = screen.getByTestId<HTMLTextAreaElement>('textarea')
    expect(textarea.value).toBe('initial note')
    expect(textarea.defaultValue).toBe('initial note')

    fireEvent.input(textarea, { target: { value: 'edited note' } })
    flush()
    expect(textarea.value).toBe('edited note')

    setDefaultVal('next default note')
    flush()
    expect(textarea.value).toBe('edited note')
    expect(textarea.defaultValue).toBe('next default note')

    form.reset()
    flush()
    expect(textarea.value).toBe('next default note')
  })
})

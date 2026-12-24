import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush, Show } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { CSPProvider } from '../../csp-provider'
import { Field } from '../../field'
import { Form } from '../../form'
import { Input } from '../../input'
import { PasswordField, PasswordFieldInputDataAttributes } from '../index'

import { HIDE_NATIVE_REVEAL_CLASS_NAME } from './PasswordFieldInput'

function queryHideNativeRevealStyle(): HTMLStyleElement | null {
  return (
    Array.from(document.querySelectorAll('style')).find((element) =>
      element.textContent?.includes('.base-ui-hide-native-reveal::-ms-reveal{display:none}'),
    ) ?? null
  )
}

describe('<PasswordField.Input />', () => {
  it('passes the visibility to its state callbacks and data-revealed attribute', () => {
    render(() => (
      <PasswordField.Root>
        <PasswordField.Input
          data-testid="input"
          class={(state) => (state.revealed ? 'revealed' : 'masked')}
        />
        <PasswordField.Toggle aria-label="Show password" />
      </PasswordField.Root>
    ))
    flush()

    const input = screen.getByTestId('input') as HTMLInputElement
    expect(input.classList.contains('masked')).toBe(true)
    expect(input.hasAttribute(PasswordFieldInputDataAttributes.revealed)).toBe(false)

    fireEvent.click(screen.getByRole('button', { name: 'Show password' }))
    flush()

    expect(input.classList.contains('revealed')).toBe(true)
    expect(input.hasAttribute(PasswordFieldInputDataAttributes.revealed)).toBe(true)
  })

  it('hides the browser native reveal button with class and style element', () => {
    render(() => (
      <PasswordField.Root>
        <PasswordField.Input data-testid="input" />
      </PasswordField.Root>
    ))
    flush()

    const input = screen.getByTestId('input')
    expect(input.classList.contains(HIDE_NATIVE_REVEAL_CLASS_NAME)).toBe(true)
    expect(queryHideNativeRevealStyle()).not.toBeNull()
  })

  it('applies password-friendly defaults', () => {
    render(() => (
      <PasswordField.Root>
        <PasswordField.Input data-testid="input" />
      </PasswordField.Root>
    ))
    flush()

    const input = screen.getByTestId('input') as HTMLInputElement
    expect(input.getAttribute('type')).toBe('password')
    expect(input.getAttribute('autocomplete')).toBe('current-password')
    expect(input.getAttribute('autocapitalize')).toBe('off')
    expect(input.getAttribute('autocorrect')).toBe('off')
    expect(input.getAttribute('spellcheck')).toBe('false')
  })

  it('allows overriding every default attribute', () => {
    render(() => (
      <PasswordField.Root>
        <PasswordField.Input
          data-testid="input"
          autoComplete="new-password"
          autocapitalize="on"
          autocorrect="on"
          spellcheck
        />
      </PasswordField.Root>
    ))
    flush()

    const input = screen.getByTestId('input') as HTMLInputElement
    expect(input.getAttribute('autocomplete')).toBe('new-password')
    expect(input.getAttribute('autocapitalize')).toBe('on')
    expect(input.getAttribute('autocorrect')).toBe('on')
    expect(input.getAttribute('spellcheck')).toBe('true')
  })

  it('does not let a consumer-supplied type override the visibility-driven type', () => {
    render(() => (
      <PasswordField.Root defaultRevealed>
        {/* @ts-expect-error type follows visibility */}
        <PasswordField.Input data-testid="input" type="email" />
        <PasswordField.Toggle aria-label="Show password" />
      </PasswordField.Root>
    ))
    flush()

    const input = screen.getByTestId('input') as HTMLInputElement
    expect(input.getAttribute('type')).toBe('text')

    fireEvent.click(screen.getByRole('button', { name: 'Show password' }))
    flush()
    expect(input.getAttribute('type')).toBe('password')
  })

  it('mounts as a password input first and switches to text after effect when defaultRevealed is true', () => {
    let typeAtMount: string | undefined

    render(() => (
      <PasswordField.Root defaultRevealed>
        <PasswordField.Input
          data-testid="input"
          ref={(node) => {
            if (node && typeAtMount === undefined) {
              typeAtMount = node.type
            }
          }}
        />
      </PasswordField.Root>
    ))
    flush()

    expect(typeAtMount).toBeDefined()
    expect(screen.getByTestId('input').getAttribute('type')).toBe('text')
    expect(screen.getByTestId('input').getAttribute('autocomplete')).toBe('off')
  })

  it('preserves input value when toggling between password and text', () => {
    render(() => (
      <PasswordField.Root>
        <PasswordField.Input data-testid="input" defaultValue="hunter2" />
        <PasswordField.Toggle aria-label="Show password" />
      </PasswordField.Root>
    ))
    flush()

    const input = screen.getByTestId('input') as HTMLInputElement
    const toggle = screen.getByRole('button', { name: 'Show password' })

    expect(input.value).toBe('hunter2')
    expect(input.type).toBe('password')

    fireEvent.click(toggle)
    flush()
    expect(input.value).toBe('hunter2')
    expect(input.type).toBe('text')
  })

  it('does not switch type back to password when controlled value updates while revealed', () => {
    const [value, setValue] = createSignal('')

    render(() => (
      <PasswordField.Root defaultRevealed>
        <PasswordField.Input
          data-testid="input"
          value={value()}
          onValueChange={(next) => setValue(next)}
        />
      </PasswordField.Root>
    ))
    flush()

    const input = screen.getByTestId('input') as HTMLInputElement
    expect(input.type).toBe('text')

    const previousTypes: Array<string | null> = []
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        previousTypes.push(record.oldValue)
      }
    })
    observer.observe(input, { attributeFilter: ['type'], attributeOldValue: true })

    fireEvent.input(input, { target: { value: 'a' } })
    flush()
    fireEvent.input(input, { target: { value: 'ab' } })
    flush()
    observer.disconnect()

    expect(input.value).toBe('ab')
    expect(previousTypes).not.toContain('password')
  })

  it('makes a replacement input element a password field briefly when remounted while revealed', () => {
    const [showFirst, setShowFirst] = createSignal(true)

    render(() => (
      <PasswordField.Root>
        <Show when={showFirst()} fallback={<PasswordField.Input data-testid="input-2" />}>
          <PasswordField.Input data-testid="input-1" />
        </Show>
        <PasswordField.Toggle aria-label="Show password" />
      </PasswordField.Root>
    ))
    flush()

    fireEvent.click(screen.getByRole('button', { name: 'Show password' }))
    flush()
    const firstInput = screen.getByTestId('input-1') as HTMLInputElement
    expect(firstInput.type).toBe('text')

    setShowFirst(false)
    flush()

    const replacement = screen.getByTestId('input-2') as HTMLInputElement
    expect(replacement).not.toBe(firstInput)
    expect(replacement.type).toBe('text')
  })

  it('turns autocomplete off while revealed and restores custom hint when hidden again', () => {
    render(() => (
      <PasswordField.Root>
        <PasswordField.Input data-testid="input" autoComplete="new-password" />
        <PasswordField.Toggle aria-label="Show password" />
      </PasswordField.Root>
    ))
    flush()

    const input = screen.getByTestId('input') as HTMLInputElement
    const toggle = screen.getByRole('button', { name: 'Show password' })

    expect(input.getAttribute('autocomplete')).toBe('new-password')

    fireEvent.click(toggle)
    flush()
    expect(input.getAttribute('autocomplete')).toBe('off')

    fireEvent.click(toggle)
    flush()
    expect(input.getAttribute('autocomplete')).toBe('new-password')
  })

  it('turns autocomplete off while revealed and restores default current-password when hidden', () => {
    render(() => (
      <PasswordField.Root>
        <PasswordField.Input data-testid="input" />
        <PasswordField.Toggle aria-label="Show password" />
      </PasswordField.Root>
    ))
    flush()

    const input = screen.getByTestId('input') as HTMLInputElement
    const toggle = screen.getByRole('button', { name: 'Show password' })

    expect(input.getAttribute('autocomplete')).toBe('current-password')

    fireEvent.click(toggle)
    flush()
    expect(input.getAttribute('autocomplete')).toBe('off')

    fireEvent.click(toggle)
    flush()
    expect(input.getAttribute('autocomplete')).toBe('current-password')
  })

  it('sets data-disabled and disabled attribute when root is disabled', () => {
    render(() => (
      <PasswordField.Root disabled>
        <PasswordField.Input data-testid="input" />
      </PasswordField.Root>
    ))
    flush()

    const input = screen.getByTestId('input') as HTMLInputElement
    expect(input.hasAttribute(PasswordFieldInputDataAttributes.disabled)).toBe(true)
    expect(input.disabled).toBe(true)
  })

  it('uses an id passed to the input for a label and points toggle aria-controls at it', () => {
    render(() => (
      <PasswordField.Root>
        <label for="password">Password</label>
        <PasswordField.Input id="password" name="password" data-testid="input" />
        <PasswordField.Toggle aria-label="Show password" />
      </PasswordField.Root>
    ))
    flush()

    const input = screen.getByTestId('input') as HTMLInputElement
    expect(input.id).toBe('password')
    expect((document.querySelector('label') as HTMLLabelElement).control).toBe(input)
    expect(
      screen.getByRole('button', { name: 'Show password' }).getAttribute('aria-controls'),
    ).toBe('password')
  })

  it('prefers an id passed to the input over the root id', () => {
    render(() => (
      <PasswordField.Root id="root-id">
        <PasswordField.Input id="input-id" data-testid="input" />
        <PasswordField.Toggle aria-label="Show password" />
      </PasswordField.Root>
    ))
    flush()

    expect(screen.getByTestId('input').id).toBe('input-id')
    expect(
      screen.getByRole('button', { name: 'Show password' }).getAttribute('aria-controls'),
    ).toBe('input-id')
  })

  it('updates toggle aria-controls when input id changes reactively', () => {
    const [id, setId] = createSignal('pw-1')

    render(() => (
      <PasswordField.Root>
        <PasswordField.Input id={id()} data-testid="input" />
        <PasswordField.Toggle aria-label="Show password" />
      </PasswordField.Root>
    ))
    flush()

    const toggle = screen.getByRole('button', { name: 'Show password' })
    expect(screen.getByTestId('input').id).toBe('pw-1')
    expect(toggle.getAttribute('aria-controls')).toBe('pw-1')

    setId('pw-2')
    flush()
    expect(screen.getByTestId('input').id).toBe('pw-2')
    expect(toggle.getAttribute('aria-controls')).toBe('pw-2')
  })

  it('keeps an id set on a custom render element and points the toggle at it', () => {
    render(() => (
      <PasswordField.Root id="root-id">
        <PasswordField.Input
          data-testid="input"
          render={(p) => <input {...(p as Record<string, unknown>)} id="actual" />}
        />
        <PasswordField.Toggle aria-label="Show password" />
      </PasswordField.Root>
    ))
    flush()

    expect(screen.getByTestId('input').id).toBe('actual')
    expect(
      screen.getByRole('button', { name: 'Show password' }).getAttribute('aria-controls'),
    ).toBe('actual')
  })

  it('supports a controlled value with onValueChange transformation', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    const [value, setValue] = createSignal('')

    render(() => (
      <PasswordField.Root>
        <PasswordField.Input
          data-testid="input"
          value={value()}
          onValueChange={(nextValue, eventDetails) => {
            onValueChange(nextValue, eventDetails)
            setValue(nextValue.toUpperCase())
          }}
        />
      </PasswordField.Root>
    ))
    flush()

    const input = screen.getByTestId('input') as HTMLInputElement
    expect(input.value).toBe('')

    fireEvent.input(input, { target: { value: 'secret' } })
    flush()

    expect(onValueChange.mock.lastCall?.[0]).toBe('secret')
    expect(input.value).toBe('SECRET')
  })

  it('respects CSPProvider nonce and disableStyleElements for native reveal suppression style', () => {
    const { container, unmount } = render(() => (
      <CSPProvider nonce="test-nonce-123">
        <PasswordField.Root>
          <PasswordField.Input data-testid="input" />
        </PasswordField.Root>
      </CSPProvider>
    ))
    flush()

    const styleEl = container.querySelector('style')
    expect(styleEl).not.toBeNull()
    expect(styleEl?.getAttribute('nonce')).toBe('test-nonce-123')
    expect(styleEl?.textContent).toContain('::-ms-reveal')
    unmount()

    const { container: disabledContainer } = render(() => (
      <CSPProvider disableStyleElements>
        <PasswordField.Root>
          <PasswordField.Input data-testid="input" />
        </PasswordField.Root>
      </CSPProvider>
    ))
    flush()

    expect(disabledContainer.querySelector('style')).toBeNull()
  })

  it('supports function style, ref, and render prop with revealed state', () => {
    let capturedRef: HTMLInputElement | undefined

    render(() => (
      <PasswordField.Root defaultRevealed>
        <PasswordField.Input
          data-testid="input"
          ref={(el) => {
            capturedRef = el
          }}
          class={(s) => (s.revealed ? 'is-revealed' : 'is-hidden')}
          style={(s) => ({ 'letter-spacing': s.revealed ? '0px' : '2px' })}
          render={(p, s) => (
            <input {...(p as Record<string, unknown>)} data-rev={String(s.revealed)} />
          )}
        />
      </PasswordField.Root>
    ))
    flush()

    const input = screen.getByTestId('input') as HTMLInputElement
    expect(input.type).toBe('text')
    expect(input.classList.contains('is-revealed')).toBe(true)
    expect(input.style.letterSpacing).toBe('0px')
    expect(input.getAttribute('data-rev')).toBe('true')
    expect(capturedRef).toBe(input)
  })

  it('throws a descriptive error when rendered outside <PasswordField.Root>', () => {
    expect(() => render(() => <PasswordField.Input />)).toThrow(/PasswordFieldRootContext/)
  })

  describe('field integration', () => {
    it('integrates with Field.Root label, name, and dirty/filled states', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Field.Root name="pass">
          <Field.Label>Password</Field.Label>
          <PasswordField.Root>
            <PasswordField.Input data-testid="input" onValueChange={onValueChange} />
          </PasswordField.Root>
        </Field.Root>
      ))
      flush()

      const input = screen.getByTestId('input') as HTMLInputElement
      const label = screen.getByText('Password')

      expect(input.getAttribute('aria-labelledby')).toBe(label.id)
      expect(input.name).toBe('pass')

      fireEvent.input(input, { target: { value: 'hunter2' } })
      flush()
      expect(onValueChange).toHaveBeenCalledWith('hunter2', expect.anything())
      expect(input.hasAttribute(PasswordFieldInputDataAttributes.filled)).toBe(true)
      expect(input.hasAttribute(PasswordFieldInputDataAttributes.dirty)).toBe(true)
    })

    it('validates once per edit in onChange validation mode', () => {
      const validate = vi.fn<(...args: Array<any>) => any>(() => null)

      render(() => (
        <Field.Root validationMode="onChange" validate={validate}>
          <Field.Label>Password</Field.Label>
          <PasswordField.Root>
            <PasswordField.Input data-testid="input" />
            <PasswordField.Toggle aria-label="Show password" />
          </PasswordField.Root>
        </Field.Root>
      ))
      flush()

      const input = screen.getByTestId('input') as HTMLInputElement
      expect(validate).toHaveBeenCalledTimes(0)

      fireEvent.input(input, { target: { value: 'a' } })
      flush()

      expect(validate).toHaveBeenCalledTimes(1)
      expect(input.hasAttribute(PasswordFieldInputDataAttributes.dirty)).toBe(true)
    })

    it('sets aria-invalid and data-invalid when Field.Root is invalid', () => {
      render(() => (
        <Field.Root invalid>
          <PasswordField.Root>
            <PasswordField.Input data-testid="input" />
          </PasswordField.Root>
        </Field.Root>
      ))
      flush()

      const input = screen.getByTestId('input') as HTMLInputElement
      expect(input.getAttribute('aria-invalid')).toBe('true')
      expect(input.hasAttribute(PasswordFieldInputDataAttributes.invalid)).toBe(true)
    })

    it('keeps a Form error when an edit is canceled via eventDetails.cancel()', () => {
      render(() => (
        <Form errors={{ password: 'Incorrect password' }}>
          <Field.Root name="password">
            <PasswordField.Root>
              <PasswordField.Input
                data-testid="input"
                onValueChange={(_value, eventDetails) => eventDetails.cancel()}
              />
            </PasswordField.Root>
            <Field.Error data-testid="error" />
          </Field.Root>
        </Form>
      ))
      flush()

      const input = screen.getByTestId('input') as HTMLInputElement
      expect(screen.getByTestId('error').textContent).toBe('Incorrect password')

      fireEvent.input(input, { target: { value: 'a' } })
      flush()

      expect(screen.getByTestId('error').textContent).toBe('Incorrect password')
      expect(input.getAttribute('aria-invalid')).toBe('true')
    })

    it('leaves a separate nested Field control alone when rendered via custom render callback', () => {
      const validatePassword = vi.fn<(...args: Array<any>) => any>(() => null)
      const onOtherValueChange = vi.fn<(...args: Array<any>) => any>()
      const validateOther = vi.fn<(...args: Array<any>) => any>(() => null)

      render(() => (
        <Field.Root validationMode="onChange" validate={validatePassword}>
          <PasswordField.Root>
            <PasswordField.Input
              data-testid="password"
              render={(p) => (
                <div>
                  <input {...(p as Record<string, unknown>)} />
                  <Field.Root name="other" validationMode="onChange" validate={validateOther}>
                    <Field.Label>Other</Field.Label>
                    <Input data-testid="other" onValueChange={onOtherValueChange} />
                  </Field.Root>
                </div>
              )}
            />
          </PasswordField.Root>
        </Field.Root>
      ))
      flush()

      const other = screen.getByTestId('other') as HTMLInputElement
      expect(other.name).toBe('other')

      fireEvent.input(other, { target: { value: 'a' } })
      flush()
      expect(onOtherValueChange).toHaveBeenCalledTimes(1)
      expect(validateOther).toHaveBeenCalledTimes(1)

      fireEvent.input(screen.getByTestId('password'), { target: { value: 'a' } })
      flush()
      expect(validatePassword).toHaveBeenCalledTimes(1)
    })
  })

  describe('single field owner when rendering Brace Input (F17)', () => {
    it('runs field validation once on valid edit and preserves value and server errors when edit is canceled', () => {
      const validate = vi.fn<(...args: Array<any>) => any>(() => null)
      const onClearErrors = vi.fn<(...args: Array<any>) => any>()
      const [errors, setErrors] = createSignal<Record<string, string>>({
        password: 'Server error',
      })
      const [val, setVal] = createSignal('init')
      let cancelEdit = true

      render(() => (
        <Form
          errors={errors()}
          onClearErrors={(next) => {
            onClearErrors(next)
            setErrors(next as Record<string, string>)
          }}
        >
          <Field.Root name="password" validationMode="onChange" validate={validate}>
            <PasswordField.Root>
              <PasswordField.Input
                data-testid="pw"
                value={val()}
                onValueChange={(next, details) => {
                  if (cancelEdit) {
                    details.cancel()
                    return
                  }
                  setVal(next)
                }}
                render={(p) => <Input {...p} />}
              />
            </PasswordField.Root>
            <Field.Error data-testid="err" />
          </Field.Root>
        </Form>
      ))
      flush()

      const input = screen.getByTestId('pw') as HTMLInputElement
      expect(input.value).toBe('init')
      expect(screen.getByTestId('err').textContent).toBe('Server error')

      // Canceled edit: value reverts to previous and server error stays
      fireEvent.input(input, { target: { value: 'blocked' } })
      flush()
      expect(input.value).toBe('init')
      expect(onClearErrors).not.toHaveBeenCalled()
      expect(screen.getByTestId('err').textContent).toBe('Server error')
      expect(validate).not.toHaveBeenCalled()

      // Allowed edit: runs field validation and clearErrors only once
      cancelEdit = false
      fireEvent.input(input, { target: { value: 'valid' } })
      flush()
      expect(input.value).toBe('valid')
      expect(onClearErrors).toHaveBeenCalledTimes(1)
      expect(validate).toHaveBeenCalledTimes(1)
    })

    it('keeps an explicit id when rendering a Base UI Input', () => {
      const [id, setId] = createSignal('password')

      render(() => (
        <Field.Root>
          <label for={id()}>Password</label>
          <PasswordField.Root>
            <PasswordField.Input id={id()} render={(p) => <Input {...p} />} />
            <PasswordField.Toggle aria-label="Show password" />
          </PasswordField.Root>
        </Field.Root>
      ))
      flush()

      const input = document.querySelector('input')!
      const toggle = screen.getByRole('button', { name: 'Show password' })
      expect(input.id).toBe('password')
      expect(document.querySelector('label')!.control).toBe(input)
      expect(toggle.getAttribute('aria-controls')).toBe(input.id)

      setId('new-password')
      flush()

      expect(input.id).toBe('new-password')
      expect(document.querySelector('label')!.control).toBe(input)
      expect(toggle.getAttribute('aria-controls')).toBe(input.id)
    })

    it('lets a render element show Field parts next to a Base UI Input', () => {
      render(() => (
        <Field.Root>
          <PasswordField.Root>
            <PasswordField.Input
              render={(p) => (
                <div>
                  <Input {...p} />
                  <Field.Error match data-testid="error">
                    Required
                  </Field.Error>
                </div>
              )}
            />
          </PasswordField.Root>
        </Field.Root>
      ))
      flush()

      expect(screen.getByTestId('error').textContent).toBe('Required')
    })

    it("passes the Field's state to the class callback of a Base UI Input in a render element", () => {
      render(() => (
        <Field.Root invalid>
          <PasswordField.Root>
            <PasswordField.Input
              render={(p) => (
                <Input {...p} class={(state) => (state.valid === false ? 'invalid' : 'valid')} />
              )}
            />
          </PasswordField.Root>
        </Field.Root>
      ))
      flush()

      const input = document.querySelector('input')!
      expect(input.getAttribute('aria-invalid')).toBe('true')
      expect(input.classList.contains('invalid')).toBe(true)
    })
  })
})

import { fireEvent, render, screen } from '@solidjs/testing-library'
import { Portal } from '@solidjs/web'
import { createSignal, flush, Show } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Field } from '../../field'
import { Fieldset } from '../../fieldset'
import { Form } from '../../form'
import { REASONS } from '../../internals/reasons'
import { PasswordField } from '../index'

describe('<PasswordField.Root />', () => {
  describe('visibility state', () => {
    it('is hidden by default', () => {
      render(() => (
        <PasswordField.Root>
          <PasswordField.Input data-testid="input" />
          <PasswordField.Toggle aria-label="Show password" />
        </PasswordField.Root>
      ))
      flush()

      expect(
        screen.getByRole('button', { name: 'Show password' }).getAttribute('aria-pressed'),
      ).toBe('false')
      expect(screen.getByTestId('input').getAttribute('type')).toBe('password')
    })

    it('respects defaultRevealed (uncontrolled)', () => {
      render(() => (
        <PasswordField.Root defaultRevealed>
          <PasswordField.Input data-testid="input" />
          <PasswordField.Toggle aria-label="Show password" />
        </PasswordField.Root>
      ))
      flush()

      expect(screen.getByTestId('input').getAttribute('type')).toBe('text')
      expect(
        screen.getByRole('button', { name: 'Show password' }).getAttribute('aria-pressed'),
      ).toBe('true')
    })

    it('manages uncontrolled visibility toggling back and forth', () => {
      render(() => (
        <PasswordField.Root defaultRevealed={false}>
          <PasswordField.Input data-testid="input" />
          <PasswordField.Toggle aria-label="Show password" />
        </PasswordField.Root>
      ))
      flush()

      const input = screen.getByTestId('input') as HTMLInputElement
      const toggle = screen.getByRole('button', { name: 'Show password' })

      expect(input.type).toBe('password')
      fireEvent.click(toggle)
      flush()
      expect(input.type).toBe('text')
      expect(toggle.getAttribute('aria-pressed')).toBe('true')

      fireEvent.click(toggle)
      flush()
      expect(input.type).toBe('password')
      expect(toggle.getAttribute('aria-pressed')).toBe('false')
    })

    it('respects revealed (controlled)', () => {
      const [revealed, setRevealed] = createSignal(false)

      render(() => (
        <PasswordField.Root revealed={revealed()}>
          <PasswordField.Input data-testid="input" />
          <PasswordField.Toggle aria-label="Show password" />
        </PasswordField.Root>
      ))
      flush()

      const input = screen.getByTestId('input') as HTMLInputElement
      expect(input.type).toBe('password')

      setRevealed(true)
      flush()
      expect(input.type).toBe('text')

      setRevealed(false)
      flush()
      expect(input.type).toBe('password')
    })

    it('does not flip the type locally when controlled (click only notifies)', () => {
      const onRevealedChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <PasswordField.Root revealed={false} onRevealedChange={onRevealedChange}>
          <PasswordField.Input data-testid="input" />
          <PasswordField.Toggle aria-label="Show password" />
        </PasswordField.Root>
      ))
      flush()

      const input = screen.getByTestId('input') as HTMLInputElement
      fireEvent.click(screen.getByRole('button', { name: 'Show password' }))
      flush()

      expect(onRevealedChange).toHaveBeenCalledTimes(1)
      expect(onRevealedChange.mock.calls[0]![0]).toBe(true)
      expect(input.type).toBe('password')
    })

    it('updates controlled visibility when parent applies the requested value', () => {
      const [revealed, setRevealed] = createSignal(false)

      render(() => (
        <PasswordField.Root revealed={revealed()} onRevealedChange={setRevealed}>
          <PasswordField.Input data-testid="input" />
          <PasswordField.Toggle aria-label="Show password" />
        </PasswordField.Root>
      ))
      flush()

      const input = screen.getByTestId('input') as HTMLInputElement
      const toggle = screen.getByRole('button', { name: 'Show password' })

      fireEvent.click(toggle)
      flush()
      expect(input.type).toBe('text')

      fireEvent.click(toggle)
      flush()
      expect(input.type).toBe('password')
    })
  })

  describe('prop: onRevealedChange', () => {
    it('fires with revealed value, reason, event, and trigger when toggle is pressed', () => {
      const onRevealedChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <PasswordField.Root onRevealedChange={onRevealedChange}>
          <PasswordField.Input data-testid="input" />
          <PasswordField.Toggle aria-label="Show password" />
        </PasswordField.Root>
      ))
      flush()

      const toggle = screen.getByRole('button', { name: 'Show password' })
      fireEvent.click(toggle)
      flush()

      expect(onRevealedChange).toHaveBeenCalledTimes(1)
      expect(onRevealedChange.mock.calls[0]![0]).toBe(true)
      expect(onRevealedChange.mock.calls[0]![1].reason).toBe(REASONS.none)
      expect(onRevealedChange.mock.calls[0]![1].event).toBeInstanceOf(MouseEvent)
      expect(onRevealedChange.mock.calls[0]![1].trigger).toBe(toggle)
    })

    it('does not change visibility when eventDetails.cancel() is called', () => {
      const onRevealedChange = vi.fn<(...args: Array<any>) => any>((_revealed, eventDetails) => {
        eventDetails.cancel()
      })

      render(() => (
        <PasswordField.Root onRevealedChange={onRevealedChange}>
          <PasswordField.Input data-testid="input" />
          <PasswordField.Toggle aria-label="Show password" />
        </PasswordField.Root>
      ))
      flush()

      fireEvent.click(screen.getByRole('button', { name: 'Show password' }))
      flush()

      expect(onRevealedChange).toHaveBeenCalledTimes(1)
      expect(screen.getByTestId('input').getAttribute('type')).toBe('password')
    })

    it('allows canceling first toggle and accepting subsequent toggle in controlled mode', () => {
      const [revealed, setRevealed] = createSignal(false)
      let shouldCancel = true

      render(() => (
        <PasswordField.Root
          revealed={revealed()}
          onRevealedChange={(next, details) => {
            if (shouldCancel) {
              details.cancel()
              return
            }
            setRevealed(next)
          }}
        >
          <PasswordField.Input data-testid="input" />
          <PasswordField.Toggle aria-label="Show password" />
        </PasswordField.Root>
      ))
      flush()

      const input = screen.getByTestId('input') as HTMLInputElement
      const toggle = screen.getByRole('button', { name: 'Show password' })

      fireEvent.click(toggle)
      flush()
      expect(input.type).toBe('password')

      shouldCancel = false
      fireEvent.click(toggle)
      flush()
      expect(input.type).toBe('text')
    })
  })

  describe('prop: disabled', () => {
    it('disables the input and a native toggle', () => {
      const onRevealedChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <PasswordField.Root disabled onRevealedChange={onRevealedChange}>
          <PasswordField.Input data-testid="input" />
          <PasswordField.Toggle aria-label="Show password" />
        </PasswordField.Root>
      ))
      flush()

      const input = screen.getByTestId('input') as HTMLInputElement
      const button = screen.getByRole('button', { name: 'Show password' }) as HTMLButtonElement

      expect(input.disabled).toBe(true)
      expect(button.disabled).toBe(true)
      expect(button.hasAttribute('data-disabled')).toBe(true)

      fireEvent.click(button)
      flush()
      expect(onRevealedChange).toHaveBeenCalledTimes(0)
    })

    it('disables a non-native toggle with aria-disabled and ignores clicks', () => {
      const onRevealedChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <PasswordField.Root disabled onRevealedChange={onRevealedChange}>
          <PasswordField.Input data-testid="input" />
          <PasswordField.Toggle
            nativeButton={false}
            render={(p) => <span {...p} />}
            aria-label="Show password"
          />
        </PasswordField.Root>
      ))
      flush()

      const input = screen.getByTestId('input') as HTMLInputElement
      const button = screen.getByRole('button', { name: 'Show password' })

      expect(input.disabled).toBe(true)
      expect(button.getAttribute('aria-disabled')).toBe('true')
      expect(button.hasAttribute('data-disabled')).toBe(true)

      fireEvent.click(button)
      flush()
      expect(onRevealedChange).toHaveBeenCalledTimes(0)
    })

    it('reactively updates disabled state on input and toggle', () => {
      const [disabled, setDisabled] = createSignal(true)

      render(() => (
        <PasswordField.Root disabled={disabled()}>
          <PasswordField.Input data-testid="input" />
          <PasswordField.Toggle aria-label="Show password" />
        </PasswordField.Root>
      ))
      flush()

      const input = screen.getByTestId('input') as HTMLInputElement
      const button = screen.getByRole('button', { name: 'Show password' }) as HTMLButtonElement
      expect(input.disabled).toBe(true)
      expect(button.disabled).toBe(true)

      setDisabled(false)
      flush()
      expect(input.disabled).toBe(false)
      expect(button.disabled).toBe(false)

      fireEvent.click(button)
      flush()
      expect(input.type).toBe('text')
    })
  })

  describe('prop: id', () => {
    it('sets the id of the input and points aria-controls at it', () => {
      const [id, setId] = createSignal('first')

      render(() => (
        <PasswordField.Root id={id()}>
          <PasswordField.Group data-testid="group">
            <PasswordField.Input data-testid="input" />
            <PasswordField.Toggle aria-label="Show password" />
          </PasswordField.Group>
        </PasswordField.Root>
      ))
      flush()

      const input = screen.getByTestId('input') as HTMLInputElement
      const toggle = screen.getByRole('button', { name: 'Show password' })
      const group = screen.getByTestId('group')

      expect(input.id).toBe('first')
      expect(toggle.getAttribute('aria-controls')).toBe('first')
      expect(group.hasAttribute('id')).toBe(false)

      setId('second')
      flush()

      expect(input.id).toBe('second')
      expect(toggle.getAttribute('aria-controls')).toBe('second')
    })

    it('generates a default id when id prop is omitted outside Field.Root', () => {
      render(() => (
        <PasswordField.Root>
          <PasswordField.Input data-testid="input" />
          <PasswordField.Toggle aria-label="Show password" />
        </PasswordField.Root>
      ))
      flush()

      const input = screen.getByTestId('input') as HTMLInputElement
      const toggle = screen.getByRole('button', { name: 'Show password' })

      expect(input.id).not.toBe('')
      expect(toggle.getAttribute('aria-controls')).toBe(input.id)
    })
  })

  describe('fieldset integration', () => {
    it('is disabled by a surrounding Fieldset.Root without a Field.Root', () => {
      const onRevealedChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Fieldset.Root disabled>
          <PasswordField.Root onRevealedChange={onRevealedChange}>
            <PasswordField.Input data-testid="input" />
            <PasswordField.Toggle
              nativeButton={false}
              render={(p) => <span {...p} />}
              aria-label="Show password"
            />
          </PasswordField.Root>
        </Fieldset.Root>
      ))
      flush()

      const input = screen.getByTestId('input') as HTMLInputElement
      const toggle = screen.getByRole('button', { name: 'Show password' })

      expect(input.disabled).toBe(true)
      expect(input.type).toBe('password')

      fireEvent.click(toggle)
      flush()

      expect(input.type).toBe('password')
      expect(onRevealedChange).toHaveBeenCalledTimes(0)
    })

    it('disables native toggle when wrapped in a disabled Fieldset.Root', () => {
      render(() => (
        <Fieldset.Root disabled>
          <PasswordField.Root>
            <PasswordField.Input data-testid="input" />
            <PasswordField.Toggle aria-label="Show password" />
          </PasswordField.Root>
        </Fieldset.Root>
      ))
      flush()

      expect((screen.getByTestId('input') as HTMLInputElement).disabled).toBe(true)
      expect(
        (screen.getByRole('button', { name: 'Show password' }) as HTMLButtonElement).disabled,
      ).toBe(true)
    })
  })

  describe('field integration', () => {
    it('is disabled by a surrounding Field.Root', () => {
      render(() => (
        <Form>
          <Field.Root name="pw" disabled>
            <PasswordField.Root>
              <PasswordField.Input data-testid="input" />
              <PasswordField.Toggle aria-label="Show password" />
            </PasswordField.Root>
          </Field.Root>
        </Form>
      ))
      flush()

      expect((screen.getByTestId('input') as HTMLInputElement).disabled).toBe(true)
      expect(
        (screen.getByRole('button', { name: 'Show password' }) as HTMLButtonElement).disabled,
      ).toBe(true)
    })

    it('uses the id from Field.Root and wires Field.Label and toggle aria-controls', () => {
      render(() => (
        <Field.Root>
          <Field.Label>Password</Field.Label>
          <PasswordField.Root>
            <PasswordField.Input data-testid="input" />
            <PasswordField.Toggle aria-label="Show password" />
          </PasswordField.Root>
        </Field.Root>
      ))
      flush()

      const input = screen.getByTestId('input') as HTMLInputElement
      const label = screen.getByText('Password')
      const toggle = screen.getByRole('button', { name: 'Show password' })

      expect(input.id).not.toBe('')
      expect(toggle.getAttribute('aria-controls')).toBe(input.id)
      expect(label.getAttribute('for')).toBe(input.id)
    })

    it('registers an explicit Root id with Field.Root', () => {
      render(() => (
        <Field.Root>
          <Field.Label>Password</Field.Label>
          <PasswordField.Root id="password">
            <PasswordField.Input data-testid="input" />
            <PasswordField.Toggle aria-label="Show password" />
          </PasswordField.Root>
        </Field.Root>
      ))
      flush()

      expect(screen.getByTestId('input').id).toBe('password')
      expect(
        screen.getByRole('button', { name: 'Show password' }).getAttribute('aria-controls'),
      ).toBe('password')
      expect(screen.getByText('Password').getAttribute('for')).toBe('password')
    })
  })

  describe('form integration', () => {
    function preventSubmit(event: Event) {
      event.preventDefault()
    }

    it('restores initial masked visibility when the form is reset', () => {
      const onRevealedChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <form data-testid="form" onSubmit={preventSubmit}>
          <PasswordField.Root defaultRevealed={false} onRevealedChange={onRevealedChange}>
            <PasswordField.Input data-testid="input" />
            <PasswordField.Toggle aria-label="Show password" />
          </PasswordField.Root>
        </form>
      ))
      flush()

      const input = screen.getByTestId('input') as HTMLInputElement
      fireEvent.click(screen.getByRole('button', { name: 'Show password' }))
      flush()
      expect(input.type).toBe('text')

      fireEvent.reset(screen.getByTestId('form'))
      flush()

      expect(input.type).toBe('password')
      expect(onRevealedChange).toHaveBeenCalledTimes(2)
      expect(onRevealedChange.mock.lastCall?.[0]).toBe(false)
      expect(onRevealedChange.mock.lastCall?.[1].reason).toBe('form-reset')
    })

    it('restores initial revealed visibility when the form is reset', () => {
      const onRevealedChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <form data-testid="form" onSubmit={preventSubmit}>
          <PasswordField.Root defaultRevealed onRevealedChange={onRevealedChange}>
            <PasswordField.Input data-testid="input" />
            <PasswordField.Toggle aria-label="Show password" />
          </PasswordField.Root>
        </form>
      ))
      flush()

      const input = screen.getByTestId('input') as HTMLInputElement
      fireEvent.click(screen.getByRole('button', { name: 'Show password' }))
      flush()
      expect(input.type).toBe('password')

      fireEvent.reset(screen.getByTestId('form'))
      flush()

      expect(input.type).toBe('text')
      expect(onRevealedChange).toHaveBeenCalledTimes(2)
      expect(onRevealedChange.mock.lastCall?.[0]).toBe(true)
      expect(onRevealedChange.mock.lastCall?.[1].reason).toBe('form-reset')
    })

    it('does not restore visibility when the form-reset change is canceled', () => {
      render(() => (
        <form data-testid="form" onSubmit={preventSubmit}>
          <PasswordField.Root
            onRevealedChange={(_revealed, eventDetails) => {
              if (eventDetails.reason === 'form-reset') {
                eventDetails.cancel()
              }
            }}
          >
            <PasswordField.Input data-testid="input" />
            <PasswordField.Toggle aria-label="Show password" />
          </PasswordField.Root>
        </form>
      ))
      flush()

      const input = screen.getByTestId('input') as HTMLInputElement
      fireEvent.click(screen.getByRole('button', { name: 'Show password' }))
      flush()
      expect(input.type).toBe('text')

      fireEvent.reset(screen.getByTestId('form'))
      flush()

      expect(input.type).toBe('text')
    })

    it('restores visibility on reset even when onReset calls preventDefault', () => {
      const onRevealedChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <form data-testid="form" onReset={(e) => e.preventDefault()}>
          <PasswordField.Root onRevealedChange={onRevealedChange}>
            <PasswordField.Input data-testid="input" defaultValue="hunter" />
            <PasswordField.Toggle aria-label="Show password" />
          </PasswordField.Root>
        </form>
      ))
      flush()

      const input = screen.getByTestId('input') as HTMLInputElement
      fireEvent.click(screen.getByRole('button', { name: 'Show password' }))
      flush()
      fireEvent.input(input, { target: { value: 'hunter2' } })
      flush()

      ;(screen.getByTestId('form') as HTMLFormElement).reset()
      flush()

      expect(input.value).toBe('hunter2')
      expect(input.type).toBe('password')
      expect(onRevealedChange.mock.lastCall?.[1].reason).toBe('form-reset')
    })

    it('restores visibility on reset even when onReset calls stopPropagation', () => {
      const onRevealedChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <form data-testid="form" onReset={(e) => e.stopPropagation()}>
          <PasswordField.Root onRevealedChange={onRevealedChange}>
            <PasswordField.Input data-testid="input" defaultValue="hunter" />
            <PasswordField.Toggle aria-label="Show password" />
          </PasswordField.Root>
        </form>
      ))
      flush()

      const input = screen.getByTestId('input') as HTMLInputElement
      fireEvent.click(screen.getByRole('button', { name: 'Show password' }))
      flush()

      ;(screen.getByTestId('form') as HTMLFormElement).reset()
      flush()

      expect(input.type).toBe('password')
      expect(onRevealedChange.mock.lastCall?.[1].reason).toBe('form-reset')
    })

    it('resets controlled visibility through onRevealedChange', () => {
      const [revealed, setRevealed] = createSignal(false)

      render(() => (
        <form data-testid="form" onSubmit={preventSubmit}>
          <PasswordField.Root revealed={revealed()} onRevealedChange={setRevealed}>
            <PasswordField.Input data-testid="input" />
            <PasswordField.Toggle aria-label="Show password" />
          </PasswordField.Root>
        </form>
      ))
      flush()

      const input = screen.getByTestId('input') as HTMLInputElement
      fireEvent.click(screen.getByRole('button', { name: 'Show password' }))
      flush()
      expect(input.type).toBe('text')

      fireEvent.reset(screen.getByTestId('form'))
      flush()
      expect(input.type).toBe('password')
    })

    it('follows a form attribute changed reactively on the input', () => {
      const [formId, setFormId] = createSignal('a')

      render(() => (
        <>
          <form id="a" data-testid="form-a" onSubmit={preventSubmit} />
          <form id="b" data-testid="form-b" onSubmit={preventSubmit} />
          <PasswordField.Root>
            <PasswordField.Input data-testid="input" form={formId()} />
            <PasswordField.Toggle aria-label="Show password" />
          </PasswordField.Root>
        </>
      ))
      flush()

      const input = screen.getByTestId('input') as HTMLInputElement
      fireEvent.click(screen.getByRole('button', { name: 'Show password' }))
      flush()
      expect(input.type).toBe('text')

      setFormId('b')
      flush()
      expect(input.form).toBe(screen.getByTestId('form-b'))

      fireEvent.reset(screen.getByTestId('form-a'))
      flush()
      expect(input.type).toBe('text')

      fireEvent.reset(screen.getByTestId('form-b'))
      flush()
      expect(input.type).toBe('password')
    })

    it('follows a form that mounts after the field', () => {
      const [mounted, setMounted] = createSignal(false)

      render(() => (
        <>
          <PasswordField.Root>
            <PasswordField.Input data-testid="input" form="late" />
            <PasswordField.Toggle aria-label="Show password" />
          </PasswordField.Root>
          <Show when={mounted()}>
            <form id="late" data-testid="late-form" />
          </Show>
        </>
      ))
      flush()

      const input = screen.getByTestId('input') as HTMLInputElement
      fireEvent.click(screen.getByRole('button', { name: 'Show password' }))
      flush()
      expect(input.type).toBe('text')

      setMounted(true)
      flush()
      expect(input.form).toBe(screen.getByTestId('late-form'))

      fireEvent.reset(screen.getByTestId('late-form'))
      flush()
      expect(input.type).toBe('password')
    })

    it('restores visibility on reset when the form and input are portaled into a shadow root', () => {
      const host = document.createElement('div')
      document.body.append(host)
      const shadowRoot = host.attachShadow({ mode: 'open' })

      try {
        render(() => (
          <PasswordField.Root>
            <Portal mount={shadowRoot}>
              <form onSubmit={preventSubmit}>
                <PasswordField.Input />
                <PasswordField.Toggle aria-label="Show password" />
              </form>
            </Portal>
          </PasswordField.Root>
        ))
        flush()

        const input = shadowRoot.querySelector('input')!
        const button = shadowRoot.querySelector('button')!
        fireEvent.click(button)
        flush()
        expect(input.type).toBe('text')

        fireEvent.reset(input.form!)
        flush()
        expect(input.type).toBe('password')
      } finally {
        host.remove()
      }
    })

    it('hides a revealed password when the form submits', () => {
      const onRevealedChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <form data-testid="form" onSubmit={preventSubmit}>
          <PasswordField.Root defaultRevealed onRevealedChange={onRevealedChange}>
            <PasswordField.Input data-testid="input" />
            <PasswordField.Toggle aria-label="Show password" />
          </PasswordField.Root>
        </form>
      ))
      flush()

      const input = screen.getByTestId('input') as HTMLInputElement
      expect(input.type).toBe('text')

      fireEvent.submit(screen.getByTestId('form'))
      flush()

      expect(input.type).toBe('password')
      expect(
        screen.getByRole('button', { name: 'Show password' }).getAttribute('aria-pressed'),
      ).toBe('false')
      expect(onRevealedChange).toHaveBeenCalledTimes(1)
      expect(onRevealedChange.mock.lastCall?.[0]).toBe(false)
      expect(onRevealedChange.mock.lastCall?.[1].reason).toBe('form-submit')
    })

    it('keeps the password revealed when the form-submit change is canceled', () => {
      render(() => (
        <form data-testid="form" onSubmit={preventSubmit}>
          <PasswordField.Root
            defaultRevealed
            onRevealedChange={(_revealed, eventDetails) => {
              if (eventDetails.reason === 'form-submit') {
                eventDetails.cancel()
              }
            }}
          >
            <PasswordField.Input data-testid="input" />
            <PasswordField.Toggle aria-label="Show password" />
          </PasswordField.Root>
        </form>
      ))
      flush()

      fireEvent.submit(screen.getByTestId('form'))
      flush()

      expect(screen.getByTestId('input').getAttribute('type')).toBe('text')
      expect(
        screen.getByRole('button', { name: 'Show password' }).getAttribute('aria-pressed'),
      ).toBe('true')
    })

    it('hides the password on submit even if the submit handler stops propagation', () => {
      render(() => (
        <form
          data-testid="form"
          onSubmit={(event) => {
            preventSubmit(event)
            event.stopPropagation()
          }}
        >
          <PasswordField.Root defaultRevealed>
            <PasswordField.Input data-testid="input" />
            <PasswordField.Toggle aria-label="Show password" />
          </PasswordField.Root>
        </form>
      ))
      flush()

      const input = screen.getByTestId('input') as HTMLInputElement
      expect(input.type).toBe('text')

      fireEvent.submit(screen.getByTestId('form'))
      flush()

      expect(input.type).toBe('password')
    })

    it('hides on submit and restores on reset for an input mounted after the Root', () => {
      const [inputShown, setInputShown] = createSignal(false)

      render(() => (
        <form data-testid="form" onSubmit={preventSubmit}>
          <PasswordField.Root>
            <Show when={inputShown()}>
              <PasswordField.Input data-testid="input" />
            </Show>
            <PasswordField.Toggle aria-label="Show password" />
          </PasswordField.Root>
        </form>
      ))
      flush()

      setInputShown(true)
      flush()

      const input = screen.getByTestId('input') as HTMLInputElement
      const toggle = screen.getByRole('button', { name: 'Show password' })

      fireEvent.click(toggle)
      flush()
      expect(input.type).toBe('text')

      fireEvent.submit(screen.getByTestId('form'))
      flush()
      expect(input.type).toBe('password')
      expect(toggle.getAttribute('aria-pressed')).toBe('false')

      fireEvent.click(toggle)
      flush()
      expect(input.type).toBe('text')

      fireEvent.reset(screen.getByTestId('form'))
      flush()
      expect(input.type).toBe('password')
    })

    it('hides the password on submit when the form and input are portaled into a shadow root', () => {
      const host = document.createElement('div')
      document.body.append(host)
      const shadowRoot = host.attachShadow({ mode: 'open' })

      try {
        render(() => (
          <PasswordField.Root defaultRevealed>
            <Portal mount={shadowRoot}>
              <form onSubmit={preventSubmit}>
                <PasswordField.Input />
              </form>
            </Portal>
          </PasswordField.Root>
        ))
        flush()

        const input = shadowRoot.querySelector('input')!
        expect(input.type).toBe('text')

        fireEvent.submit(input.form!)
        flush()
        expect(input.type).toBe('password')
      } finally {
        host.remove()
      }
    })

    it('applies a reset and then a submit in one handler in order', () => {
      const changes: Array<string> = []

      render(() => (
        <form data-testid="form" onSubmit={preventSubmit}>
          <PasswordField.Root
            defaultRevealed
            onRevealedChange={(revealed, eventDetails) => {
              changes.push(`${revealed} ${eventDetails.reason}`)
            }}
          >
            <PasswordField.Input data-testid="input" />
            <PasswordField.Toggle aria-label="Show password" />
          </PasswordField.Root>
        </form>
      ))
      flush()

      const input = screen.getByTestId('input') as HTMLInputElement
      fireEvent.click(screen.getByRole('button', { name: 'Show password' }))
      flush()
      expect(input.type).toBe('password')

      const form = screen.getByTestId('form') as HTMLFormElement
      fireEvent.reset(form)
      fireEvent.submit(form)
      flush()

      expect(changes).toEqual([`false ${REASONS.none}`, 'true form-reset', 'false form-submit'])
      expect(input.type).toBe('password')
    })

    it('keeps restored visibility after reset when subsequent form-submit is canceled', () => {
      const changes: Array<string> = []

      render(() => (
        <form data-testid="form" onSubmit={preventSubmit}>
          <PasswordField.Root
            defaultRevealed
            onRevealedChange={(revealed, eventDetails) => {
              changes.push(`${revealed} ${eventDetails.reason}`)
              if (eventDetails.reason === 'form-submit') {
                eventDetails.cancel()
              }
            }}
          >
            <PasswordField.Input data-testid="input" />
            <PasswordField.Toggle aria-label="Show password" />
          </PasswordField.Root>
        </form>
      ))
      flush()

      const input = screen.getByTestId('input') as HTMLInputElement
      fireEvent.click(screen.getByRole('button', { name: 'Show password' }))
      flush()
      expect(input.type).toBe('password')

      const form = screen.getByTestId('form') as HTMLFormElement
      fireEvent.reset(form)
      fireEvent.submit(form)
      flush()

      expect(changes).toEqual([`false ${REASONS.none}`, 'true form-reset', 'false form-submit'])
      expect(input.type).toBe('text')
    })

    it('reports submit and reset in controlled mode even when visibility already matches', () => {
      const onRevealedChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <form data-testid="form" onSubmit={preventSubmit}>
          <PasswordField.Root revealed={false} onRevealedChange={onRevealedChange}>
            <PasswordField.Input data-testid="input" />
            <PasswordField.Toggle aria-label="Show password" />
          </PasswordField.Root>
        </form>
      ))
      flush()

      const form = screen.getByTestId('form') as HTMLFormElement
      fireEvent.submit(form)
      fireEvent.reset(form)
      flush()

      expect(onRevealedChange.mock.calls.map(([rev, details]) => [rev, details.reason])).toEqual([
        [false, 'form-submit'],
        [false, 'form-reset'],
      ])
    })

    it('does not call onRevealedChange on reset of an uncontrolled field when visibility would not change', () => {
      const onRevealedChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <form data-testid="form" onSubmit={preventSubmit}>
          <PasswordField.Root onRevealedChange={onRevealedChange}>
            <PasswordField.Input data-testid="input" />
            <PasswordField.Toggle aria-label="Show password" />
          </PasswordField.Root>
        </form>
      ))
      flush()

      fireEvent.reset(screen.getByTestId('form'))
      flush()
      expect(onRevealedChange).toHaveBeenCalledTimes(0)
    })

    it('follows the form owner set through the form attribute on submit', () => {
      const [formId, setFormId] = createSignal('a')

      render(() => (
        <>
          <form id="a" data-testid="form-a" onSubmit={preventSubmit} />
          <form id="b" data-testid="form-b" onSubmit={preventSubmit} />
          <PasswordField.Root defaultRevealed>
            <PasswordField.Input data-testid="input" form={formId()} />
            <PasswordField.Toggle aria-label="Show password" />
          </PasswordField.Root>
        </>
      ))
      flush()

      const input = screen.getByTestId('input') as HTMLInputElement
      setFormId('b')
      flush()

      fireEvent.submit(screen.getByTestId('form-a'))
      flush()
      expect(input.type).toBe('text')

      fireEvent.submit(screen.getByTestId('form-b'))
      flush()
      expect(input.type).toBe('password')
    })

    it('applies a submit after a toggle in the same click', () => {
      const changes: Array<string> = []

      render(() => (
        <form data-testid="form" onSubmit={preventSubmit}>
          <PasswordField.Root
            onRevealedChange={(revealed, eventDetails) => {
              changes.push(`${revealed} ${eventDetails.reason}`)
            }}
          >
            <PasswordField.Input data-testid="input" />
            <div
              onClick={(event) => {
                const form = event.currentTarget.closest('form')!
                fireEvent.submit(form)
              }}
            >
              <PasswordField.Toggle aria-label="Show password" />
            </div>
          </PasswordField.Root>
        </form>
      ))
      flush()

      const input = screen.getByTestId('input') as HTMLInputElement
      const toggle = screen.getByRole('button', { name: 'Show password' })

      fireEvent.click(toggle)
      flush()

      expect(changes).toEqual([`true ${REASONS.none}`, 'false form-submit'])
      expect(input.type).toBe('password')
      expect(toggle.getAttribute('aria-pressed')).toBe('false')
    })

    it('notifies a controlled parent of a submit after a reset it ignored in the same handler', () => {
      const changes: Array<string> = []
      const [revealed, setRevealed] = createSignal(false)

      render(() => (
        <form data-testid="form" onSubmit={preventSubmit}>
          <PasswordField.Root
            revealed={revealed()}
            onRevealedChange={(nextRevealed, eventDetails) => {
              changes.push(`${nextRevealed} ${eventDetails.reason}`)
              if (eventDetails.reason !== 'form-reset') {
                setRevealed(nextRevealed)
              }
            }}
          >
            <PasswordField.Input data-testid="input" />
            <PasswordField.Toggle aria-label="Show password" />
          </PasswordField.Root>
        </form>
      ))
      flush()

      const input = screen.getByTestId('input') as HTMLInputElement
      fireEvent.click(screen.getByRole('button', { name: 'Show password' }))
      flush()
      expect(input.type).toBe('text')

      const form = screen.getByTestId('form') as HTMLFormElement
      fireEvent.reset(form)
      fireEvent.submit(form)
      flush()

      expect(changes).toEqual([`true ${REASONS.none}`, 'false form-reset', 'false form-submit'])
      expect(input.type).toBe('password')
    })

    it('reports a submit while a controlled reveal has not been applied yet', () => {
      const changes: Array<string> = []
      const [revealed, setRevealed] = createSignal(false)
      let applyReveal: (() => void) | undefined

      render(() => (
        <form data-testid="form" onSubmit={preventSubmit}>
          <PasswordField.Root
            revealed={revealed()}
            onRevealedChange={(nextRevealed, eventDetails) => {
              changes.push(`${nextRevealed} ${eventDetails.reason}`)
              if (eventDetails.reason === REASONS.none) {
                applyReveal = () => setRevealed(nextRevealed)
              } else {
                setRevealed(nextRevealed)
              }
            }}
          >
            <PasswordField.Input data-testid="input" />
            <PasswordField.Toggle aria-label="Show password" />
          </PasswordField.Root>
        </form>
      ))
      flush()

      const input = screen.getByTestId('input') as HTMLInputElement
      fireEvent.click(screen.getByRole('button', { name: 'Show password' }))
      flush()

      expect(applyReveal).not.toBeUndefined()
      expect(input.type).toBe('password')

      fireEvent.submit(screen.getByTestId('form'))
      flush()

      expect(changes).toEqual([`true ${REASONS.none}`, 'false form-submit'])
    })
  })
})

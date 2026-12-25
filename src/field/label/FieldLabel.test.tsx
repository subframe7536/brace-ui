import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library'
import { Show, createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Field } from '../index'

afterEach(cleanup)

describe('<Field.Label />', () => {
  it('associates native <label> with Field.Control via htmlFor/id', () => {
    render(() => (
      <Field.Root>
        <Field.Label data-testid="label">Username</Field.Label>
        <Field.Control />
      </Field.Root>
    ))

    const label = screen.getByTestId<HTMLLabelElement>('label')
    const input = screen.getByRole<HTMLInputElement>('textbox')
    expect(label.tagName).toBe('LABEL')
    expect(label.htmlFor).toBe(input.id)
  })

  it('associates with a Field.Control that specifies a custom id', () => {
    render(() => (
      <Field.Root>
        <Field.Label data-testid="label">Email</Field.Label>
        <Field.Control id="custom-email-input" />
      </Field.Root>
    ))

    const label = screen.getByTestId<HTMLLabelElement>('label')
    expect(label.htmlFor).toBe('custom-email-input')
  })

  it('supports nativeLabel={false} with custom element and focuses control on click', () => {
    render(() => (
      <Field.Root>
        <Field.Label nativeLabel={false} render={(p) => <span {...p} />} data-testid="label">
          Alias
        </Field.Label>
        <Field.Control />
      </Field.Root>
    ))

    const label = screen.getByTestId('label')
    const input = screen.getByRole<HTMLInputElement>('textbox')
    expect(label.tagName).toBe('SPAN')
    expect(label.hasAttribute('for')).toBe(false)

    fireEvent.click(label)
    expect(document.activeElement).toBe(input)
  })

  it('prevents text selection on double mouseDown on native label', () => {
    render(() => (
      <Field.Root>
        <Field.Label data-testid="label">Double Click</Field.Label>
        <Field.Control />
      </Field.Root>
    ))

    const label = screen.getByTestId('label')
    const event = new MouseEvent('mousedown', { detail: 2, cancelable: true, bubbles: true })
    label.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
  })

  describe('control selection', () => {
    function Fields(props: { first: () => boolean; second: () => boolean }) {
      return (
        <Field.Root>
          <Show when={props.first()}>
            <Field.Control id="a" />
          </Show>
          <Show when={props.second()}>
            <Field.Control id="b" />
          </Show>
          <Field.Label data-testid="label">Label</Field.Label>
        </Field.Root>
      )
    }

    it('keeps the selected control id when another control unmounts', () => {
      const [second, setSecond] = createSignal(true)
      render(() => <Fields first={() => true} second={second} />)

      expect(screen.getByTestId('label').getAttribute('for')).toBe('a')

      setSecond(false)
      flush()

      expect(screen.getByTestId('label').getAttribute('for')).toBe('a')
    })

    it('falls over to the remaining control when the selected one unmounts', () => {
      const [first, setFirst] = createSignal(true)
      render(() => <Fields first={first} second={() => true} />)

      expect(screen.getByTestId('label').getAttribute('for')).toBe('a')

      setFirst(false)
      flush()

      expect(screen.getByTestId('label').getAttribute('for')).toBe('b')
    })
  })

  it('reflects the disabled state from Field.Item', () => {
    render(() => (
      <Field.Root>
        <Field.Item disabled>
          <Field.Label data-testid="label">Label</Field.Label>
        </Field.Item>
      </Field.Root>
    ))

    expect(screen.getByTestId('label').hasAttribute('data-disabled')).toBe(true)
  })

  describe('dev warnings', () => {
    it('does not warn by default', () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

      try {
        render(() => (
          <Field.Root>
            <Field.Control />
            <Field.Label>Label</Field.Label>
          </Field.Root>
        ))

        expect(errorSpy).not.toHaveBeenCalled()
      } finally {
        errorSpy.mockRestore()
      }
    })

    it('does not warn when the render function returns no element', () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

      try {
        render(() => (
          <Field.Root>
            <Field.Label render={() => null}>Label</Field.Label>
          </Field.Root>
        ))

        expect(errorSpy).not.toHaveBeenCalled()
      } finally {
        errorSpy.mockRestore()
      }
    })

    it('errors if nativeLabel=true but ref is not a label', () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

      try {
        render(() => (
          <Field.Root>
            <Field.Control />
            <Field.Label nativeLabel render={(p) => <div {...p} />}>
              Label
            </Field.Label>
          </Field.Root>
        ))

        expect(errorSpy).toHaveBeenCalledTimes(1)
        expect(errorSpy).toHaveBeenCalledWith(
          expect.stringContaining(
            '<Field.Label> expected a <label> element because the `nativeLabel` prop is true.',
          ),
        )
      } finally {
        errorSpy.mockRestore()
      }
    })

    it('errors if nativeLabel=false but ref is a label', () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

      try {
        render(() => (
          <Field.Root>
            <Field.Control />
            <Field.Label nativeLabel={false}>Label</Field.Label>
          </Field.Root>
        ))

        expect(errorSpy).toHaveBeenCalledTimes(1)
        expect(errorSpy).toHaveBeenCalledWith(
          expect.stringContaining(
            '<Field.Label> expected a non-<label> element because the `nativeLabel` prop is false.',
          ),
        )
      } finally {
        errorSpy.mockRestore()
      }
    })
  })

  describe('prop: id', () => {
    it('labels the control with the new id when the id changes', () => {
      const [labelId, setLabelId] = createSignal('first')

      render(() => (
        <Field.Root>
          <Field.Control />
          <Field.Label id={labelId()}>Label</Field.Label>
        </Field.Root>
      ))

      expect(screen.getByRole('textbox').getAttribute('aria-labelledby')).toBe('first')

      setLabelId('second')
      flush()

      expect(screen.getByText('Label').id).toBe('second')
      expect(screen.getByRole('textbox').getAttribute('aria-labelledby')).toBe('second')
    })

    it('generates a default id when id prop is not provided', () => {
      render(() => (
        <Field.Root>
          <Field.Label data-testid="label">Auto ID</Field.Label>
          <Field.Control />
        </Field.Root>
      ))

      expect(screen.getByTestId('label').id).not.toBe('')
    })

    it('uses custom id prop on the rendered label', () => {
      render(() => (
        <Field.Root>
          <Field.Label id="my-label-id" data-testid="label">
            Custom ID
          </Field.Label>
          <Field.Control />
        </Field.Root>
      ))

      expect(screen.getByTestId('label').id).toBe('my-label-id')
    })

    it('updates label id reactively when id prop changes', () => {
      const [labelId, setLabelId] = createSignal('lbl-1')

      render(() => (
        <Field.Root>
          <Field.Label id={labelId()} data-testid="label">
            Reactive ID
          </Field.Label>
          <Field.Control />
        </Field.Root>
      ))

      expect(screen.getByTestId('label').id).toBe('lbl-1')
      setLabelId('lbl-2')
      flush()
      expect(screen.getByTestId('label').id).toBe('lbl-2')
    })
  })

  describe('prop: render', () => {
    it('labels the control with the id of the render element', () => {
      render(() => (
        <Field.Root>
          <Field.Control />
          <Field.Label render={(p) => <label {...p} id="custom" />}>Label</Field.Label>
        </Field.Root>
      ))

      expect(screen.getByText('Label').id).toBe('custom')
      expect(screen.getByRole('textbox').getAttribute('aria-labelledby')).toBe('custom')
    })

    it('does not reference a missing id when the render element removes it', () => {
      render(() => (
        <Field.Root>
          <Field.Control />
          <Field.Label render={(p) => <label {...p} id={undefined} />}>Label</Field.Label>
        </Field.Root>
      ))

      expect(screen.getByText('Label').hasAttribute('id')).toBe(false)
      expect(screen.getByRole('textbox').hasAttribute('aria-labelledby')).toBe(false)
    })

    it('labels the control with the id prop when the render element id goes away', () => {
      type LabelRender = NonNullable<Field.Label.Props['render']>
      const withTemporaryId: LabelRender = (p) => <label {...p} id="temporary" />
      const plain: LabelRender = (p) => <label {...p} />
      // `createSignal(fn)` derives its value, so wrap the function value itself.
      const [renderFn, setRenderFn] = createSignal<LabelRender>(() => withTemporaryId)

      render(() => (
        <Field.Root>
          <Field.Control />
          <Field.Label id="fallback" render={renderFn()}>
            Label
          </Field.Label>
        </Field.Root>
      ))

      expect(screen.getByRole('textbox').getAttribute('aria-labelledby')).toBe('temporary')

      setRenderFn(() => plain)
      flush()

      expect(screen.getByText('Label').id).toBe('fallback')
      expect(screen.getByRole('textbox').getAttribute('aria-labelledby')).toBe('fallback')
    })

    it('supports function render prop receiving props and field state', () => {
      render(() => (
        <Field.Root disabled>
          <Field.Label
            render={(props, state) => (
              <span {...props} data-testid="label" data-dis={String(state.disabled)}>
                Fn Label
              </span>
            )}
            nativeLabel={false}
          />
          <Field.Control />
        </Field.Root>
      ))

      const label = screen.getByTestId('label')
      expect(label.tagName).toBe('SPAN')
      expect(label.getAttribute('data-dis')).toBe('true')
    })
  })

  it('reflects field state data attributes (disabled, touched, dirty, filled, focused, valid, invalid)', () => {
    render(() => (
      <Field.Root validationMode="onBlur">
        <Field.Label data-testid="label">Name</Field.Label>
        <Field.Control required />
      </Field.Root>
    ))

    const label = screen.getByTestId('label')
    const input = screen.getByRole('textbox')

    fireEvent.focus(input)
    expect(label.hasAttribute('data-focused')).toBe(true)

    fireEvent.input(input, { target: { value: 'Jane' } })
    expect(label.hasAttribute('data-dirty')).toBe(true)
    expect(label.hasAttribute('data-filled')).toBe(true)

    fireEvent.blur(input)
    expect(label.hasAttribute('data-focused')).toBe(false)
    expect(label.hasAttribute('data-touched')).toBe(true)
    expect(label.hasAttribute('data-valid')).toBe(true)
  })

  it('reflects data-disabled and data-invalid from Field.Root', () => {
    render(() => (
      <Field.Root disabled invalid>
        <Field.Label data-testid="label">Locked</Field.Label>
        <Field.Control />
      </Field.Root>
    ))

    const label = screen.getByTestId('label')
    expect(label.hasAttribute('data-disabled')).toBe(true)
    expect(label.hasAttribute('data-invalid')).toBe(true)
  })

  it('supports functional class and style props', () => {
    render(() => (
      <Field.Root disabled>
        <Field.Label
          data-testid="label"
          class={(s) => (s.disabled ? 'lbl-dis' : 'lbl-en')}
          style={(s) => ({ 'font-weight': s.disabled ? '400' : '700' })}
        >
          Styled
        </Field.Label>
      </Field.Root>
    ))

    const label = screen.getByTestId('label')
    expect(label.classList.contains('lbl-dis')).toBe(true)
    expect(label.style.fontWeight).toBe('400')
  })

  it('composes user onClick, onMouseDown, and onPointerDown handlers', () => {
    const onClick = vi.fn<() => void>()
    const onMouseDown = vi.fn<() => void>()
    const onPointerDown = vi.fn<() => void>()

    render(() => (
      <Field.Root>
        <Field.Label
          data-testid="label"
          onClick={onClick}
          onMouseDown={onMouseDown}
          onPointerDown={onPointerDown}
        >
          Interactive
        </Field.Label>
        <Field.Control />
      </Field.Root>
    ))

    const label = screen.getByTestId('label')
    fireEvent.pointerDown(label)
    fireEvent.mouseDown(label)
    fireEvent.click(label)

    expect(onPointerDown).toHaveBeenCalledTimes(1)
    expect(onMouseDown).toHaveBeenCalledTimes(1)
    expect(onClick).toHaveBeenCalledTimes(1)
  })
})

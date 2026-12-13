import { fireEvent, render, screen } from '@solidjs/testing-library'
import { Show, createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Checkbox } from '../checkbox'
import { Combobox } from '../combobox'
import { Input } from '../input'
import { NumberField } from '../number-field'
import { Radio } from '../radio'
import { RadioGroup } from '../radio-group'
import { Rating } from '../rating'
import { Slider } from '../slider'
import { Switch } from '../switch'
import { Textarea } from '../textarea'

import { createFormResetListener } from './form-reset'

describe('createFormResetListener', () => {
  it('invokes onReset when the enclosing form is reset', () => {
    const onReset = vi.fn<(...args: Array<any>) => any>()

    function Sample() {
      const [el, setEl] = createSignal<HTMLInputElement | null>(null)
      createFormResetListener(el, onReset)

      return (
        <form data-testid="form">
          <input ref={setEl} />
        </form>
      )
    }

    render(() => <Sample />)
    fireEvent.reset(screen.getByTestId('form'))

    expect(onReset).toHaveBeenCalledTimes(1)
  })

  it('resolves form associated via the HTML `form` attribute outside the form tree', () => {
    const onReset = vi.fn<(...args: Array<any>) => any>()

    function Sample() {
      const [el, setEl] = createSignal<HTMLInputElement | null>(null)
      createFormResetListener(el, onReset)

      return (
        <>
          <form id="external-form" data-testid="external-form" />
          <input ref={setEl} form="external-form" />
        </>
      )
    }

    render(() => <Sample />)
    fireEvent.reset(screen.getByTestId('external-form'))

    expect(onReset).toHaveBeenCalledTimes(1)
  })

  it('rebinds when the tracked element switches forms and cleans up on unmount', () => {
    const onReset = vi.fn<(...args: Array<any>) => any>()
    const [activeForm, setActiveForm] = createSignal<'a' | 'b'>('a')
    const [mounted, setMounted] = createSignal(true)

    function TrackedControl() {
      const [inputA, setInputA] = createSignal<HTMLInputElement | null>(null)
      const [inputB, setInputB] = createSignal<HTMLInputElement | null>(null)

      createFormResetListener(() => (activeForm() === 'a' ? inputA() : inputB()), onReset)

      return (
        <>
          <form data-testid="form-a">
            <input ref={setInputA} />
          </form>
          <form data-testid="form-b">
            <input ref={setInputB} />
          </form>
        </>
      )
    }

    render(() => (
      <Show when={mounted()}>
        <TrackedControl />
      </Show>
    ))

    const formA = screen.getByTestId('form-a')
    const formB = screen.getByTestId('form-b')

    fireEvent.reset(formA)
    expect(onReset).toHaveBeenCalledTimes(1)

    fireEvent.reset(formB)
    expect(onReset).toHaveBeenCalledTimes(1)

    setActiveForm('b')
    flush()

    fireEvent.reset(formA)
    expect(onReset).toHaveBeenCalledTimes(1)

    fireEvent.reset(formB)
    expect(onReset).toHaveBeenCalledTimes(2)

    setMounted(false)
    flush()

    fireEvent.reset(formB)
    expect(onReset).toHaveBeenCalledTimes(2)
  })

  it('ignores reset events that have already been canceled via preventDefault()', () => {
    const onReset = vi.fn<(...args: Array<any>) => any>()

    function Sample() {
      const [el, setEl] = createSignal<HTMLInputElement | null>(null)
      createFormResetListener(el, onReset)

      return (
        <form
          data-testid="form"
          onReset={(event) => {
            event.preventDefault()
          }}
        >
          <input ref={setEl} />
        </form>
      )
    }

    render(() => <Sample />)
    fireEvent.reset(screen.getByTestId('form'))

    expect(onReset).not.toHaveBeenCalled()
  })

  it('honors preventDefault() from a listener registered after the control mounts', async () => {
    const onReset = vi.fn<(...args: Array<any>) => any>()

    function Sample() {
      const [el, setEl] = createSignal<HTMLInputElement | null>(null)
      createFormResetListener(el, onReset)
      return (
        <form data-testid="form">
          <input ref={setEl} />
        </form>
      )
    }

    render(() => <Sample />)
    const form = screen.getByTestId('form')
    form.addEventListener('reset', (event) => {
      event.preventDefault()
    })

    fireEvent.reset(form)
    await Promise.resolve()
    expect(onReset).not.toHaveBeenCalled()
  })

  it('honors preventDefault() from an ancestor bubble listener', async () => {
    const onReset = vi.fn<(...args: Array<any>) => any>()

    function Sample() {
      const [el, setEl] = createSignal<HTMLInputElement | null>(null)
      createFormResetListener(el, onReset)
      return (
        <div
          onReset={(event) => {
            event.preventDefault()
          }}
        >
          <form data-testid="form">
            <input ref={setEl} />
          </form>
        </div>
      )
    }

    render(() => <Sample />)
    fireEvent.reset(screen.getByTestId('form'))
    await Promise.resolve()
    expect(onReset).not.toHaveBeenCalled()
  })

  it('still fires via microtask fallback when stopPropagation() is called without preventDefault()', async () => {
    const onReset = vi.fn<(...args: Array<any>) => any>()

    function Sample() {
      const [el, setEl] = createSignal<HTMLInputElement | null>(null)
      createFormResetListener(el, onReset)
      return (
        <form
          data-testid="form"
          onReset={(event) => {
            event.stopPropagation()
          }}
        >
          <input ref={setEl} />
        </form>
      )
    }

    render(() => <Sample />)
    fireEvent.reset(screen.getByTestId('form'))
    await Promise.resolve()
    expect(onReset).toHaveBeenCalledTimes(1)
  })

  it('resets uncontrolled controls synchronously for immediate submission while preserving controlled values', () => {
    const [controlled, setControlled] = createSignal('controlled-value')
    const submitted: Array<Record<string, FormDataEntryValue>> = []

    render(() => (
      <form
        data-testid="form"
        onSubmit={(event) => {
          event.preventDefault()
          submitted.push(Object.fromEntries(new FormData(event.currentTarget).entries()))
        }}
      >
        <Input name="uncontrolled" defaultValue="initial" data-testid="u" />
        <Input
          name="controlled"
          value={controlled()}
          onValueChange={(v) => setControlled(v)}
          data-testid="c"
        />
      </form>
    ))

    const form = screen.getByTestId('form') as HTMLFormElement
    const uncontrolledInput = screen.getByTestId('u') as HTMLInputElement
    fireEvent.input(uncontrolledInput, { target: { value: 'edited' } })
    expect(uncontrolledInput.value).toBe('edited')

    // Synchronous reset followed immediately by submit.
    form.reset()
    fireEvent.submit(form)

    expect(submitted).toEqual([
      {
        uncontrolled: 'initial',
        controlled: 'controlled-value',
      },
    ])
  })

  it('preserves updated controlled Input, Textarea, and NumberField values on stopPropagation() + native form.reset() + immediate FormData', () => {
    const [text, setText] = createSignal('v1')
    const [notes, setNotes] = createSignal('n1')
    const [amount, setAmount] = createSignal<number | null>(10)

    render(() => (
      <form
        data-testid="form"
        onReset={(event) => {
          event.stopPropagation()
        }}
      >
        <Input name="text" value={text()} onValueChange={(v) => setText(v)} />
        <Textarea name="notes" value={notes()} onValueChange={(v) => setNotes(v)} />
        <NumberField.Root name="amount" value={amount()} onValueChange={(v) => setAmount(v)}>
          <NumberField.Input />
        </NumberField.Root>
      </form>
    ))
    flush()

    // Update controlled values after initial mount so they diverge from mount-time defaults.
    setText('v2-updated')
    setNotes('n2-updated')
    setAmount(42)
    flush()

    const form = screen.getByTestId('form') as HTMLFormElement
    form.reset()
    const snapshot = Object.fromEntries(new FormData(form).entries())

    expect(snapshot).toEqual({
      text: 'v2-updated',
      notes: 'n2-updated',
      amount: '42',
    })
  })

  it('safely skips when the element has no associated form', () => {
    const onReset = vi.fn<(...args: Array<any>) => any>()

    function OrphanControl() {
      const [el, setEl] = createSignal<HTMLDivElement | null>(null)
      createFormResetListener(el, onReset)
      return <div ref={setEl}>No form</div>
    }

    expect(() => render(() => <OrphanControl />)).not.toThrow()
    expect(onReset).not.toHaveBeenCalled()
  })
})

describe('unified form-reset contract across controls', () => {
  it('skips onCheckedChange on form reset when Switch and Checkbox are already at defaultChecked', () => {
    const onSwitchChange = vi.fn<(...args: Array<any>) => void>()
    const onCheckboxChange = vi.fn<(...args: Array<any>) => void>()

    render(() => (
      <form data-testid="form">
        <Switch.Root
          name="sw"
          defaultChecked={true}
          onCheckedChange={onSwitchChange}
          data-testid="sw"
        />
        <Checkbox.Root
          name="cb"
          defaultChecked={false}
          onCheckedChange={onCheckboxChange}
          data-testid="cb"
        />
      </form>
    ))
    flush()

    const form = screen.getByTestId('form') as HTMLFormElement
    form.reset()
    flush()

    expect(onSwitchChange).not.toHaveBeenCalled()
    expect(onCheckboxChange).not.toHaveBeenCalled()

    // Toggle both, then reset -> each fires once with reason 'none'
    fireEvent.click(screen.getByTestId('sw'))
    fireEvent.click(screen.getByTestId('cb'))
    flush()
    onSwitchChange.mockClear()
    onCheckboxChange.mockClear()

    form.reset()
    flush()

    expect(onSwitchChange).toHaveBeenCalledTimes(1)
    expect(onSwitchChange.mock.calls[0]?.[0]).toBe(true)
    expect(onSwitchChange.mock.calls[0]?.[1]?.reason).toBe('none')

    expect(onCheckboxChange).toHaveBeenCalledTimes(1)
    expect(onCheckboxChange.mock.calls[0]?.[0]).toBe(false)
    expect(onCheckboxChange.mock.calls[0]?.[1]?.reason).toBe('none')
  })

  it('preserves controlled Switch and Checkbox values in FormData after form.reset()', () => {
    render(() => (
      <form data-testid="form">
        <Switch.Root name="sw" checked={true} value="yes" />
        <Checkbox.Root name="cb" checked={true} value="accepted" />
      </form>
    ))
    flush()

    const form = screen.getByTestId('form') as HTMLFormElement
    form.reset()
    flush()

    const fd = new FormData(form)
    expect(fd.get('sw')).toBe('yes')
    expect(fd.get('cb')).toBe('accepted')
  })

  it('respects canceled reset events across controls', () => {
    const onSwitchChange = vi.fn<(...args: Array<any>) => void>()
    const onRadioChange = vi.fn<(...args: Array<any>) => void>()
    const onRatingChange = vi.fn<(...args: Array<any>) => void>()

    render(() => (
      <form
        data-testid="form"
        onReset={(e) => {
          e.preventDefault()
        }}
      >
        <Switch.Root
          name="sw"
          defaultChecked={false}
          onCheckedChange={onSwitchChange}
          data-testid="sw"
        />
        <RadioGroup name="rg" defaultValue="a" onValueChange={onRadioChange}>
          <Radio.Root value="a" data-testid="ra" />
          <Radio.Root value="b" data-testid="rb" />
        </RadioGroup>
        <Rating.Root name="rt" defaultValue={1} onValueChange={onRatingChange}>
          <Rating.Item index={0} data-testid="rt-1" />
          <Rating.Item index={2} data-testid="rt-3" />
        </Rating.Root>
      </form>
    ))
    flush()

    fireEvent.click(screen.getByTestId('sw'))
    fireEvent.click(screen.getByTestId('rb'))
    fireEvent.click(screen.getByTestId('rt-3'))
    flush()

    onSwitchChange.mockClear()
    onRadioChange.mockClear()
    onRatingChange.mockClear()

    const form = screen.getByTestId('form') as HTMLFormElement
    form.reset()
    flush()

    expect(onSwitchChange).not.toHaveBeenCalled()
    expect(onRadioChange).not.toHaveBeenCalled()
    expect(onRatingChange).not.toHaveBeenCalled()
    expect(screen.getByTestId('sw').getAttribute('aria-checked')).toBe('true')
    expect(screen.getByTestId('rb').getAttribute('aria-checked')).toBe('true')
  })

  it('skips Slider onValueChange on form reset when value is unchanged', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => void>()

    render(() => (
      <form data-testid="form">
        <Slider.Root name="sl" defaultValue={40} onValueChange={onValueChange}>
          <Slider.Control>
            <Slider.Track>
              <Slider.Thumb />
            </Slider.Track>
          </Slider.Control>
        </Slider.Root>
      </form>
    ))
    flush()

    const form = screen.getByTestId('form') as HTMLFormElement
    form.reset()
    flush()

    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('keeps details.cancel() local to the rejecting control without aborting sibling form reset', async () => {
    render(() => (
      <form data-testid="form">
        <Switch.Root
          name="sw"
          value="on"
          defaultChecked={false}
          data-testid="sw"
          onCheckedChange={(_checked, details) => {
            if (details.event?.type === 'reset') {
              details.cancel()
            }
          }}
        />
        <Checkbox.Root name="cb" value="yes" defaultChecked={false} data-testid="cb" />
        <Input name="txt" defaultValue="initial" data-testid="txt" />
      </form>
    ))
    flush()

    // Mutate all three controls away from their defaults
    fireEvent.click(screen.getByTestId('sw'))
    fireEvent.click(screen.getByTestId('cb'))
    const txt = screen.getByTestId('txt') as HTMLInputElement
    fireEvent.input(txt, { target: { value: 'changed' } })
    flush()

    const form = screen.getByTestId('form') as HTMLFormElement
    form.reset()
    // Immediate FormData check right after form.reset()
    const fd = new FormData(form)
    expect(fd.get('sw')).toBe('on')
    expect(fd.get('cb')).toBeNull()
    expect(fd.get('txt')).toBe('initial')

    await Promise.resolve()
    flush()

    expect(screen.getByTestId('sw').getAttribute('aria-checked')).toBe('true')
    expect(screen.getByTestId('cb').getAttribute('aria-checked')).toBe('false')
    expect(txt.value).toBe('initial')
  })

  it('keeps Combobox selectedValue and inputValue reset cancellation local to each channel', async () => {
    render(() => (
      <form data-testid="form">
        <Combobox.Root
          name="fruit"
          items={['Apple', 'Banana']}
          defaultValue="Apple"
          defaultInputValue="Apple"
          onInputValueChange={(_val, details) => {
            if (details.reason === 'none') {
              details.cancel()
            }
          }}
        >
          <Combobox.Input data-testid="cb-input" />
          <Combobox.Popup>
            <Combobox.List>
              <Combobox.Item value="Apple">Apple</Combobox.Item>
              <Combobox.Item value="Banana">Banana</Combobox.Item>
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Root>
        <Input name="sibling" defaultValue="base" data-testid="sibling" />
      </form>
    ))
    flush()

    const cbInput = screen.getByTestId('cb-input') as HTMLInputElement
    const sibling = screen.getByTestId('sibling') as HTMLInputElement
    fireEvent.input(cbInput, { target: { value: 'Ban' } })
    fireEvent.input(sibling, { target: { value: 'edited' } })
    flush()

    const form = screen.getByTestId('form') as HTMLFormElement
    form.reset()
    const fd = new FormData(form)
    // Sibling still resets normally; Combobox inputValue stays 'Ban' because its channel canceled
    expect(fd.get('sibling')).toBe('base')
    expect(cbInput.value).toBe('Ban')

    await Promise.resolve()
    flush()
    expect(cbInput.value).toBe('Ban')
    expect(sibling.value).toBe('base')
  })
})

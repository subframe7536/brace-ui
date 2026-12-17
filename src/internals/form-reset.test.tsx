import { fireEvent, render, screen } from '@solidjs/testing-library'
import { Show, createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Checkbox } from '../checkbox'
import { CheckboxGroup } from '../checkbox-group'
import { Combobox } from '../combobox'
import { Input } from '../input'
import { NumberField } from '../number-field'
import { Radio } from '../radio'
import { RadioGroup } from '../radio-group'
import { Rating } from '../rating'
import { Slider } from '../slider'
import { Switch } from '../switch'
import { Textarea } from '../textarea'

import { createFormResetListener, preserveNativeControlOnReset } from './form-reset'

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

  it('honors preventDefault() from a window bubble reset listener registered after mount without invoking onReset', async () => {
    const onReset = vi.fn<(...args: Array<any>) => any>()
    const onLateCancel = vi.fn<(...args: Array<any>) => any>()

    function Sample() {
      const [el, setEl] = createSignal<HTMLInputElement | null>(null)
      createFormResetListener(el, onReset, undefined, { onLateCancel })
      return (
        <form data-testid="form">
          <input ref={setEl} />
        </form>
      )
    }

    render(() => <Sample />)
    const cancel = (event: Event) => {
      event.preventDefault()
    }
    window.addEventListener('reset', cancel)
    try {
      const resetEvent = new Event('reset', { bubbles: true, cancelable: true })
      screen.getByTestId('form').dispatchEvent(resetEvent)
      expect(resetEvent.defaultPrevented).toBe(true)
      expect(onReset).not.toHaveBeenCalled()
      await Promise.resolve()
      expect(onLateCancel).not.toHaveBeenCalled()
    } finally {
      window.removeEventListener('reset', cancel)
    }
  })

  it('defers onLateCancel to a macrotask when eventPhase is still active during microtask checkpoint', async () => {
    const onReset = vi.fn<(...args: Array<any>) => any>()
    const onLateCancel = vi.fn<(...args: Array<any>) => any>()

    function Sample() {
      const [el, setEl] = createSignal<HTMLInputElement | null>(null)
      createFormResetListener(el, onReset, undefined, { onLateCancel })
      return (
        <form data-testid="form">
          <input ref={setEl} />
        </form>
      )
    }

    render(() => <Sample />)
    const form = screen.getByTestId('form')
    let simulatedPhase: number = Event.BUBBLING_PHASE
    const resetEvent = new Event('reset', { bubbles: true, cancelable: true })
    Object.defineProperty(resetEvent, 'eventPhase', {
      configurable: true,
      get: () => simulatedPhase,
    })

    form.dispatchEvent(resetEvent)
    expect(onReset).toHaveBeenCalledTimes(1)

    // Inter-listener microtask runs while eventPhase is still active and before late preventDefault
    await Promise.resolve()
    expect(onLateCancel).not.toHaveBeenCalled()

    // Late window listener cancels and browser finishes dispatch (eventPhase -> 0)
    resetEvent.preventDefault()
    simulatedPhase = Event.NONE

    await new Promise<void>((resolve) => {
      setTimeout(resolve, 10)
    })
    expect(onLateCancel).toHaveBeenCalledTimes(1)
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

    // Toggle both, then reset -> neither fires onCheckedChange (matching Base UI)
    fireEvent.click(screen.getByTestId('sw'))
    fireEvent.click(screen.getByTestId('cb'))
    flush()
    onSwitchChange.mockClear()
    onCheckboxChange.mockClear()

    form.reset()
    flush()

    expect(onSwitchChange).not.toHaveBeenCalled()
    expect(onCheckboxChange).not.toHaveBeenCalled()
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
        <Textarea
          name="memo"
          defaultValue="memo-init"
          data-testid="memo"
          onValueChange={(_val, details) => {
            if (details.event?.type === 'reset') {
              details.cancel()
            }
          }}
        />
        <Input name="txt" defaultValue="initial" data-testid="txt" />
      </form>
    ))
    flush()

    const memo = screen.getByTestId('memo') as HTMLTextAreaElement
    const txt = screen.getByTestId('txt') as HTMLInputElement
    memo.value = 'memo-changed'
    fireEvent.input(memo)
    fireEvent.input(txt, { target: { value: 'changed' } })
    flush()

    const form = screen.getByTestId('form') as HTMLFormElement
    form.reset()
    // Immediate FormData check right after form.reset()
    const fd = new FormData(form)
    expect(fd.get('memo')).toBe('memo-changed')
    expect(fd.get('txt')).toBe('initial')

    await Promise.resolve()
    flush()

    expect(memo.value).toBe('memo-changed')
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

  it('does not overwrite a synchronous controlled update after form.reset() and handles consecutive resets in the same task', async () => {
    const [val, setVal] = createSignal('A')
    const [checked, setChecked] = createSignal(false)
    const [radio, setRadio] = createSignal('b')

    render(() => (
      <form data-testid="form">
        <Input
          name="txt"
          defaultValue="init"
          value={val()}
          onValueChange={(v) => setVal(v)}
          data-testid="ctrl-input"
        />
        <Checkbox.Root
          name="cb"
          value="yes"
          defaultChecked={false}
          checked={checked()}
          onCheckedChange={(c) => setChecked(c)}
          data-testid="ctrl-cb"
        />
        <RadioGroup
          name="rg"
          defaultValue="a"
          value={radio()}
          onValueChange={(v) => setRadio(String(v))}
        >
          <Radio.Root value="a" data-testid="ctrl-ra" />
          <Radio.Root value="b" data-testid="ctrl-rb" />
        </RadioGroup>
      </form>
    ))
    flush()

    const form = screen.getByTestId('form') as HTMLFormElement
    const input = screen.getByTestId('ctrl-input') as HTMLInputElement
    const cbHidden = form.querySelector('input[type="checkbox"][name="cb"]') as HTMLInputElement

    // Transition controlled checkbox away from mount-time defaultChecked (false -> true)
    setChecked(true)
    flush()

    // Trigger consecutive resets in the same task, then immediately update controlled value A -> B
    form.reset()
    form.reset()
    const immediateFd = new FormData(form)
    expect(immediateFd.get('txt')).toBe('A')
    expect(immediateFd.get('cb')).toBe('yes')
    expect(immediateFd.get('rg')).toBe('b')

    setVal('B')
    flush()
    expect(input.value).toBe('B')

    // After microtasks run, the stale preservation microtask must NOT overwrite 'B' back to 'A'
    await Promise.resolve()
    await Promise.resolve()
    flush()

    expect(input.value).toBe('B')
    expect(cbHidden.checked).toBe(true)

    // Direct preserveNativeControlOnReset consecutive-reset + sync-mutation check verifies origDefault restoration
    const rawForm = document.createElement('form')
    const rawInput = document.createElement('input')
    rawInput.defaultValue = 'orig-default'
    rawInput.value = 'A'
    const rawCheck = document.createElement('input')
    rawCheck.type = 'checkbox'
    rawCheck.defaultChecked = false
    rawCheck.checked = true
    rawForm.append(rawInput)
    rawForm.append(rawCheck)
    document.body.append(rawForm)
    try {
      rawForm.addEventListener('reset', (event) => {
        preserveNativeControlOnReset(rawInput, undefined, event.target as HTMLFormElement)
        preserveNativeControlOnReset(rawCheck, undefined, event.target as HTMLFormElement)
      })
      rawForm.reset()
      rawForm.reset()
      expect(rawInput.value).toBe('A')
      expect(rawCheck.checked).toBe(true)
      rawInput.value = 'B'
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 0)
      })
      expect(rawInput.value).toBe('B')
      expect(rawInput.defaultValue).toBe('orig-default')
      expect(rawCheck.checked).toBe(true)
      expect(rawCheck.defaultChecked).toBe(false)
    } finally {
      rawForm.remove()
    }

    const postMicrotaskFd = new FormData(form)
    expect(postMicrotaskFd.get('txt')).toBe('B')
    expect(postMicrotaskFd.get('cb')).toBe('yes')
    expect(postMicrotaskFd.get('rg')).toBe('b')
  })

  it('preserves cross-realm iframe inputs and avoids clobbering nested independent groups or foreign-form inputs', async () => {
    // 1. Cross-realm iframe preservation check
    const iframe = document.createElement('iframe')
    document.body.append(iframe)
    try {
      const idoc = iframe.contentDocument!
      const iform = idoc.createElement('form')
      const itext = idoc.createElement('input')
      itext.name = 'cross_text'
      itext.defaultValue = 'orig'
      itext.value = 'kept'
      const icheck = idoc.createElement('input')
      icheck.type = 'checkbox'
      icheck.name = 'cross_check'
      icheck.defaultChecked = false
      icheck.checked = true
      iform.append(itext)
      iform.append(icheck)
      idoc.body.append(iform)

      iform.addEventListener('reset', (event) => {
        preserveNativeControlOnReset(itext, undefined, event.target as HTMLFormElement)
        preserveNativeControlOnReset(icheck, undefined, event.target as HTMLFormElement)
      })

      iform.reset()
      expect(itext.value).toBe('kept')
      expect(icheck.checked).toBe(true)

      await new Promise<void>((resolve) => {
        setTimeout(resolve, 0)
      })
      expect(itext.value).toBe('kept')
      expect(itext.defaultValue).toBe('orig')
      expect(icheck.checked).toBe(true)
      expect(icheck.defaultChecked).toBe(false)
    } finally {
      iframe.remove()
    }

    // 2. Nested independent CheckboxGroup & foreign-form input isolation
    const [outerVal, setOuterVal] = createSignal(['outer-a'])
    render(() => (
      <>
        <form id="foreign-form" data-testid="foreign-form" />
        <form data-testid="host-form">
          <CheckboxGroup
            value={outerVal()}
            onValueChange={(next) => setOuterVal(next)}
            data-testid="outer-group"
          >
            <Checkbox.Root name="outer" value="outer-a" data-testid="outer-a" />
            <CheckboxGroup defaultValue={[]} data-testid="inner-group">
              <Checkbox.Root name="inner" value="inner-a" data-testid="inner-a" />
            </CheckboxGroup>
            <input
              type="text"
              name="foreign"
              form="foreign-form"
              defaultValue="foreign-init"
              data-testid="foreign-input"
            />
          </CheckboxGroup>
        </form>
      </>
    ))
    flush()

    // Mutate nested uncontrolled inner checkbox and foreign-form input
    fireEvent.click(screen.getByTestId('inner-a'))
    const foreignInput = screen.getByTestId('foreign-input') as HTMLInputElement
    foreignInput.value = 'foreign-edited'
    flush()

    const hostForm = screen.getByTestId('host-form') as HTMLFormElement
    hostForm.reset()
    await Promise.resolve()
    flush()

    // Controlled outer group and uncontrolled nested inner group preserve managed state,
    // and foreign-form input is untouched by hostForm reset
    expect(screen.getByTestId('outer-a').getAttribute('aria-checked')).toBe('true')
    expect(screen.getByTestId('inner-a').getAttribute('aria-checked')).toBe('true')
    expect(foreignInput.value).toBe('foreign-edited')
    expect(foreignInput.defaultValue).toBe('foreign-init')
  })

  it('restores true default baselines on reject -> accept consecutive resets in the same task', async () => {
    let cancelNext = false
    const inputCalls: Array<string> = []
    const omittedInputCalls: Array<string> = []
    const textareaCalls: Array<string> = []
    const checkboxCalls: Array<boolean> = []
    const radioCalls: Array<unknown> = []

    render(() => (
      <form data-testid="seq-form">
        <Input
          name="explicit_txt"
          defaultValue="initial"
          onValueChange={(next, details) => {
            inputCalls.push(next)
            if (cancelNext) {
              details.cancel()
            }
          }}
          data-testid="seq-input"
        />
        <Input
          name="omitted_txt"
          onValueChange={(next, details) => {
            omittedInputCalls.push(next)
            if (cancelNext) {
              details.cancel()
            }
          }}
          data-testid="seq-omitted-input"
        />
        <Textarea
          name="memo"
          defaultValue="memo-init"
          onValueChange={(next, details) => {
            textareaCalls.push(next)
            if (cancelNext) {
              details.cancel()
            }
          }}
          data-testid="seq-textarea"
        />
        <Checkbox.Root
          name="agree"
          value="yes"
          defaultChecked={false}
          onCheckedChange={(next, details) => {
            checkboxCalls.push(next)
            if (cancelNext) {
              details.cancel()
            }
          }}
          data-testid="seq-checkbox"
        />
        <RadioGroup
          name="choice"
          defaultValue="a"
          onValueChange={(next, details) => {
            radioCalls.push(next)
            if (cancelNext) {
              details.cancel()
            }
          }}
        >
          <Radio.Root value="a" data-testid="seq-ra" />
          <Radio.Root value="b" data-testid="seq-rb" />
        </RadioGroup>
      </form>
    ))
    flush()

    const form = screen.getByTestId('seq-form') as HTMLFormElement
    const input = screen.getByTestId('seq-input') as HTMLInputElement
    const omittedInput = screen.getByTestId('seq-omitted-input') as HTMLInputElement
    const textarea = screen.getByTestId('seq-textarea') as HTMLTextAreaElement
    const checkbox = screen.getByTestId('seq-checkbox')
    const checkboxNative = form.querySelector(
      'input[type="checkbox"][name="agree"]',
    ) as HTMLInputElement
    const radioA = screen.getByTestId('seq-ra')
    const radioB = screen.getByTestId('seq-rb')
    const radioANative = form.querySelector('input[type="radio"][value="a"]') as HTMLInputElement
    const radioBNative = form.querySelector('input[type="radio"][value="b"]') as HTMLInputElement

    // Establish native HTML default baseline on omitted-defaultValue Input, then mutate all controls
    omittedInput.defaultValue = 'html-init'
    omittedInput.value = 'html-init'

    input.value = 'edited'
    fireEvent.input(input)
    omittedInput.value = 'omitted-edited'
    fireEvent.input(omittedInput)
    textarea.value = 'memo-edited'
    fireEvent.input(textarea)
    fireEvent.click(checkbox)
    fireEvent.click(radioB)
    flush()

    // Clear setup callback calls so we only observe reset callbacks
    inputCalls.length = 0
    omittedInputCalls.length = 0
    textareaCalls.length = 0
    checkboxCalls.length = 0
    radioCalls.length = 0

    // 1st reset: Textarea rejects reset -> native value preserved; Base UI-parity controls
    // (Input, Checkbox, RadioGroup) do not invoke reset callbacks, while Checkbox/RadioGroup keep
    // native checked/defaultChecked and FormData aligned with managed state
    cancelNext = true
    form.reset()
    const afterRejectFd = new FormData(form)
    expect(afterRejectFd.get('explicit_txt')).toBe('initial')
    expect(afterRejectFd.get('omitted_txt')).toBe('html-init')
    expect(afterRejectFd.get('memo')).toBe('memo-edited')

    // 2nd reset in the SAME task (before microtasks): Textarea accepts -> must restore true original default
    cancelNext = false
    form.reset()
    flush()

    expect(inputCalls).toEqual([])
    expect(omittedInputCalls).toEqual([])
    expect(textareaCalls).toEqual(['memo-init', 'memo-init'])
    expect(checkboxCalls).toEqual([])
    expect(radioCalls).toEqual([])

    // Immediate post-reset DOM, reactive state, default baselines, and FormData assertions
    expect(input.value).toBe('initial')
    expect(input.defaultValue).toBe('initial')
    expect(omittedInput.value).toBe('html-init')
    expect(omittedInput.defaultValue).toBe('html-init')
    expect(textarea.value).toBe('memo-init')
    expect(textarea.defaultValue).toBe('memo-init')
    expect(checkbox.getAttribute('aria-checked')).toBe('true')
    expect(checkboxNative.checked).toBe(true)
    expect(checkboxNative.defaultChecked).toBe(true)
    expect(radioA.getAttribute('aria-checked')).toBe('false')
    expect(radioB.getAttribute('aria-checked')).toBe('true')
    expect(radioANative.checked).toBe(false)
    expect(radioANative.defaultChecked).toBe(false)
    expect(radioBNative.checked).toBe(true)
    expect(radioBNative.defaultChecked).toBe(true)

    const immediateFd = new FormData(form)
    expect(immediateFd.get('explicit_txt')).toBe('initial')
    expect(immediateFd.get('omitted_txt')).toBe('html-init')
    expect(immediateFd.get('memo')).toBe('memo-init')
    expect(immediateFd.get('agree')).toBe('yes')
    expect(immediateFd.get('choice')).toBe('b')

    // After macrotasks run, invalidated preservation tasks must not disturb restored state
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 0)
    })
    flush()

    expect(input.value).toBe('initial')
    expect(input.defaultValue).toBe('initial')
    expect(omittedInput.value).toBe('html-init')
    expect(omittedInput.defaultValue).toBe('html-init')
    expect(textarea.value).toBe('memo-init')
    expect(textarea.defaultValue).toBe('memo-init')
    expect(checkbox.getAttribute('aria-checked')).toBe('true')
    expect(checkboxNative.checked).toBe(true)
    expect(checkboxNative.defaultChecked).toBe(true)
    expect(radioANative.checked).toBe(false)
    expect(radioANative.defaultChecked).toBe(false)
    expect(radioBNative.checked).toBe(true)
    expect(radioBNative.defaultChecked).toBe(true)

    const postMicrotaskFd = new FormData(form)
    expect(postMicrotaskFd.get('explicit_txt')).toBe('initial')
    expect(postMicrotaskFd.get('omitted_txt')).toBe('html-init')
    expect(postMicrotaskFd.get('memo')).toBe('memo-init')
    expect(postMicrotaskFd.get('agree')).toBe('yes')
    expect(postMicrotaskFd.get('choice')).toBe('b')
  })
})

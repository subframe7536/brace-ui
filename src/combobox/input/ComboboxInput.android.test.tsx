import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { Autocomplete } from '../../autocomplete'
import { Combobox } from '../index'

const FRUITS = ['Apple', 'Banana', 'Cherry']
const ANDROID_CHROME_UA =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36'
const DESKTOP_MAC_CHROME_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'

const originalUserAgentDescriptor = Object.getOwnPropertyDescriptor(navigator, 'userAgent')

function setUserAgent(ua: string) {
  Object.defineProperty(navigator, 'userAgent', {
    configurable: true,
    value: ua,
  })
}

function restoreUserAgent() {
  if (originalUserAgentDescriptor) {
    Object.defineProperty(navigator, 'userAgent', originalUserAgentDescriptor)
  } else {
    Reflect.deleteProperty(navigator, 'userAgent')
  }
}

function dispatchInputEvent(
  input: HTMLInputElement,
  init: {
    value?: string
    inputType: string
    isComposing?: boolean
    data?: string | null
  },
): InputEvent {
  if (init.value !== undefined) {
    input.value = init.value
  }
  const event = new InputEvent('input', {
    bubbles: true,
    inputType: init.inputType,
    isComposing: init.isComposing ?? false,
    data: init.data ?? null,
  })
  input.dispatchEvent(event)
  return event
}

describe('<Combobox.Input /> (Android IME composition)', () => {
  beforeEach(() => {
    setUserAgent(ANDROID_CHROME_UA)
  })

  afterEach(() => {
    restoreUserAgent()
  })

  it('updates filtering and fires onInputValueChange during Android composition without duplicating on same-text compositionend or trailing input', () => {
    const onInputValueChange = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <Combobox.Root items={FRUITS} defaultOpen onInputValueChange={onInputValueChange}>
        <Combobox.Input />
        <Combobox.List>
          {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
        </Combobox.List>
      </Combobox.Root>
    ))
    flush()

    const input = screen.getByRole('combobox') as HTMLInputElement

    fireEvent.compositionStart(input, { target: { value: '' } })
    const inputEv1 = new Event('input', { bubbles: true })
    input.value = 'a'
    input.dispatchEvent(inputEv1)
    flush()

    expect(onInputValueChange).toHaveBeenCalledTimes(1)
    expect(onInputValueChange).toHaveBeenLastCalledWith(
      'a',
      expect.objectContaining({ reason: 'input-change', event: inputEv1 }),
    )
    expect(screen.getByRole('option', { name: 'Apple' })).toBeTruthy()
    expect(screen.queryByRole('option', { name: 'Cherry' })).toBeNull()

    const inputEv2 = new Event('input', { bubbles: true })
    input.value = 'ap'
    input.dispatchEvent(inputEv2)
    flush()

    expect(onInputValueChange).toHaveBeenCalledTimes(2)
    expect(onInputValueChange).toHaveBeenLastCalledWith(
      'ap',
      expect.objectContaining({ reason: 'input-change', event: inputEv2 }),
    )
    expect(screen.getByRole('option', { name: 'Apple' })).toBeTruthy()
    expect(screen.queryByRole('option', { name: 'Banana' })).toBeNull()

    fireEvent.compositionEnd(input, { target: { value: 'ap' } })
    flush()
    expect(onInputValueChange).toHaveBeenCalledTimes(2)

    // Trailing native input with the same committed value must not duplicate.
    fireEvent.input(input, { target: { value: 'ap' } })
    flush()
    expect(onInputValueChange).toHaveBeenCalledTimes(2)
  })

  it('notifies exactly once when compositionend commits different final text (input before compositionend)', () => {
    const onInputValueChange = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <Combobox.Root items={FRUITS} defaultOpen onInputValueChange={onInputValueChange}>
        <Combobox.Input />
        <Combobox.List>
          {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
        </Combobox.List>
      </Combobox.Root>
    ))
    flush()

    const input = screen.getByRole('combobox') as HTMLInputElement

    fireEvent.compositionStart(input, { target: { value: '' } })
    fireEvent.input(input, { target: { value: 'a' } })
    fireEvent.input(input, { target: { value: 'app' } })
    flush()

    expect(onInputValueChange).toHaveBeenCalledTimes(2)

    const compEndEv = new Event('compositionend', { bubbles: true })
    input.value = 'apple'
    input.dispatchEvent(compEndEv)
    flush()

    expect(onInputValueChange).toHaveBeenCalledTimes(3)
    expect(onInputValueChange).toHaveBeenLastCalledWith(
      'apple',
      expect.objectContaining({ reason: 'input-change', event: compEndEv }),
    )
    expect(screen.getByRole('option', { name: 'Apple' })).toBeTruthy()
    expect(screen.queryByRole('option', { name: 'Banana' })).toBeNull()
  })

  it('notifies exactly once when compositionend commits different final text before a trailing native input', () => {
    const onInputValueChange = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <Combobox.Root items={FRUITS} defaultOpen onInputValueChange={onInputValueChange}>
        <Combobox.Input />
        <Combobox.List>
          {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
        </Combobox.List>
      </Combobox.Root>
    ))
    flush()

    const input = screen.getByRole('combobox') as HTMLInputElement

    fireEvent.compositionStart(input, { target: { value: '' } })
    fireEvent.input(input, { target: { value: 'a' } })
    flush()

    const compEndEv = new Event('compositionend', { bubbles: true })
    input.value = 'apple'
    input.dispatchEvent(compEndEv)
    fireEvent.input(input, { target: { value: 'apple' } })
    flush()

    expect(onInputValueChange).toHaveBeenCalledTimes(2)
    expect(onInputValueChange).toHaveBeenLastCalledWith(
      'apple',
      expect.objectContaining({ reason: 'input-change', event: compEndEv }),
    )
  })

  it('ignores a first empty composition without firing onInputValueChange', () => {
    const onInputValueChange = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <Combobox.Root items={FRUITS} defaultOpen onInputValueChange={onInputValueChange}>
        <Combobox.Input />
        <Combobox.List>
          {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
        </Combobox.List>
      </Combobox.Root>
    ))
    flush()

    const input = screen.getByRole('combobox') as HTMLInputElement

    fireEvent.compositionStart(input, { target: { value: '' } })
    fireEvent.compositionEnd(input, { target: { value: '' } })
    fireEvent.input(input, { target: { value: '' } })
    flush()

    expect(onInputValueChange).not.toHaveBeenCalled()
  })

  it('fires input-clear once when compositionend clears previously composed text', () => {
    const onInputValueChange = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <Combobox.Root items={FRUITS} defaultOpen onInputValueChange={onInputValueChange}>
        <Combobox.Input />
        <Combobox.List>
          {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
        </Combobox.List>
      </Combobox.Root>
    ))
    flush()

    const input = screen.getByRole('combobox') as HTMLInputElement

    fireEvent.compositionStart(input, { target: { value: '' } })
    fireEvent.input(input, { target: { value: 'a' } })
    flush()

    const compEndEv = new Event('compositionend', { bubbles: true })
    input.value = ''
    input.dispatchEvent(compEndEv)
    fireEvent.input(input, { target: { value: '' } })
    flush()

    expect(onInputValueChange).toHaveBeenCalledTimes(2)
    expect(onInputValueChange).toHaveBeenLastCalledWith(
      '',
      expect.objectContaining({ reason: 'input-clear', event: compEndEv }),
    )
  })

  it('respects details.cancel() during Android composition without duplicating on commit', () => {
    const onInputValueChange = vi.fn<(_next: string, details: { cancel: () => void }) => void>(
      (_next, details) => {
        details.cancel()
      },
    )

    render(() => (
      <Combobox.Root items={FRUITS} defaultOpen onInputValueChange={onInputValueChange}>
        <Combobox.Input />
        <Combobox.List>
          {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
        </Combobox.List>
      </Combobox.Root>
    ))
    flush()

    const input = screen.getByRole('combobox') as HTMLInputElement

    fireEvent.compositionStart(input, { target: { value: '' } })
    fireEvent.input(input, { target: { value: 'ap' } })
    flush()

    expect(onInputValueChange).toHaveBeenCalledTimes(1)
    expect(input.value).toBe('')

    // Same text on compositionend + trailing input must not duplicate the canceled callback.
    fireEvent.compositionEnd(input, { target: { value: 'ap' } })
    fireEvent.input(input, { target: { value: 'ap' } })
    flush()

    expect(onInputValueChange).toHaveBeenCalledTimes(1)
    expect(input.value).toBe('')

    // Second canceled session ending with reverted empty value must not spuriously fire input-clear.
    fireEvent.compositionStart(input, { target: { value: '' } })
    fireEvent.input(input, { target: { value: 'b' } })
    flush()
    expect(onInputValueChange).toHaveBeenCalledTimes(2)
    fireEvent.compositionEnd(input, { target: { value: '' } })
    fireEvent.input(input, { target: { value: '' } })
    flush()
    expect(onInputValueChange).toHaveBeenCalledTimes(2)
  })

  it('supports controlled inputValue (accepted and rejected) without duplicating or swallowing subsequent typing', async () => {
    const acceptedCalls: Array<string> = []
    const rejectedCalls: Array<string> = []

    const { unmount } = render(() => {
      const [val, setVal] = createSignal('')
      return (
        <Combobox.Root
          items={FRUITS}
          defaultOpen
          inputValue={val()}
          onInputValueChange={(next) => {
            acceptedCalls.push(next)
            setVal(next)
          }}
        >
          <Combobox.Input />
          <Combobox.List>
            {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
          </Combobox.List>
        </Combobox.Root>
      )
    })
    flush()

    const acceptedInput = screen.getByRole('combobox') as HTMLInputElement
    fireEvent.compositionStart(acceptedInput, { target: { value: '' } })
    fireEvent.input(acceptedInput, { target: { value: 'ap' } })
    flush()
    expect(acceptedCalls).toEqual(['ap'])
    fireEvent.compositionEnd(acceptedInput, { target: { value: 'ap' } })
    fireEvent.input(acceptedInput, { target: { value: 'ap' } })
    flush()

    expect(acceptedCalls).toEqual(['ap'])
    expect(acceptedInput.value).toBe('ap')

    // Subsequent normal typing immediately after composition must work.
    fireEvent.input(acceptedInput, { target: { value: 'app' } })
    flush()
    expect(acceptedCalls).toEqual(['ap', 'app'])

    unmount()

    render(() => (
      <Combobox.Root
        items={FRUITS}
        defaultOpen
        inputValue=""
        onInputValueChange={(next) => {
          rejectedCalls.push(next)
        }}
      >
        <Combobox.Input />
        <Combobox.List>
          {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
        </Combobox.List>
      </Combobox.Root>
    ))
    flush()

    const rejectedInput = screen.getByRole('combobox') as HTMLInputElement
    fireEvent.compositionStart(rejectedInput, { target: { value: '' } })
    fireEvent.input(rejectedInput, { target: { value: 'ap' } })
    flush()
    expect(rejectedCalls).toEqual(['ap'])
    fireEvent.compositionEnd(rejectedInput, { target: { value: 'ap' } })
    flush()

    expect(rejectedCalls).toEqual(['ap'])

    // Even without a trailing input, after the commit microtask finishes, normal typing of the same text is not swallowed.
    await Promise.resolve()
    fireEvent.input(rejectedInput, { target: { value: 'ap' } })
    flush()
    expect(rejectedCalls).toEqual(['ap', 'ap'])
  })

  it('does not swallow subsequent normal typing when no trailing input follows compositionend', () => {
    const onInputValueChange = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <Combobox.Root items={FRUITS} defaultOpen onInputValueChange={onInputValueChange}>
        <Combobox.Input />
        <Combobox.List>
          {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
        </Combobox.List>
      </Combobox.Root>
    ))
    flush()

    const input = screen.getByRole('combobox') as HTMLInputElement

    fireEvent.compositionStart(input, { target: { value: '' } })
    fireEvent.input(input, { target: { value: 'ap' } })
    flush()
    expect(onInputValueChange).toHaveBeenCalledTimes(1)
    fireEvent.compositionEnd(input, { target: { value: 'ap' } })
    flush()
    expect(onInputValueChange).toHaveBeenCalledTimes(1)

    // Normal typing immediately in the same tick without any trailing duplicate input.
    fireEvent.input(input, { target: { value: 'app' } })
    flush()
    expect(onInputValueChange).toHaveBeenCalledTimes(2)
    expect(onInputValueChange).toHaveBeenLastCalledWith(
      'app',
      expect.objectContaining({ reason: 'input-change' }),
    )

    // Deleting back to the previously committed text must also notify.
    fireEvent.input(input, { target: { value: 'ap' } })
    flush()
    expect(onInputValueChange).toHaveBeenCalledTimes(3)
    expect(onInputValueChange).toHaveBeenLastCalledWith(
      'ap',
      expect.objectContaining({ reason: 'input-change' }),
    )
  })

  it('keeps non-Android desktop CJK composition deferred until compositionend', () => {
    setUserAgent(DESKTOP_MAC_CHROME_UA)
    const onInputValueChange = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <Combobox.Root items={['日本', '東京']} defaultOpen onInputValueChange={onInputValueChange}>
        <Combobox.Input />
        <Combobox.List>
          {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
        </Combobox.List>
      </Combobox.Root>
    ))
    flush()

    const input = screen.getByRole('combobox') as HTMLInputElement

    fireEvent.compositionStart(input, { target: { value: '' } })
    fireEvent.input(input, { target: { value: 'に' } })
    flush()

    expect(onInputValueChange).not.toHaveBeenCalled()
    expect(screen.getByRole('option', { name: '東京' })).toBeTruthy()

    fireEvent.compositionEnd(input, { target: { value: '日本' } })
    flush()

    expect(onInputValueChange).toHaveBeenCalledTimes(1)
    expect(onInputValueChange).toHaveBeenLastCalledWith(
      '日本',
      expect.objectContaining({ reason: 'input-change' }),
    )
    expect(screen.getByRole('option', { name: '日本' })).toBeTruthy()
    expect(screen.queryByRole('option', { name: '東京' })).toBeNull()
  })

  it('keeps Autocomplete composition deferred even on Android UA', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <Autocomplete.Root items={FRUITS} defaultOpen onValueChange={onValueChange}>
        <Autocomplete.Input />
        <Autocomplete.List>
          {(item: string) => <Autocomplete.Item value={item}>{item}</Autocomplete.Item>}
        </Autocomplete.List>
      </Autocomplete.Root>
    ))
    flush()

    const input = screen.getByRole('combobox') as HTMLInputElement

    fireEvent.compositionStart(input, { target: { value: '' } })
    fireEvent.input(input, { target: { value: 'ap' } })
    flush()

    expect(onValueChange).not.toHaveBeenCalled()

    fireEvent.compositionEnd(input, { target: { value: 'ap' } })
    flush()

    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange).toHaveBeenLastCalledWith(
      'ap',
      expect.objectContaining({ reason: 'input-change' }),
    )
  })

  it('does not fire input-clear or clear single selection on unchanged empty input(isComposing), while preserving real clear', () => {
    const onInputValueChange = vi.fn<(...args: Array<any>) => any>()
    const onValueChange = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <Combobox.Root
        items={FRUITS}
        defaultValue="Apple"
        defaultInputValue=""
        defaultOpen
        onInputValueChange={onInputValueChange}
        onValueChange={onValueChange}
      >
        <Combobox.Input />
        <Combobox.List>
          {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
        </Combobox.List>
      </Combobox.Root>
    ))
    flush()

    const input = screen.getByRole('combobox') as HTMLInputElement
    expect(input.value).toBe('')
    expect(screen.getByRole('option', { name: 'Apple' }).getAttribute('aria-selected')).toBe('true')

    fireEvent.compositionStart(input, { target: { value: '' } })
    dispatchInputEvent(input, {
      value: '',
      inputType: 'insertCompositionText',
      isComposing: true,
      data: '',
    })
    flush()

    expect(onInputValueChange).not.toHaveBeenCalled()
    expect(onValueChange).not.toHaveBeenCalled()
    expect(screen.getByRole('option', { name: 'Apple' }).getAttribute('aria-selected')).toBe('true')

    // Real composition change to non-empty and then back to empty must fire input-clear and clear selection.
    const changeEv = dispatchInputEvent(input, {
      value: 'a',
      inputType: 'insertCompositionText',
      isComposing: true,
      data: 'a',
    })
    flush()
    expect(onInputValueChange).toHaveBeenCalledTimes(1)
    expect(onInputValueChange).toHaveBeenLastCalledWith(
      'a',
      expect.objectContaining({ reason: 'input-change', event: changeEv }),
    )
    expect(onValueChange).not.toHaveBeenCalled()

    const clearEv = dispatchInputEvent(input, {
      value: '',
      inputType: 'deleteContentBackward',
      isComposing: true,
      data: null,
    })
    flush()
    expect(onInputValueChange).toHaveBeenCalledTimes(2)
    expect(onInputValueChange).toHaveBeenLastCalledWith(
      '',
      expect.objectContaining({ reason: 'input-clear', event: clearEv }),
    )
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange).toHaveBeenLastCalledWith(
      null,
      expect.objectContaining({ reason: 'input-clear', event: clearEv }),
    )
  })

  it('restores DOM value on compositionend without duplicating callback when controlled or canceled value is written back with no trailing input', () => {
    const controlledCalls: Array<string> = []
    const { unmount } = render(() => (
      <Combobox.Root
        items={FRUITS}
        defaultOpen
        inputValue=""
        onInputValueChange={(next) => {
          controlledCalls.push(next)
        }}
      >
        <Combobox.Input />
        <Combobox.List>
          {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
        </Combobox.List>
      </Combobox.Root>
    ))
    flush()

    const controlledInput = screen.getByRole('combobox') as HTMLInputElement
    fireEvent.compositionStart(controlledInput, { target: { value: '' } })
    dispatchInputEvent(controlledInput, {
      value: 'ap',
      inputType: 'insertCompositionText',
      isComposing: true,
      data: 'ap',
    })
    flush()
    expect(controlledCalls).toEqual(['ap'])
    expect(controlledInput.value).toBe('')

    // IME writes 'ap' back into DOM on compositionend with no trailing input.
    controlledInput.value = 'ap'
    controlledInput.dispatchEvent(new Event('compositionend', { bubbles: true }))
    flush()

    expect(controlledCalls).toEqual(['ap'])
    expect(controlledInput.value).toBe('')

    unmount()

    const cancelCalls: Array<string> = []
    render(() => (
      <Combobox.Root
        items={FRUITS}
        defaultOpen
        onInputValueChange={(next, details) => {
          cancelCalls.push(next)
          details.cancel()
        }}
      >
        <Combobox.Input />
        <Combobox.List>
          {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
        </Combobox.List>
      </Combobox.Root>
    ))
    flush()

    const canceledInput = screen.getByRole('combobox') as HTMLInputElement
    fireEvent.compositionStart(canceledInput, { target: { value: '' } })
    dispatchInputEvent(canceledInput, {
      value: 'ap',
      inputType: 'insertCompositionText',
      isComposing: true,
      data: 'ap',
    })
    flush()
    expect(cancelCalls).toEqual(['ap'])
    expect(canceledInput.value).toBe('')

    // IME writes 'ap' back into DOM on compositionend with no trailing input.
    canceledInput.value = 'ap'
    canceledInput.dispatchEvent(new Event('compositionend', { bubbles: true }))
    flush()

    expect(cancelCalls).toEqual(['ap'])
    expect(canceledInput.value).toBe('')
  })

  it('suppresses cross-microtask trailing insertCompositionText after rejected/canceled commit or accepted clear, while processing subsequent normal insertText', async () => {
    const rejectedCalls: Array<{ value: string; reason: string; event: Event }> = []
    const { unmount } = render(() => (
      <Combobox.Root
        items={FRUITS}
        defaultOpen
        inputValue=""
        onInputValueChange={(next, details) => {
          rejectedCalls.push({ value: next, reason: details.reason, event: details.event })
        }}
      >
        <Combobox.Input />
        <Combobox.List>
          {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
        </Combobox.List>
      </Combobox.Root>
    ))
    flush()

    const rejectedInput = screen.getByRole('combobox') as HTMLInputElement
    fireEvent.compositionStart(rejectedInput, { target: { value: '' } })
    dispatchInputEvent(rejectedInput, {
      value: 'ap',
      inputType: 'insertCompositionText',
      isComposing: true,
      data: 'ap',
    })
    flush()
    expect(rejectedCalls.map((c) => c.value)).toEqual(['ap'])
    expect(rejectedInput.value).toBe('')

    rejectedInput.value = 'ap'
    rejectedInput.dispatchEvent(new Event('compositionend', { bubbles: true }))
    flush()
    expect(rejectedInput.value).toBe('')

    // Trailing native insertCompositionText arriving after a microtask checkpoint must not duplicate.
    await Promise.resolve()
    dispatchInputEvent(rejectedInput, {
      value: 'ap',
      inputType: 'insertCompositionText',
      isComposing: false,
      data: 'ap',
    })
    flush()
    expect(rejectedCalls.map((c) => c.value)).toEqual(['ap'])
    expect(rejectedInput.value).toBe('')

    // Next genuine normal insertText with the same text must still be processed normally.
    const normalEv = dispatchInputEvent(rejectedInput, {
      value: 'ap',
      inputType: 'insertText',
      isComposing: false,
      data: 'ap',
    })
    flush()
    expect(rejectedCalls.map((c) => c.value)).toEqual(['ap', 'ap'])
    expect(rejectedCalls[1]?.event).toBe(normalEv)

    unmount()

    // Accepted clear: compositionend('') followed across a microtask by insertCompositionText('').
    const clearCalls: Array<{ value: string; reason: string; event: Event }> = []
    render(() => (
      <Combobox.Root
        items={FRUITS}
        defaultOpen
        onInputValueChange={(next, details) => {
          clearCalls.push({ value: next, reason: details.reason, event: details.event })
        }}
      >
        <Combobox.Input />
        <Combobox.List>
          {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
        </Combobox.List>
      </Combobox.Root>
    ))
    flush()

    const clearInput = screen.getByRole('combobox') as HTMLInputElement
    fireEvent.compositionStart(clearInput, { target: { value: '' } })
    dispatchInputEvent(clearInput, {
      value: 'a',
      inputType: 'insertCompositionText',
      isComposing: true,
      data: 'a',
    })
    flush()

    const compEndClearEv = new Event('compositionend', { bubbles: true })
    clearInput.value = ''
    clearInput.dispatchEvent(compEndClearEv)
    flush()

    await Promise.resolve()
    dispatchInputEvent(clearInput, {
      value: '',
      inputType: 'insertCompositionText',
      isComposing: false,
      data: '',
    })
    flush()

    expect(clearCalls.map((c) => c.value)).toEqual(['a', ''])
    expect(clearCalls[1]?.reason).toBe('input-clear')
    expect(clearCalls[1]?.event).toBe(compEndClearEv)
  })

  it('does not fire spurious input-clear when rejected different final text is followed by a trailing input that does not overwrite reverted target.value', () => {
    const calls: Array<{ value: string; reason: string; event: Event }> = []

    render(() => (
      <Combobox.Root
        items={FRUITS}
        defaultOpen
        inputValue=""
        onInputValueChange={(next, details) => {
          calls.push({ value: next, reason: details.reason, event: details.event })
        }}
      >
        <Combobox.Input />
        <Combobox.List>
          {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
        </Combobox.List>
      </Combobox.Root>
    ))
    flush()

    const input = screen.getByRole('combobox') as HTMLInputElement
    fireEvent.compositionStart(input, { target: { value: '' } })
    dispatchInputEvent(input, {
      value: 'a',
      inputType: 'insertCompositionText',
      isComposing: true,
      data: 'a',
    })
    flush()
    expect(input.value).toBe('')

    const compEndEv = new Event('compositionend', { bubbles: true })
    input.value = 'apple'
    input.dispatchEvent(compEndEv)
    flush()
    expect(input.value).toBe('')
    expect(calls.map((c) => c.value)).toEqual(['a', 'apple'])
    expect(calls[1]?.event).toBe(compEndEv)

    // Native trailing input fires without overwriting input.value (remains reverted '') in the same tick.
    dispatchInputEvent(input, {
      inputType: 'insertCompositionText',
      isComposing: false,
      data: 'apple',
    })
    flush()

    expect(calls.map((c) => c.value)).toEqual(['a', 'apple'])
    expect(input.value).toBe('')

    // Subsequent genuine normal insertText even with the same text 'apple' must still fire.
    const normalEv = dispatchInputEvent(input, {
      value: 'apple',
      inputType: 'insertText',
      isComposing: false,
      data: 'apple',
    })
    flush()
    expect(calls.map((c) => c.value)).toEqual(['a', 'apple', 'apple'])
    expect(calls[2]?.event).toBe(normalEv)
  })

  it('dedupes pre-compositionend isComposing=true insertCompositionText after controlled rejection or details.cancel() while restoring DOM and notifying new composing values', () => {
    const controlledCalls: Array<{ value: string; reason: string; event: Event }> = []
    const { unmount } = render(() => (
      <Combobox.Root
        items={FRUITS}
        defaultOpen
        inputValue=""
        onInputValueChange={(next, details) => {
          controlledCalls.push({ value: next, reason: details.reason, event: details.event })
        }}
      >
        <Combobox.Input />
        <Combobox.List>
          {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
        </Combobox.List>
      </Combobox.Root>
    ))
    flush()

    const controlledInput = screen.getByRole('combobox') as HTMLInputElement
    controlledInput.dispatchEvent(
      new CompositionEvent('compositionstart', { bubbles: true, data: '' }),
    )
    const liveEv = dispatchInputEvent(controlledInput, {
      value: 'ap',
      inputType: 'insertCompositionText',
      isComposing: true,
      data: 'ap',
    })
    flush()
    expect(controlledCalls).toHaveLength(1)
    expect(controlledCalls[0]?.value).toBe('ap')
    expect(controlledCalls[0]?.event).toBe(liveEv)
    expect(controlledInput.value).toBe('')

    // Blink commit path can fire a final insertCompositionText with isComposing=true before compositionend.
    dispatchInputEvent(controlledInput, {
      value: 'ap',
      inputType: 'insertCompositionText',
      isComposing: true,
      data: 'ap',
    })
    flush()
    expect(controlledCalls).toHaveLength(1)
    expect(controlledInput.value).toBe('')

    // A genuinely new composing proposal must still notify with exact native event and restore DOM.
    const newComposingEv = dispatchInputEvent(controlledInput, {
      value: 'app',
      inputType: 'insertCompositionText',
      isComposing: true,
      data: 'app',
    })
    flush()
    expect(controlledCalls).toHaveLength(2)
    expect(controlledCalls[1]?.value).toBe('app')
    expect(controlledCalls[1]?.event).toBe(newComposingEv)
    expect(controlledInput.value).toBe('')

    controlledInput.value = 'app'
    controlledInput.dispatchEvent(
      new CompositionEvent('compositionend', { bubbles: true, data: 'app' }),
    )
    flush()
    expect(controlledCalls).toHaveLength(2)
    expect(controlledInput.value).toBe('')

    unmount()

    const cancelCalls: Array<{ value: string; reason: string; event: Event }> = []
    render(() => (
      <Combobox.Root
        items={FRUITS}
        defaultOpen
        onInputValueChange={(next, details) => {
          cancelCalls.push({ value: next, reason: details.reason, event: details.event })
          details.cancel()
        }}
      >
        <Combobox.Input />
        <Combobox.List>
          {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
        </Combobox.List>
      </Combobox.Root>
    ))
    flush()

    const canceledInput = screen.getByRole('combobox') as HTMLInputElement
    canceledInput.dispatchEvent(
      new CompositionEvent('compositionstart', { bubbles: true, data: '' }),
    )
    const cancelLiveEv = dispatchInputEvent(canceledInput, {
      value: 'ap',
      inputType: 'insertCompositionText',
      isComposing: true,
      data: 'ap',
    })
    flush()
    expect(cancelCalls).toHaveLength(1)
    expect(cancelCalls[0]?.event).toBe(cancelLiveEv)
    expect(canceledInput.value).toBe('')

    dispatchInputEvent(canceledInput, {
      value: 'ap',
      inputType: 'insertCompositionText',
      isComposing: true,
      data: 'ap',
    })
    flush()
    expect(cancelCalls).toHaveLength(1)
    expect(canceledInput.value).toBe('')

    const cancelNewEv = dispatchInputEvent(canceledInput, {
      value: 'app',
      inputType: 'insertCompositionText',
      isComposing: true,
      data: 'app',
    })
    flush()
    expect(cancelCalls).toHaveLength(2)
    expect(cancelCalls[1]?.value).toBe('app')
    expect(cancelCalls[1]?.event).toBe(cancelNewEv)
    expect(canceledInput.value).toBe('')

    canceledInput.value = 'app'
    canceledInput.dispatchEvent(
      new CompositionEvent('compositionend', { bubbles: true, data: 'app' }),
    )
    flush()
    expect(cancelCalls).toHaveLength(2)
    expect(canceledInput.value).toBe('')
  })

  it('dedupes trailing native commit input when compositionend saw reverted DOM while preserving segment data, different final text, and subsequent insertText', () => {
    const emptyCalls: Array<{ value: string; reason: string; event: Event }> = []
    const { unmount } = render(() => (
      <Combobox.Root
        items={FRUITS}
        defaultOpen
        inputValue=""
        onInputValueChange={(next, details) => {
          emptyCalls.push({ value: next, reason: details.reason, event: details.event })
        }}
      >
        <Combobox.Input />
        <Combobox.List>
          {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
        </Combobox.List>
      </Combobox.Root>
    ))
    flush()

    const emptyInput = screen.getByRole('combobox') as HTMLInputElement
    emptyInput.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true, data: '' }))
    const liveEmptyEv = dispatchInputEvent(emptyInput, {
      value: 'ap',
      inputType: 'insertCompositionText',
      isComposing: true,
      data: 'ap',
    })
    flush()
    expect(emptyCalls).toHaveLength(1)
    expect(emptyCalls[0]?.event).toBe(liveEmptyEv)
    expect(emptyInput.value).toBe('')

    // compositionend fires while DOM is still reverted to '' and data is still 'ap'.
    emptyInput.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: 'ap' }))
    flush()
    expect(emptyCalls).toHaveLength(1)
    expect(emptyInput.value).toBe('')

    // Subsequent native commit input rewrites 'ap': must not duplicate callback and must restore DOM.
    dispatchInputEvent(emptyInput, {
      value: 'ap',
      inputType: 'insertCompositionText',
      isComposing: false,
      data: 'ap',
    })
    flush()
    expect(emptyCalls).toHaveLength(1)
    expect(emptyInput.value).toBe('')

    // Next genuine normal insertText with the same value 'ap' must still fire.
    const normalEv = dispatchInputEvent(emptyInput, {
      value: 'ap',
      inputType: 'insertText',
      isComposing: false,
      data: 'ap',
    })
    flush()
    expect(emptyCalls.map((c) => c.value)).toEqual(['ap', 'ap'])
    expect(emptyCalls[1]?.event).toBe(normalEv)

    unmount()

    // Non-empty controlled prefix where compositionend.data is only the composed segment 'ap'.
    const prefixCalls: Array<{ value: string; reason: string; event: Event }> = []
    render(() => (
      <Combobox.Root
        items={FRUITS}
        defaultOpen
        inputValue="prefix "
        onInputValueChange={(next, details) => {
          prefixCalls.push({ value: next, reason: details.reason, event: details.event })
        }}
      >
        <Combobox.Input />
        <Combobox.List>
          {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
        </Combobox.List>
      </Combobox.Root>
    ))
    flush()

    const prefixInput = screen.getByRole('combobox') as HTMLInputElement
    expect(prefixInput.value).toBe('prefix ')

    prefixInput.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true, data: '' }))
    const livePrefixEv = dispatchInputEvent(prefixInput, {
      value: 'prefix ap',
      inputType: 'insertCompositionText',
      isComposing: true,
      data: 'ap',
    })
    flush()
    expect(prefixCalls.map((c) => c.value)).toEqual(['prefix ap'])
    expect(prefixCalls[0]?.event).toBe(livePrefixEv)
    expect(prefixInput.value).toBe('prefix ')

    // compositionend has reverted DOM ('prefix ') and segment-only data ('ap').
    prefixInput.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: 'ap' }))
    flush()
    expect(prefixCalls.map((c) => c.value)).toEqual(['prefix ap'])
    expect(prefixInput.value).toBe('prefix ')

    // Trailing native commit input rewrites full 'prefix ap' -> must not duplicate.
    dispatchInputEvent(prefixInput, {
      value: 'prefix ap',
      inputType: 'insertCompositionText',
      isComposing: false,
      data: 'ap',
    })
    flush()
    expect(prefixCalls.map((c) => c.value)).toEqual(['prefix ap'])
    expect(prefixInput.value).toBe('prefix ')

    // Second composition where trailing commit input has genuinely different final text 'prefix apple'.
    prefixInput.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true, data: '' }))
    dispatchInputEvent(prefixInput, {
      value: 'prefix ap',
      inputType: 'insertCompositionText',
      isComposing: true,
      data: 'ap',
    })
    flush()
    expect(prefixCalls.map((c) => c.value)).toEqual(['prefix ap', 'prefix ap'])
    expect(prefixInput.value).toBe('prefix ')

    prefixInput.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: 'ap' }))
    flush()
    expect(prefixCalls.map((c) => c.value)).toEqual(['prefix ap', 'prefix ap'])

    const diffCommitEv = dispatchInputEvent(prefixInput, {
      value: 'prefix apple',
      inputType: 'insertFromComposition',
      isComposing: false,
      data: 'apple',
    })
    flush()
    expect(prefixCalls.map((c) => c.value)).toEqual(['prefix ap', 'prefix ap', 'prefix apple'])
    expect(prefixCalls[2]?.event).toBe(diffCommitEv)
    expect(prefixInput.value).toBe('prefix ')
  })

  it('does not trigger callback, open popup, or clear selection on unchanged composing input when Apple is selected and displayed', () => {
    const onInputValueChange = vi.fn<(...args: Array<any>) => any>()
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    const onOpenChange = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <Combobox.Root
        items={FRUITS}
        defaultValue="Apple"
        onInputValueChange={onInputValueChange}
        onValueChange={onValueChange}
        onOpenChange={onOpenChange}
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
    ))
    flush()

    const input = screen.getByRole('combobox') as HTMLInputElement
    expect(input.value).toBe('Apple')
    expect(input.getAttribute('aria-expanded')).toBe('false')

    input.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true, data: '' }))
    dispatchInputEvent(input, {
      value: 'Apple',
      inputType: 'insertCompositionText',
      isComposing: true,
      data: 'Apple',
    })
    flush()

    expect(onInputValueChange).not.toHaveBeenCalled()
    expect(onValueChange).not.toHaveBeenCalled()
    expect(onOpenChange).not.toHaveBeenCalled()
    expect(input.getAttribute('aria-expanded')).toBe('false')

    input.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: 'Apple' }))
    dispatchInputEvent(input, {
      value: 'Apple',
      inputType: 'insertCompositionText',
      isComposing: false,
      data: 'Apple',
    })
    flush()

    expect(onInputValueChange).not.toHaveBeenCalled()
    expect(onValueChange).not.toHaveBeenCalled()
    expect(onOpenChange).not.toHaveBeenCalled()
    expect(input.getAttribute('aria-expanded')).toBe('false')
    expect(input.value).toBe('Apple')

    // A genuine composing change after that must notify and open the popup.
    input.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true, data: '' }))
    const editEv = dispatchInputEvent(input, {
      value: 'Appl',
      inputType: 'insertCompositionText',
      isComposing: true,
      data: 'Appl',
    })
    flush()

    expect(onInputValueChange).toHaveBeenCalledTimes(1)
    expect(onInputValueChange).toHaveBeenLastCalledWith(
      'Appl',
      expect.objectContaining({ reason: 'input-change', event: editEv }),
    )
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(onOpenChange).toHaveBeenLastCalledWith(
      true,
      expect.objectContaining({ reason: 'input-change' }),
    )
    expect(onValueChange).not.toHaveBeenCalled()
    expect(input.getAttribute('aria-expanded')).toBe('true')
  })
})

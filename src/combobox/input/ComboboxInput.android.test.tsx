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
})

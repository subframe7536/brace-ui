import { fireEvent, render, screen } from '@solidjs/testing-library'
import { flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { NumberField } from '../index'
import { CHANGE_VALUE_TICK_DELAY, START_AUTO_CHANGE_DELAY } from '../utils/constants'

describe('<NumberField.Increment />', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('increments the value on click and sets ARIA attributes', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <NumberField.Root id="qty" defaultValue={5} onValueChange={onValueChange}>
        <NumberField.Input />
        <NumberField.Increment>+</NumberField.Increment>
      </NumberField.Root>
    ))

    const button = screen.getByRole('button', { name: 'Increase' }) as HTMLButtonElement
    const input = screen.getByRole('textbox') as HTMLInputElement
    expect(button.getAttribute('aria-controls')).toBe('qty')
    expect(button.getAttribute('tabindex')).toBe('-1')

    fireEvent.click(button)
    expect(input.value).toBe('6')
    expect(onValueChange).toHaveBeenCalledWith(
      6,
      expect.objectContaining({ reason: 'increment-press', direction: 1 }),
    )
  })

  it('disables when value reaches max', () => {
    render(() => (
      <NumberField.Root defaultValue={10} max={10}>
        <NumberField.Input />
        <NumberField.Increment>+</NumberField.Increment>
      </NumberField.Root>
    ))

    const button = screen.getByRole('button', { name: 'Increase' }) as HTMLButtonElement
    expect(button.disabled).toBe(false)
    expect(button.getAttribute('aria-disabled')).toBe('true')
    expect(button.getAttribute('data-disabled')).toBe('')
    button.focus()
    expect(document.activeElement).toBe(button)
  })

  it('does not change value when readOnly', () => {
    render(() => (
      <NumberField.Root defaultValue={5} readOnly>
        <NumberField.Input />
        <NumberField.Increment>+</NumberField.Increment>
      </NumberField.Root>
    ))

    const button = screen.getByRole('button', { name: 'Increase' })
    const input = screen.getByRole('textbox') as HTMLInputElement
    expect(button.getAttribute('data-readonly')).toBe('')
    fireEvent.click(button)
    expect(input.value).toBe('5')
  })

  it('supports nativeButton={false} with custom render element', () => {
    render(() => (
      <NumberField.Root defaultValue={2}>
        <NumberField.Input />
        <NumberField.Increment render={(p) => <span {...p} />} nativeButton={false}>
          +
        </NumberField.Increment>
      </NumberField.Root>
    ))

    const button = screen.getByRole('button', { name: 'Increase' })
    const input = screen.getByRole('textbox') as HTMLInputElement
    expect(button.tagName).toBe('SPAN')
    fireEvent.click(button)
    expect(input.value).toBe('3')
  })

  it('places the caret at the end of the input when a mouse press focuses it', () => {
    render(() => (
      <NumberField.Root defaultValue={100}>
        <NumberField.Increment>+</NumberField.Increment>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const button = screen.getByRole('button', { name: 'Increase' })
    const input = screen.getByRole('textbox') as HTMLInputElement

    fireEvent.pointerDown(button, { pointerType: 'mouse', button: 0 })

    expect(document.activeElement).toBe(input)
    expect(input.selectionStart).toBe(input.value.length)
    expect(input.selectionEnd).toBe(input.value.length)
  })

  describe('press and hold', () => {
    it('stops the hold on release when an ancestor stops pointerup propagation', () => {
      vi.useFakeTimers()
      render(() => (
        <div
          onPointerUp={(event) => {
            event.stopPropagation()
          }}
        >
          <NumberField.Root defaultValue={0}>
            <NumberField.Increment>+</NumberField.Increment>
            <NumberField.Input />
          </NumberField.Root>
        </div>
      ))

      const button = screen.getByRole('button', { name: 'Increase' })
      const input = screen.getByRole('textbox') as HTMLInputElement

      fireEvent.pointerDown(button, { pointerType: 'mouse', button: 0 })
      expect(input.value).toBe('1')

      fireEvent.pointerUp(button, { pointerType: 'mouse' })
      fireEvent.mouseUp(button)

      vi.advanceTimersByTime(START_AUTO_CHANGE_DELAY + CHANGE_VALUE_TICK_DELAY * 2)
      flush()
      expect(input.value).toBe('1')
    })

    it('steps via click on touch tap without double-stepping', () => {
      render(() => (
        <NumberField.Root defaultValue={0}>
          <NumberField.Increment>+</NumberField.Increment>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const button = screen.getByRole('button', { name: 'Increase' })
      const input = screen.getByRole('textbox') as HTMLInputElement

      fireEvent.pointerDown(button, { pointerType: 'touch', button: 0 })
      expect(input.value).toBe('0')

      fireEvent.pointerUp(button, { pointerType: 'touch' })
      fireEvent.click(button, { detail: 1 })
      expect(input.value).toBe('1')
    })
  })

  describe('prop: snapOnStep', () => {
    it('increments by exact step without rounding when snapOnStep is false', () => {
      render(() => (
        <NumberField.Root defaultValue={2.7} step={2} snapOnStep={false}>
          <NumberField.Increment>+</NumberField.Increment>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const button = screen.getByRole('button', { name: 'Increase' })
      const input = screen.getByRole('textbox') as HTMLInputElement
      fireEvent.click(button)
      expect(input.value).toBe((4.7).toLocaleString())
    })

    it('snaps on increment when snapOnStep is true', () => {
      render(() => (
        <NumberField.Root defaultValue={1.3} snapOnStep>
          <NumberField.Increment>+</NumberField.Increment>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const button = screen.getByRole('button', { name: 'Increase' })
      const input = screen.getByRole('textbox') as HTMLInputElement
      fireEvent.click(button)
      expect(input.value).toBe('2')

      fireEvent.input(input, { target: { value: '1.9' } })
      fireEvent.click(button)
      expect(input.value).toBe('2')

      fireEvent.input(input, { target: { value: '-0.2' } })
      fireEvent.click(button)
      expect(input.value).toBe('0')
    })

    it('increments with respect to the min value when snapOnStep is true', () => {
      render(() => (
        <NumberField.Root defaultValue={1} min={1} step={2} snapOnStep>
          <NumberField.Increment>+</NumberField.Increment>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const button = screen.getByRole('button', { name: 'Increase' })
      const input = screen.getByRole('textbox') as HTMLInputElement

      fireEvent.click(button)
      expect(input.value).toBe('3')

      fireEvent.click(button)
      expect(input.value).toBe('5')

      fireEvent.input(input, { target: { value: '1.112' } })
      fireEvent.click(button)
      expect(input.value).toBe('3')

      fireEvent.input(input, { target: { value: '0.999' } })
      fireEvent.click(button)
      expect(input.value).toBe('1')
    })
  })
})

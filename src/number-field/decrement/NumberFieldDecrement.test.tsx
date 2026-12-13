import { fireEvent, render, screen } from '@solidjs/testing-library'
import { describe, expect, it, vi } from 'vitest'

import { NumberField } from '../index'

describe('<NumberField.Decrement />', () => {
  it('decrements the value on click and sets ARIA attributes', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <NumberField.Root id="qty" defaultValue={5} onValueChange={onValueChange}>
        <NumberField.Decrement>-</NumberField.Decrement>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const button = screen.getByRole('button', { name: 'Decrease' }) as HTMLButtonElement
    const input = screen.getByRole('textbox') as HTMLInputElement
    expect(button.getAttribute('aria-controls')).toBe('qty')
    expect(button.getAttribute('tabindex')).toBe('-1')

    fireEvent.click(button)
    expect(input.value).toBe('4')
    expect(onValueChange).toHaveBeenCalledWith(
      4,
      expect.objectContaining({ reason: 'decrement-press', direction: -1 }),
    )
  })

  it('disables when value reaches min', () => {
    render(() => (
      <NumberField.Root defaultValue={0} min={0}>
        <NumberField.Decrement>-</NumberField.Decrement>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const button = screen.getByRole('button', { name: 'Decrease' }) as HTMLButtonElement
    expect(button.disabled).toBe(false)
    expect(button.getAttribute('aria-disabled')).toBe('true')
    expect(button.getAttribute('data-disabled')).toBe('')
    button.focus()
    expect(document.activeElement).toBe(button)
  })

  it('does not change value when readOnly', () => {
    render(() => (
      <NumberField.Root defaultValue={5} readOnly>
        <NumberField.Decrement>-</NumberField.Decrement>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const button = screen.getByRole('button', { name: 'Decrease' })
    const input = screen.getByRole('textbox') as HTMLInputElement
    expect(button.getAttribute('data-readonly')).toBe('')
    fireEvent.click(button)
    expect(input.value).toBe('5')
  })

  it('supports nativeButton={false} with custom render element', () => {
    render(() => (
      <NumberField.Root defaultValue={2}>
        <NumberField.Decrement render={(p) => <span {...p} />} nativeButton={false}>
          -
        </NumberField.Decrement>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const button = screen.getByRole('button', { name: 'Decrease' })
    const input = screen.getByRole('textbox') as HTMLInputElement
    expect(button.tagName).toBe('SPAN')
    fireEvent.click(button)
    expect(input.value).toBe('1')
  })

  describe('prop: snapOnStep', () => {
    it('decrements by exact step without rounding when snapOnStep is false', () => {
      render(() => (
        <NumberField.Root defaultValue={2.7} step={2} snapOnStep={false}>
          <NumberField.Decrement>-</NumberField.Decrement>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const button = screen.getByRole('button', { name: 'Decrease' })
      const input = screen.getByRole('textbox') as HTMLInputElement
      fireEvent.click(button)
      expect(input.value).toBe((0.7).toLocaleString())
    })

    it('snaps on decrement when snapOnStep is true', () => {
      render(() => (
        <NumberField.Root defaultValue={1.3} snapOnStep>
          <NumberField.Decrement>-</NumberField.Decrement>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const button = screen.getByRole('button', { name: 'Decrease' })
      const input = screen.getByRole('textbox') as HTMLInputElement
      fireEvent.click(button)
      expect(input.value).toBe('1')

      fireEvent.input(input, { target: { value: '1.9' } })
      fireEvent.click(button)
      expect(input.value).toBe('1')

      fireEvent.input(input, { target: { value: '-0.2' } })
      fireEvent.click(button)
      expect(input.value).toBe('-1')
    })

    it('decrements with respect to the min value when snapOnStep is true', () => {
      render(() => (
        <NumberField.Root defaultValue={8} min={1} step={2} snapOnStep>
          <NumberField.Decrement>-</NumberField.Decrement>
          <NumberField.Input />
        </NumberField.Root>
      ))

      const button = screen.getByRole('button', { name: 'Decrease' })
      const input = screen.getByRole('textbox') as HTMLInputElement

      fireEvent.click(button)
      expect(input.value).toBe('7')

      fireEvent.click(button)
      expect(input.value).toBe('5')

      fireEvent.input(input, { target: { value: '9.112' } })
      fireEvent.click(button)
      expect(input.value).toBe('9')

      fireEvent.input(input, { target: { value: '1.112' } })
      fireEvent.click(button)
      expect(input.value).toBe('1')
    })
  })
})

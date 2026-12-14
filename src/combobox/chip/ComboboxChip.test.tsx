import { fireEvent, render, screen } from '@solidjs/testing-library'
import { flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { DirectionProvider } from '../../direction-provider'
import { Combobox } from '../index'

function renderChips(rootProps: Partial<Combobox.Root.Props<string, true>> = {}) {
  return render(() => (
    <Combobox.Root
      multiple
      items={['Apple', 'Banana', 'Cherry']}
      defaultValue={['Apple', 'Banana']}
      {...rootProps}
    >
      <Combobox.Chips data-testid="chips">
        <Combobox.Value>
          {(values: Array<string>) =>
            values.map((v) => (
              <Combobox.Chip data-testid={`chip-${v}`}>
                {v}
                <Combobox.ChipRemove data-testid={`remove-${v}`}>x</Combobox.ChipRemove>
              </Combobox.Chip>
            ))
          }
        </Combobox.Value>
        <Combobox.Input />
      </Combobox.Chips>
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
}

describe('<Combobox.Chip />', () => {
  describe('prop: disabled', () => {
    it('renders aria-disabled="true" when root is disabled', () => {
      renderChips({ disabled: true })
      flush()

      expect(screen.getByTestId('chip-Apple').getAttribute('aria-disabled')).toBe('true')
      expect(screen.getByTestId('chip-Banana').getAttribute('aria-disabled')).toBe('true')
    })

    it('prevents keyboard navigation when disabled', async () => {
      renderChips({ disabled: true })
      flush()

      const chipB = screen.getByTestId('chip-Banana')
      chipB.focus()
      fireEvent.keyDown(chipB, { key: 'ArrowLeft' })
      flush()
      await Promise.resolve()

      expect(document.activeElement).toBe(chipB)
    })

    it('prevents deletion on Backspace and Delete when disabled', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      renderChips({ disabled: true, onValueChange })
      flush()

      const chipA = screen.getByTestId('chip-Apple')
      fireEvent.keyDown(chipA, { key: 'Backspace' })
      fireEvent.keyDown(chipA, { key: 'Delete' })
      flush()

      expect(onValueChange).not.toHaveBeenCalled()
      expect(screen.getByTestId('chip-Apple')).toBeTruthy()
    })

    it('prevents mouse interactions opening popup when disabled', () => {
      renderChips({ disabled: true })
      flush()

      fireEvent.mouseDown(screen.getByTestId('chip-Apple'))
      flush()

      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('passes disabled state to render, class, and style functions', () => {
      render(() => (
        <Combobox.Root multiple items={['Apple']} defaultValue={['Apple']} disabled>
          <Combobox.Chips>
            <Combobox.Value>
              {(values: Array<string>) =>
                values.map((v) => (
                  <Combobox.Chip
                    data-testid="chip"
                    class={(s) => (s.disabled ? 'chip-disabled' : 'chip-enabled')}
                    style={(s) => ({ opacity: s.disabled ? '0.5' : '1' })}
                    render={(props, s) => (
                      <span {...props} data-state-disabled={String(s.disabled)} />
                    )}
                  >
                    {v}
                  </Combobox.Chip>
                ))
              }
            </Combobox.Value>
            <Combobox.Input />
          </Combobox.Chips>
        </Combobox.Root>
      ))
      flush()

      const chip = screen.getByTestId('chip')
      expect(chip.tagName).toBe('SPAN')
      expect(chip.className).toBe('chip-disabled')
      expect(chip.style.opacity).toBe('0.5')
      expect(chip.getAttribute('data-state-disabled')).toBe('true')
    })
  })

  describe('prop: readOnly', () => {
    it('exposes data-readonly when root is readOnly', () => {
      renderChips({ readOnly: true })
      flush()

      expect(screen.getByTestId('chip-Apple').getAttribute('data-readonly')).toBe('')
      expect(screen.getByTestId('chip-Banana').getAttribute('data-readonly')).toBe('')
    })

    it('does not put aria-readonly on a generic chip', () => {
      renderChips({ readOnly: true })
      expect(screen.getByTestId('chip-Apple').hasAttribute('aria-readonly')).toBe(false)
    })

    it('prevents deletion on Backspace and Delete when readOnly', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      renderChips({ readOnly: true, onValueChange })
      flush()

      const chipA = screen.getByTestId('chip-Apple')
      fireEvent.keyDown(chipA, { key: 'Backspace' })
      fireEvent.keyDown(chipA, { key: 'Delete' })
      flush()

      expect(onValueChange).not.toHaveBeenCalled()
      expect(screen.getByTestId('chip-Apple')).toBeTruthy()
    })

    it('prevents keyboard navigation between chips when readOnly', async () => {
      renderChips({ readOnly: true })
      flush()

      const chipB = screen.getByTestId('chip-Banana')
      chipB.focus()
      fireEvent.keyDown(chipB, { key: 'ArrowLeft' })
      flush()
      await Promise.resolve()

      expect(document.activeElement).toBe(chipB)
    })

    it('moves focus to the input when a chip is pressed while readOnly', () => {
      renderChips({ readOnly: true })
      flush()

      fireEvent.mouseDown(screen.getByTestId('chip-Apple'))
      flush()

      expect(document.activeElement).toBe(screen.getByRole('combobox'))
    })
  })

  describe('interaction behavior', () => {
    it('does not dismiss the popup when clicking a chip', () => {
      renderChips({ defaultOpen: true })
      flush()

      expect(screen.getByRole('listbox')).toBeTruthy()
      fireEvent.pointerDown(screen.getByTestId('chip-Apple'))
      fireEvent.mouseDown(screen.getByTestId('chip-Apple'))
      fireEvent.click(screen.getByTestId('chip-Apple'))
      flush()

      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    it('navigates left and right across chips with ArrowLeft and ArrowRight', async () => {
      renderChips({ defaultValue: ['Apple', 'Banana', 'Cherry'] })
      flush()

      const chipA = screen.getByTestId('chip-Apple')
      const chipB = screen.getByTestId('chip-Banana')
      const chipC = screen.getByTestId('chip-Cherry')

      chipC.focus()
      fireEvent.keyDown(chipC, { key: 'ArrowLeft' })
      flush()
      await Promise.resolve()
      expect(document.activeElement).toBe(chipB)

      fireEvent.keyDown(chipB, { key: 'ArrowLeft' })
      flush()
      await Promise.resolve()
      expect(document.activeElement).toBe(chipA)

      fireEvent.keyDown(chipA, { key: 'ArrowRight' })
      flush()
      await Promise.resolve()
      expect(document.activeElement).toBe(chipB)
    })

    it('returns focus to input when pressing ArrowRight on the last chip', () => {
      renderChips()
      flush()

      const chipB = screen.getByTestId('chip-Banana')
      chipB.focus()
      fireEvent.keyDown(chipB, { key: 'ArrowRight' })
      flush()

      expect(document.activeElement).toBe(screen.getByRole('combobox'))
    })

    it('returns focus to input when pressing ArrowLeft on the first chip', () => {
      renderChips()
      flush()

      const chipA = screen.getByTestId('chip-Apple')
      chipA.focus()
      fireEvent.keyDown(chipA, { key: 'ArrowLeft' })
      flush()

      expect(document.activeElement).toBe(screen.getByRole('combobox'))
    })

    it('returns focus to the input for Enter, Space, ArrowDown, ArrowUp, and printable text', () => {
      renderChips()
      flush()

      const input = screen.getByRole('combobox')
      const chipA = screen.getByTestId('chip-Apple')

      for (const key of ['Enter', ' ', 'ArrowDown', 'ArrowUp', 'a']) {
        chipA.focus()
        fireEvent.keyDown(chipA, { key })
        flush()
        expect(document.activeElement).toBe(input)
      }
    })

    it('opens popup when pressing ArrowDown or ArrowUp on a chip', () => {
      renderChips()
      flush()

      expect(screen.queryByRole('listbox')).toBeNull()
      const chipA = screen.getByTestId('chip-Apple')
      chipA.focus()
      fireEvent.keyDown(chipA, { key: 'ArrowDown' })
      flush()

      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    it('leaves focus on a chip for modified printable keys like Ctrl+C', async () => {
      renderChips()
      flush()

      const chipA = screen.getByTestId('chip-Apple')
      chipA.focus()
      fireEvent.keyDown(chipA, { key: 'c', ctrlKey: true })
      flush()
      await Promise.resolve()

      expect(document.activeElement).toBe(chipA)
    })

    it('deletes chip with Backspace and focuses next chip or input', async () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      renderChips({ defaultValue: ['Apple', 'Banana'], onValueChange })
      flush()

      const chipA = screen.getByTestId('chip-Apple')
      chipA.focus()
      fireEvent.keyDown(chipA, { key: 'Backspace' })
      flush()
      await Promise.resolve()

      expect(onValueChange).toHaveBeenCalledWith(['Banana'], expect.any(Object))
      expect(document.activeElement).toBe(screen.getByTestId('chip-Banana'))
    })

    it('deletes chip with Delete and focuses input when last chip is removed', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      renderChips({ defaultValue: ['Apple'], onValueChange })
      flush()

      const chipA = screen.getByTestId('chip-Apple')
      chipA.focus()
      fireEvent.keyDown(chipA, { key: 'Delete' })
      flush()

      expect(onValueChange).toHaveBeenCalledWith([], expect.any(Object))
      expect(document.activeElement).toBe(screen.getByRole('combobox'))
    })

    it('mirrors chip keyboard navigation in RTL mode', async () => {
      render(() => (
        <DirectionProvider direction="rtl">
          <Combobox.Root multiple items={['Apple', 'Banana']} defaultValue={['Apple', 'Banana']}>
            <Combobox.Chips>
              <Combobox.Value>
                {(values: Array<string>) =>
                  values.map((v) => <Combobox.Chip data-testid={`chip-${v}`}>{v}</Combobox.Chip>)
                }
              </Combobox.Value>
              <Combobox.Input />
            </Combobox.Chips>
          </Combobox.Root>
        </DirectionProvider>
      ))
      flush()

      const chipA = screen.getByTestId('chip-Apple')
      const chipB = screen.getByTestId('chip-Banana')

      chipB.focus()
      fireEvent.keyDown(chipB, { key: 'ArrowRight' })
      flush()
      await Promise.resolve()
      expect(document.activeElement).toBe(chipA)

      fireEvent.keyDown(chipA, { key: 'ArrowLeft' })
      flush()
      await Promise.resolve()
      expect(document.activeElement).toBe(chipB)
    })

    it('focuses input on mouse down when enabled', () => {
      renderChips()
      flush()

      fireEvent.mouseDown(screen.getByTestId('chip-Apple'))
      flush()

      expect(document.activeElement).toBe(screen.getByRole('combobox'))
    })

    it('renders tabindex="-1" by default and supports render prop', () => {
      render(() => (
        <Combobox.Root multiple items={['Apple']} defaultValue={['Apple']}>
          <Combobox.Chips>
            <Combobox.Value>
              {(values: Array<string>) =>
                values.map((v) => (
                  <Combobox.Chip render={(p) => <span {...p} />} data-testid="chip">
                    {v}
                  </Combobox.Chip>
                ))
              }
            </Combobox.Value>
            <Combobox.Input />
          </Combobox.Chips>
        </Combobox.Root>
      ))
      flush()

      const chip = screen.getByTestId('chip')
      expect(chip.tagName).toBe('SPAN')
      expect(chip.getAttribute('tabindex')).toBe('-1')
    })
  })
})

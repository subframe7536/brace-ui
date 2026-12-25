import { fireEvent, render, screen } from '@solidjs/testing-library'
import { flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Combobox } from '../index'

describe('<Combobox.ChipRemove />', () => {
  it('throws a descriptive error when rendered outside <Combobox.Chip>', () => {
    expect(() =>
      render(() => (
        <Combobox.Root multiple items={['A']}>
          <Combobox.ChipRemove>x</Combobox.ChipRemove>
        </Combobox.Root>
      )),
    ).toThrow(/ComboboxChipContext/)
  })

  describe('prop: disabled', () => {
    it('renders disabled attribute when root or chip remove is disabled', () => {
      render(() => (
        <Combobox.Root multiple items={['Apple', 'Banana']} defaultValue={['Apple', 'Banana']}>
          <Combobox.Chips>
            <Combobox.Value>
              {(values: Array<string>) =>
                values.map((v) => (
                  <Combobox.Chip>
                    {v}
                    <Combobox.ChipRemove disabled={v === 'Apple'} data-testid={`remove-${v}`}>
                      x
                    </Combobox.ChipRemove>
                  </Combobox.Chip>
                ))
              }
            </Combobox.Value>
            <Combobox.Input />
          </Combobox.Chips>
        </Combobox.Root>
      ))
      flush()

      const removeApple = screen.getByTestId<HTMLButtonElement>('remove-Apple')
      const removeBanana = screen.getByTestId<HTMLButtonElement>('remove-Banana')
      expect(removeApple.getAttribute('aria-disabled')).toBe('true')
      expect(removeBanana.hasAttribute('aria-disabled')).toBe(false)
    })

    it('does not remove chip on click or keyboard when disabled', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Combobox.Root
          multiple
          items={['Apple', 'Banana']}
          defaultValue={['Apple']}
          disabled
          onValueChange={onValueChange}
        >
          <Combobox.Chips>
            <Combobox.Value>
              {(values: Array<string>) =>
                values.map((v) => (
                  <Combobox.Chip>
                    {v}
                    <Combobox.ChipRemove data-testid={`remove-${v}`}>x</Combobox.ChipRemove>
                  </Combobox.Chip>
                ))
              }
            </Combobox.Value>
            <Combobox.Input />
          </Combobox.Chips>
        </Combobox.Root>
      ))
      flush()

      const btn = screen.getByTestId('remove-Apple')
      fireEvent.click(btn)
      fireEvent.keyDown(btn, { key: 'Enter' })
      fireEvent.keyDown(btn, { key: ' ' })
      flush()

      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('prop: readOnly', () => {
    it('does not remove chip on click or keyboard when readOnly', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Combobox.Root
          multiple
          items={['Apple', 'Banana']}
          defaultValue={['Apple']}
          readOnly
          onValueChange={onValueChange}
        >
          <Combobox.Chips>
            <Combobox.Value>
              {(values: Array<string>) =>
                values.map((v) => (
                  <Combobox.Chip>
                    {v}
                    <Combobox.ChipRemove data-testid={`remove-${v}`}>x</Combobox.ChipRemove>
                  </Combobox.Chip>
                ))
              }
            </Combobox.Value>
            <Combobox.Input />
          </Combobox.Chips>
        </Combobox.Root>
      ))
      flush()

      const btn = screen.getByTestId('remove-Apple')
      fireEvent.click(btn)
      fireEvent.keyDown(btn, { key: 'Enter' })
      flush()

      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('remains focusable via aria-disabled when readOnly', () => {
      render(() => (
        <Combobox.Root multiple items={['Apple']} defaultValue={['Apple']} readOnly>
          <Combobox.Chips>
            <Combobox.Value>
              {(values: Array<string>) =>
                values.map((v) => (
                  <Combobox.Chip>
                    {v}
                    <Combobox.ChipRemove data-testid={`remove-${v}`}>x</Combobox.ChipRemove>
                  </Combobox.Chip>
                ))
              }
            </Combobox.Value>
            <Combobox.Input />
          </Combobox.Chips>
        </Combobox.Root>
      ))
      flush()

      const btn = screen.getByTestId<HTMLButtonElement>('remove-Apple')
      expect(btn.getAttribute('aria-disabled')).toBe('true')
      expect(btn.disabled).toBe(false)
    })
  })

  describe('interaction behavior', () => {
    it('removes the corresponding chip on click with reason chip-remove-press', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Combobox.Root
          multiple
          items={['Apple', 'Banana']}
          defaultValue={['Apple', 'Banana']}
          onValueChange={onValueChange}
        >
          <Combobox.Chips>
            <Combobox.Value>
              {(values: Array<string>) =>
                values.map((v) => (
                  <Combobox.Chip>
                    {v}
                    <Combobox.ChipRemove data-testid={`remove-${v}`}>x</Combobox.ChipRemove>
                  </Combobox.Chip>
                ))
              }
            </Combobox.Value>
            <Combobox.Input />
          </Combobox.Chips>
        </Combobox.Root>
      ))
      flush()

      fireEvent.click(screen.getByTestId('remove-Apple'))
      flush()

      expect(onValueChange).toHaveBeenCalledWith(
        ['Banana'],
        expect.objectContaining({ reason: 'chip-remove-press' }),
      )
    })

    it('focuses input after removing chip', () => {
      render(() => (
        <Combobox.Root multiple items={['Apple', 'Banana']} defaultValue={['Apple', 'Banana']}>
          <Combobox.Chips>
            <Combobox.Value>
              {(values: Array<string>) =>
                values.map((v) => (
                  <Combobox.Chip>
                    {v}
                    <Combobox.ChipRemove data-testid={`remove-${v}`}>x</Combobox.ChipRemove>
                  </Combobox.Chip>
                ))
              }
            </Combobox.Value>
            <Combobox.Input />
          </Combobox.Chips>
        </Combobox.Root>
      ))
      flush()

      fireEvent.click(screen.getByTestId('remove-Apple'))
      flush()

      expect(document.activeElement).toBe(screen.getByRole('combobox'))
    })

    it('keeps the popup open while removing a chip', () => {
      render(() => (
        <Combobox.Root
          multiple
          items={['Apple', 'Banana']}
          defaultValue={['Apple', 'Banana']}
          defaultOpen
        >
          <Combobox.Chips>
            <Combobox.Value>
              {(values: Array<string>) =>
                values.map((v) => (
                  <Combobox.Chip>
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
      flush()

      expect(screen.getByRole('listbox')).toBeTruthy()
      fireEvent.click(screen.getByTestId('remove-Apple'))
      flush()
      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    it('keeps a popup input focused when removing a chip rendered outside the popup', () => {
      render(() => (
        <Combobox.Root
          multiple
          items={['Apple', 'Banana']}
          defaultValue={['Apple', 'Banana']}
          defaultOpen
        >
          <Combobox.Chips>
            <Combobox.Value>
              {(values: Array<string>) =>
                values.map((v) => (
                  <Combobox.Chip>
                    {v}
                    <Combobox.ChipRemove data-testid={`remove-${v}`}>x</Combobox.ChipRemove>
                  </Combobox.Chip>
                ))
              }
            </Combobox.Value>
          </Combobox.Chips>
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.Input data-testid="popup-input" />
                <Combobox.List>
                  {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      fireEvent.click(screen.getByTestId('remove-Apple'))
      flush()

      expect(document.activeElement).toBe(screen.getByTestId('popup-input'))
    })

    it('prevents event propagation on click by default', () => {
      const onParentClick = vi.fn<() => void>()
      render(() => (
        <div onClick={onParentClick}>
          <Combobox.Root multiple items={['Apple']} defaultValue={['Apple']}>
            <Combobox.Chips>
              <Combobox.Value>
                {(values: Array<string>) =>
                  values.map((v) => (
                    <Combobox.Chip>
                      {v}
                      <Combobox.ChipRemove data-testid={`remove-${v}`}>x</Combobox.ChipRemove>
                    </Combobox.Chip>
                  ))
                }
              </Combobox.Value>
              <Combobox.Input />
            </Combobox.Chips>
          </Combobox.Root>
        </div>
      ))
      flush()

      fireEvent.click(screen.getByTestId('remove-Apple'))
      flush()
      expect(onParentClick).not.toHaveBeenCalled()
    })

    it('allows click and keyboard events to propagate when allowPropagation is called', () => {
      const onParentClick = vi.fn<() => void>()
      const onParentKeyDown = vi.fn<() => void>()
      render(() => (
        <div onClick={onParentClick} onKeyDown={onParentKeyDown}>
          <Combobox.Root
            multiple
            items={['Apple', 'Banana']}
            value={['Apple', 'Banana']}
            onValueChange={(_, details) => {
              details.allowPropagation()
            }}
          >
            <Combobox.Chips>
              <Combobox.Value>
                {(values: Array<string>) =>
                  values.map((v) => (
                    <Combobox.Chip>
                      {v}
                      <Combobox.ChipRemove data-testid={`remove-${v}`}>x</Combobox.ChipRemove>
                    </Combobox.Chip>
                  ))
                }
              </Combobox.Value>
              <Combobox.Input />
            </Combobox.Chips>
          </Combobox.Root>
        </div>
      ))
      flush()

      fireEvent.click(screen.getByTestId('remove-Apple'))
      flush()
      expect(onParentClick).toHaveBeenCalledTimes(1)

      fireEvent.keyDown(screen.getByTestId('remove-Banana'), { key: 'Enter' })
      flush()
      expect(onParentKeyDown).toHaveBeenCalledTimes(1)
    })

    it('removes a chip with Space but ignores unrelated keys', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Combobox.Root
          multiple
          items={['Apple', 'Banana']}
          defaultValue={['Apple', 'Banana']}
          onValueChange={onValueChange}
        >
          <Combobox.Chips>
            <Combobox.Value>
              {(values: Array<string>) =>
                values.map((v) => (
                  <Combobox.Chip>
                    {v}
                    <Combobox.ChipRemove data-testid={`remove-${v}`}>x</Combobox.ChipRemove>
                  </Combobox.Chip>
                ))
              }
            </Combobox.Value>
            <Combobox.Input />
          </Combobox.Chips>
        </Combobox.Root>
      ))
      flush()

      const removeApple = screen.getByTestId('remove-Apple')
      fireEvent.keyDown(removeApple, { key: 'a' })
      flush()
      expect(onValueChange).not.toHaveBeenCalled()

      fireEvent.keyDown(removeApple, { key: ' ' })
      flush()
      expect(onValueChange).toHaveBeenCalledWith(
        ['Banana'],
        expect.objectContaining({ reason: 'chip-remove-press' }),
      )
    })

    it('keeps a different active item highlighted when removing a chip', () => {
      render(() => (
        <Combobox.Root multiple items={['Apple', 'Banana']} defaultValue={['Apple']} defaultOpen>
          <Combobox.Chips>
            <Combobox.Value>
              {(values: Array<string>) =>
                values.map((v) => (
                  <Combobox.Chip>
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
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()

      expect(screen.getByRole('option', { name: 'Banana' }).hasAttribute('data-highlighted')).toBe(
        true,
      )

      fireEvent.click(screen.getByTestId('remove-Apple'))
      flush()

      expect(screen.getByRole('option', { name: 'Banana' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })

    it('removes a filtered-out chip without clearing the visible highlight', () => {
      render(() => (
        <Combobox.Root multiple items={['Apple', 'Banana']} defaultValue={['Apple']} defaultOpen>
          <Combobox.Chips>
            <Combobox.Value>
              {(values: Array<string>) =>
                values.map((v) => (
                  <Combobox.Chip>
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
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.input(input, { target: { value: 'Ban' } })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()

      expect(screen.getByRole('option', { name: 'Banana' }).hasAttribute('data-highlighted')).toBe(
        true,
      )

      fireEvent.click(screen.getByTestId('remove-Apple'))
      flush()

      expect(screen.getByRole('option', { name: 'Banana' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })

    it('clears active highlight with pointer reason when removing the currently highlighted chip', () => {
      const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Combobox.Root
          multiple
          items={['Apple', 'Banana']}
          defaultValue={['Apple']}
          defaultOpen
          onItemHighlighted={onItemHighlighted}
        >
          <Combobox.Chips>
            <Combobox.Value>
              {(values: Array<string>) =>
                values.map((v) => (
                  <Combobox.Chip>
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
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(screen.getByRole('option', { name: 'Apple' }).hasAttribute('data-highlighted')).toBe(
        true,
      )

      onItemHighlighted.mockClear()
      fireEvent.click(screen.getByTestId('remove-Apple'))
      flush()

      expect(onItemHighlighted).toHaveBeenCalledWith(
        undefined,
        expect.objectContaining({ reason: 'pointer' }),
      )
    })

    it('handles Enter keyboard activation to remove chip', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Combobox.Root
          multiple
          items={['Apple', 'Banana']}
          defaultValue={['Apple', 'Banana']}
          onValueChange={onValueChange}
        >
          <Combobox.Chips>
            <Combobox.Value>
              {(values: Array<string>) =>
                values.map((v) => (
                  <Combobox.Chip>
                    {v}
                    <Combobox.ChipRemove data-testid={`remove-${v}`}>x</Combobox.ChipRemove>
                  </Combobox.Chip>
                ))
              }
            </Combobox.Value>
            <Combobox.Input />
          </Combobox.Chips>
        </Combobox.Root>
      ))
      flush()

      fireEvent.keyDown(screen.getByTestId('remove-Banana'), { key: 'Enter' })
      flush()

      expect(onValueChange).toHaveBeenCalledWith(
        ['Apple'],
        expect.objectContaining({ reason: 'chip-remove-press' }),
      )
    })

    it('has tabindex="-1" by default and supports custom tabindex', () => {
      render(() => (
        <Combobox.Root multiple items={['Apple', 'Banana']} defaultValue={['Apple', 'Banana']}>
          <Combobox.Chips>
            <Combobox.Value>
              {(values: Array<string>) =>
                values.map((v) => (
                  <Combobox.Chip>
                    {v}
                    <Combobox.ChipRemove
                      data-testid={`remove-${v}`}
                      tabindex={v === 'Banana' ? 0 : undefined}
                    >
                      x
                    </Combobox.ChipRemove>
                  </Combobox.Chip>
                ))
              }
            </Combobox.Value>
            <Combobox.Input />
          </Combobox.Chips>
        </Combobox.Root>
      ))
      flush()

      expect(screen.getByTestId('remove-Apple').getAttribute('tabindex')).toBe('-1')
      expect(screen.getByTestId('remove-Banana').getAttribute('tabindex')).toBe('0')
    })

    it('supports custom render prop and prevents default on mousedown', () => {
      render(() => (
        <Combobox.Root multiple items={['Apple']} defaultValue={['Apple']}>
          <Combobox.Chips>
            <Combobox.Value>
              {(values: Array<string>) =>
                values.map((v) => (
                  <Combobox.Chip>
                    {v}
                    <Combobox.ChipRemove
                      data-testid="remove-Apple"
                      render={(props, state) => (
                        <span {...props} data-disabled-state={String(state.disabled)} />
                      )}
                    >
                      x
                    </Combobox.ChipRemove>
                  </Combobox.Chip>
                ))
              }
            </Combobox.Value>
            <Combobox.Input />
          </Combobox.Chips>
        </Combobox.Root>
      ))
      flush()

      const btn = screen.getByTestId('remove-Apple')
      expect(btn.tagName).toBe('SPAN')
      expect(btn.getAttribute('data-disabled-state')).toBe('false')

      const mousedown = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
      btn.dispatchEvent(mousedown)
      expect(mousedown.defaultPrevented).toBe(true)
    })
  })
})

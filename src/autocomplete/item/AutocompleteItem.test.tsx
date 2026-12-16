import { fireEvent, render, screen } from '@solidjs/testing-library'
import { flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Autocomplete } from '../index'

describe('<Autocomplete.Item />', () => {
  describe('prop: onClick', () => {
    it('calls onClick when clicked with a pointer', () => {
      const handleClick = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Autocomplete.Root items={['apple', 'banana']} openOnInputClick>
          <Autocomplete.Input data-testid="input" />
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.List>
                  {(item: string) => (
                    <Autocomplete.Item value={item} onClick={handleClick}>
                      {item}
                    </Autocomplete.Item>
                  )}
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      ))
      flush()

      const input = screen.getByTestId('input')
      fireEvent.click(input)
      flush()

      const option = screen.getByRole('option', { name: 'banana' })
      fireEvent.click(option)
      flush()

      expect(handleClick).toHaveBeenCalledTimes(1)
    })

    it('calls onClick when selected with Enter key', () => {
      const handleClick = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Autocomplete.Root items={['one', 'two']} openOnInputClick>
          <Autocomplete.Input data-testid="input" />
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.List>
                  {(item: string) => (
                    <Autocomplete.Item value={item} onClick={handleClick}>
                      {item}
                    </Autocomplete.Item>
                  )}
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      ))
      flush()

      const input = screen.getByTestId('input')
      fireEvent.click(input)
      flush()

      expect(screen.getByRole('listbox')).toBeTruthy()

      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      fireEvent.keyDown(input, { key: 'Enter' })
      flush()

      expect(handleClick).toHaveBeenCalledTimes(1)
    })

    it('does not fill input when a disabled item is clicked', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Autocomplete.Root items={['Alpha', 'Beta']} inline open onValueChange={onValueChange}>
          <Autocomplete.Input data-testid="input" />
          <Autocomplete.List>
            <Autocomplete.Item value="Alpha">Alpha</Autocomplete.Item>
            <Autocomplete.Item value="Beta" disabled>
              Beta
            </Autocomplete.Item>
          </Autocomplete.List>
        </Autocomplete.Root>
      ))
      flush()

      const beta = screen.getByRole('option', { name: 'Beta' })
      fireEvent.click(beta)
      flush()

      expect(onValueChange).not.toHaveBeenCalled()
      expect((screen.getByTestId('input') as HTMLInputElement).value).toBe('')
    })
  })

  it('renders without aria-selected or data-selected in autocomplete mode', () => {
    const { getByRole } = render(() => (
      <Autocomplete.Root items={['Alpha', 'Beta']} inline open>
        <Autocomplete.List>
          <Autocomplete.Item value="Alpha">Alpha</Autocomplete.Item>
          <Autocomplete.Item value="Beta" disabled>
            Beta
          </Autocomplete.Item>
        </Autocomplete.List>
      </Autocomplete.Root>
    ))
    flush()

    const alpha = getByRole('option', { name: 'Alpha' })
    const beta = getByRole('option', { name: 'Beta' })

    expect(alpha.getAttribute('aria-selected')).toBeNull()
    expect(alpha.hasAttribute('data-selected')).toBe(false)
    expect(beta.hasAttribute('data-disabled')).toBe(true)
    expect(beta.getAttribute('aria-disabled')).toBe('true')

    fireEvent.mouseMove(alpha)
    flush()
    expect(alpha.hasAttribute('data-highlighted')).toBe(true)
  })

  it('does not expose data-selected when reopening after a value is chosen', () => {
    render(() => (
      <Autocomplete.Root openOnInputClick>
        <Autocomplete.Input data-testid="input" />
        <Autocomplete.Portal>
          <Autocomplete.Positioner>
            <Autocomplete.Popup>
              <Autocomplete.List>
                <Autocomplete.Item value="apple">apple</Autocomplete.Item>
                <Autocomplete.Item value="banana">banana</Autocomplete.Item>
              </Autocomplete.List>
            </Autocomplete.Popup>
          </Autocomplete.Positioner>
        </Autocomplete.Portal>
      </Autocomplete.Root>
    ))
    flush()

    const input = screen.getByTestId('input') as HTMLInputElement
    fireEvent.click(input)
    flush()
    fireEvent.click(screen.getByRole('option', { name: 'banana' }))
    flush()
    expect(input.value).toBe('banana')

    fireEvent.click(input)
    flush()
    expect(screen.getByRole('option', { name: 'banana' }).hasAttribute('data-selected')).toBe(false)
  })
})

describe('audit D10: Autocomplete.Item nativeButton', () => {
  it('defaults nativeButton items to type="button" and preserves option semantics', () => {
    const onSubmit = vi.fn<(e: SubmitEvent) => void>((e) => e.preventDefault())
    const { getByText } = render(() => (
      <form onSubmit={onSubmit}>
        <Autocomplete.Root items={['apple']} inline>
          <Autocomplete.Input />
          <Autocomplete.List>
            <Autocomplete.Item value="apple" nativeButton render={(p) => <button {...p} />}>
              apple
            </Autocomplete.Item>
          </Autocomplete.List>
        </Autocomplete.Root>
      </form>
    ))
    flush()

    const nativeItem = getByText('apple')
    expect(nativeItem.tagName).toBe('BUTTON')
    expect(nativeItem.getAttribute('type')).toBe('button')
    expect(nativeItem.getAttribute('role')).toBe('option')

    fireEvent.click(nativeItem)
    flush()
    expect(onSubmit).not.toHaveBeenCalled()
  })
})

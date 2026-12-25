import { render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it } from 'vitest'

import { userClick } from '../../test-util/user-click'
import { Select } from '../index'

describe('Select.ItemIndicator', () => {
  it('mounts only while selected when keepMounted is false', () => {
    const [value, setValue] = createSignal<string | null>('a')

    render(() => (
      <Select.Root defaultOpen value={value()} onValueChange={(next) => setValue(next)}>
        <Select.Trigger>
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Item value="a">
                <Select.ItemText>Alpha</Select.ItemText>
                <Select.ItemIndicator data-testid="ind-a">Selected</Select.ItemIndicator>
              </Select.Item>
              <Select.Item value="b">
                <Select.ItemText>Beta</Select.ItemText>
                <Select.ItemIndicator data-testid="ind-b">Selected</Select.ItemIndicator>
              </Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))

    expect(screen.getByTestId('ind-a').textContent).toBe('Selected')
    expect(screen.queryByTestId('ind-b')).toBeNull()

    setValue('b')
    flush()
    expect(screen.queryByTestId('ind-a')).toBeNull()
    expect(screen.getByTestId('ind-b').textContent).toBe('Selected')
  })

  it('preserves the kept-mounted element across selection changes', () => {
    render(() => (
      <Select.Root defaultOpen defaultValue={['a']} multiple>
        <Select.Trigger>
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Item value="a">
                <Select.ItemText>Alpha</Select.ItemText>
                <Select.ItemIndicator keepMounted data-testid="ind-a" />
              </Select.Item>
              <Select.Item value="b">
                <Select.ItemText>Beta</Select.ItemText>
                <Select.ItemIndicator keepMounted data-testid="ind-b" />
              </Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))

    const indA = screen.getByTestId('ind-a')
    const indB = screen.getByTestId('ind-b')
    expect(indA.hasAttribute('data-selected')).toBe(true)
    expect(indB.hasAttribute('data-selected')).toBe(false)

    userClick(screen.getByRole('option', { name: 'Alpha' }))
    expect(screen.getByTestId('ind-a')).toBe(indA)
    expect(indA.hasAttribute('data-selected')).toBe(false)

    userClick(screen.getByRole('option', { name: 'Beta' }))
    expect(screen.getByTestId('ind-b')).toBe(indB)
    expect(indB.hasAttribute('data-selected')).toBe(true)
  })

  it('renders default checkmark with aria-hidden="true"', () => {
    render(() => (
      <Select.Root defaultOpen defaultValue="a">
        <Select.Trigger>
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Item value="a">
                <Select.ItemText>Alpha</Select.ItemText>
                <Select.ItemIndicator data-testid="ind-a" />
              </Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))

    const ind = screen.getByTestId('ind-a')
    expect(ind.tagName).toBe('SPAN')
    expect(ind.getAttribute('aria-hidden')).toBe('true')
    expect(ind.textContent).toBe('✔️')
  })

  it('passes selected state to class, style, and render function', () => {
    render(() => (
      <Select.Root defaultOpen defaultValue="a">
        <Select.Trigger>
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Item value="a">
                <Select.ItemText>Alpha</Select.ItemText>
                <Select.ItemIndicator
                  keepMounted
                  data-testid="ind-a"
                  class={(s) => (s.selected ? 'is-selected' : 'not-selected')}
                  style={(s) => ({ opacity: s.selected ? '1' : '0' })}
                  render={(props, s) => <em {...props} data-state-selected={String(s.selected)} />}
                />
              </Select.Item>
              <Select.Item value="b">
                <Select.ItemText>Beta</Select.ItemText>
                <Select.ItemIndicator
                  keepMounted
                  data-testid="ind-b"
                  class={(s) => (s.selected ? 'is-selected' : 'not-selected')}
                  style={(s) => ({ opacity: s.selected ? '1' : '0' })}
                />
              </Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))

    const indA = screen.getByTestId('ind-a')
    const indB = screen.getByTestId('ind-b')
    expect(indA.tagName).toBe('EM')
    expect(indA.className).toBe('is-selected')
    expect(indA.style.opacity).toBe('1')
    expect(indA.getAttribute('data-state-selected')).toBe('true')

    expect(indB.className).toBe('not-selected')
    expect(indB.style.opacity).toBe('0')
  })
})

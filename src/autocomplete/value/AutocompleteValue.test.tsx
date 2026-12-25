import { fireEvent, render, screen } from '@solidjs/testing-library'
import { Show, flush } from 'solid-js'
import { describe, expect, it } from 'vitest'

import { Autocomplete } from '../index'

describe('<Autocomplete.Value />', () => {
  describe('prop: children', () => {
    it('renders current input value via function child', () => {
      render(() => (
        <Autocomplete.Root defaultValue="hel">
          <Autocomplete.Trigger>
            <Autocomplete.Value>{(val) => <div data-testid="value">{val}</div>}</Autocomplete.Value>
          </Autocomplete.Trigger>
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.List>
                  <Autocomplete.Item value="hello">hello</Autocomplete.Item>
                  <Autocomplete.Item value="help">help</Autocomplete.Item>
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      ))
      flush()

      expect(screen.getByTestId('value').textContent).toBe('hel')
    })

    it('renders function child with empty string when no value typed', () => {
      render(() => (
        <Autocomplete.Root>
          <Autocomplete.Value>
            {(val) => (
              <div data-testid="value">
                <Show when={val !== ''} fallback="empty">
                  {val}
                </Show>
              </div>
            )}
          </Autocomplete.Value>
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.List>
                  <Autocomplete.Item value="a">a</Autocomplete.Item>
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      ))
      flush()

      expect(screen.getByTestId('value').textContent).toBe('empty')
    })

    it('updates function child reactively when input value changes', () => {
      render(() => (
        <Autocomplete.Root items={['Alpha', 'Beta']} defaultValue="Al">
          <Autocomplete.Input />
          <span data-testid="raw">
            <Autocomplete.Value />
          </span>
          <span data-testid="formatted">
            <Autocomplete.Value>{(v) => `Query: ${v}`}</Autocomplete.Value>
          </span>
        </Autocomplete.Root>
      ))
      flush()

      expect(screen.getByTestId('raw').textContent).toBe('Al')
      expect(screen.getByTestId('formatted').textContent).toBe('Query: Al')

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'Beta' } })
      flush()
      expect(screen.getByTestId('raw').textContent).toBe('Beta')
      expect(screen.getByTestId('formatted').textContent).toBe('Query: Beta')
    })

    it('overrides the display when children is a static string', () => {
      render(() => (
        <Autocomplete.Root defaultValue="test-value">
          <Autocomplete.Value>Custom Display Text</Autocomplete.Value>
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.List>
                  <Autocomplete.Item value="test-value">Test</Autocomplete.Item>
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      ))
      flush()

      expect(screen.getByText('Custom Display Text')).toBeTruthy()
    })

    it('renders complex JSX element children', () => {
      render(() => (
        <Autocomplete.Root defaultValue="test">
          <Autocomplete.Value>
            <span data-testid="complex">
              <strong>Bold</strong> and <em>italic</em> text
            </span>
          </Autocomplete.Value>
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.List>
                  <Autocomplete.Item value="test">Test</Autocomplete.Item>
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      ))
      flush()

      const element = screen.getByTestId('complex')
      expect(element.querySelector('strong')?.textContent).toBe('Bold')
      expect(element.querySelector('em')?.textContent).toBe('italic')
    })
  })
})

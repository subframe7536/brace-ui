import { fireEvent, render, screen } from '@solidjs/testing-library'
import { Errored, For, createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Select, SelectClearDataAttributes, SelectInputDataAttributes } from '../index'

const FRUITS = [
  { label: 'Apple', value: 'apple' },
  { label: 'Banana', value: 'banana' },
  { label: 'Blueberry', value: 'blueberry' },
  { label: 'Café Crème', value: 'cafe' },
] as const

describe('select filter parts', () => {
  describe('context guards', () => {
    it.each([
      {
        part: 'Input',
        renderPart: () => <Select.Input />,
      },
      {
        part: 'Clear',
        renderPart: () => <Select.Clear />,
      },
      {
        part: 'Empty',
        renderPart: () => <Select.Empty />,
      },
    ])(
      'throws when <Select.$part> is rendered without a filter provider',
      ({ part, renderPart }) => {
        const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
        try {
          expect(() => render(renderPart)).toThrow(
            `Base UI: <Select.${part}> must be placed in a select wrapped in <Select.FilterProvider>.`,
          )
        } finally {
          errorSpy.mockRestore()
        }
      },
    )

    it('throws when a filter part renders inside a plain Select.Root', () => {
      let caught: unknown
      render(() => (
        <Errored
          fallback={(err) => {
            caught = err()
            return null
          }}
        >
          <Select.Root open>
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup>
                  <Select.Input aria-label="Filter" />
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </Errored>
      ))
      expect(caught).toBeInstanceOf(Error)
      expect((caught as Error).message).toContain(
        'Base UI: <Select.Input> must be placed in a select wrapped in <Select.FilterProvider>.',
      )
    })
  })

  describe('filtering, clearing, and empty state', () => {
    it('filters items case- and accent-insensitively, shows Empty when none match, and clears via Clear', () => {
      const onQueryChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Select.FilterProvider onValueChange={onQueryChange}>
          <Select.Root defaultOpen items={FRUITS}>
            <Select.Trigger>
              <Select.Value placeholder="Pick a fruit" />
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup data-testid="popup">
                  <Select.Input aria-label="Filter fruits" />
                  <Select.Clear data-testid="clear">Clear</Select.Clear>
                  <Select.Empty data-testid="empty">No fruits found</Select.Empty>
                  <Select.List data-testid="list">
                    <For each={FRUITS}>
                      {(item) => (
                        <Select.Item value={item.value}>
                          <Select.ItemText>{item.label}</Select.ItemText>
                        </Select.Item>
                      )}
                    </For>
                  </Select.List>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </Select.FilterProvider>
      ))

      const popup = screen.getByTestId('popup')
      expect(popup.getAttribute('role')).toBe('dialog')

      const input = screen.getByRole<HTMLInputElement>('searchbox', { name: 'Filter fruits' })
      expect(input.getAttribute('name')).toBe('search')
      expect(input.getAttribute('form')).toBe('base-ui-filter-input-no-form')
      expect(input.getAttribute('autocomplete')).toBe('off')
      expect(input.getAttribute('aria-controls')).toBe(screen.getByTestId('list').id)

      // Initially all 4 options are visible; Clear and Empty are not rendered.
      expect(screen.getAllByRole('option')).toHaveLength(4)
      expect(screen.queryByTestId('clear')).toBeNull()
      expect(screen.queryByTestId('empty')).toBeNull()

      // Filter with diacritic-insensitive query ("cafe" matches "Café Crème").
      fireEvent.input(input, { target: { value: 'cafe' } })
      expect(screen.getAllByRole('option')).toHaveLength(1)
      expect(screen.getByRole('option', { name: 'Café Crème' })).toBeTruthy()
      expect(screen.queryByTestId('empty')).toBeNull()
      expect(onQueryChange).toHaveBeenLastCalledWith(
        'cafe',
        expect.objectContaining({ reason: 'input-change' }),
      )

      // Clear button appears when query is non-empty.
      const clearBtn = screen.getByTestId('clear')
      expect(clearBtn.getAttribute('tabindex')).toBe('-1')
      expect(clearBtn.getAttribute('aria-hidden')).toBe('true')

      // Filter to a query with zero matches -> Empty appears.
      fireEvent.input(input, { target: { value: 'zzzz' } })
      expect(screen.queryAllByRole('option')).toHaveLength(0)
      const emptyEl = screen.getByTestId('empty')
      expect(emptyEl.getAttribute('role')).toBe('status')
      expect(emptyEl.getAttribute('aria-live')).toBe('polite')
      expect(emptyEl.getAttribute('aria-atomic')).toBe('true')
      expect(emptyEl.textContent).toBe('No fruits found')

      // Clicking Clear resets query and restores all options without losing input focus.
      fireEvent.click(clearBtn)
      expect(input.value).toBe('')
      expect(screen.getAllByRole('option')).toHaveLength(4)
      expect(screen.queryByTestId('empty')).toBeNull()
      expect(screen.queryByTestId('clear')).toBeNull()
      expect(onQueryChange).toHaveBeenLastCalledWith(
        '',
        expect.objectContaining({ reason: 'clear-press' }),
      )
      expect(document.activeElement).toBe(input)
    })

    it('hides empty Select.Group elements when all items in the group are filtered out', () => {
      render(() => (
        <Select.FilterProvider>
          <Select.Root defaultOpen>
            <Select.Trigger>
              <Select.Value />
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup>
                  <Select.Input aria-label="Search" />
                  <Select.List>
                    <Select.Group data-testid="citrus-group">
                      <Select.GroupLabel>Citrus</Select.GroupLabel>
                      <Select.Item value="lemon">
                        <Select.ItemText>Lemon</Select.ItemText>
                      </Select.Item>
                    </Select.Group>
                    <Select.Group data-testid="berry-group">
                      <Select.GroupLabel>Berries</Select.GroupLabel>
                      <Select.Item value="strawberry">
                        <Select.ItemText>Strawberry</Select.ItemText>
                      </Select.Item>
                    </Select.Group>
                  </Select.List>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </Select.FilterProvider>
      ))

      const input = screen.getByRole('searchbox', { name: 'Search' })
      expect(screen.getByTestId('citrus-group').hidden).toBe(false)
      expect(screen.getByTestId('berry-group').hidden).toBe(false)

      fireEvent.input(input, { target: { value: 'straw' } })
      expect(screen.getByTestId('citrus-group').hidden).toBe(true)
      expect(screen.getByTestId('berry-group').hidden).toBe(false)
    })
  })

  describe('keyboard navigation, autoHighlight, and selection', () => {
    it('navigates filtered items with ArrowDown/ArrowUp/Enter and updates aria-activedescendant & data-highlighted', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Select.FilterProvider autoHighlight>
          <Select.Root defaultOpen items={FRUITS} onValueChange={onValueChange}>
            <Select.Trigger>
              <Select.Value placeholder="Pick a fruit" />
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup>
                  <Select.Input aria-label="Filter" />
                  <Select.List>
                    <For each={FRUITS}>
                      {(item) => (
                        <Select.Item value={item.value}>
                          <Select.ItemText>{item.label}</Select.ItemText>
                        </Select.Item>
                      )}
                    </For>
                  </Select.List>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </Select.FilterProvider>
      ))

      const input = screen.getByRole('searchbox', { name: 'Filter' })
      fireEvent.focus(input)
      expect(input.hasAttribute(SelectInputDataAttributes.highlighted)).toBe(true)

      // Type "b" -> matches Banana and Blueberry, autoHighlight highlights Banana.
      fireEvent.input(input, { target: { value: 'b' } })
      const options = screen.getAllByRole('option')
      expect(options).toHaveLength(2)
      expect(options[0]!.hasAttribute('data-highlighted')).toBe(true)
      expect(input.getAttribute('aria-activedescendant')).toBe(options[0]!.id)

      // ArrowDown moves highlight to Blueberry and clears input's data-highlighted in keyboard modality.
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      expect(options[1]!.hasAttribute('data-highlighted')).toBe(true)
      expect(input.getAttribute('aria-activedescendant')).toBe(options[1]!.id)
      expect(input.hasAttribute(SelectInputDataAttributes.highlighted)).toBe(false)

      // Enter selects Blueberry and closes the popup.
      fireEvent.keyDown(input, { key: 'Enter' })
      expect(onValueChange).toHaveBeenCalledWith(
        'blueberry',
        expect.objectContaining({ reason: 'item-press' }),
      )
      expect(screen.queryByRole('searchbox')).toBeNull()
    })

    it('clears query with isItemPress when toggling an item in multiple mode', () => {
      const onQueryChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Select.FilterProvider onValueChange={onQueryChange}>
          <Select.Root defaultOpen multiple items={FRUITS}>
            <Select.Trigger>
              <Select.Value placeholder="Pick fruits" />
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup>
                  <Select.Input aria-label="Filter" />
                  <Select.List>
                    <For each={FRUITS}>
                      {(item) => (
                        <Select.Item value={item.value}>
                          <Select.ItemText>{item.label}</Select.ItemText>
                        </Select.Item>
                      )}
                    </For>
                  </Select.List>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </Select.FilterProvider>
      ))

      const input = screen.getByRole<HTMLInputElement>('searchbox', { name: 'Filter' })
      fireEvent.input(input, { target: { value: 'app' } })
      expect(screen.getAllByRole('option')).toHaveLength(1)

      fireEvent.click(screen.getByRole('option', { name: 'Apple' }))
      expect(input.value).toBe('')
      expect(onQueryChange).toHaveBeenLastCalledWith(
        '',
        expect.objectContaining({ reason: 'input-clear', isItemPress: true }),
      )
      // Popup stays open in multiple mode.
      expect(screen.getByRole('searchbox', { name: 'Filter' })).toBeTruthy()
    })

    it('resets query with popup-close reason when the popup closes', () => {
      const onQueryChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Select.FilterProvider onValueChange={onQueryChange}>
          <Select.Root defaultOpen items={FRUITS}>
            <Select.Trigger>
              <Select.Value />
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup>
                  <Select.Input aria-label="Filter" />
                  <Select.List>
                    <For each={FRUITS}>
                      {(item) => (
                        <Select.Item value={item.value}>
                          <Select.ItemText>{item.label}</Select.ItemText>
                        </Select.Item>
                      )}
                    </For>
                  </Select.List>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </Select.FilterProvider>
      ))

      const input = screen.getByRole('searchbox', { name: 'Filter' })
      fireEvent.input(input, { target: { value: 'ban' } })
      fireEvent.keyDown(document, { key: 'Escape' })

      expect(onQueryChange).toHaveBeenLastCalledWith(
        '',
        expect.objectContaining({ reason: 'popup-close' }),
      )
    })
  })

  describe('controlled value, custom filter, filter={null}, and Select.useFilter', () => {
    it('supports controlled query value and eventDetails.cancel()', () => {
      const [query, setQuery] = createSignal('app')

      render(() => (
        <Select.FilterProvider
          value={query()}
          onValueChange={(next, details) => {
            if (next === 'blocked') {
              details.cancel()
              return
            }
            setQuery(next)
          }}
        >
          <Select.Root defaultOpen items={FRUITS}>
            <Select.Trigger>
              <Select.Value />
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup>
                  <Select.Input aria-label="Filter" />
                  <Select.List>
                    <For each={FRUITS}>
                      {(item) => (
                        <Select.Item value={item.value}>
                          <Select.ItemText>{item.label}</Select.ItemText>
                        </Select.Item>
                      )}
                    </For>
                  </Select.List>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </Select.FilterProvider>
      ))

      const input = screen.getByRole<HTMLInputElement>('searchbox', { name: 'Filter' })
      expect(input.value).toBe('app')
      expect(screen.getAllByRole('option')).toHaveLength(1)

      fireEvent.input(input, { target: { value: 'blocked' } })
      expect(query()).toBe('app')

      setQuery('blue')
      flush()
      expect(input.value).toBe('blue')
      expect(screen.getAllByRole('option')).toHaveLength(1)
      expect(screen.getByRole('option', { name: 'Blueberry' })).toBeTruthy()
    })

    it('supports Select.useFilter with startsWith and custom filter function', () => {
      const filter = Select.useFilter()
      expect(filter.contains('Blueberry', 'ber')).toBe(true)
      expect(filter.startsWith('Blueberry', 'blue')).toBe(true)
      expect(filter.startsWith('Blueberry', 'ber')).toBe(false)
      expect(filter.endsWith('Blueberry', 'berry')).toBe(true)

      render(() => (
        <Select.FilterProvider filter={(text, q) => filter.startsWith(text, q)}>
          <Select.Root defaultOpen items={FRUITS}>
            <Select.Trigger>
              <Select.Value />
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup>
                  <Select.Input aria-label="Filter" />
                  <Select.List>
                    <For each={FRUITS}>
                      {(item) => (
                        <Select.Item value={item.value}>
                          <Select.ItemText>{item.label}</Select.ItemText>
                        </Select.Item>
                      )}
                    </For>
                  </Select.List>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </Select.FilterProvider>
      ))

      const input = screen.getByRole('searchbox', { name: 'Filter' })
      // "berry" is contained in Blueberry, but does NOT start with it.
      fireEvent.input(input, { target: { value: 'berry' } })
      expect(screen.queryAllByRole('option')).toHaveLength(0)

      fireEvent.input(input, { target: { value: 'blue' } })
      expect(screen.getAllByRole('option')).toHaveLength(1)
    })

    it('disables built-in filtering when filter={null}', () => {
      render(() => (
        <Select.FilterProvider filter={null} defaultValue="zzz">
          <Select.Root defaultOpen items={FRUITS}>
            <Select.Trigger>
              <Select.Value />
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup>
                  <Select.Input aria-label="Filter" />
                  <Select.List>
                    <For each={FRUITS}>
                      {(item) => (
                        <Select.Item value={item.value}>
                          <Select.ItemText>{item.label}</Select.ItemText>
                        </Select.Item>
                      )}
                    </For>
                  </Select.List>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </Select.FilterProvider>
      ))

      expect(screen.getAllByRole('option')).toHaveLength(4)
    })
  })

  describe('render props, disabled state, and data attributes', () => {
    it('supports render prop on Input, Clear, and Empty and disabled state on Clear', () => {
      render(() => (
        <Select.FilterProvider defaultValue="nomatch">
          <Select.Root defaultOpen>
            <Select.Trigger>
              <Select.Value />
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup>
                  <Select.Input
                    data-testid="custom-input"
                    render={(props, state) => (
                      <input {...props} data-state-highlighted={String(state.highlighted)} />
                    )}
                  />
                  <Select.Clear
                    disabled
                    data-testid="custom-clear"
                    class={(state) => (state.disabled ? 'is-disabled' : '')}
                    render={(props, state) => (
                      <button {...props} data-state-disabled={String(state.disabled)}>
                        X
                      </button>
                    )}
                  />
                  <Select.Empty
                    data-testid="custom-empty"
                    render={(props) => <p {...props}>Nothing here</p>}
                  />
                  <Select.List>
                    <Select.Item value="a">
                      <Select.ItemText>Alpha</Select.ItemText>
                    </Select.Item>
                  </Select.List>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </Select.FilterProvider>
      ))

      const input = screen.getByTestId('custom-input')
      expect(input.getAttribute('data-state-highlighted')).toBeDefined()

      const clearBtn = screen.getByTestId('custom-clear')
      expect(clearBtn.hasAttribute(SelectClearDataAttributes.disabled)).toBe(true)
      expect(clearBtn.classList.contains('is-disabled')).toBe(true)
      expect(clearBtn.getAttribute('data-state-disabled')).toBe('true')

      const empty = screen.getByTestId('custom-empty')
      expect(empty.tagName).toBe('P')
      expect(empty.textContent).toBe('Nothing here')
    })
  })
})

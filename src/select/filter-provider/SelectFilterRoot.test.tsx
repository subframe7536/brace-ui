import { fireEvent, render, screen } from '@solidjs/testing-library'
import { For, createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { REASONS } from '../../internals/reasons'
import { Select } from '../index'

const COUNTRIES = [
  { label: 'Australia', value: 'au' },
  { label: 'Brazil', value: 'br' },
  { label: 'Canada', value: 'ca' },
  { label: 'France', value: 'fr' },
] as const

function renderFilterSelect(options?: {
  autoHighlight?: boolean | 'always'
  filter?: ((itemValue: string, query: string) => boolean) | null
  locale?: Intl.LocalesArgument
  defaultFilterValue?: string
  defaultOpen?: boolean
  defaultValue?: string | null
  multiple?: boolean
  readOnly?: boolean
  disabled?: boolean
  onValueChange?: (...args: Array<any>) => any
  onFilterChange?: (...args: Array<any>) => any
  onOpenChange?: (...args: Array<any>) => any
  items?: ReadonlyArray<{ label: string; value: string; disabled?: boolean }>
}) {
  const list = options?.items ?? COUNTRIES
  return render(() => (
    <Select.FilterProvider
      autoHighlight={options?.autoHighlight}
      filter={options?.filter}
      locale={options?.locale}
      defaultValue={options?.defaultFilterValue}
      onValueChange={options?.onFilterChange}
    >
      <Select.Root
        defaultOpen={options?.defaultOpen ?? true}
        defaultValue={options?.defaultValue as never}
        multiple={options?.multiple as never}
        readOnly={options?.readOnly}
        disabled={options?.disabled}
        items={list}
        onValueChange={options?.onValueChange}
        onOpenChange={options?.onOpenChange}
      >
        <Select.Trigger>
          <Select.Value placeholder="Country" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup data-testid="popup">
              <Select.Input aria-label="Filter countries" />
              <Select.Clear data-testid="clear">Clear</Select.Clear>
              <Select.Empty data-testid="empty">No results</Select.Empty>
              <Select.List data-testid="list">
                <For each={list}>
                  {(item) => (
                    <Select.Item
                      value={item.value}
                      disabled={'disabled' in item ? item.disabled : undefined}
                    >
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
}

describe('<Select.FilterProvider /> (SelectFilterRoot)', () => {
  describe('basic filtering and matching', () => {
    it('filters items case-insensitively by substring match', () => {
      renderFilterSelect()
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      fireEvent.input(input, { target: { value: 'RAN' } })
      flush()

      const options = screen.getAllByRole('option')
      expect(options).toHaveLength(1)
      expect(options[0]!.textContent).toBe('France')
    })

    it('restores all items when query is cleared to empty string', () => {
      renderFilterSelect()
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      fireEvent.input(input, { target: { value: 'fr' } })
      flush()
      expect(screen.getAllByRole('option')).toHaveLength(1)

      fireEvent.input(input, { target: { value: '' } })
      flush()
      expect(screen.getAllByRole('option')).toHaveLength(4)
    })

    it('trims leading and trailing whitespace when matching', () => {
      renderFilterSelect()
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      fireEvent.input(input, { target: { value: '  can  ' } })
      flush()

      expect(screen.getAllByRole('option')).toHaveLength(1)
      expect(screen.getByRole('option', { name: 'Canada' })).toBeTruthy()
    })

    it('shows all items when query contains only whitespace', () => {
      renderFilterSelect()
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      fireEvent.input(input, { target: { value: '   ' } })
      flush()

      expect(screen.getAllByRole('option')).toHaveLength(4)
    })

    it('matches diacritic characters with default collator filter', () => {
      renderFilterSelect({
        items: [
          { label: 'Café', value: 'cafe' },
          { label: 'Naïve', value: 'naive' },
          { label: 'Zebra', value: 'zebra' },
        ],
      })
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      fireEvent.input(input, { target: { value: 'cafe' } })
      flush()

      expect(screen.getAllByRole('option')).toHaveLength(1)
      expect(screen.getByRole('option', { name: 'Café' })).toBeTruthy()
    })

    it('matches items using explicit label prop on Select.Item', () => {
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
                    <Select.Item value="1" label="United States">
                      US
                    </Select.Item>
                    <Select.Item value="2" label="Germany">
                      DE
                    </Select.Item>
                  </Select.List>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </Select.FilterProvider>
      ))
      flush()

      fireEvent.input(screen.getByRole('searchbox', { name: 'Search' }), {
        target: { value: 'united' },
      })
      flush()

      expect(screen.getAllByRole('option')).toHaveLength(1)
      expect(screen.getByRole('option', { name: 'US' })).toBeTruthy()
    })

    it('matches items using plain text children when Select.ItemText is omitted', () => {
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
                    <Select.Item value="a">Mercury</Select.Item>
                    <Select.Item value="b">Venus</Select.Item>
                  </Select.List>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </Select.FilterProvider>
      ))
      flush()

      fireEvent.input(screen.getByRole('searchbox', { name: 'Search' }), {
        target: { value: 'ven' },
      })
      flush()

      expect(screen.getAllByRole('option')).toHaveLength(1)
      expect(screen.getByRole('option', { name: 'Venus' })).toBeTruthy()
    })

    it('shows Select.Empty with status live-region attributes when no items match', () => {
      renderFilterSelect()
      flush()

      expect(screen.queryByTestId('empty')).toBeNull()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      fireEvent.input(input, { target: { value: 'zzzzz' } })
      flush()

      const empty = screen.getByTestId('empty')
      expect(empty.textContent).toBe('No results')
      expect(empty.getAttribute('role')).toBe('status')
      expect(empty.getAttribute('aria-live')).toBe('polite')
      expect(empty.getAttribute('aria-atomic')).toBe('true')
    })

    it('hides Select.Empty again when query matches at least one item', () => {
      renderFilterSelect()
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      fireEvent.input(input, { target: { value: 'zzzzz' } })
      flush()
      expect(screen.queryByTestId('empty')).not.toBeNull()

      fireEvent.input(input, { target: { value: 'bra' } })
      flush()
      expect(screen.queryByTestId('empty')).toBeNull()
      expect(screen.getByRole('option', { name: 'Brazil' })).toBeTruthy()
    })

    it('updates trigger value and closes popup when clicking a filtered item', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      renderFilterSelect({ onValueChange })
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      fireEvent.input(input, { target: { value: 'fr' } })
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'France' }))
      flush()

      expect(onValueChange.mock.calls[0]?.[0]).toBe('fr')
      expect(screen.queryByRole('listbox')).toBeNull()
      expect(screen.getByRole('combobox').textContent).toBe('France')
    })
  })

  describe('prop: filter', () => {
    it('supports a custom startsWith filter function', () => {
      renderFilterSelect({
        filter: (item, query) => item.toLowerCase().startsWith(query.toLowerCase()),
      })
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      fireEvent.input(input, { target: { value: 'ra' } })
      flush()
      // Neither Australia, Brazil, nor France starts with "ra"
      expect(screen.queryAllByRole('option')).toHaveLength(0)

      fireEvent.input(input, { target: { value: 'br' } })
      flush()
      expect(screen.getAllByRole('option')).toHaveLength(1)
      expect(screen.getByRole('option', { name: 'Brazil' })).toBeTruthy()
    })

    it('passes trimmed query string to custom filter function', () => {
      const filter = vi.fn<(item: string, query: string) => boolean>((item, query) =>
        item.toLowerCase().includes(query.toLowerCase()),
      )
      renderFilterSelect({ filter })
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      fireEvent.input(input, { target: { value: '  can  ' } })
      flush()

      expect(filter).toHaveBeenCalled()
      expect(filter.mock.calls.every(([, q]) => q === 'can')).toBe(true)
    })

    it('supports manual filtering when filter={null}', () => {
      renderFilterSelect({ filter: null })
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      fireEvent.input(input, { target: { value: 'zzz' } })
      flush()

      expect(screen.getAllByRole('option')).toHaveLength(4)
    })

    it('renders dynamically filtered external list when filter={null}', () => {
      function ManualFilterDemo() {
        const [query, setQuery] = createSignal('')
        const filtered = () =>
          COUNTRIES.filter((c) => c.label.toLowerCase().includes(query().toLowerCase()))

        return (
          <Select.FilterProvider filter={null} value={query()} onValueChange={setQuery}>
            <Select.Root defaultOpen items={COUNTRIES}>
              <Select.Trigger>
                <Select.Value placeholder="Country" />
              </Select.Trigger>
              <Select.Portal>
                <Select.Positioner>
                  <Select.Popup>
                    <Select.Input aria-label="Filter countries" />
                    <Select.Empty data-testid="empty">Empty</Select.Empty>
                    <Select.List>
                      <For each={filtered()}>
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
        )
      }

      render(() => <ManualFilterDemo />)
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      fireEvent.input(input, { target: { value: 'au' } })
      flush()

      expect(screen.getAllByRole('option')).toHaveLength(1)
      expect(screen.getByRole('option', { name: 'Australia' })).toBeTruthy()

      fireEvent.input(input, { target: { value: 'nope' } })
      flush()
      expect(screen.getByTestId('empty')).toBeTruthy()
    })

    it('works with Select.useFilter() contains and startsWith helpers', () => {
      const helper = Select.useFilter({ sensitivity: 'base' })
      renderFilterSelect({
        filter: (item, query) => helper.startsWith(item, query),
      })
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      fireEvent.input(input, { target: { value: 'fr' } })
      flush()

      expect(screen.getAllByRole('option')).toHaveLength(1)
      expect(screen.getByRole('option', { name: 'France' })).toBeTruthy()
    })

    it('accepts locale prop on Select.FilterProvider', () => {
      renderFilterSelect({ locale: 'en-US' })
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      fireEvent.input(input, { target: { value: 'canada' } })
      flush()

      expect(screen.getAllByRole('option')).toHaveLength(1)
      expect(screen.getByRole('option', { name: 'Canada' })).toBeTruthy()
    })

    it('supports custom exact-match filter function', () => {
      renderFilterSelect({
        filter: (item, query) => item.toLowerCase() === query.toLowerCase(),
      })
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      fireEvent.input(input, { target: { value: 'fran' } })
      flush()
      expect(screen.queryAllByRole('option')).toHaveLength(0)

      fireEvent.input(input, { target: { value: 'france' } })
      flush()
      expect(screen.getAllByRole('option')).toHaveLength(1)
    })
  })

  describe('prop: autoHighlight', () => {
    it('does not auto-highlight any option on open or typing when autoHighlight is false', () => {
      renderFilterSelect({ autoHighlight: false })
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      expect(input.getAttribute('aria-activedescendant')).toBeNull()

      fireEvent.input(input, { target: { value: 'fr' } })
      flush()
      expect(input.getAttribute('aria-activedescendant')).toBeNull()
      expect(screen.getByRole('option', { name: 'France' }).hasAttribute('data-highlighted')).toBe(
        false,
      )
    })

    it('highlights the first matching option when typing if autoHighlight is true', () => {
      renderFilterSelect({ autoHighlight: true })
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' }) as HTMLInputElement
      expect(input.getAttribute('aria-activedescendant')).toBeNull()

      fireEvent.input(input, { target: { value: 'fr' } })
      flush()

      const france = screen.getByRole('option', { name: 'France' })
      expect(france.hasAttribute('data-highlighted')).toBe(true)
      expect(input.getAttribute('aria-activedescendant')).toBe(france.id)
    })

    it('skips disabled matching options when autoHighlight is true', () => {
      renderFilterSelect({
        autoHighlight: true,
        items: [
          { label: 'Apple', value: 'apple', disabled: true },
          { label: 'Apricot', value: 'apricot' },
        ],
      })
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      fireEvent.input(input, { target: { value: 'ap' } })
      flush()

      expect(screen.getByRole('option', { name: 'Apricot' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })

    it('clears highlight when query matches no options and autoHighlight is true', () => {
      renderFilterSelect({ autoHighlight: true })
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      fireEvent.input(input, { target: { value: 'fr' } })
      flush()
      expect(input.getAttribute('aria-activedescendant')).not.toBeNull()

      fireEvent.input(input, { target: { value: 'xyz' } })
      flush()
      expect(input.getAttribute('aria-activedescendant')).toBeNull()
    })

    it('highlights the first enabled option on open when autoHighlight is "always"', () => {
      renderFilterSelect({
        autoHighlight: 'always',
        items: [
          { label: 'Australia', value: 'au', disabled: true },
          { label: 'Brazil', value: 'br' },
        ],
      })
      flush()

      const brazil = screen.getByRole('option', { name: 'Brazil' })
      expect(brazil.hasAttribute('data-highlighted')).toBe(true)
    })

    it('re-highlights the first matching option when query changes with autoHighlight="always"', () => {
      renderFilterSelect({ autoHighlight: 'always' })
      flush()

      expect(
        screen.getByRole('option', { name: 'Australia' }).hasAttribute('data-highlighted'),
      ).toBe(true)

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      fireEvent.input(input, { target: { value: 'ca' } })
      flush()
      expect(screen.getByRole('option', { name: 'Canada' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })

    it('clears stale highlight when currently highlighted option is filtered out without autoHighlight', () => {
      renderFilterSelect({ autoHighlight: false })
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      expect(
        screen.getByRole('option', { name: 'Australia' }).hasAttribute('data-highlighted'),
      ).toBe(true)

      fireEvent.input(input, { target: { value: 'fr' } })
      flush()
      expect(input.getAttribute('aria-activedescendant')).toBeNull()
    })

    it('preserves highlight on pointerLeave when autoHighlight is "always"', () => {
      renderFilterSelect({ autoHighlight: 'always' })
      flush()

      const brazil = screen.getByRole('option', { name: 'Brazil' })
      fireEvent.pointerMove(brazil)
      expect(brazil.hasAttribute('data-highlighted')).toBe(true)

      fireEvent.pointerLeave(brazil)
      expect(brazil.hasAttribute('data-highlighted')).toBe(true)
    })

    it('selects auto-highlighted item on Enter immediately after typing', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      renderFilterSelect({ autoHighlight: true, onValueChange })
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      fireEvent.input(input, { target: { value: 'bra' } })
      flush()
      fireEvent.keyDown(input, { key: 'Enter' })

      expect(onValueChange.mock.calls[0]?.[0]).toBe('br')
      expect(screen.queryByRole('listbox')).toBeNull()
    })
  })

  describe('controlled and uncontrolled filter value', () => {
    it('supports defaultValue on Select.FilterProvider as initial filter query', () => {
      renderFilterSelect({ defaultFilterValue: 'ca' })
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' }) as HTMLInputElement
      expect(input.value).toBe('ca')
      expect(screen.getAllByRole('option')).toHaveLength(1)
      expect(screen.getByRole('option', { name: 'Canada' })).toBeTruthy()
    })

    it('supports controlled filter value and resets query when popup closes', () => {
      function ControlledFilterSelect() {
        const [query, setQuery] = createSignal('')
        const [open, setOpen] = createSignal(true)

        return (
          <>
            <button type="button" data-testid="close-btn" onClick={() => setOpen(false)}>
              Close
            </button>
            <Select.FilterProvider value={query()} onValueChange={(next) => setQuery(next)}>
              <Select.Root open={open()} onOpenChange={(next) => setOpen(next)} items={COUNTRIES}>
                <Select.Trigger>
                  <Select.Value placeholder="Country" />
                </Select.Trigger>
                <Select.Portal>
                  <Select.Positioner>
                    <Select.Popup>
                      <Select.Input aria-label="Filter countries" />
                      <Select.List>
                        <For each={COUNTRIES}>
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
            <span data-testid="query-out">{query()}</span>
          </>
        )
      }

      render(() => <ControlledFilterSelect />)
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' }) as HTMLInputElement
      fireEvent.input(input, { target: { value: 'can' } })
      flush()

      expect(screen.getByTestId('query-out').textContent).toBe('can')
      expect(screen.getAllByRole('option')).toHaveLength(1)
      expect(screen.getByRole('option', { name: 'Canada' })).toBeTruthy()

      fireEvent.click(screen.getByTestId('close-btn'))
      flush()
      expect(screen.getByTestId('query-out').textContent).toBe('')
    })

    it('reports input-change reason when typing non-empty text', () => {
      const onFilterChange = vi.fn<(...args: Array<any>) => any>()
      renderFilterSelect({ onFilterChange })
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      fireEvent.input(input, { target: { value: 'au' } })

      expect(onFilterChange).toHaveBeenCalledTimes(1)
      expect(onFilterChange.mock.calls[0]?.[0]).toBe('au')
      expect(onFilterChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.inputChange)
    })

    it('reports input-clear reason when clearing text via input event', () => {
      const onFilterChange = vi.fn<(...args: Array<any>) => any>()
      renderFilterSelect({ defaultFilterValue: 'au', onFilterChange })
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      fireEvent.input(input, { target: { value: '' } })

      expect(onFilterChange).toHaveBeenCalledTimes(1)
      expect(onFilterChange.mock.calls[0]?.[0]).toBe('')
      expect(onFilterChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.inputClear)
    })

    it('reports clear-press reason when clicking Select.Clear', () => {
      const onFilterChange = vi.fn<(...args: Array<any>) => any>()
      renderFilterSelect({ defaultFilterValue: 'au', onFilterChange })
      flush()

      fireEvent.click(screen.getByTestId('clear'))
      expect(onFilterChange).toHaveBeenCalledTimes(1)
      expect(onFilterChange.mock.calls[0]?.[0]).toBe('')
      expect(onFilterChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.clearPress)
    })

    it('respects eventDetails.cancel() in FilterProvider onValueChange', () => {
      renderFilterSelect({
        onFilterChange: (_next, details) => {
          details.cancel()
        },
      })
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' }) as HTMLInputElement
      fireEvent.input(input, { target: { value: 'fr' } })
      flush()

      expect(screen.getAllByRole('option')).toHaveLength(4)
    })

    it('does not fire onValueChange on close if query is already empty', () => {
      const onFilterChange = vi.fn<(...args: Array<any>) => any>()
      renderFilterSelect({ onFilterChange })
      flush()

      fireEvent.keyDown(document, { key: 'Escape' })
      flush()

      expect(onFilterChange).not.toHaveBeenCalled()
    })

    it('fires onValueChange with empty string when Escape closes popup with active query', () => {
      const onFilterChange = vi.fn<(...args: Array<any>) => any>()
      renderFilterSelect({ defaultFilterValue: 'ca', onFilterChange })
      flush()

      fireEvent.keyDown(document, { key: 'Escape' })
      flush()

      expect(onFilterChange).toHaveBeenCalledTimes(1)
      expect(onFilterChange.mock.calls[0]?.[0]).toBe('')
    })

    it('supports onChange event syncing when value differs from current query', () => {
      const onFilterChange = vi.fn<(...args: Array<any>) => any>()
      renderFilterSelect({ onFilterChange })
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      fireEvent.change(input, { target: { value: 'br' } })

      expect(onFilterChange).toHaveBeenCalledTimes(1)
      expect(onFilterChange.mock.calls[0]?.[0]).toBe('br')
    })

    it('keeps previously selected trigger value intact when typing and pressing Escape', () => {
      renderFilterSelect({ defaultValue: 'au' })
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      fireEvent.input(input, { target: { value: 'fr' } })
      flush()
      fireEvent.keyDown(document, { key: 'Escape' })
      flush()

      expect(screen.getByRole('combobox').textContent).toBe('Australia')
    })
  })

  describe('keyboard navigation in Select.Input', () => {
    it('moves highlight forward through options with ArrowDown', () => {
      renderFilterSelect()
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      expect(
        screen.getByRole('option', { name: 'Australia' }).hasAttribute('data-highlighted'),
      ).toBe(true)

      fireEvent.keyDown(input, { key: 'ArrowDown' })
      expect(screen.getByRole('option', { name: 'Brazil' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })

    it('moves highlight backward through options with ArrowUp', () => {
      renderFilterSelect()
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      fireEvent.keyDown(input, { key: 'ArrowUp' })
      expect(screen.getByRole('option', { name: 'France' }).hasAttribute('data-highlighted')).toBe(
        true,
      )

      fireEvent.keyDown(input, { key: 'ArrowUp' })
      expect(screen.getByRole('option', { name: 'Canada' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })

    it('highlights disabled items on ArrowDown and ArrowUp', () => {
      renderFilterSelect({
        items: [
          { label: 'Australia', value: 'au' },
          { label: 'Brazil', value: 'br', disabled: true },
          { label: 'Canada', value: 'ca' },
        ],
      })
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      expect(
        screen.getByRole('option', { name: 'Australia' }).hasAttribute('data-highlighted'),
      ).toBe(true)

      fireEvent.keyDown(input, { key: 'ArrowDown' })
      const brazil = screen.getByRole('option', { name: 'Brazil' })
      expect(brazil.hasAttribute('data-highlighted')).toBe(true)
      expect(input.getAttribute('aria-activedescendant')).toBe(brazil.id)

      fireEvent.keyDown(input, { key: 'ArrowDown' })
      expect(screen.getByRole('option', { name: 'Canada' }).hasAttribute('data-highlighted')).toBe(
        true,
      )

      fireEvent.keyDown(input, { key: 'ArrowUp' })
      fireEvent.keyDown(input, { key: 'ArrowUp' })
      expect(
        screen.getByRole('option', { name: 'Australia' }).hasAttribute('data-highlighted'),
      ).toBe(true)
    })

    it('clears highlight when ArrowDown passes the last item without autoHighlight', () => {
      renderFilterSelect({
        items: [
          { label: 'Australia', value: 'au' },
          { label: 'Brazil', value: 'br' },
        ],
      })
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      expect(screen.getByRole('option', { name: 'Brazil' }).hasAttribute('data-highlighted')).toBe(
        true,
      )

      fireEvent.keyDown(input, { key: 'ArrowDown' })
      expect(input.getAttribute('aria-activedescendant')).toBeNull()
    })

    it('clears highlight when ArrowUp passes the first item without autoHighlight', () => {
      renderFilterSelect({
        items: [
          { label: 'Australia', value: 'au' },
          { label: 'Brazil', value: 'br' },
        ],
      })
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      expect(
        screen.getByRole('option', { name: 'Australia' }).hasAttribute('data-highlighted'),
      ).toBe(true)

      fireEvent.keyDown(input, { key: 'ArrowUp' })
      expect(input.getAttribute('aria-activedescendant')).toBeNull()
    })

    it('wraps ArrowDown and ArrowUp around the list when autoHighlight is enabled', () => {
      renderFilterSelect({
        autoHighlight: 'always',
        items: [
          { label: 'Australia', value: 'au' },
          { label: 'Brazil', value: 'br' },
        ],
      })
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      expect(
        screen.getByRole('option', { name: 'Australia' }).hasAttribute('data-highlighted'),
      ).toBe(true)

      fireEvent.keyDown(input, { key: 'ArrowUp' })
      expect(screen.getByRole('option', { name: 'Brazil' }).hasAttribute('data-highlighted')).toBe(
        true,
      )

      fireEvent.keyDown(input, { key: 'ArrowDown' })
      expect(
        screen.getByRole('option', { name: 'Australia' }).hasAttribute('data-highlighted'),
      ).toBe(true)
    })

    it('handles Home and End to jump to first/last enabled item when query is empty and an item is highlighted', () => {
      renderFilterSelect()
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.keyDown(input, { key: 'End' })
      expect(screen.getByRole('option', { name: 'France' }).hasAttribute('data-highlighted')).toBe(
        true,
      )

      fireEvent.keyDown(input, { key: 'Home' })
      expect(
        screen.getByRole('option', { name: 'Australia' }).hasAttribute('data-highlighted'),
      ).toBe(true)
    })

    it('does not preventDefault on Home/End when query is non-empty so text cursor moves', () => {
      renderFilterSelect({ autoHighlight: true })
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      fireEvent.input(input, { target: { value: 'a' } })
      flush()

      const homeEvent = new KeyboardEvent('keydown', {
        key: 'Home',
        bubbles: true,
        cancelable: true,
      })
      input.dispatchEvent(homeEvent)
      expect(homeEvent.defaultPrevented).toBe(false)

      const endEvent = new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true })
      input.dispatchEvent(endEvent)
      expect(endEvent.defaultPrevented).toBe(false)
    })

    it('selects highlighted item on Enter and closes popup in single mode', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      renderFilterSelect({ onValueChange })
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.keyDown(input, { key: 'Enter' })

      expect(onValueChange.mock.calls[0]?.[0]).toBe('br')
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('does nothing on Enter when no item is highlighted', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      renderFilterSelect({ onValueChange })
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      fireEvent.keyDown(input, { key: 'Enter' })

      expect(onValueChange).not.toHaveBeenCalled()
      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    it('selects highlighted item on Space when query is empty', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      renderFilterSelect({ onValueChange })
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.keyDown(input, { key: ' ' })

      expect(onValueChange.mock.calls[0]?.[0]).toBe('au')
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('does not select item on Space when query is non-empty', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      renderFilterSelect({ autoHighlight: true, onValueChange })
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      fireEvent.input(input, { target: { value: 'au' } })
      flush()

      const spaceEvent = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true })
      input.dispatchEvent(spaceEvent)
      expect(spaceEvent.defaultPrevented).toBe(false)
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('closes popup and focuses trigger on Shift+Tab', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      renderFilterSelect({ onOpenChange })
      flush()

      const trigger = screen.getByRole('combobox', { hidden: true })
      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      fireEvent.keyDown(input, { key: 'Tab', shiftKey: true })

      expect(screen.queryByRole('listbox')).toBeNull()
      expect(onOpenChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.focusOut)
      expect(document.activeElement).toBe(trigger)
    })

    it('ignores modified Arrow/Home/End keys for list navigation', () => {
      renderFilterSelect()
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      fireEvent.keyDown(input, { key: 'ArrowDown', shiftKey: true })
      fireEvent.keyDown(input, { key: 'ArrowDown', ctrlKey: true })
      fireEvent.keyDown(input, { key: 'ArrowDown', metaKey: true })

      expect(input.getAttribute('aria-activedescendant')).toBeNull()
    })
  })

  describe('ime composition handling', () => {
    it('defers filtering during IME composition and commits on compositionEnd', () => {
      const onFilterChange = vi.fn<(...args: Array<any>) => any>()
      renderFilterSelect({ onFilterChange })
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' }) as HTMLInputElement
      fireEvent.compositionStart(input, { target: { value: '' } })
      fireEvent.input(input, { target: { value: 'fr' } })
      flush()

      expect(onFilterChange).not.toHaveBeenCalled()
      expect(screen.getAllByRole('option')).toHaveLength(4)

      fireEvent.compositionEnd(input, { target: { value: 'fr' } })
      flush()

      expect(onFilterChange).toHaveBeenCalledTimes(1)
      expect(onFilterChange.mock.calls[0]?.[0]).toBe('fr')
      expect(screen.getAllByRole('option')).toHaveLength(1)
    })

    it('ignores keyDown navigation when event.isComposing is true', () => {
      renderFilterSelect()
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      const composingKey = new KeyboardEvent('keydown', {
        key: 'ArrowDown',
        bubbles: true,
        isComposing: true,
      })
      input.dispatchEvent(composingKey)

      expect(input.getAttribute('aria-activedescendant')).toBeNull()
    })

    it('ignores compositionEnd if compositionStart did not fire', () => {
      const onFilterChange = vi.fn<(...args: Array<any>) => any>()
      renderFilterSelect({ onFilterChange })
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      fireEvent.compositionEnd(input, { target: { value: 'fr' } })
      expect(onFilterChange).not.toHaveBeenCalled()
    })
  })

  describe('select.Input attributes, focus, and highlight ring', () => {
    it('sets searchbox role, search inputmode, autocomplete off, spellcheck false, and detached form attribute', () => {
      renderFilterSelect()
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      expect(input.getAttribute('role')).toBe('searchbox')
      expect(input.getAttribute('inputmode')).toBe('search')
      expect(input.getAttribute('autocomplete')).toBe('off')
      expect(input.getAttribute('spellcheck')).toBe('false')
      expect(input.getAttribute('form')).toBe('base-ui-filter-input-no-form')
    })

    it('links aria-controls to listbox id and aria-activedescendant to highlighted item', () => {
      renderFilterSelect()
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      const list = screen.getByTestId('list')
      expect(input.getAttribute('aria-controls')).toBe(list.id)
      expect(input.getAttribute('aria-activedescendant')).toBeNull()

      fireEvent.keyDown(input, { key: 'ArrowDown' })
      const australia = screen.getByRole('option', { name: 'Australia' })
      expect(input.getAttribute('aria-activedescendant')).toBe(australia.id)
    })

    it('sets data-highlighted on input when focused and clears it when keyboard highlights an item', () => {
      renderFilterSelect()
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      fireEvent.focus(input)
      expect(input.hasAttribute('data-highlighted')).toBe(true)

      fireEvent.keyDown(input, { key: 'ArrowDown' })
      expect(input.hasAttribute('data-highlighted')).toBe(false)

      fireEvent.keyDown(input, { key: 'ArrowUp' })
      expect(input.hasAttribute('data-highlighted')).toBe(true)
    })

    it('restores data-highlighted on input on pointerDown even while an item is highlighted', () => {
      renderFilterSelect({ autoHighlight: 'always' })
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      fireEvent.focus(input)
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      expect(input.hasAttribute('data-highlighted')).toBe(false)

      fireEvent.pointerDown(input)
      expect(input.hasAttribute('data-highlighted')).toBe(true)
    })

    it('clears data-highlighted on input blur', () => {
      renderFilterSelect()
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      fireEvent.focus(input)
      expect(input.hasAttribute('data-highlighted')).toBe(true)

      fireEvent.blur(input)
      expect(input.hasAttribute('data-highlighted')).toBe(false)
    })

    it('focuses input on mouseEnter while popup is open', () => {
      renderFilterSelect()
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      input.blur()
      expect(document.activeElement).not.toBe(input)

      fireEvent.mouseEnter(input)
      expect(document.activeElement).toBe(input)
    })

    it('inherits disabled from Select.Root', () => {
      renderFilterSelect({ disabled: true })
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' }) as HTMLInputElement
      expect(input.disabled).toBe(true)
    })
  })

  describe('select.Clear behavior', () => {
    it('is hidden when query is empty and shown when query is non-empty', () => {
      renderFilterSelect()
      flush()

      expect(screen.queryByTestId('clear')).toBeNull()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      fireEvent.input(input, { target: { value: 'a' } })
      flush()

      expect(screen.getByTestId('clear')).toBeTruthy()
    })

    it('clears query, preserves selected value, and focuses input on click', () => {
      renderFilterSelect({ defaultValue: 'au', defaultFilterValue: 'fr' })
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' }) as HTMLInputElement
      expect(input.value).toBe('fr')

      fireEvent.click(screen.getByTestId('clear'))
      flush()

      expect(input.value).toBe('')
      expect(screen.queryByTestId('clear')).toBeNull()
      expect(screen.getAllByRole('option')).toHaveLength(4)
      expect(document.activeElement).toBe(input)
      expect(screen.getByRole('combobox', { hidden: true }).textContent).toBe('Australia')
    })

    it('prevents default on mouseDown to avoid blurring input', () => {
      renderFilterSelect({ defaultFilterValue: 'a' })
      flush()

      const clearBtn = screen.getByTestId('clear')
      const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
      clearBtn.dispatchEvent(event)
      expect(event.defaultPrevented).toBe(true)
    })

    it('sets tabindex="-1" and aria-hidden="true" on Clear button', () => {
      renderFilterSelect({ defaultFilterValue: 'a' })
      flush()

      const clearBtn = screen.getByTestId('clear')
      expect(clearBtn.getAttribute('tabindex')).toBe('-1')
      expect(clearBtn.getAttribute('aria-hidden')).toBe('true')
    })

    it('does not clear query when Clear button is disabled', () => {
      render(() => (
        <Select.FilterProvider defaultValue="fr">
          <Select.Root defaultOpen>
            <Select.Trigger>
              <Select.Value />
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup>
                  <Select.Input aria-label="Search" />
                  <Select.Clear disabled data-testid="clear">
                    Clear
                  </Select.Clear>
                  <Select.List>
                    <Select.Item value="fr">France</Select.Item>
                  </Select.List>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </Select.FilterProvider>
      ))
      flush()

      const clearBtn = screen.getByTestId('clear')
      expect(clearBtn.hasAttribute('disabled')).toBe(true)
      expect(clearBtn.hasAttribute('data-disabled')).toBe(true)
      fireEvent.click(clearBtn)
      flush()

      expect((screen.getByRole('searchbox', { name: 'Search' }) as HTMLInputElement).value).toBe(
        'fr',
      )
    })
  })

  describe('prop: readOnly', () => {
    it('prevents selecting a different option on click when readOnly is true', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      renderFilterSelect({ defaultValue: 'au', readOnly: true, onValueChange })
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'France' }))
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('prevents selecting a different option on Enter and Space when readOnly is true', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      renderFilterSelect({ defaultValue: 'au', readOnly: true, onValueChange })
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.keyDown(input, { key: 'Enter' })
      fireEvent.keyDown(input, { key: ' ' })
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('groups, multiple mode, and positioning integration', () => {
    it('hides groups with no matching items and shows them again when query clears', () => {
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
                    <Select.Group data-testid="g-americas">
                      <Select.GroupLabel>Americas</Select.GroupLabel>
                      <Select.Item value="br">Brazil</Select.Item>
                      <Select.Item value="ca">Canada</Select.Item>
                    </Select.Group>
                    <Select.Group data-testid="g-europe">
                      <Select.GroupLabel>Europe</Select.GroupLabel>
                      <Select.Item value="fr">France</Select.Item>
                    </Select.Group>
                  </Select.List>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </Select.FilterProvider>
      ))
      flush()

      const input = screen.getByRole('searchbox', { name: 'Search' })
      fireEvent.input(input, { target: { value: 'fr' } })
      flush()

      expect(screen.getByTestId('g-americas').hidden).toBe(true)
      expect(screen.getByTestId('g-europe').hidden).toBe(false)

      fireEvent.input(input, { target: { value: '' } })
      flush()

      expect(screen.getByTestId('g-americas').hidden).toBe(false)
      expect(screen.getByTestId('g-europe').hidden).toBe(false)
    })

    it('keeps a group visible when at least one item inside matches', () => {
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
                    <Select.Group data-testid="g-americas">
                      <Select.GroupLabel>Americas</Select.GroupLabel>
                      <Select.Item value="br">Brazil</Select.Item>
                      <Select.Item value="ca">Canada</Select.Item>
                    </Select.Group>
                  </Select.List>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </Select.FilterProvider>
      ))
      flush()

      fireEvent.input(screen.getByRole('searchbox', { name: 'Search' }), {
        target: { value: 'bra' },
      })
      flush()

      expect(screen.getByTestId('g-americas').hidden).toBe(false)
      expect(screen.getAllByRole('option')).toHaveLength(1)
    })

    it('supports multiple selection and clears non-empty query after selecting an item', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      renderFilterSelect({ multiple: true, onValueChange })
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' }) as HTMLInputElement
      fireEvent.input(input, { target: { value: 'fr' } })
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'France' }))
      flush()

      expect(onValueChange.mock.calls[0]?.[0]).toEqual(['fr'])
      expect(screen.getByRole('listbox')).toBeTruthy()
      expect(input.value).toBe('')
      expect(screen.getAllByRole('option')).toHaveLength(4)
    })

    it('supports multiple selection via Enter on auto-highlighted filtered item', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      renderFilterSelect({ multiple: true, autoHighlight: true, onValueChange })
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' }) as HTMLInputElement
      fireEvent.input(input, { target: { value: 'ca' } })
      flush()

      fireEvent.keyDown(input, { key: 'Enter' })
      flush()

      expect(onValueChange.mock.calls[0]?.[0]).toEqual(['ca'])
      expect(screen.getByRole('listbox')).toBeTruthy()
      expect(input.value).toBe('')
    })

    it('ignores alignItemWithTrigger inside Select.FilterProvider and uses standard side', () => {
      render(() => (
        <Select.FilterProvider>
          <Select.Root defaultOpen>
            <Select.Trigger>
              <Select.Value />
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner alignItemWithTrigger side="bottom" data-testid="pos">
                <Select.Popup data-testid="popup">
                  <Select.Input aria-label="Search" />
                  <Select.List>
                    <Select.Item value="a">Alpha</Select.Item>
                  </Select.List>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </Select.FilterProvider>
      ))
      flush()

      expect(screen.getByTestId('pos').getAttribute('data-side')).toBe('bottom')
      expect(screen.getByTestId('popup').getAttribute('data-side')).toBe('bottom')
    })

    it('re-opens with full unfiltered list after closing with a non-empty filter', () => {
      renderFilterSelect({ defaultOpen: false })
      flush()

      const trigger = screen.getByRole('combobox')
      fireEvent.click(trigger)
      flush()

      const input = screen.getByRole('searchbox', { name: 'Filter countries' }) as HTMLInputElement
      fireEvent.input(input, { target: { value: 'fr' } })
      flush()
      expect(screen.getAllByRole('option')).toHaveLength(1)

      fireEvent.keyDown(document, { key: 'Escape' })
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()

      fireEvent.click(trigger)
      flush()
      expect(screen.getAllByRole('option')).toHaveLength(4)
    })

    it.each([
      { name: 'uncontrolled', root: { defaultOpen: true } },
      { name: 'controlled', root: { open: true } },
    ])('relays ArrowDown on the open trigger to the input when `open` is $name', ({ root }) => {
      renderFilterSelect(root)
      flush()

      const trigger = screen.getByRole('combobox', { hidden: true })
      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      trigger.focus()
      expect(document.activeElement).toBe(trigger)
      expect(input.getAttribute('aria-activedescendant')).toBeNull()

      fireEvent.keyDown(trigger, { key: 'ArrowDown' })
      flush()

      expect(document.activeElement).toBe(input)
      const firstOption = screen.getAllByRole('option')[0]!
      expect(input.getAttribute('aria-activedescendant')).toBe(firstOption.id)
    })

    it.each([
      { name: 'uncontrolled', root: { defaultOpen: true } },
      { name: 'controlled', root: { open: true } },
    ])(
      'keeps the toggled item highlighted after the query clears when `open` is $name',
      ({ root }) => {
        renderFilterSelect({ ...root, multiple: true })
        flush()

        const input = screen.getByRole('searchbox', {
          name: 'Filter countries',
        }) as HTMLInputElement
        input.focus()
        fireEvent.input(input, { target: { value: 'fr' } })
        flush()
        fireEvent.keyDown(input, { key: 'ArrowDown' })
        flush()

        const france = screen.getByRole('option', { name: 'France' })
        expect(input.getAttribute('aria-activedescendant')).toBe(france.id)

        fireEvent.keyDown(input, { key: 'Enter' })
        flush()

        expect(input.value).toBe('')
        expect(screen.getAllByRole('option')).toHaveLength(4)
        expect(input.getAttribute('aria-activedescendant')).toBe(
          screen.getByRole('option', { name: 'France' }).id,
        )
      },
    )

    it.each([
      { name: 'Ctrl+ArrowDown', mods: { ctrlKey: true } },
      { name: 'Meta+ArrowDown', mods: { metaKey: true } },
      { name: 'Alt+ArrowDown', mods: { altKey: true } },
      { name: 'Shift+ArrowDown', mods: { shiftKey: true } },
    ])(
      'focuses input without moving highlight and stops propagation on open trigger $name',
      ({ mods }) => {
        renderFilterSelect({ defaultOpen: true })
        flush()

        const trigger = screen.getByRole('combobox', { hidden: true })
        const input = screen.getByRole('searchbox', { name: 'Filter countries' })
        const options = screen.getAllByRole('option')

        // Highlight first option (Australia), then return focus to trigger
        input.focus()
        fireEvent.keyDown(input, { key: 'ArrowDown' })
        flush()
        expect(input.getAttribute('aria-activedescendant')).toBe(options[0]!.id)

        trigger.focus()
        expect(document.activeElement).toBe(trigger)

        const docKeyDown = vi.fn<(event: KeyboardEvent) => void>()
        document.addEventListener('keydown', docKeyDown)
        try {
          fireEvent.keyDown(trigger, { key: 'ArrowDown', ...mods })
          flush()

          expect(document.activeElement).toBe(input)
          expect(input.getAttribute('aria-activedescendant')).toBe(options[0]!.id)
          expect(docKeyDown).not.toHaveBeenCalled()
        } finally {
          document.removeEventListener('keydown', docKeyDown)
        }
      },
    )

    it('stops propagation on plain ArrowDown from open trigger so only one navigation owner runs', () => {
      renderFilterSelect({ defaultOpen: true })
      flush()

      const trigger = screen.getByRole('combobox', { hidden: true })
      const input = screen.getByRole('searchbox', { name: 'Filter countries' })
      const options = screen.getAllByRole('option')
      trigger.focus()

      const docKeyDown = vi.fn<(event: KeyboardEvent) => void>()
      document.addEventListener('keydown', docKeyDown)
      try {
        fireEvent.keyDown(trigger, { key: 'ArrowDown' })
        flush()
        expect(document.activeElement).toBe(input)
        expect(input.getAttribute('aria-activedescendant')).toBe(options[0]!.id)
        expect(docKeyDown).not.toHaveBeenCalled()
      } finally {
        document.removeEventListener('keydown', docKeyDown)
      }
    })
  })
})

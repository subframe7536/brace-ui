import { fireEvent, render, screen } from '@solidjs/testing-library'
import { For, createRoot, createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Autocomplete } from '../autocomplete'
import { Combobox } from '../combobox'
import { Select } from '../select'
import { Tree, createTree } from '../tree'

describe('p1 Complex Collections', () => {
  describe('tree headless createTree and store ownership', () => {
    it('creates and queries tree state before mount and binds via Tree.Root store prop', () => {
      const data = [
        {
          id: 'src',
          label: 'src',
          children: [{ id: 'index', label: 'index.ts' }],
        },
        { id: 'readme', label: 'README.md' },
      ]

      let store!: ReturnType<typeof createTree<(typeof data)[number]>>
      let dispose!: () => void
      createRoot((d) => {
        dispose = d
        store = createTree({
          items: data,
          defaultExpandedValue: ['src'],
          defaultValue: 'index',
        })
      })

      expect(store.isExpanded('src')).toBe(true)
      expect(store.isSelected('index')).toBe(true)
      expect(store.flattenedItems().map((item) => item.value)).toEqual(['src', 'index', 'readme'])

      const mounted = render(() => <Tree.Root store={store} data-testid="tree-root" />)
      expect(screen.getByTestId('tree-root')).toBeTruthy()
      expect(screen.getByText('index.ts')).toBeTruthy()

      store.collapse('src')
      flush()
      expect(store.isExpanded('src')).toBe(false)
      expect(store.flattenedItems().map((item) => item.value)).toEqual(['src', 'readme'])

      mounted.unmount()
      dispose()
    })
  })

  describe('select logical collection, navigation, and dismissal options', () => {
    it('supports isItemDisabled, loopFocus={false}, closeOnSelect={false}, closeOnEscape={false}, and PageDown', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => void>()
      const onOpenChange = vi.fn<(...args: Array<any>) => void>()
      const items = Array.from({ length: 15 }, (_, i) => ({
        value: `item-${i}`,
        label: `Item ${i}`,
      }))

      render(() => (
        <Select.Root
          defaultOpen
          items={items}
          isItemDisabled={(val) => val === 'item-1'}
          loopFocus={false}
          closeOnSelect={false}
          closeOnEscape={false}
          onValueChange={onValueChange}
          onOpenChange={onOpenChange}
        >
          <Select.Trigger data-testid="sel-trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup data-testid="sel-popup">
                <For each={items}>
                  {(item) => (
                    <Select.Item value={item.value} data-testid={`opt-${item.value}`}>
                      <Select.ItemText>{item.label}</Select.ItemText>
                    </Select.Item>
                  )}
                </For>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const popup = screen.getByTestId('sel-popup')
      expect(screen.getByTestId('opt-item-1').getAttribute('aria-disabled')).toBe('true')

      // Escape should not close when closeOnEscape={false}
      fireEvent.keyDown(document, { key: 'Escape' })
      flush()
      expect(onOpenChange).not.toHaveBeenCalled()

      // PageDown jumps 10 items from index 0 -> index 10
      fireEvent.keyDown(popup, { key: 'PageDown' })
      flush()
      expect(screen.getByTestId('opt-item-10').hasAttribute('data-highlighted')).toBe(true)

      // Enter selects item-10 but keeps popup open due to closeOnSelect={false}
      fireEvent.keyDown(popup, { key: 'Enter' })
      flush()
      expect(onValueChange).toHaveBeenLastCalledWith('item-10', expect.anything())
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('maintains stable listbox focus, valid aria-activedescendant, logical typeahead, and dynamic re-registration across virtualized viewport changes', () => {
      const [allItems, setAllItems] = createSignal(
        Array.from({ length: 20 }, (_, i) => ({
          value: `item-${i}`,
          label: i === 15 ? 'Zebra 15' : `Item ${i}`,
          disabled: i === 2,
        })),
      )
      const [windowStart, setWindowStart] = createSignal(0)
      const WINDOW_SIZE = 4
      const onValueChange = vi.fn<(...args: Array<any>) => void>()

      render(() => (
        <Select.Root
          virtualized
          items={allItems()}
          onItemHighlighted={(_val, details) => {
            if (details.index >= 0) {
              const start = windowStart()
              if (details.index < start || details.index >= start + WINDOW_SIZE) {
                setWindowStart(
                  Math.max(0, Math.min(allItems().length - WINDOW_SIZE, details.index)),
                )
              }
            }
          }}
          onValueChange={onValueChange}
        >
          <Select.Trigger data-testid="virt-trigger">
            <Select.Value placeholder="Choose" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup data-testid="virt-popup">
                <For each={allItems().slice(windowStart(), windowStart() + WINDOW_SIZE)}>
                  {(entry, localIdx) => (
                    <Select.Item
                      value={entry.value}
                      index={windowStart() + localIdx()}
                      data-testid={`opt-${entry.value}`}
                    >
                      <Select.ItemText>{entry.label}</Select.ItemText>
                    </Select.Item>
                  )}
                </For>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))
      flush()

      fireEvent.click(screen.getByTestId('virt-trigger'))
      flush()

      const popup = screen.getByTestId('virt-popup')
      // Stable listbox container owns focus and points aria-activedescendant to mounted option 0
      expect(document.activeElement).toBe(popup)
      const opt0 = screen.getByTestId('opt-item-0')
      expect(popup.getAttribute('aria-activedescendant')).toBe(opt0.id)

      // Logical disabled item (index 2) is rendered with aria-disabled and ignores pointer clicks
      const opt2 = screen.getByTestId('opt-item-2')
      expect(opt2.getAttribute('aria-disabled')).toBe('true')
      fireEvent.pointerDown(opt2)
      fireEvent.click(opt2)
      flush()
      expect(onValueChange).not.toHaveBeenCalled()

      // Logical typeahead to offscreen 'Zebra 15' updates viewport via onItemHighlighted and keeps focus on popup
      fireEvent.keyDown(document.activeElement!, { key: 'z' })
      flush()
      expect(document.activeElement).toBe(popup)
      const opt15 = screen.getByTestId('opt-item-15')
      expect(popup.getAttribute('aria-activedescendant')).toBe(opt15.id)

      // Prepend an item dynamically while open: logical indices shift and registrations stay valid
      setAllItems((prev) => [{ value: 'inserted', label: 'Inserted', disabled: false }, ...prev])
      flush()

      // Pressing Enter on the focused popup selects the currently highlighted logical item
      fireEvent.keyDown(document.activeElement!, { key: 'Enter' })
      flush()
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })

    it('honors logical disabled metadata with object values and custom isItemEqualToValue', () => {
      type ObjItem = { id: string; name: string }
      const items = [
        { value: { id: 'a', name: 'Alpha' } as ObjItem, label: 'Alpha', disabled: false },
        { value: { id: 'b', name: 'Beta' } as ObjItem, label: 'Beta', disabled: true },
        { value: { id: 'c', name: 'Gamma' } as ObjItem, label: 'Gamma', disabled: false },
      ]
      const onValueChange = vi.fn<(...args: Array<any>) => void>()

      render(() => (
        <Select.Root
          virtualized
          defaultOpen
          items={items}
          isItemEqualToValue={(a, b) => a?.id === b?.id}
          onValueChange={onValueChange}
        >
          <Select.Trigger>
            <Select.Value placeholder="Pick" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup data-testid="obj-popup">
                {/* Pass fresh object references to verify comparator-based index & disabled lookup */}
                <Select.Item value={{ id: 'a', name: 'Alpha' }} data-testid="obj-a">
                  Alpha
                </Select.Item>
                <Select.Item value={{ id: 'b', name: 'Beta' }} data-testid="obj-b">
                  Beta
                </Select.Item>
                <Select.Item value={{ id: 'c', name: 'Gamma' }} data-testid="obj-c">
                  Gamma
                </Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))
      flush()

      const optB = screen.getByTestId('obj-b')
      expect(optB.getAttribute('aria-disabled')).toBe('true')
      expect(optB.getAttribute('aria-posinset')).toBe('2')
      expect(optB.getAttribute('aria-setsize')).toBe('3')

      fireEvent.pointerDown(optB)
      fireEvent.click(optB)
      flush()
      expect(onValueChange).not.toHaveBeenCalled()

      // ArrowDown from index 0 skips disabled index 1 and lands on index 2
      const popup = screen.getByTestId('obj-popup')
      fireEvent.keyDown(popup, { key: 'ArrowDown' })
      fireEvent.keyDown(popup, { key: 'Enter' })
      flush()
      expect(onValueChange).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'c' }),
        expect.anything(),
      )
    })

    it('supports virtualized logical navigation and offscreen selection', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => void>()
      const items = Array.from({ length: 20 }, (_, i) => ({
        value: `v-${i}`,
        label: `Virtual ${i}`,
      }))

      render(() => (
        <Select.Root defaultOpen virtualized items={items} onValueChange={onValueChange}>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup data-testid="virt-popup">
                {/* Only mount the first 3 items to simulate a virtualized viewport */}
                <For each={items.slice(0, 3)}>
                  {(item, idx) => (
                    <Select.Item value={item.value} index={idx()} data-testid={`vopt-${idx()}`}>
                      <Select.ItemText>{item.label}</Select.ItemText>
                    </Select.Item>
                  )}
                </For>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      expect(screen.getByTestId('vopt-0').getAttribute('aria-posinset')).toBe('1')
      expect(screen.getByTestId('vopt-0').getAttribute('aria-setsize')).toBe('20')

      const popup = screen.getByTestId('virt-popup')
      // End jumps to offscreen logical item 19, then Enter selects it
      fireEvent.keyDown(popup, { key: 'End' })
      flush()
      fireEvent.keyDown(popup, { key: 'Enter' })
      flush()
      expect(onValueChange).toHaveBeenLastCalledWith('v-19', expect.anything())
    })
  })

  describe('combobox creatable items, tokenization, maxValues, and policy', () => {
    it('creates items on Enter, tokenizes paste, and enforces maxValues', () => {
      const onCreateItem = vi.fn<(...args: Array<any>) => void>()
      const [selected, setSelected] = createSignal<Array<string>>([])

      render(() => (
        <Combobox.Root
          multiple
          items={['Alpha', 'Beta']}
          value={selected()}
          onValueChange={(next) => setSelected(next)}
          maxValues={3}
          tokenSeparators={[',', ';']}
          createItem={(text) => text}
          onCreateItem={onCreateItem}
        >
          <Combobox.Input data-testid="cb-input" />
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

      const input = screen.getByTestId('cb-input') as HTMLInputElement

      // Paste 2 tokens: Alpha (matched) + Gamma (created)
      fireEvent.paste(input, {
        clipboardData: { getData: () => 'Alpha, Gamma' },
      })
      flush()
      expect(selected()).toEqual(['Alpha', 'Gamma'])
      expect(onCreateItem).toHaveBeenCalledWith('Gamma', expect.anything())

      // Type a new value and press Enter -> creates Delta (total 3, at maxValues)
      input.value = 'Delta'
      fireEvent.input(input)
      flush()
      fireEvent.keyDown(input, { key: 'Enter' })
      flush()
      expect(selected()).toEqual(['Alpha', 'Gamma', 'Delta'])

      // Attempting to create a 4th item is blocked by maxValues=3
      input.value = 'Epsilon'
      fireEvent.input(input)
      flush()
      fireEvent.keyDown(input, { key: 'Enter' })
      flush()
      expect(selected()).toEqual(['Alpha', 'Gamma', 'Delta'])
    })

    it('keeps inputValue on blur when resetInputOnBlur={false} and respects closeOnEscape={false}', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => void>()
      render(() => (
        <Combobox.Root
          defaultOpen
          items={['One', 'Two']}
          resetInputOnBlur={false}
          closeOnEscape={false}
          onOpenChange={onOpenChange}
        >
          <Combobox.Input data-testid="cb-ind-input" />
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

      const input = screen.getByTestId('cb-ind-input') as HTMLInputElement
      input.value = 'custom query'
      fireEvent.input(input)
      flush()

      fireEvent.keyDown(input, { key: 'Escape' })
      flush()
      expect(onOpenChange).not.toHaveBeenCalled()

      fireEvent.blur(input, { relatedTarget: document.body })
      flush()
      expect(input.value).toBe('custom query')
    })

    it('enforces disabled, duplicate, capacity, cancellation, partial retention, and native paste fallback', () => {
      type Item = { value: string; label: string; disabled?: boolean }
      const items: Array<Item> = [
        { value: 'alpha', label: 'Alpha' },
        { value: 'beta', label: 'Beta', disabled: true },
      ]
      const createItem = vi.fn<(text: string) => Item>((text) => ({
        value: text.toLowerCase(),
        label: text,
      }))
      const onCreateItem = vi.fn<(...args: Array<any>) => void>()
      const onItemSelect = vi.fn<(...args: Array<any>) => void>()
      const [selected, setSelected] = createSignal<Array<Item>>([])
      let cancelNextValueChange = false

      render(() => (
        <Combobox.Root
          multiple
          items={items}
          itemToStringLabel={(item) => item.label}
          itemToStringValue={(item) => item.value}
          isItemEqualToValue={(a, b) => a.value === b.value}
          value={selected()}
          onValueChange={(next, details) => {
            if (cancelNextValueChange) {
              details.cancel()
              return
            }
            setSelected(next)
          }}
          maxValues={2}
          tokenSeparators={[',']}
          createItem={createItem}
          onCreateItem={onCreateItem}
          onItemSelect={onItemSelect}
        >
          <Combobox.Input data-testid="cb-edge-input" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: Item) => (
                    <Combobox.Item value={item} disabled={item.disabled}>
                      {item.label}
                    </Combobox.Item>
                  )}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      const input = screen.getByTestId('cb-edge-input') as HTMLInputElement

      // Paste mixed tokens: Alpha (matched), Beta (disabled), Alpha (duplicate), Gamma (created), Delta (over maxValues=2)
      const pasteMixed = new Event('paste', { bubbles: true, cancelable: true })
      Object.defineProperty(pasteMixed, 'clipboardData', {
        value: { getData: () => 'Alpha, Beta, Alpha, Gamma, Delta' },
      })
      input.dispatchEvent(pasteMixed)
      flush()

      expect(pasteMixed.defaultPrevented).toBe(true)
      expect(selected().map((item) => item.value)).toEqual(['alpha', 'gamma'])
      // createItem / onCreateItem called only for Gamma, never for disabled Beta, duplicate Alpha, or over-capacity Delta
      expect(createItem).toHaveBeenCalledTimes(1)
      expect(createItem).toHaveBeenCalledWith('Gamma')
      expect(onCreateItem).toHaveBeenCalledTimes(1)
      expect(onItemSelect).toHaveBeenCalledTimes(2)
      // Unconsumed tokens (Beta, Delta) are retained in the input
      expect(input.value).toBe('Beta, Delta')

      // At capacity (2/2), pasting new tokens does not invoke createItem/onCreateItem and falls back to native paste
      createItem.mockClear()
      onCreateItem.mockClear()
      const pasteAtCap = new Event('paste', { bubbles: true, cancelable: true })
      Object.defineProperty(pasteAtCap, 'clipboardData', {
        value: { getData: () => 'Epsilon, Zeta' },
      })
      input.dispatchEvent(pasteAtCap)
      flush()
      expect(pasteAtCap.defaultPrevented).toBe(false)
      expect(createItem).not.toHaveBeenCalled()
      expect(onCreateItem).not.toHaveBeenCalled()

      // Clear selection to test canceled onValueChange falling back to native paste
      setSelected([])
      flush()
      cancelNextValueChange = true
      const pasteCanceled = new Event('paste', { bubbles: true, cancelable: true })
      Object.defineProperty(pasteCanceled, 'clipboardData', {
        value: { getData: () => 'Alpha, Gamma' },
      })
      input.dispatchEvent(pasteCanceled)
      flush()
      expect(pasteCanceled.defaultPrevented).toBe(false)
      expect(selected()).toEqual([])

      // Test canceled onCreateItem on Enter
      cancelNextValueChange = false
      onCreateItem.mockImplementation((_item, details) => {
        details.cancel()
      })
      input.value = 'Omega'
      fireEvent.input(input)
      flush()
      fireEvent.keyDown(input, { key: 'Enter' })
      flush()
      expect(selected()).toEqual([])
    })
  })

  describe('autocomplete command selection, alwaysShow, searchMaxLength, and custom item id', () => {
    it('supports onItemSelect without filling input, alwaysShow, searchMaxLength, and custom item id', () => {
      const onItemSelect = vi.fn<(...args: Array<any>) => void>()
      const items = [
        { id: 'cmd-open', label: 'Open File' },
        { id: 'cmd-save', label: 'Save File' },
      ]

      render(() => (
        <Autocomplete.Root
          items={items}
          itemToStringValue={(item) => item.label}
          fillInputOnItemPress={false}
          alwaysShow
          searchMaxLength={4}
          onItemSelect={onItemSelect}
        >
          <Autocomplete.Input data-testid="ac-input" />
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup data-testid="ac-popup">
                <Autocomplete.List>
                  {(item: (typeof items)[number]) => (
                    <Autocomplete.Item id={item.id} value={item} data-testid={item.id}>
                      {item.label}
                    </Autocomplete.Item>
                  )}
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      ))

      const input = screen.getByTestId('ac-input') as HTMLInputElement
      // alwaysShow keeps popup open persistently
      expect(screen.getByTestId('ac-popup')).toBeTruthy()
      expect(input.getAttribute('maxlength')).toBe('4')

      // Custom item id is rendered and matches aria-activedescendant
      expect(screen.getByTestId('cmd-open').id).toBe('cmd-open')
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(input.getAttribute('aria-activedescendant')).toBe('cmd-open')

      // Selecting via Enter triggers onItemSelect without overwriting input
      fireEvent.keyDown(input, { key: 'Enter' })
      flush()
      expect(onItemSelect).toHaveBeenCalledWith(items[0], expect.anything())
      expect(input.value).toBe('')

      // searchMaxLength clamps typed input
      input.value = 'Open File'
      fireEvent.input(input)
      flush()
      expect(input.value).toBe('Open')
    })

    it('keeps alwaysShow open on Escape, outside press, and selection without onOpenChange(false), while letting controlled open={false} take precedence', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => void>()
      const [controlledOpen, setControlledOpen] = createSignal<boolean | undefined>(undefined)

      render(() => (
        <div>
          <button data-testid="outside-btn" type="button">
            Outside
          </button>
          <Autocomplete.Root
            items={['Alpha', 'Beta']}
            alwaysShow
            open={controlledOpen()}
            onOpenChange={onOpenChange}
          >
            <Autocomplete.Input data-testid="always-input" />
            <Autocomplete.Portal>
              <Autocomplete.Positioner>
                <Autocomplete.Popup data-testid="always-popup">
                  <Autocomplete.List>
                    {(item: string) => (
                      <Autocomplete.Item value={item} data-testid={`always-${item}`}>
                        {item}
                      </Autocomplete.Item>
                    )}
                  </Autocomplete.List>
                </Autocomplete.Popup>
              </Autocomplete.Positioner>
            </Autocomplete.Portal>
          </Autocomplete.Root>
        </div>
      ))
      flush()

      const input = screen.getByTestId('always-input') as HTMLInputElement
      expect(screen.getByTestId('always-popup')).toBeTruthy()

      // Escape keeps popup open without firing onOpenChange(false)
      fireEvent.keyDown(input, { key: 'Escape' })
      flush()
      expect(screen.getByTestId('always-popup')).toBeTruthy()
      expect(onOpenChange).not.toHaveBeenCalledWith(false, expect.anything())

      // Outside press keeps popup open without firing onOpenChange(false)
      fireEvent.pointerDown(screen.getByTestId('outside-btn'))
      fireEvent.click(screen.getByTestId('outside-btn'))
      flush()
      expect(screen.getByTestId('always-popup')).toBeTruthy()
      expect(onOpenChange).not.toHaveBeenCalledWith(false, expect.anything())

      // Selecting an item keeps popup open without firing onOpenChange(false)
      fireEvent.click(screen.getByTestId('always-Alpha'))
      flush()
      expect(screen.getByTestId('always-popup')).toBeTruthy()
      expect(onOpenChange).not.toHaveBeenCalledWith(false, expect.anything())

      // Controlled open={false} takes precedence over alwaysShow={true}
      setControlledOpen(false)
      flush()
      expect(screen.queryByTestId('always-popup')).toBeNull()
    })
  })
})

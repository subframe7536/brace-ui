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

      // Pressing Enter on the focused popup selects the exact preserved logical item ('item-15')
      fireEvent.keyDown(document.activeElement!, { key: 'Enter' })
      flush()
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange).toHaveBeenLastCalledWith('item-15', expect.anything())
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

    it('focuses explicit Select.List in virtualized mode, clears offscreen aria-activedescendant, and preserves Select.Input focus with FilterProvider', () => {
      const items = Array.from({ length: 12 }, (_, i) => ({
        value: `item-${i}`,
        label: `Item ${i}`,
      }))
      const [windowStart, setWindowStart] = createSignal(0)
      const WINDOW_SIZE = 3

      const first = render(() => (
        <Select.Root virtualized items={items}>
          <Select.Trigger data-testid="list-trigger">
            <Select.Value placeholder="Choose" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup data-testid="list-popup">
                <Select.List data-testid="list-box">
                  <For each={items.slice(windowStart(), windowStart() + WINDOW_SIZE)}>
                    {(item, idx) => (
                      <Select.Item
                        value={item.value}
                        index={windowStart() + idx()}
                        data-testid={`lopt-${item.value}`}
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
      ))
      flush()

      fireEvent.click(screen.getByTestId('list-trigger'))
      flush()

      const listbox = screen.getByTestId('list-box')
      expect(listbox.getAttribute('role')).toBe('listbox')
      expect(document.activeElement).toBe(listbox)
      expect(listbox.getAttribute('aria-activedescendant')).toBe(
        screen.getByTestId('lopt-item-0').id,
      )

      // Jump to offscreen item 11 without scrolling viewport -> aria-activedescendant must clear
      fireEvent.keyDown(listbox, { key: 'End' })
      flush()
      expect(document.activeElement).toBe(listbox)
      expect(listbox.getAttribute('aria-activedescendant')).toBeNull()

      // Scroll viewport to mount item 11 -> aria-activedescendant points to mounted option ID
      setWindowStart(9)
      flush()
      expect(listbox.getAttribute('aria-activedescendant')).toBe(
        screen.getByTestId('lopt-item-11').id,
      )
      first.unmount()

      // Filtered + virtualized composition: Select.Input owns focus and keeps valid aria-activedescendant
      render(() => (
        <Select.FilterProvider autoHighlight>
          <Select.Root virtualized items={items}>
            <Select.Trigger data-testid="fv-trigger">
              <Select.Value placeholder="Choose" />
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup data-testid="fv-popup">
                  <Select.Input data-testid="fv-input" />
                  <Select.List data-testid="fv-list">
                    <For each={items.slice(0, 4)}>
                      {(item) => (
                        <Select.Item value={item.value} data-testid={`fvopt-${item.value}`}>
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
      flush()

      fireEvent.click(screen.getByTestId('fv-trigger'))
      flush()

      const filterInput = screen.getByTestId('fv-input') as HTMLInputElement
      expect(document.activeElement).toBe(filterInput)

      fireEvent.input(filterInput, { target: { value: 'Item' } })
      flush()
      expect(document.activeElement).toBe(filterInput)
      expect(filterInput.getAttribute('aria-activedescendant')).toBe(
        screen.getByTestId('fvopt-item-0').id,
      )

      fireEvent.keyDown(filterInput, { key: 'ArrowDown' })
      flush()
      expect(document.activeElement).toBe(filterInput)
      expect(filterInput.getAttribute('aria-activedescendant')).toBe(
        screen.getByTestId('fvopt-item-1').id,
      )
    })

    it('reactively reconciles inferred indices, aria-posinset/setsize, and active item identity across insert, reorder, and removal', () => {
      const [items, setItems] = createSignal([
        { value: 'a', label: 'Alpha', disabled: false },
        { value: 'b', label: 'Beta', disabled: false },
        { value: 'c', label: 'Gamma', disabled: false },
        { value: 'd', label: 'Delta', disabled: false },
      ])
      const onValueChange = vi.fn<(...args: Array<any>) => void>()

      render(() => (
        <Select.Root virtualized defaultOpen items={items()} onValueChange={onValueChange}>
          <Select.Trigger data-testid="rec-trigger">
            <Select.Value placeholder="Pick" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup data-testid="rec-popup">
                {/* Omit explicit index prop so items infer their logical index reactively */}
                <For each={items()}>
                  {(entry) => (
                    <Select.Item value={entry.value} data-testid={`rec-${entry.value}`}>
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

      const popup = screen.getByTestId('rec-popup')
      // Move highlight to 'c' (index 2)
      fireEvent.keyDown(popup, { key: 'ArrowDown' })
      fireEvent.keyDown(popup, { key: 'ArrowDown' })
      flush()
      const optC = screen.getByTestId('rec-c')
      expect(optC.getAttribute('aria-posinset')).toBe('3')
      expect(optC.getAttribute('aria-setsize')).toBe('4')
      expect(popup.getAttribute('aria-activedescendant')).toBe(optC.id)

      // Prepend a new item: retained DOM node for 'c' updates aria-posinset/setsize and stays active
      setItems((prev) => [{ value: 'z', label: 'Zero', disabled: false }, ...prev])
      flush()
      expect(screen.getByTestId('rec-c')).toBe(optC)
      expect(optC.getAttribute('aria-posinset')).toBe('4')
      expect(optC.getAttribute('aria-setsize')).toBe('5')
      expect(popup.getAttribute('aria-activedescendant')).toBe(optC.id)

      // Reorder so 'c' moves to index 1: active item identity follows 'c'
      setItems([
        { value: 'd', label: 'Delta', disabled: false },
        { value: 'c', label: 'Gamma', disabled: false },
        { value: 'z', label: 'Zero', disabled: false },
        { value: 'a', label: 'Alpha', disabled: false },
      ])
      flush()
      expect(screen.getByTestId('rec-c').getAttribute('aria-posinset')).toBe('2')
      expect(screen.getByTestId('rec-c').getAttribute('aria-setsize')).toBe('4')
      expect(popup.getAttribute('aria-activedescendant')).toBe(screen.getByTestId('rec-c').id)

      // Remove active item 'c': fallback moves cleanly to nearest enabled item ('z' at index 1)
      setItems([
        { value: 'd', label: 'Delta', disabled: false },
        { value: 'z', label: 'Zero', disabled: false },
        { value: 'a', label: 'Alpha', disabled: false },
      ])
      flush()
      const optZ = screen.getByTestId('rec-z')
      expect(popup.getAttribute('aria-activedescendant')).toBe(optZ.id)

      fireEvent.keyDown(popup, { key: 'Enter' })
      flush()
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange).toHaveBeenLastCalledWith('z', expect.anything())
    })

    it('closes virtualized Select on Tab/Shift+Tab and avoids stealing focus onto individual items on drag-to-select mouseup', () => {
      const items = [
        { value: 'one', label: 'One' },
        { value: 'two', label: 'Two' },
        { value: 'three', label: 'Three' },
      ]
      const onOpenChange = vi.fn<(...args: Array<any>) => void>()
      const onValueChange = vi.fn<(...args: Array<any>) => void>()

      render(() => (
        <Select.Root
          virtualized
          items={items}
          closeOnSelect={false}
          onOpenChange={onOpenChange}
          onValueChange={onValueChange}
        >
          <Select.Trigger data-testid="tab-trigger">
            <Select.Value placeholder="Choose" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup data-testid="tab-popup">
                <Select.List data-testid="tab-list">
                  <For each={items}>
                    {(item) => (
                      <Select.Item value={item.value} data-testid={`topt-${item.value}`}>
                        <Select.ItemText>{item.label}</Select.ItemText>
                      </Select.Item>
                    )}
                  </For>
                </Select.List>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))
      flush()

      const trigger = screen.getByTestId('tab-trigger')
      fireEvent.click(trigger)
      flush()

      const listbox = screen.getByTestId('tab-list')
      expect(document.activeElement).toBe(listbox)

      // Drag-to-select mouseup on a virtualized item must not move focus onto the option node
      const optTwo = screen.getByTestId('topt-two')
      fireEvent.mouseUp(optTwo)
      flush()
      expect(document.activeElement).toBe(listbox)

      // Subsequent keyboard navigation continues working from the listbox
      fireEvent.keyDown(listbox, { key: 'ArrowDown' })
      flush()
      expect(document.activeElement).toBe(listbox)
      expect(listbox.getAttribute('aria-activedescendant')).toBe(screen.getByTestId('topt-two').id)

      // Tab closes the virtualized popup cleanly
      fireEvent.keyDown(listbox, { key: 'Tab' })
      flush()
      expect(onOpenChange).toHaveBeenLastCalledWith(false, expect.anything())
      expect(screen.queryByTestId('tab-list')).toBeNull()

      // Reopen and verify Shift+Tab also closes cleanly
      fireEvent.click(trigger)
      flush()
      const reopenedList = screen.getByTestId('tab-list')
      fireEvent.keyDown(reopenedList, { key: 'Tab', shiftKey: true })
      flush()
      expect(onOpenChange).toHaveBeenLastCalledWith(false, expect.anything())
      expect(screen.queryByTestId('tab-list')).toBeNull()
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

    it('selects existing enabled option on Enter without calling createItem, supports two-stage cancellation, preserves single-select paste, and blocks unmounted disabled options', () => {
      type Tag = { value: string; label: string; disabled?: boolean }
      const options: Array<Tag> = [
        { value: 'alpha', label: 'Alpha' },
        { value: 'beta', label: 'Beta', disabled: true },
        { value: 'gamma', label: 'Gamma' },
      ]
      const createItem = vi.fn<(text: string) => Tag>((text) => ({
        value: text.toLowerCase(),
        label: text,
      }))
      const onCreateItem = vi.fn<(...args: Array<any>) => void>()
      const [selected, setSelected] = createSignal<Array<Tag>>([])
      let cancelValueChange = false

      const multi = render(() => (
        <Combobox.Root
          multiple
          items={options}
          itemToStringLabel={(item) => item.label}
          itemToStringValue={(item) => item.value}
          isItemEqualToValue={(a, b) => a.value === b.value}
          value={selected()}
          onValueChange={(next, details) => {
            if (cancelValueChange) {
              details.cancel()
              return
            }
            setSelected(next)
          }}
          createItem={createItem}
          onCreateItem={onCreateItem}
        >
          <Combobox.Input data-testid="cb-dup-input" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: Tag) => (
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

      const input = screen.getByTestId('cb-dup-input') as HTMLInputElement

      // Typing an exact existing enabled label and pressing Enter selects the existing option without calling createItem
      input.value = 'Alpha'
      fireEvent.input(input)
      flush()
      fireEvent.keyDown(input, { key: 'Enter' })
      flush()
      expect(selected().map((i) => i.value)).toEqual(['alpha'])
      expect(createItem).not.toHaveBeenCalled()
      expect(onCreateItem).not.toHaveBeenCalled()

      // Pressing Enter again for an already-selected existing label does not toggle it off or recreate it
      input.value = 'Alpha'
      fireEvent.input(input)
      flush()
      fireEvent.keyDown(input, { key: 'Enter' })
      flush()
      expect(selected().map((i) => i.value)).toEqual(['alpha'])
      expect(createItem).not.toHaveBeenCalled()

      // Two-stage createItem -> onCreateItem (passes) -> canceled onValueChange (does not commit selection)
      cancelValueChange = true
      input.value = 'Delta'
      fireEvent.input(input)
      flush()
      fireEvent.keyDown(input, { key: 'Enter' })
      flush()
      expect(createItem).toHaveBeenCalledTimes(1)
      expect(onCreateItem).toHaveBeenCalledTimes(1)
      expect(selected().map((i) => i.value)).toEqual(['alpha'])
      multi.unmount()

      // Single-select multi-token paste must not preventDefault or silently discard remaining tokens
      const singleCreate = vi.fn<(text: string) => string>((text) => text)
      const single = render(() => (
        <Combobox.Root items={['One', 'Two']} tokenSeparators={[',']} createItem={singleCreate}>
          <Combobox.Input data-testid="cb-single-paste" />
        </Combobox.Root>
      ))
      flush()

      const singleInput = screen.getByTestId('cb-single-paste') as HTMLInputElement
      const pasteEvent = new Event('paste', { bubbles: true, cancelable: true })
      Object.defineProperty(pasteEvent, 'clipboardData', {
        value: { getData: () => 'One, Two, Three' },
      })
      singleInput.dispatchEvent(pasteEvent)
      flush()
      expect(pasteEvent.defaultPrevented).toBe(false)
      expect(singleCreate).not.toHaveBeenCalled()
      single.unmount()

      // Virtualized Combobox skips unmounted disabled options during keyboard navigation
      const virtOnChange = vi.fn<(...args: Array<any>) => void>()
      const virtItems = Array.from({ length: 6 }, (_, i) => ({
        value: `v-${i}`,
        label: `Opt ${i}`,
        disabled: i === 5,
      }))
      render(() => (
        <Combobox.Root
          virtualized
          defaultOpen
          items={virtItems}
          itemToStringLabel={(item) => item.label}
          itemToStringValue={(item) => item.value}
          isItemEqualToValue={(a, b) => a.value === b.value}
          onValueChange={virtOnChange}
        >
          <Combobox.Input data-testid="cb-virt-input" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {/* Only mount the first 2 options so index 5 (disabled) is unmounted */}
                  <For each={virtItems.slice(0, 2)}>
                    {(item, idx) => (
                      <Combobox.Item value={item} index={idx()} disabled={item.disabled}>
                        {item.label}
                      </Combobox.Item>
                    )}
                  </For>
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      const virtInput = screen.getByTestId('cb-virt-input') as HTMLInputElement
      // End must skip unmounted disabled index 5 and land on index 4
      fireEvent.keyDown(virtInput, { key: 'End' })
      flush()
      fireEvent.keyDown(virtInput, { key: 'Enter' })
      flush()
      expect(virtOnChange).toHaveBeenCalledWith(
        expect.objectContaining({ value: 'v-4' }),
        expect.anything(),
      )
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

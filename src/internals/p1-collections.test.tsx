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
  })
})

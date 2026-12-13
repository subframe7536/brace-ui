import { fireEvent, render, screen } from '@solidjs/testing-library'
import { For, createRoot, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Autocomplete } from '../autocomplete'
import { Combobox } from '../combobox'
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

  describe('combobox retained extensions and virtualized disabled regression', () => {
    it('supports resetInputOnBlur={false}, preventScroll, and custom Combobox.Item id', () => {
      render(() => (
        <Combobox.Root
          items={['Apple', 'Banana']}
          defaultValue="Apple"
          defaultOpen
          preventScroll
          resetInputOnBlur={false}
        >
          <Combobox.Input data-testid="cb-blur-input" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: string) => (
                    <Combobox.Item id={`opt-${item.toLowerCase()}`} value={item}>
                      {item}
                    </Combobox.Item>
                  )}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      expect(document.body.style.overflow).toBe('hidden')

      const input = screen.getByTestId('cb-blur-input') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(input.getAttribute('aria-activedescendant')).toBe('opt-apple')

      input.value = 'Custom draft'
      fireEvent.input(input)
      fireEvent.blur(input)
      flush()
      expect(input.value).toBe('Custom draft')
    })

    it('skips unmounted disabled options during virtualized Combobox keyboard navigation', () => {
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

  describe('autocomplete command selection and custom item id', () => {
    it('supports onItemSelect without filling input and custom item id', () => {
      const onItemSelect = vi.fn<(...args: Array<any>) => void>()
      const items = [
        { id: 'cmd-open', label: 'Open File' },
        { id: 'cmd-save', label: 'Save File' },
      ]

      render(() => (
        <Autocomplete.Root
          defaultOpen
          items={items}
          itemToStringValue={(item) => item.label}
          fillInputOnItemPress={false}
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
      flush()

      const input = screen.getByTestId('ac-input') as HTMLInputElement
      expect(screen.getByTestId('ac-popup')).toBeTruthy()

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
    })
  })
})

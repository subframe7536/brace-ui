import { fireEvent, render, screen } from '@solidjs/testing-library'
import { For, createMemo, createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Autocomplete } from '../autocomplete'
import { Combobox } from '../combobox'
import { Select } from '../select'
import { Tree } from '../tree'

describe('p1 Complex Collections', () => {
  describe('tree external control via actionsRef', () => {
    it('supports external reactive reads, expansion/selection/checking, and virtualized flattened-item access', () => {
      interface FileNode {
        id: string
        label: string
        children?: Array<FileNode>
      }

      const data: Array<FileNode> = [
        {
          id: 'src',
          label: 'src',
          children: [
            { id: 'index', label: 'index.ts' },
            { id: 'utils', label: 'utils.ts' },
          ],
        },
        { id: 'readme', label: 'README.md' },
      ]

      const [tree, setTree] = createSignal<Tree.Root.Actions<FileNode>>()
      const visibleValues = createMemo(() =>
        (tree()?.getFlattenedItems() ?? []).map((item) => item.value),
      )
      const expandedValues = createMemo(() => tree()?.getExpandedValue() ?? [])
      const selectedValues = createMemo(() => tree()?.getValue() ?? [])
      const checkedValues = createMemo(() => tree()?.getCheckedValue() ?? [])

      function VirtualSlice() {
        const items = createMemo(() => Tree.useFlattenedItems<FileNode>().slice(0, 2))
        return (
          <For each={items()}>
            {(item) => (
              <Tree.Item item={item}>
                <Tree.ItemRow>
                  <Tree.ItemLabel />
                </Tree.ItemRow>
              </Tree.Item>
            )}
          </For>
        )
      }

      const mounted = render(() => (
        <Tree.Root
          virtualized
          checkable
          selectionMode="multiple"
          items={data}
          defaultExpandedValue={['src']}
          defaultValue={['index']}
          actionsRef={setTree}
          data-testid="tree-root"
        >
          <VirtualSlice />
        </Tree.Root>
      ))
      flush()

      expect(screen.getByTestId('tree-root')).toBeTruthy()
      // Only 2 rows are mounted by the virtual slice, while actionsRef exposes all 4 flattened items reactively.
      expect(screen.getAllByRole('treeitem')).toHaveLength(2)
      expect(visibleValues()).toEqual(['src', 'index', 'utils', 'readme'])
      expect(expandedValues()).toEqual(['src'])
      expect(selectedValues()).toEqual(['index'])
      expect(checkedValues()).toEqual([])
      expect(tree()?.getItem('utils')?.label).toBe('utils.ts')

      tree()?.select('readme')
      tree()?.check('index')
      tree()?.collapse('src')
      flush()

      expect(visibleValues()).toEqual(['src', 'readme'])
      expect(expandedValues()).toEqual([])
      expect(selectedValues()).toEqual(['index', 'readme'])
      expect(checkedValues()).toEqual(['index'])

      tree()?.expandAll()
      flush()
      expect(visibleValues()).toEqual(['src', 'index', 'utils', 'readme'])

      mounted.unmount()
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

    it('reconciles active highlight and aria-activedescendant when highlighted item becomes disabled dynamically', () => {
      type Opt = { value: string; label: string; disabled?: boolean }
      const [opts, setOpts] = createSignal<Array<Opt>>([
        { value: 'a', label: 'Alpha' },
        { value: 'b', label: 'Beta' },
      ])

      render(() => (
        <Combobox.Root
          defaultOpen
          items={opts()}
          itemToStringLabel={(item) => item.label}
          itemToStringValue={(item) => item.value}
          isItemEqualToValue={(a, b) => a.value === b.value}
        >
          <Combobox.Input data-testid="cb-dyn-input" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: Opt) => (
                    <Combobox.Item id={`dyn-${item.value}`} value={item}>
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

      const input = screen.getByTestId('cb-dyn-input') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(input.getAttribute('aria-activedescendant')).toBe('dyn-a')
      expect(document.getElementById('dyn-a')?.hasAttribute('data-highlighted')).toBe(true)

      // Dynamically disable the currently highlighted item via metadata
      setOpts([
        { value: 'a', label: 'Alpha', disabled: true },
        { value: 'b', label: 'Beta' },
      ])
      flush()
      expect(input.getAttribute('aria-activedescendant')).toBeNull()
      expect(document.getElementById('dyn-a')?.hasAttribute('data-highlighted')).toBe(false)
      expect(document.getElementById('dyn-a')?.getAttribute('aria-disabled')).toBe('true')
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

    it('keeps logical disabled metadata consistent with mounted Item ARIA, state, pointer highlight, and offscreen/mounted transitions', () => {
      type OptionItem = { value: string; label: string; disabled?: boolean }
      const options: Array<OptionItem> = [
        { value: 'v-0', label: 'Opt 0' },
        { value: 'v-1', label: 'Opt 1' }, // explicitly disabled on Item only
        { value: 'v-2', label: 'Opt 2', disabled: true }, // metadata-only disabled (no Item disabled prop)
        { value: 'v-3', label: 'Opt 3' },
      ]
      const onValueChange = vi.fn<(...args: Array<any>) => void>()
      const [windowStart, setWindowStart] = createSignal(0)
      const disabledStates: Record<string, boolean> = {}

      render(() => (
        <Combobox.Root
          virtualized
          defaultOpen
          items={options}
          itemToStringLabel={(item) => item.label}
          itemToStringValue={(item) => item.value}
          isItemEqualToValue={(a, b) => a.value === b.value}
          onValueChange={onValueChange}
        >
          <Combobox.Input data-testid="cb-meta-input" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {/* Mount a 2-item window so v-2 starts offscreen, then scrolls into view */}
                  <For each={options.slice(windowStart(), windowStart() + 2)}>
                    {(item, idx) => (
                      <Combobox.Item
                        // Pass fresh cloned object without disabled on v-2 to also verify items/equality lookup
                        value={
                          item.value === 'v-2' ? { value: item.value, label: item.label } : item
                        }
                        index={windowStart() + idx()}
                        disabled={item.value === 'v-1' ? true : undefined}
                        class={(state) => {
                          disabledStates[item.value] = state.disabled
                          return ''
                        }}
                        data-testid={`meta-${item.value}`}
                      >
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

      const input = screen.getByTestId('cb-meta-input') as HTMLInputElement

      // Initially mounted: v-0 (enabled) and v-1 (explicit disabled prop)
      expect(screen.getByTestId('meta-v-1').getAttribute('aria-disabled')).toBe('true')
      expect(screen.getByTestId('meta-v-1').hasAttribute('data-disabled')).toBe(true)
      expect(disabledStates['v-1']).toBe(true)

      // ArrowDown from null -> v-0; ArrowDown again skips explicit-disabled v-1 AND offscreen metadata-disabled v-2 -> lands on v-3
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      fireEvent.keyDown(input, { key: 'Enter' })
      flush()
      expect(onValueChange).toHaveBeenLastCalledWith(
        expect.objectContaining({ value: 'v-3' }),
        expect.anything(),
      )
      onValueChange.mockClear()

      // Reopen popup and transition v-2 from offscreen to mounted (window [2, 4])
      setWindowStart(2)
      fireEvent.click(input)
      flush()

      const opt2 = screen.getByTestId('meta-v-2')
      expect(opt2.getAttribute('aria-disabled')).toBe('true')
      expect(opt2.hasAttribute('data-disabled')).toBe(true)
      expect(disabledStates['v-2']).toBe(true)

      // Pointer hover must not highlight metadata-disabled mounted item, and click must not select it
      fireEvent.mouseMove(opt2)
      flush()
      expect(opt2.hasAttribute('data-highlighted')).toBe(false)

      fireEvent.click(opt2)
      flush()
      expect(onValueChange).not.toHaveBeenCalled()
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

  describe('select mouse-open focus preservation and combobox post-composition Enter', () => {
    it('prevents mousedown default when Select.Trigger opens the popup, but not when canceled', () => {
      const [blockOpen, setBlockOpen] = createSignal(false)
      render(() => (
        <Select.Root
          onOpenChange={(nextOpen, details) => {
            if (nextOpen && blockOpen()) {
              details.cancel()
            }
          }}
        >
          <Select.Trigger data-testid="sel-md-trigger">
            <Select.Value placeholder="Pick" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">
                  <Select.ItemText>Alpha</Select.ItemText>
                </Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))
      flush()

      const trigger = screen.getByTestId('sel-md-trigger')
      setBlockOpen(true)
      flush()
      const canceledEvent = new MouseEvent('mousedown', {
        bubbles: true,
        cancelable: true,
        button: 0,
      })
      trigger.dispatchEvent(canceledEvent)
      flush()
      expect(canceledEvent.defaultPrevented).toBe(false)

      setBlockOpen(false)
      flush()
      const openEvent = new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 })
      trigger.dispatchEvent(openEvent)
      flush()
      expect(openEvent.defaultPrevented).toBe(true)
    })

    it('ignores an Enter keydown immediately after compositionend in Combobox.Input, then commits after the grace window', () => {
      vi.useFakeTimers()
      try {
        const onValueChange = vi.fn<(value: string | null) => void>()
        render(() => (
          <Combobox.Root items={['Alpha', 'Beta']} onValueChange={onValueChange}>
            <Combobox.Input data-testid="cb-ime-input" />
            <Combobox.Portal>
              <Combobox.Positioner>
                <Combobox.Popup>
                  <Combobox.List>
                    <Combobox.Item value="Alpha">Alpha</Combobox.Item>
                    <Combobox.Item value="Beta">Beta</Combobox.Item>
                  </Combobox.List>
                </Combobox.Popup>
              </Combobox.Positioner>
            </Combobox.Portal>
          </Combobox.Root>
        ))
        flush()

        const input = screen.getByTestId('cb-ime-input') as HTMLInputElement
        fireEvent.keyDown(input, { key: 'ArrowDown' })
        flush()
        fireEvent.keyDown(input, { key: 'ArrowDown' })
        flush()

        fireEvent.compositionStart(input)
        fireEvent.compositionEnd(input)
        onValueChange.mockClear()
        fireEvent.keyDown(input, { key: 'Enter' })
        flush()
        expect(onValueChange).not.toHaveBeenCalled()

        vi.advanceTimersByTime(60)
        fireEvent.keyDown(input, { key: 'Enter' })
        flush()
        expect(onValueChange).toHaveBeenCalledWith('Alpha', expect.anything())
      } finally {
        vi.useRealTimers()
      }
    })

    it('prevents native form submission on post-compositionend Enter in Combobox.Input inside a form', () => {
      vi.useFakeTimers()
      try {
        const onSubmit = vi.fn<(e: SubmitEvent) => void>((e) => e.preventDefault())
        const onValueChange = vi.fn<(value: string | null) => void>()
        render(() => (
          <form onSubmit={onSubmit}>
            <Combobox.Root items={['Alpha', 'Beta']} onValueChange={onValueChange}>
              <Combobox.Input data-testid="cb-ime-form-input" />
              <Combobox.Portal>
                <Combobox.Positioner>
                  <Combobox.Popup>
                    <Combobox.List>
                      <Combobox.Item value="Alpha">Alpha</Combobox.Item>
                      <Combobox.Item value="Beta">Beta</Combobox.Item>
                    </Combobox.List>
                  </Combobox.Popup>
                </Combobox.Positioner>
              </Combobox.Portal>
            </Combobox.Root>
          </form>
        ))
        flush()

        const input = screen.getByTestId('cb-ime-form-input') as HTMLInputElement
        fireEvent.keyDown(input, { key: 'ArrowDown' })
        flush()
        fireEvent.keyDown(input, { key: 'ArrowDown' })
        flush()

        fireEvent.compositionStart(input)
        fireEvent.compositionEnd(input)
        onValueChange.mockClear()
        const imeEnter = new KeyboardEvent('keydown', {
          key: 'Enter',
          bubbles: true,
          cancelable: true,
        })
        input.dispatchEvent(imeEnter)
        flush()

        expect(imeEnter.defaultPrevented).toBe(true)
        expect(onValueChange).not.toHaveBeenCalled()
        expect(onSubmit).not.toHaveBeenCalled()
      } finally {
        vi.useRealTimers()
      }
    })

    it('does not prevent mousedown default when controlled Select stays closed without cancel()', () => {
      const [open, setOpen] = createSignal(false)
      const onOpenChange = vi.fn<(open: boolean) => void>()
      render(() => (
        <Select.Root open={open()} onOpenChange={onOpenChange}>
          <Select.Trigger data-testid="sel-ctrl-trigger">
            <Select.Value placeholder="Pick" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup data-testid="sel-ctrl-popup">
                <Select.Item value="a">
                  <Select.ItemText>Alpha</Select.ItemText>
                </Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))
      flush()

      const trigger = screen.getByTestId('sel-ctrl-trigger')
      const rejectedEvent = new MouseEvent('mousedown', {
        bubbles: true,
        cancelable: true,
        button: 0,
      })
      trigger.dispatchEvent(rejectedEvent)
      flush()

      expect(onOpenChange).toHaveBeenCalledWith(true, expect.anything())
      expect(rejectedEvent.defaultPrevented).toBe(false)
      expect(screen.queryByTestId('sel-ctrl-popup')).toBeNull()

      // Delayed controlled open still opens cleanly afterward.
      setOpen(true)
      flush()
      expect(screen.getByTestId('sel-ctrl-popup')).toBeTruthy()
    })

    it('prevents mousedown default when controlled Select accepts opening', () => {
      const [open, setOpen] = createSignal(false)
      render(() => (
        <Select.Root open={open()} onOpenChange={(nextOpen) => setOpen(nextOpen)}>
          <Select.Trigger data-testid="sel-ctrl-accept-trigger">
            <Select.Value placeholder="Pick" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup data-testid="sel-ctrl-accept-popup">
                <Select.Item value="a">
                  <Select.ItemText>Alpha</Select.ItemText>
                </Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))
      flush()

      const trigger = screen.getByTestId('sel-ctrl-accept-trigger')
      const acceptedEvent = new MouseEvent('mousedown', {
        bubbles: true,
        cancelable: true,
        button: 0,
      })
      trigger.dispatchEvent(acceptedEvent)
      flush()

      expect(acceptedEvent.defaultPrevented).toBe(true)
      expect(screen.getByTestId('sel-ctrl-accept-popup')).toBeTruthy()
    })

    it('prevents native form submission on post-compositionend Enter with keyCode 229 in Combobox.Input', () => {
      vi.useFakeTimers()
      try {
        const onSubmit = vi.fn<(e: SubmitEvent) => void>((e) => e.preventDefault())
        const onValueChange = vi.fn<(value: string | null) => void>()
        render(() => (
          <form onSubmit={onSubmit}>
            <Combobox.Root items={['Alpha', 'Beta']} onValueChange={onValueChange}>
              <Combobox.Input data-testid="cb-ime-229-input" />
              <Combobox.Portal>
                <Combobox.Positioner>
                  <Combobox.Popup>
                    <Combobox.List>
                      <Combobox.Item value="Alpha">Alpha</Combobox.Item>
                      <Combobox.Item value="Beta">Beta</Combobox.Item>
                    </Combobox.List>
                  </Combobox.Popup>
                </Combobox.Positioner>
              </Combobox.Portal>
            </Combobox.Root>
          </form>
        ))
        flush()

        const input = screen.getByTestId('cb-ime-229-input') as HTMLInputElement
        fireEvent.keyDown(input, { key: 'ArrowDown' })
        flush()
        fireEvent.keyDown(input, { key: 'ArrowDown' })
        flush()

        fireEvent.compositionStart(input)
        fireEvent.compositionEnd(input)
        onValueChange.mockClear()
        const imeEnter229 = new KeyboardEvent('keydown', {
          key: 'Enter',
          keyCode: 229,
          bubbles: true,
          cancelable: true,
        })
        input.dispatchEvent(imeEnter229)
        flush()

        expect(imeEnter229.defaultPrevented).toBe(true)
        expect(onValueChange).not.toHaveBeenCalled()
        expect(onSubmit).not.toHaveBeenCalled()
      } finally {
        vi.useRealTimers()
      }
    })

    it('re-applies Select trigger and explicit finalFocus after outside-press blur, and resets flags on canceled close', () => {
      vi.useFakeTimers()
      try {
        let finalTarget!: HTMLButtonElement
        let laterTarget!: HTMLButtonElement
        render(() => (
          <div>
            <div data-testid="sel-outside-div">Outside</div>
            <button type="button" data-testid="sel-outside-btn">
              Outside Button
            </button>
            <button type="button" ref={finalTarget} data-testid="sel-explicit-final">
              Explicit Final
            </button>
            <button type="button" ref={laterTarget} data-testid="sel-later-focus">
              Later Focus
            </button>
            <Select.Root>
              <Select.Trigger data-testid="sel-default-final-trigger">
                <Select.Value placeholder="Pick" />
              </Select.Trigger>
              <Select.Portal>
                <Select.Positioner>
                  <Select.Popup data-testid="sel-default-final-popup">
                    <Select.Item value="a">Alpha</Select.Item>
                  </Select.Popup>
                </Select.Positioner>
              </Select.Portal>
            </Select.Root>
            <Select.Root>
              <Select.Trigger data-testid="sel-explicit-final-trigger">
                <Select.Value placeholder="Pick 2" />
              </Select.Trigger>
              <Select.Portal>
                <Select.Positioner>
                  <Select.Popup
                    data-testid="sel-explicit-final-popup"
                    finalFocus={() => finalTarget}
                  >
                    <Select.Item value="a">Alpha</Select.Item>
                  </Select.Popup>
                </Select.Positioner>
              </Select.Portal>
            </Select.Root>
          </div>
        ))
        flush()

        // 1. Default trigger focus restoration survives native mousedown blur back to body.
        const defaultTrigger = screen.getByTestId('sel-default-final-trigger')
        fireEvent.click(defaultTrigger)
        flush()
        fireEvent.pointerDown(screen.getByTestId('sel-outside-div'))
        flush()
        expect(document.activeElement).toBe(defaultTrigger)
        defaultTrigger.blur()
        expect(document.activeElement).toBe(document.body)
        vi.advanceTimersByTime(0)
        expect(document.activeElement).toBe(defaultTrigger)

        // 2. Explicit finalFocus re-applies over outside-press target without stealing later third-element focus.
        const explicitTrigger = screen.getByTestId('sel-explicit-final-trigger')
        const outsideBtn = screen.getByTestId('sel-outside-btn')
        fireEvent.click(explicitTrigger)
        flush()
        fireEvent.pointerDown(outsideBtn)
        flush()
        outsideBtn.focus()
        expect(document.activeElement).toBe(outsideBtn)
        vi.advanceTimersByTime(0)
        expect(document.activeElement).toBe(finalTarget)

        fireEvent.click(explicitTrigger)
        flush()
        fireEvent.pointerDown(outsideBtn)
        flush()
        laterTarget.focus()
        vi.advanceTimersByTime(0)
        expect(document.activeElement).toBe(laterTarget)
      } finally {
        vi.useRealTimers()
      }
    })

    it('resets Select outside-press dismissal flags when close is canceled or rejected by controlled open', () => {
      const [open, setOpen] = createSignal(false)
      let blockClose = true
      let useCancel = true
      render(() => (
        <div>
          <button type="button" data-testid="sel-cancel-outside">
            Outside
          </button>
          <Select.Root
            modal={false}
            open={open()}
            onOpenChange={(nextOpen, details) => {
              if (!nextOpen && details.reason === 'outside-press' && blockClose) {
                if (useCancel) {
                  details.cancel()
                }
                return
              }
              setOpen(nextOpen)
            }}
          >
            <Select.Trigger data-testid="sel-cancel-trigger">
              <Select.Value placeholder="Pick" />
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup data-testid="sel-cancel-popup">
                  <Select.Item value="a">Alpha</Select.Item>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </div>
      ))
      flush()

      const trigger = screen.getByTestId('sel-cancel-trigger')
      const outside = screen.getByTestId('sel-cancel-outside')

      // Canceled outside-press must not mark subsequent programmatic close as outside-to-focusable.
      fireEvent.click(trigger)
      flush()
      fireEvent.pointerDown(outside)
      flush()
      expect(screen.getByTestId('sel-cancel-popup')).toBeTruthy()
      blockClose = false
      setOpen(false)
      flush()
      expect(document.activeElement).toBe(trigger)

      // Controlled rejection without cancel() must also clear flags.
      blockClose = true
      useCancel = false
      fireEvent.click(trigger)
      flush()
      fireEvent.pointerDown(outside)
      flush()
      expect(screen.getByTestId('sel-cancel-popup')).toBeTruthy()
      blockClose = false
      setOpen(false)
      flush()
      expect(document.activeElement).toBe(trigger)
    })
  })

  describe('combobox DOM stability and activeIndex reactivity', () => {
    it('inserts Combobox.InternalDismissButton without removing focused <input> and emits zero activeIndex warnings', async () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

      try {
        render(() => (
          <Combobox.Root items={['Alpha', 'Beta', 'Gamma']} defaultValue="Alpha">
            <Combobox.Input aria-label="Combobox items" data-testid="combo-input" />
            <Combobox.Portal>
              <Combobox.Positioner>
                <Combobox.Popup>
                  <Combobox.List>
                    {(item: string) => (
                      <Combobox.Item value={item} disabled={item === 'Beta'}>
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

        const input = screen.getByTestId('combo-input') as HTMLInputElement
        const parent = input.parentNode!
        const removedNodes: Array<Node> = []
        const observer = new MutationObserver((records) => {
          for (const record of records) {
            removedNodes.push(...Array.from(record.removedNodes))
          }
        })
        observer.observe(parent, { childList: true })

        input.focus()
        expect(document.activeElement).toBe(input)

        fireEvent.keyDown(input, { key: 'ArrowDown' })
        flush()
        await Promise.resolve()

        expect(input.previousElementSibling?.getAttribute('role')).toBe('button')
        expect(input.previousElementSibling?.getAttribute('aria-label')).toBe('Dismiss')
        expect(removedNodes).not.toContain(input)
        expect(document.activeElement).toBe(input)

        fireEvent.input(input, { target: { value: 'Ga' } })
        flush()
        fireEvent.keyDown(input, { key: 'Escape' })
        flush()

        observer.disconnect()

        const warningText = [
          ...warnSpy.mock.calls.flat().map(String),
          ...errorSpy.mock.calls.flat().map(String),
        ].join('\n')
        expect(warningText).not.toContain('EFFECT_WRITES_OWN_SOURCE')
        expect(warnSpy).not.toHaveBeenCalled()
        expect(errorSpy).not.toHaveBeenCalled()
      } finally {
        warnSpy.mockRestore()
        errorSpy.mockRestore()
      }
    })
  })
})

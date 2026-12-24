import { fireEvent, render, screen } from '@solidjs/testing-library'
import { For, Show, createSignal, flush, untrack } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Field } from '../../field'
import { Form } from '../../form'
import { REASONS } from '../../internals/reasons'
import { userClick } from '../../test-util/user-click'
import { Select } from '../index'
import type { SelectRootActions } from '../index'

const FRUITS = [
  { label: 'Apple', value: 'apple' },
  { label: 'Banana', value: 'banana' },
  { label: 'Cherry', value: 'cherry' },
] as const

function BasicSelect(props: {
  rootProps?: Partial<Select.Root.Props<any, any>>
  items?: ReadonlyArray<{ label: string; value: any; disabled?: boolean }>
  placeholder?: string
  keepMounted?: boolean
  withList?: boolean
}) {
  const list = () => props.items ?? FRUITS
  const rootProps = untrack(() => props.rootProps) ?? {}
  return (
    <Select.Root items={props.items ?? FRUITS} {...(rootProps as Select.Root.Props<any, any>)}>
      <Select.Label>Fruit</Select.Label>
      <Select.Trigger>
        <Select.Value placeholder={props.placeholder ?? 'Choose fruit'} />
        <Select.Icon />
      </Select.Trigger>
      <Select.Portal keepMounted={props.keepMounted}>
        <Select.Backdrop data-testid="backdrop" />
        <Select.Positioner>
          <Select.Popup data-testid="popup">
            <Show
              when={props.withList}
              fallback={
                <For each={list()}>
                  {(item) => (
                    <Select.Item
                      value={item.value}
                      disabled={'disabled' in item ? item.disabled : undefined}
                    >
                      <Select.ItemIndicator />
                      <Select.ItemText>{item.label}</Select.ItemText>
                    </Select.Item>
                  )}
                </For>
              }
            >
              <Select.List data-testid="list">
                <For each={list()}>
                  {(item) => (
                    <Select.Item
                      value={item.value}
                      disabled={'disabled' in item ? item.disabled : undefined}
                    >
                      <Select.ItemIndicator />
                      <Select.ItemText>{item.label}</Select.ItemText>
                    </Select.Item>
                  )}
                </For>
              </Select.List>
            </Show>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  )
}

describe('select.Root', () => {
  it('highlights a selected item that mounts after the value changes', () => {
    const [value, setValue] = createSignal('apple')
    const [items, setItems] = createSignal(FRUITS.slice(0, 2))
    render(() => (
      <BasicSelect
        items={items()}
        rootProps={{
          defaultOpen: true,
          get value() {
            return value()
          },
        }}
      />
    ))
    setValue('cherry')
    flush()
    setItems([...FRUITS])
    flush()
    expect(screen.getByRole('option', { name: 'Cherry' }).hasAttribute('data-highlighted')).toBe(
      true,
    )
  })
  it('highlights an open item whose value changes to the selected value', () => {
    const [value, setValue] = createSignal('pear')
    render(() => (
      <Select.Root defaultOpen defaultValue="cherry">
        <Select.Positioner>
          <Select.Popup>
            <Select.Item value="apple">Apple</Select.Item>
            <Select.Item value={value()}>Late</Select.Item>
          </Select.Popup>
        </Select.Positioner>
      </Select.Root>
    ))
    setValue('cherry')
    flush()
    expect(screen.getByText('Late').hasAttribute('data-highlighted')).toBe(true)
  })
  describe('prop: defaultValue', () => {
    it('initializes uncontrolled single value to null and displays placeholder when omitted', () => {
      render(() => <BasicSelect />)
      const trigger = screen.getByRole('combobox')
      expect(trigger.textContent).toContain('Choose fruit')
      expect(trigger.hasAttribute('data-placeholder')).toBe(true)
    })

    it('sets initial selected option from string defaultValue', () => {
      render(() => <BasicSelect rootProps={{ defaultValue: 'banana', defaultOpen: true }} />)
      expect(screen.getByRole('option', { name: 'Banana' }).getAttribute('aria-selected')).toBe(
        'true',
      )
      expect(screen.getByRole('combobox', { hidden: true }).textContent).toContain('Banana')
    })

    it('displays placeholder when defaultValue is null', () => {
      render(() => <BasicSelect rootProps={{ defaultValue: null }} />)
      const trigger = screen.getByRole('combobox')
      expect(trigger.textContent).toContain('Choose fruit')
      expect(trigger.hasAttribute('data-placeholder')).toBe(true)
    })

    it('displays null item label when defaultValue is null and a null item exists in items', () => {
      render(() => (
        <BasicSelect
          rootProps={{
            defaultValue: null,
            items: [
              { label: 'None', value: null },
              { label: 'Apple', value: 'apple' },
            ],
          }}
        />
      ))
      expect(screen.getByRole('combobox').textContent).toContain('None')
    })

    it('allows changing uncontrolled value by clicking another option', () => {
      render(() => <BasicSelect rootProps={{ defaultValue: 'apple', defaultOpen: true }} />)
      userClick(screen.getByRole('option', { name: 'Cherry' }))
      expect(screen.getByRole('combobox').textContent).toContain('Cherry')
    })

    it('allows changing uncontrolled value by keyboard Enter', () => {
      render(() => <BasicSelect rootProps={{ defaultValue: 'apple', defaultOpen: true }} />)
      const listbox = screen.getByRole('listbox')
      fireEvent.keyDown(listbox, { key: 'ArrowDown' })
      fireEvent.keyDown(listbox, { key: 'Enter' })
      expect(screen.getByRole('combobox').textContent).toContain('Banana')
    })

    it('ignores subsequent changes to defaultValue after initial mount', () => {
      const [def, setDef] = createSignal('apple')
      render(() => <BasicSelect rootProps={{ defaultValue: def(), items: FRUITS }} />)
      expect(screen.getByRole('combobox').textContent).toContain('Apple')

      setDef('cherry')
      flush()
      expect(screen.getByRole('combobox').textContent).toContain('Apple')
    })

    it('initializes multiple mode to empty array when defaultValue is omitted', () => {
      render(() => <BasicSelect rootProps={{ multiple: true }} />)
      const trigger = screen.getByRole('combobox')
      expect(trigger.hasAttribute('data-placeholder')).toBe(true)
      expect(trigger.textContent).toContain('Choose fruit')
    })

    it('sets initial selected options in multiple mode from array defaultValue', () => {
      render(() => (
        <BasicSelect
          rootProps={{ multiple: true, defaultValue: ['apple', 'cherry'], defaultOpen: true }}
        />
      ))
      expect(screen.getByRole('option', { name: 'Apple' }).getAttribute('aria-selected')).toBe(
        'true',
      )
      expect(screen.getByRole('option', { name: 'Banana' }).getAttribute('aria-selected')).toBe(
        'false',
      )
      expect(screen.getByRole('option', { name: 'Cherry' }).getAttribute('aria-selected')).toBe(
        'true',
      )
    })

    it('supports numeric defaultValue including 0', () => {
      const numItems = [
        { label: 'Zero', value: 0 },
        { label: 'One', value: 1 },
      ]
      render(() => (
        <BasicSelect
          items={numItems}
          rootProps={{ defaultValue: 0, defaultOpen: true, items: numItems }}
        />
      ))
      expect(screen.getByRole('option', { name: 'Zero' }).getAttribute('aria-selected')).toBe(
        'true',
      )
      expect(screen.getByRole('combobox', { hidden: true }).textContent).toContain('Zero')
    })

    it('supports boolean defaultValue', () => {
      const boolItems = [
        { label: 'No', value: false },
        { label: 'Yes', value: true },
      ]
      render(() => (
        <BasicSelect
          items={boolItems}
          rootProps={{ defaultValue: false, defaultOpen: true, items: boolItems }}
        />
      ))
      expect(screen.getByRole('option', { name: 'No' }).getAttribute('aria-selected')).toBe('true')
    })

    it('supports object defaultValue with isItemEqualToValue', () => {
      const objs = [
        { label: 'One', value: { id: 1 } },
        { label: 'Two', value: { id: 2 } },
      ]
      render(() => (
        <BasicSelect
          items={objs}
          rootProps={{
            defaultValue: { id: 2 },
            defaultOpen: true,
            isItemEqualToValue: (a: { id: number }, b: { id: number }) => a?.id === b?.id,
          }}
        />
      ))
      expect(screen.getByRole('option', { name: 'Two' }).getAttribute('aria-selected')).toBe('true')
    })
  })

  describe('prop: value', () => {
    it('displays controlled string value', () => {
      render(() => <BasicSelect rootProps={{ value: 'cherry', items: FRUITS }} />)
      expect(screen.getByRole('combobox').textContent).toContain('Cherry')
    })

    it('updates selected option and trigger text when controlled value changes', () => {
      const [val, setVal] = createSignal<string | null>('apple')
      render(() => (
        <Select.Root value={val()} defaultOpen items={FRUITS}>
          <Select.Trigger>
            <Select.Value placeholder="Choose" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <For each={FRUITS}>
                  {(f) => <Select.Item value={f.value}>{f.label}</Select.Item>}
                </For>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      expect(screen.getByRole('option', { name: 'Apple' }).getAttribute('aria-selected')).toBe(
        'true',
      )

      setVal('cherry')
      flush()
      expect(screen.getByRole('option', { name: 'Apple' }).getAttribute('aria-selected')).toBe(
        'false',
      )
      expect(screen.getByRole('option', { name: 'Cherry' }).getAttribute('aria-selected')).toBe(
        'true',
      )
    })

    it('does not change displayed value on click if controlled value is not updated', () => {
      render(() => <BasicSelect rootProps={{ value: 'apple', defaultOpen: true, items: FRUITS }} />)
      userClick(screen.getByRole('option', { name: 'Cherry' }))
      expect(screen.getByRole('combobox').textContent).toContain('Apple')
    })

    it('updates value when onValueChange updates the controlled signal', () => {
      const [val, setVal] = createSignal<string | null>('apple')
      render(() => (
        <Select.Root
          value={val()}
          onValueChange={(next) => setVal(next)}
          defaultOpen
          items={FRUITS}
        >
          <Select.Trigger>
            <Select.Value placeholder="Choose" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <For each={FRUITS}>
                  {(f) => <Select.Item value={f.value}>{f.label}</Select.Item>}
                </For>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      userClick(screen.getByRole('option', { name: 'Banana' }))
      expect(val()).toBe('banana')
      expect(screen.getByRole('combobox').textContent).toBe('Banana')
    })

    it('transitions from controlled value to null and shows placeholder', () => {
      const [val, setVal] = createSignal<string | null>('apple')
      render(() => (
        <Select.Root value={val()} items={FRUITS}>
          <Select.Trigger>
            <Select.Value placeholder="Pick" />
          </Select.Trigger>
        </Select.Root>
      ))

      const trigger = screen.getByRole('combobox')
      expect(trigger.textContent).toBe('Apple')
      expect(trigger.hasAttribute('data-placeholder')).toBe(false)

      setVal(null)
      flush()
      expect(trigger.textContent).toBe('Pick')
      expect(trigger.hasAttribute('data-placeholder')).toBe(true)
    })

    it('transitions from null to controlled value and clears placeholder', () => {
      const [val, setVal] = createSignal<string | null>(null)
      render(() => (
        <Select.Root value={val()} items={FRUITS}>
          <Select.Trigger>
            <Select.Value placeholder="Pick" />
          </Select.Trigger>
        </Select.Root>
      ))

      const trigger = screen.getByRole('combobox')
      expect(trigger.hasAttribute('data-placeholder')).toBe(true)

      setVal('banana')
      flush()
      expect(trigger.textContent).toBe('Banana')
      expect(trigger.hasAttribute('data-placeholder')).toBe(false)
    })

    it('supports controlled numeric value including 0', () => {
      const [val, setVal] = createSignal<number | null>(0)
      render(() => (
        <Select.Root
          value={val()}
          items={[
            { label: 'Zero', value: 0 },
            { label: 'One', value: 1 },
          ]}
        >
          <Select.Trigger>
            <Select.Value placeholder="Num" />
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByRole('combobox').textContent).toBe('Zero')
      setVal(1)
      flush()
      expect(screen.getByRole('combobox').textContent).toBe('One')
    })

    it('supports controlled array value in multiple mode', () => {
      const [val, setVal] = createSignal<Array<string>>(['apple'])
      render(() => (
        <Select.Root multiple value={val()} onValueChange={(next) => setVal(next)} defaultOpen>
          <Select.Trigger>
            <Select.Value placeholder="Pick" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <For each={FRUITS}>
                  {(f) => <Select.Item value={f.value}>{f.label}</Select.Item>}
                </For>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      userClick(screen.getByRole('option', { name: 'Cherry' }))
      expect(val()).toEqual(['apple', 'cherry'])
      expect(screen.getByRole('option', { name: 'Cherry' }).getAttribute('aria-selected')).toBe(
        'true',
      )
    })

    it('does not mutate the controlled array reference when toggling in multiple mode', () => {
      const initial = ['apple']
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <BasicSelect
          rootProps={{ multiple: true, value: initial, defaultOpen: true, onValueChange }}
        />
      ))

      userClick(screen.getByRole('option', { name: 'Banana' }))
      expect(initial).toEqual(['apple'])
      expect(onValueChange.mock.calls[0]?.[0]).toEqual(['apple', 'banana'])
    })

    it('supports controlled object value with isItemEqualToValue', () => {
      const [val, setVal] = createSignal<{ id: number; name: string } | null>({
        id: 1,
        name: 'One',
      })
      render(() => (
        <Select.Root
          value={val()}
          isItemEqualToValue={(a, b) => a?.id === b?.id}
          itemToStringLabel={(item) => item?.name ?? ''}
          defaultOpen
        >
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value={{ id: 1, name: 'One' }}>One</Select.Item>
                <Select.Item value={{ id: 2, name: 'Two' }}>Two</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      expect(screen.getByRole('option', { name: 'One' }).getAttribute('aria-selected')).toBe('true')
      setVal({ id: 2, name: 'Two' })
      flush()
      expect(screen.getByRole('option', { name: 'Two' }).getAttribute('aria-selected')).toBe('true')
    })

    it('syncs highlight to updated controlled value when reopening', () => {
      const [val, setVal] = createSignal<string | null>('apple')
      render(() => (
        <Select.Root value={val()}>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <For each={FRUITS}>
                  {(f) => <Select.Item value={f.value}>{f.label}</Select.Item>}
                </For>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      setVal('cherry')
      flush()
      fireEvent.click(screen.getByRole('combobox'))
      expect(screen.getByRole('option', { name: 'Cherry' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })

    it('updates hidden input value when controlled value changes', () => {
      const [val, setVal] = createSignal<string | null>('apple')
      render(() => (
        <Select.Root name="fruit" value={val()}>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ))

      const hidden = document.querySelector('input[name="fruit"]') as HTMLInputElement
      expect(hidden.value).toBe('apple')

      setVal('cherry')
      flush()
      expect(hidden.value).toBe('cherry')
    })

    it('clears selection in multiple mode when controlled value becomes empty array', () => {
      const [val, setVal] = createSignal<Array<string>>(['apple', 'banana'])
      render(() => (
        <Select.Root multiple value={val()} defaultOpen>
          <Select.Trigger>
            <Select.Value placeholder="Empty" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <For each={FRUITS}>
                  {(f) => <Select.Item value={f.value}>{f.label}</Select.Item>}
                </For>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      setVal([])
      flush()
      expect(screen.getByRole('option', { name: 'Apple' }).getAttribute('aria-selected')).toBe(
        'false',
      )
      expect(screen.getByRole('option', { name: 'Banana' }).getAttribute('aria-selected')).toBe(
        'false',
      )
    })

    it('handles controlled value that does not match any rendered option', () => {
      render(() => <BasicSelect rootProps={{ value: 'unknown', defaultOpen: true }} />)
      for (const option of screen.getAllByRole('option')) {
        expect(option.getAttribute('aria-selected')).toBe('false')
      }
      expect(screen.getByRole('combobox', { hidden: true }).textContent).toContain('unknown')
    })
  })

  describe('prop: onValueChange', () => {
    it('calls onValueChange with new value and item-press reason on click', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicSelect rootProps={{ defaultOpen: true, onValueChange }} />)

      userClick(screen.getByRole('option', { name: 'Banana' }))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]?.[0]).toBe('banana')
      expect(onValueChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.itemPress)
    })

    it('calls onValueChange with item-press reason on Enter', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicSelect rootProps={{ defaultOpen: true, onValueChange }} />)

      const listbox = screen.getByRole('listbox')
      fireEvent.keyDown(listbox, { key: 'ArrowDown' })
      fireEvent.keyDown(listbox, { key: 'Enter' })

      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]?.[0]).toBe('banana')
      expect(onValueChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.itemPress)
    })

    it('calls onValueChange with item-press reason on Space', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicSelect rootProps={{ defaultOpen: true, onValueChange }} />)

      fireEvent.keyDown(screen.getByRole('listbox'), { key: ' ' })
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]?.[0]).toBe('apple')
      expect(onValueChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.itemPress)
    })

    it('calls onValueChange with none reason on closed typeahead', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicSelect keepMounted rootProps={{ onValueChange }} />)

      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'c' })
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]?.[0]).toBe('cherry')
      expect(onValueChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.none)
    })

    it('includes native event and trigger element in eventDetails', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicSelect rootProps={{ defaultOpen: true, onValueChange }} />)

      const option = screen.getByRole('option', { name: 'Apple' })
      fireEvent.click(option)
      const details = onValueChange.mock.calls[0]?.[1]
      expect(details?.event).toBeInstanceOf(Event)
      expect(details?.trigger).toBe(option)
    })

    it('respects eventDetails.cancel() on value change and keeps popup open', () => {
      render(() => (
        <BasicSelect
          rootProps={{
            defaultOpen: true,
            defaultValue: 'apple',
            onValueChange: (_value, details) => {
              details.cancel()
            },
          }}
        />
      ))

      userClick(screen.getByRole('option', { name: 'Banana' }))
      expect(screen.getByRole('listbox')).toBeTruthy()
      expect(screen.getByRole('option', { name: 'Apple' }).getAttribute('aria-selected')).toBe(
        'true',
      )
    })

    it('respects eventDetails.cancel() in multiple mode', () => {
      render(() => (
        <BasicSelect
          rootProps={{
            multiple: true,
            defaultOpen: true,
            defaultValue: ['apple'],
            onValueChange: (_value, details) => {
              details.cancel()
            },
          }}
        />
      ))

      userClick(screen.getByRole('option', { name: 'Banana' }))
      expect(screen.getByRole('option', { name: 'Banana' }).getAttribute('aria-selected')).toBe(
        'false',
      )
    })

    it('passes updated array when adding an item in multiple mode', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <BasicSelect
          rootProps={{ multiple: true, defaultOpen: true, defaultValue: ['apple'], onValueChange }}
        />
      ))

      userClick(screen.getByRole('option', { name: 'Cherry' }))
      expect(onValueChange.mock.calls[0]?.[0]).toEqual(['apple', 'cherry'])
    })

    it('passes updated array when removing an item in multiple mode', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <BasicSelect
          rootProps={{
            multiple: true,
            defaultOpen: true,
            defaultValue: ['apple', 'banana'],
            onValueChange,
          }}
        />
      ))

      userClick(screen.getByRole('option', { name: 'Apple' }))
      expect(onValueChange.mock.calls[0]?.[0]).toEqual(['banana'])
    })

    it('passes null when selecting a null-value item', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <BasicSelect
          items={[
            { label: 'None', value: null },
            { label: 'Apple', value: 'apple' },
          ]}
          rootProps={{ defaultOpen: true, defaultValue: 'apple', onValueChange }}
        />
      ))

      userClick(screen.getByRole('option', { name: 'None' }))
      expect(onValueChange.mock.calls[0]?.[0]).toBeNull()
    })

    it('passes object value directly to onValueChange', () => {
      const itemA = { id: 1 }
      const itemB = { id: 2 }
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <BasicSelect
          items={[
            { label: 'A', value: itemA },
            { label: 'B', value: itemB },
          ]}
          rootProps={{ defaultOpen: true, onValueChange }}
        />
      ))

      userClick(screen.getByRole('option', { name: 'B' }))
      expect(onValueChange.mock.calls[0]?.[0]).toBe(itemB)
    })

    it('does not call onValueChange when disabled', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicSelect rootProps={{ defaultOpen: true, disabled: true, onValueChange }} />)

      userClick(screen.getByRole('option', { name: 'Apple' }))
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('does not call onValueChange when readOnly', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicSelect rootProps={{ defaultOpen: true, readOnly: true, onValueChange }} />)

      userClick(screen.getByRole('option', { name: 'Apple' }))
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('calls onValueChange with none reason on native form reset', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <form data-testid="form">
          <BasicSelect
            rootProps={{ name: 'fruit', defaultValue: 'apple', defaultOpen: true, onValueChange }}
          />
        </form>
      ))

      userClick(screen.getByRole('option', { name: 'Cherry' }))
      onValueChange.mockClear()

      ;(screen.getByTestId('form') as HTMLFormElement).reset()
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]?.[0]).toBe('apple')
      expect(onValueChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.none)
    })
  })

  describe('prop: defaultOpen', () => {
    it('starts closed by default when defaultOpen is omitted', () => {
      render(() => <BasicSelect />)
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('starts closed when defaultOpen is false', () => {
      render(() => <BasicSelect rootProps={{ defaultOpen: false }} />)
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('starts open when defaultOpen is true and renders listbox immediately', () => {
      render(() => <BasicSelect rootProps={{ defaultOpen: true }} />)
      expect(screen.getByRole('listbox')).toBeTruthy()
      expect(screen.getAllByRole('option')).toHaveLength(3)
    })

    it('sets aria-expanded="true" and data-popup-open on trigger when defaultOpen is true', () => {
      render(() => <BasicSelect rootProps={{ defaultOpen: true }} />)
      const trigger = screen.getByRole('combobox', { hidden: true })
      expect(trigger.getAttribute('aria-expanded')).toBe('true')
      expect(trigger.hasAttribute('data-popup-open')).toBe(true)
    })

    it('allows closing an initially open select via Escape', () => {
      render(() => <BasicSelect rootProps={{ defaultOpen: true }} />)
      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('allows closing an initially open select via trigger click', () => {
      render(() => <BasicSelect rootProps={{ defaultOpen: true }} />)
      fireEvent.click(screen.getByRole('combobox', { hidden: true }))
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('allows closing an initially open select via selecting an item', () => {
      render(() => <BasicSelect rootProps={{ defaultOpen: true }} />)
      userClick(screen.getByRole('option', { name: 'Apple' }))
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('allows reopening after closing an initially open select', () => {
      render(() => <BasicSelect rootProps={{ defaultOpen: true }} />)
      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByRole('listbox')).toBeNull()

      fireEvent.click(screen.getByRole('combobox'))
      expect(screen.getByRole('listbox')).toBeTruthy()
    })
  })

  describe('prop: open and onOpenChange', () => {
    it('renders popup when controlled open is true and unmounts when false', () => {
      const [open, setOpen] = createSignal(false)
      render(() => (
        <Select.Root open={open()}>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">Alpha</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      expect(screen.queryByRole('listbox')).toBeNull()
      setOpen(true)
      flush()
      expect(screen.getByRole('listbox')).toBeTruthy()

      setOpen(false)
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('does not open on trigger click if controlled open stays false', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicSelect rootProps={{ open: false, onOpenChange }} />)

      fireEvent.click(screen.getByRole('combobox'))
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(onOpenChange.mock.calls[0]?.[0]).toBe(true)
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('does not close on Escape if controlled open stays true', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicSelect rootProps={{ open: true, onOpenChange }} />)

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(onOpenChange.mock.calls[0]?.[0]).toBe(false)
      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    it('calls onOpenChange(true) with trigger-press reason on trigger click', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicSelect rootProps={{ onOpenChange }} />)

      fireEvent.click(screen.getByRole('combobox'))
      expect(onOpenChange.mock.calls[0]?.[0]).toBe(true)
      expect(onOpenChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.triggerPress)
    })

    it('calls onOpenChange(false) with trigger-press reason when clicking trigger while open', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicSelect rootProps={{ defaultOpen: true, onOpenChange }} />)

      fireEvent.click(screen.getByRole('combobox', { hidden: true }))
      expect(onOpenChange.mock.calls[0]?.[0]).toBe(false)
      expect(onOpenChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.triggerPress)
    })

    it('calls onOpenChange(true) with list-navigation reason on ArrowDown', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicSelect rootProps={{ onOpenChange }} />)

      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' })
      expect(onOpenChange.mock.calls[0]?.[0]).toBe(true)
      expect(onOpenChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.listNavigation)
    })

    it('calls onOpenChange(false) with escape-key reason on Escape', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicSelect rootProps={{ defaultOpen: true, onOpenChange }} />)

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(onOpenChange.mock.calls[0]?.[0]).toBe(false)
      expect(onOpenChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.escapeKey)
    })

    it('calls onOpenChange(false) with outside-press reason on outside pointer press', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <div>
          <button type="button" data-testid="out">
            Out
          </button>
          <BasicSelect rootProps={{ defaultOpen: true, onOpenChange }} />
        </div>
      ))

      const out = screen.getByTestId('out')
      fireEvent.pointerDown(out)
      fireEvent.pointerUp(out)
      expect(onOpenChange.mock.calls[0]?.[0]).toBe(false)
      expect(onOpenChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.outsidePress)
    })

    it('calls onOpenChange(false) with item-press reason on single-mode item selection', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicSelect rootProps={{ defaultOpen: true, onOpenChange }} />)

      userClick(screen.getByRole('option', { name: 'Apple' }))
      expect(onOpenChange.mock.calls[0]?.[0]).toBe(false)
      expect(onOpenChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.itemPress)
    })

    it('calls onOpenChange(false) with focus-out reason on Tab', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicSelect rootProps={{ defaultOpen: true, onOpenChange }} />)

      fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Tab' })
      expect(onOpenChange.mock.calls[0]?.[0]).toBe(false)
      expect(onOpenChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.focusOut)
    })

    it('cancels opening when eventDetails.cancel() is called', () => {
      render(() => (
        <BasicSelect
          rootProps={{
            onOpenChange: (_open, details) => {
              details.cancel()
            },
          }}
        />
      ))

      fireEvent.click(screen.getByRole('combobox'))
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('cancels closing when eventDetails.cancel() is called', () => {
      render(() => (
        <BasicSelect
          rootProps={{
            defaultOpen: true,
            onOpenChange: (_open, details) => {
              details.cancel()
            },
          }}
        />
      ))

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    it('allows Escape propagation when eventDetails.allowPropagation() is called', () => {
      const docListener = vi.fn<() => void>()
      window.addEventListener('keydown', docListener)
      try {
        render(() => (
          <BasicSelect
            rootProps={{
              defaultOpen: true,
              onOpenChange: (_open, details) => {
                details.allowPropagation()
              },
            }}
          />
        ))

        fireEvent.keyDown(document, { key: 'Escape' })
        expect(docListener).toHaveBeenCalledTimes(1)
      } finally {
        window.removeEventListener('keydown', docListener)
      }
    })

    it('stops Escape propagation by default when closing', () => {
      const winListener = vi.fn<() => void>()
      window.addEventListener('keydown', winListener)
      try {
        render(() => <BasicSelect rootProps={{ defaultOpen: true }} />)
        fireEvent.keyDown(document, { key: 'Escape' })
        expect(winListener).not.toHaveBeenCalled()
      } finally {
        window.removeEventListener('keydown', winListener)
      }
    })
  })

  describe('prop: onOpenChangeComplete', () => {
    afterEach(() => {
      vi.useRealTimers()
    })

    it('calls onOpenChangeComplete(true) after opening', () => {
      vi.useFakeTimers()
      const onOpenChangeComplete = vi.fn<(open: boolean) => void>()
      render(() => <BasicSelect rootProps={{ onOpenChangeComplete }} />)

      fireEvent.click(screen.getByRole('combobox'))
      flush()
      vi.runAllTimers()
      expect(onOpenChangeComplete).toHaveBeenCalledWith(true)
    })

    it('calls onOpenChangeComplete(false) after closing', () => {
      const onOpenChangeComplete = vi.fn<(open: boolean) => void>()
      render(() => <BasicSelect rootProps={{ defaultOpen: true, onOpenChangeComplete }} />)
      onOpenChangeComplete.mockClear()

      fireEvent.keyDown(document, { key: 'Escape' })
      flush()
      expect(onOpenChangeComplete).toHaveBeenCalledWith(false)
    })

    it('calls onOpenChangeComplete when controlled open toggles', () => {
      vi.useFakeTimers()
      const [open, setOpen] = createSignal(false)
      const onOpenChangeComplete = vi.fn<(open: boolean) => void>()
      render(() => (
        <Select.Root open={open()} onOpenChangeComplete={onOpenChangeComplete}>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">Alpha</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      setOpen(true)
      flush()
      vi.runAllTimers()
      expect(onOpenChangeComplete).toHaveBeenCalledWith(true)

      setOpen(false)
      flush()
      expect(onOpenChangeComplete).toHaveBeenCalledWith(false)
    })

    it('does not call onOpenChangeComplete when opening is canceled', () => {
      const onOpenChangeComplete = vi.fn<(open: boolean) => void>()
      render(() => (
        <BasicSelect
          rootProps={{
            onOpenChange: (_open, details) => details.cancel(),
            onOpenChangeComplete,
          }}
        />
      ))

      fireEvent.click(screen.getByRole('combobox'))
      flush()
      expect(onOpenChangeComplete).not.toHaveBeenCalled()
    })

    it('calls onOpenChangeComplete(false) when closed via actionsRef.close()', () => {
      const onOpenChangeComplete = vi.fn<(open: boolean) => void>()
      let actions: SelectRootActions | undefined
      render(() => (
        <BasicSelect
          rootProps={{
            defaultOpen: true,
            actionsRef: (a) => {
              actions = a
            },
            onOpenChangeComplete,
          }}
        />
      ))
      onOpenChangeComplete.mockClear()

      actions?.close()
      flush()
      expect(onOpenChangeComplete).toHaveBeenCalledWith(false)
    })
  })

  describe('prop: actionsRef', () => {
    it('provides close and unmount imperative action methods', () => {
      let actions: SelectRootActions | undefined
      render(() => (
        <BasicSelect
          rootProps={{
            actionsRef: (a) => {
              actions = a
            },
          }}
        />
      ))

      expect(typeof actions?.close).toBe('function')
      expect(typeof actions?.unmount).toBe('function')
    })

    it('actionsRef.close() closes an open select', () => {
      let actions: SelectRootActions | undefined
      render(() => (
        <BasicSelect
          rootProps={{
            defaultOpen: true,
            actionsRef: (a) => {
              actions = a
            },
          }}
        />
      ))

      expect(screen.getByRole('listbox')).toBeTruthy()
      actions?.close()
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('actionsRef.close() fires onOpenChange(false) with imperative-action reason', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      let actions: SelectRootActions | undefined
      render(() => (
        <BasicSelect
          rootProps={{
            defaultOpen: true,
            onOpenChange,
            actionsRef: (a) => {
              actions = a
            },
          }}
        />
      ))

      actions?.close()
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(onOpenChange.mock.calls[0]?.[0]).toBe(false)
      expect(onOpenChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.imperativeAction)
    })

    it('actionsRef.unmount() keeps an open select open, matching Base UI', () => {
      let actions: SelectRootActions | undefined
      render(() => (
        <BasicSelect
          rootProps={{
            defaultOpen: true,
            actionsRef: (a) => {
              actions = a
            },
          }}
        />
      ))

      expect(screen.getByRole('listbox')).toBeTruthy()
      actions?.unmount()
      flush()
      expect(screen.queryByRole('listbox')).toBeTruthy()
    })

    it('actionsRef.unmount() does not fire onOpenChange while open', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      let actions: SelectRootActions | undefined
      render(() => (
        <BasicSelect
          rootProps={{
            defaultOpen: true,
            onOpenChange,
            actionsRef: (a) => {
              actions = a
            },
          }}
        />
      ))

      actions?.unmount()
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('actionsRef.unmount() is a no-op when already closed', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      let actions: SelectRootActions | undefined
      render(() => (
        <BasicSelect
          rootProps={{
            defaultOpen: false,
            onOpenChange,
            actionsRef: (a) => {
              actions = a
            },
          }}
        />
      ))

      actions?.unmount()
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('allows reopening normally after actionsRef.close()', () => {
      let actions: SelectRootActions | undefined
      render(() => (
        <BasicSelect
          rootProps={{
            defaultOpen: true,
            actionsRef: (a) => {
              actions = a
            },
          }}
        />
      ))

      actions?.close()
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()

      fireEvent.click(screen.getByRole('combobox'))
      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    it('respects onOpenChange cancellation when actionsRef.close() is called', () => {
      let actions: SelectRootActions | undefined
      render(() => (
        <BasicSelect
          rootProps={{
            defaultOpen: true,
            onOpenChange: (_open, details) => details.cancel(),
            actionsRef: (a) => {
              actions = a
            },
          }}
        />
      ))

      actions?.close()
      flush()
      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    it('supports preventUnmountOnClose() followed by actionsRef.unmount()', () => {
      let actions: SelectRootActions | undefined
      render(() => (
        <BasicSelect
          rootProps={{
            defaultOpen: true,
            onOpenChange: (nextOpen, details) => {
              if (!nextOpen) {
                details.preventUnmountOnClose()
              }
            },
            actionsRef: (a) => {
              actions = a
            },
          }}
        />
      ))

      expect(screen.getByRole('listbox')).toBeTruthy()
      actions?.close()
      flush()
      expect(screen.getByRole('listbox')).toBeTruthy()

      actions?.unmount()
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })
  })

  describe('manual unmount lifecycle', () => {
    function Popup(props: {
      defaultOpen?: boolean
      open?: () => boolean
      onOpenChange?: Select.Root.Props<string>['onOpenChange']
      onOpenChangeComplete?: (open: boolean) => void
      actionsRef?: (actions: SelectRootActions) => void
    }) {
      const [open, setOpen] = createSignal(props.defaultOpen ?? false)
      return (
        <Select.Root
          open={props.open?.() ?? open()}
          actionsRef={props.actionsRef}
          onOpenChangeComplete={props.onOpenChangeComplete}
          onOpenChange={(nextOpen, details) => {
            props.onOpenChange?.(nextOpen, details)
            if (!details.isCanceled) {
              setOpen(nextOpen)
            }
          }}
        >
          <Select.Trigger />
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="apple">Apple</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      )
    }

    const closedCount = (fn: ReturnType<typeof vi.fn>) =>
      fn.mock.calls.filter(([nextOpen]) => !nextOpen).length
    const optOut = (open: boolean, details: { preventUnmountOnClose: () => void }) => {
      if (!open) {
        details.preventUnmountOnClose()
      }
    }

    it('ignores `unmount` while the popup is open', () => {
      let actions: SelectRootActions | undefined
      const onOpenChangeComplete = vi.fn<(open: boolean) => void>()
      render(() => (
        <Popup
          defaultOpen
          actionsRef={(a) => {
            actions = a
          }}
          onOpenChangeComplete={onOpenChangeComplete}
        />
      ))
      const popup = screen.getByRole('listbox')

      actions!.unmount()
      flush()

      expect(screen.getByRole('listbox')).toBe(popup)
      expect(screen.getByRole('combobox', { hidden: true }).getAttribute('aria-expanded')).toBe(
        'true',
      )
      expect(onOpenChangeComplete).not.toHaveBeenCalledWith(false)
    })

    it('unmounts when `close` and `unmount` are called in one batch', () => {
      let actions: SelectRootActions | undefined
      const onOpenChangeComplete = vi.fn<(open: boolean) => void>()
      render(() => (
        <Popup
          defaultOpen
          actionsRef={(a) => {
            actions = a
          }}
          onOpenChangeComplete={onOpenChangeComplete}
          onOpenChange={optOut}
        />
      ))

      actions!.close()
      actions!.unmount()
      flush()

      expect(screen.queryByRole('listbox')).toBeNull()
      expect(closedCount(onOpenChangeComplete)).toBe(1)
    })

    it('completes closing once when `unmount` is called twice in one batch', () => {
      let actions: SelectRootActions | undefined
      const onOpenChangeComplete = vi.fn<(open: boolean) => void>()
      render(() => (
        <Popup
          defaultOpen
          actionsRef={(a) => {
            actions = a
          }}
          onOpenChangeComplete={onOpenChangeComplete}
          onOpenChange={optOut}
        />
      ))

      actions!.close()
      flush()
      expect(screen.queryByRole('listbox')).not.toBeNull()

      actions!.unmount()
      actions!.unmount()
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
      expect(closedCount(onOpenChangeComplete)).toBe(1)
    })

    it('does not repeat the completion when `unmount` follows an automatic unmount', () => {
      let actions: SelectRootActions | undefined
      const onOpenChangeComplete = vi.fn<(open: boolean) => void>()
      render(() => (
        <Popup
          defaultOpen
          actionsRef={(a) => {
            actions = a
          }}
          onOpenChangeComplete={onOpenChangeComplete}
        />
      ))

      fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Escape' })
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
      expect(closedCount(onOpenChangeComplete)).toBe(1)

      actions!.unmount()
      flush()
      expect(closedCount(onOpenChangeComplete)).toBe(1)
    })

    it('ignores an opt-out on a canceled close', () => {
      let cancel = true
      render(() => (
        <Popup
          defaultOpen
          onOpenChange={(nextOpen, details) => {
            if (!nextOpen && cancel) {
              details.preventUnmountOnClose()
              details.cancel()
            }
          }}
        />
      ))

      fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Escape' })
      flush()
      expect(screen.getByRole('combobox', { hidden: true }).getAttribute('aria-expanded')).toBe(
        'true',
      )
      cancel = false
      fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Escape' })
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('still unmounts on a later close after `unmount` was called while open', () => {
      let actions: SelectRootActions | undefined
      const onOpenChangeComplete = vi.fn<(open: boolean) => void>()
      render(() => (
        <Popup
          defaultOpen
          actionsRef={(a) => {
            actions = a
          }}
          onOpenChangeComplete={onOpenChangeComplete}
        />
      ))

      // A stale exit-animation callback can call `unmount()` after a quick reopen.
      actions!.unmount()
      flush()
      expect(screen.queryByRole('listbox')).not.toBeNull()

      fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Escape' })
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
      expect(onOpenChangeComplete).toHaveBeenLastCalledWith(false)
    })
  })

  describe('prop: id', () => {
    it('sets id on Select.Trigger', () => {
      render(() => <BasicSelect rootProps={{ id: 'fruit-select' }} />)
      expect(screen.getByRole('combobox').id).toBe('fruit-select')
    })

    it('derives default listbox id from root id', () => {
      render(() => <BasicSelect rootProps={{ id: 'fruit-select', defaultOpen: true }} />)
      expect(screen.getByRole('listbox').id).toBe('fruit-select-list')
    })

    it('links Select.Label click focus to trigger with root id', () => {
      render(() => <BasicSelect rootProps={{ id: 'fruit-select' }} />)
      fireEvent.click(screen.getByText('Fruit'))
      expect(document.activeElement).toBe(screen.getByRole('combobox'))
    })

    it('updates trigger id reactively when root id changes', () => {
      const [id, setId] = createSignal('select-1')
      render(() => (
        <Select.Root id={id()}>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByRole('combobox').id).toBe('select-1')
      setId('select-2')
      flush()
      expect(screen.getByRole('combobox').id).toBe('select-2')
    })

    it('allows Select.Trigger explicit id to override root id', () => {
      render(() => (
        <Select.Root id="root-id">
          <Select.Trigger id="trigger-override">
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByRole('combobox').id).toBe('trigger-override')
    })

    it('allows Select.List explicit id to override derived list id', () => {
      render(() => (
        <Select.Root id="root-id" defaultOpen>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.List id="custom-list-id">
                  <Select.Item value="a">Alpha</Select.Item>
                </Select.List>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      expect(screen.getByRole('listbox').id).toBe('custom-list-id')
    })

    it('generates fallback listbox id when root id is omitted', () => {
      render(() => <BasicSelect rootProps={{ defaultOpen: true }} />)
      const listbox = screen.getByRole('listbox')
      expect(listbox.id).toBeTruthy()
      expect(screen.getByRole('combobox', { hidden: true }).getAttribute('aria-controls')).toBe(
        listbox.id,
      )
    })
  })

  describe('prop: highlightItemOnHover', () => {
    it('highlights hovered item by default', () => {
      render(() => <BasicSelect rootProps={{ defaultOpen: true }} />)
      const cherry = screen.getByRole('option', { name: 'Cherry' })
      fireEvent.pointerMove(cherry)
      expect(cherry.hasAttribute('data-highlighted')).toBe(true)
    })

    it('clears highlight on pointer leave by default', () => {
      render(() => <BasicSelect rootProps={{ defaultOpen: true }} />)
      const cherry = screen.getByRole('option', { name: 'Cherry' })
      fireEvent.pointerMove(cherry)
      fireEvent.pointerLeave(cherry)
      expect(cherry.hasAttribute('data-highlighted')).toBe(false)
    })

    it('does not highlight item on pointerMove when highlightItemOnHover is false', () => {
      render(() => <BasicSelect rootProps={{ defaultOpen: true, highlightItemOnHover: false }} />)
      const cherry = screen.getByRole('option', { name: 'Cherry' })
      fireEvent.pointerMove(cherry)
      expect(cherry.hasAttribute('data-highlighted')).toBe(false)
    })

    it('does not clear keyboard highlight on pointerLeave when highlightItemOnHover is false', () => {
      render(() => <BasicSelect rootProps={{ defaultOpen: true, highlightItemOnHover: false }} />)
      const apple = screen.getByRole('option', { name: 'Apple' })
      expect(apple.hasAttribute('data-highlighted')).toBe(true)
      fireEvent.pointerLeave(apple)
      expect(apple.hasAttribute('data-highlighted')).toBe(true)
    })

    it('still allows keyboard navigation when highlightItemOnHover is false', () => {
      render(() => <BasicSelect rootProps={{ defaultOpen: true, highlightItemOnHover: false }} />)
      fireEvent.keyDown(screen.getByRole('listbox'), { key: 'ArrowDown' })
      expect(screen.getByRole('option', { name: 'Banana' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })

    it('still allows clicking an item to select when highlightItemOnHover is false', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <BasicSelect
          rootProps={{ defaultOpen: true, highlightItemOnHover: false, onValueChange }}
        />
      ))
      userClick(screen.getByRole('option', { name: 'Cherry' }))
      expect(onValueChange.mock.calls[0]?.[0]).toBe('cherry')
    })

    it('supports toggling highlightItemOnHover reactively', () => {
      const [hover, setHover] = createSignal(false)
      render(() => (
        <Select.Root defaultOpen highlightItemOnHover={hover()}>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">Alpha</Select.Item>
                <Select.Item value="b">Beta</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const beta = screen.getByRole('option', { name: 'Beta' })
      fireEvent.pointerMove(beta)
      expect(beta.hasAttribute('data-highlighted')).toBe(false)

      setHover(true)
      flush()
      fireEvent.pointerMove(beta)
      expect(beta.hasAttribute('data-highlighted')).toBe(true)
    })

    it('preserves highlight when moving pointer directly between two items', () => {
      render(() => <BasicSelect rootProps={{ defaultOpen: true, highlightItemOnHover: true }} />)
      const apple = screen.getByRole('option', { name: 'Apple' })
      const banana = screen.getByRole('option', { name: 'Banana' })

      fireEvent.pointerMove(banana)
      expect(banana.hasAttribute('data-highlighted')).toBe(true)

      const leaveToApple = new MouseEvent('pointerleave', { bubbles: true, relatedTarget: apple })
      fireEvent(banana, leaveToApple)
      expect(banana.hasAttribute('data-highlighted')).toBe(true)
    })
  })

  describe('prop: modal', () => {
    it('defaults to modal=true and aria-hides outside siblings when open', () => {
      const { container } = render(() => (
        <div>
          <div data-testid="outside-sibling">Outside</div>
          <BasicSelect rootProps={{ defaultOpen: true }} />
        </div>
      ))

      expect(container.getAttribute('aria-hidden')).toBe('true')
    })

    it('removes aria-hidden from outside siblings when modal select closes', () => {
      const { container } = render(() => (
        <div>
          <div data-testid="outside-sibling">Outside</div>
          <BasicSelect rootProps={{ defaultOpen: true }} />
        </div>
      ))

      expect(container.getAttribute('aria-hidden')).toBe('true')
      fireEvent.keyDown(document, { key: 'Escape' })
      flush()
      expect(container.hasAttribute('aria-hidden')).toBe(false)
    })

    it('does not aria-hide outside siblings when modal is false', () => {
      const { container } = render(() => (
        <div>
          <div data-testid="outside-sibling">Outside</div>
          <BasicSelect rootProps={{ defaultOpen: true, modal: false }} />
        </div>
      ))

      expect(container.hasAttribute('aria-hidden')).toBe(false)
    })

    it('applies body scroll lock when modal is true and open', () => {
      const prevOverflow = document.body.style.overflow
      render(() => <BasicSelect rootProps={{ defaultOpen: true, modal: true }} />)
      expect(document.body.style.overflow).toBe('hidden')

      fireEvent.keyDown(document, { key: 'Escape' })
      flush()
      expect(document.body.style.overflow).toBe(prevOverflow)
    })

    it('does not apply body scroll lock when modal is false', () => {
      document.body.style.overflow = ''
      render(() => <BasicSelect rootProps={{ defaultOpen: true, modal: false }} />)
      expect(document.body.style.overflow).toBe('')
    })

    it('renders Select.Backdrop when modal select is open', () => {
      render(() => <BasicSelect rootProps={{ defaultOpen: true, modal: true }} />)
      expect(screen.getByTestId('backdrop')).toBeTruthy()
    })

    it('dismisses on outside press when modal is true', () => {
      render(() => (
        <div>
          <button type="button" data-testid="outside">
            Outside
          </button>
          <BasicSelect rootProps={{ defaultOpen: true, modal: true }} />
        </div>
      ))

      const out = screen.getByTestId('outside')
      fireEvent.pointerDown(out)
      fireEvent.pointerUp(out)
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('dismisses on outside press when modal is false', () => {
      render(() => (
        <div>
          <button type="button" data-testid="outside">
            Outside
          </button>
          <BasicSelect rootProps={{ defaultOpen: true, modal: false }} />
        </div>
      ))

      const out = screen.getByTestId('outside')
      fireEvent.pointerDown(out)
      fireEvent.pointerUp(out)
      expect(screen.queryByRole('listbox')).toBeNull()
    })
  })

  describe('prop: isItemEqualToValue', () => {
    interface User {
      id: number
      name: string
    }

    const users: Array<User> = [
      { id: 1, name: 'Ada' },
      { id: 2, name: 'Linus' },
      { id: 3, name: 'Grace' },
    ]

    it('matches object values by custom id comparator', () => {
      render(() => (
        <Select.Root<User>
          defaultOpen
          defaultValue={{ id: 2, name: 'Linus' }}
          isItemEqualToValue={(item, selected) => item.id === selected.id}
        >
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <For each={users}>{(u) => <Select.Item value={u}>{u.name}</Select.Item>}</For>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      expect(screen.getByRole('option', { name: 'Linus' }).getAttribute('aria-selected')).toBe(
        'true',
      )
      expect(screen.getByRole('option', { name: 'Ada' }).getAttribute('aria-selected')).toBe(
        'false',
      )
    })

    it('sets data-selected on the matched object option', () => {
      render(() => (
        <Select.Root<User>
          defaultOpen
          defaultValue={{ id: 3, name: 'Grace' }}
          isItemEqualToValue={(item, selected) => item.id === selected.id}
        >
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <For each={users}>{(u) => <Select.Item value={u}>{u.name}</Select.Item>}</For>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      expect(screen.getByRole('option', { name: 'Grace' }).hasAttribute('data-selected')).toBe(true)
    })

    it('highlights the matched object option on open', () => {
      render(() => (
        <Select.Root<User>
          defaultOpen
          defaultValue={{ id: 2, name: 'Linus' }}
          isItemEqualToValue={(item, selected) => item.id === selected.id}
        >
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <For each={users}>{(u) => <Select.Item value={u}>{u.name}</Select.Item>}</For>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      expect(screen.getByRole('option', { name: 'Linus' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })

    it('adds new object values in multiple mode using custom comparator', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Select.Root<User, true>
          multiple
          defaultOpen
          defaultValue={[{ id: 1, name: 'Ada' }]}
          isItemEqualToValue={(item, selected) => item.id === selected.id}
          onValueChange={onValueChange}
        >
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <For each={users}>{(u) => <Select.Item value={u}>{u.name}</Select.Item>}</For>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      userClick(screen.getByRole('option', { name: 'Grace' }))
      expect(onValueChange.mock.calls[0]?.[0]).toEqual([
        { id: 1, name: 'Ada' },
        { id: 3, name: 'Grace' },
      ])
    })

    it('removes matching object value in multiple mode even when reference differs', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Select.Root<User, true>
          multiple
          defaultOpen
          defaultValue={[{ id: 1, name: 'Ada' }]}
          isItemEqualToValue={(item, selected) => item.id === selected.id}
          onValueChange={onValueChange}
        >
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <For each={users}>{(u) => <Select.Item value={u}>{u.name}</Select.Item>}</For>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      userClick(screen.getByRole('option', { name: 'Ada' }))
      expect(onValueChange.mock.calls[0]?.[0]).toEqual([])
    })

    it('matches items in items array using custom comparator for Select.Value', () => {
      render(() => (
        <Select.Root<{ id: number }>
          defaultValue={{ id: 2 }}
          items={[
            { value: { id: 1 }, label: 'First' },
            { value: { id: 2 }, label: 'Second' },
          ]}
          isItemEqualToValue={(a, b) => a.id === b.id}
        >
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByRole('combobox').textContent).toBe('Second')
    })

    it('falls back to Object.is when isItemEqualToValue is omitted', () => {
      const obj1 = { id: 1 }
      render(() => (
        <Select.Root<{ id: number }> defaultOpen defaultValue={{ id: 1 }}>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value={obj1}>Obj1</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      expect(screen.getByRole('option', { name: 'Obj1' }).getAttribute('aria-selected')).toBe(
        'false',
      )
    })

    it('handles NaN equality via Object.is by default', () => {
      render(() => (
        <Select.Root<number> defaultOpen defaultValue={Number.NaN}>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value={Number.NaN}>Not a Number</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      expect(
        screen.getByRole('option', { name: 'Not a Number' }).getAttribute('aria-selected'),
      ).toBe('true')
    })

    it('supports case-insensitive string comparator', () => {
      render(() => (
        <Select.Root
          defaultOpen
          defaultValue="APPLE"
          isItemEqualToValue={(a, b) => a.toLowerCase() === b.toLowerCase()}
        >
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="apple">Apple</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      expect(screen.getByRole('option', { name: 'Apple' }).getAttribute('aria-selected')).toBe(
        'true',
      )
    })

    it('works with controlled object values that are newly created references', () => {
      const [val, setVal] = createSignal<User>({ id: 1, name: 'Ada' })
      render(() => (
        <Select.Root<User> defaultOpen value={val()} isItemEqualToValue={(a, b) => a.id === b.id}>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <For each={users}>{(u) => <Select.Item value={u}>{u.name}</Select.Item>}</For>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      expect(screen.getByRole('option', { name: 'Ada' }).getAttribute('aria-selected')).toBe('true')
      setVal({ id: 3, name: 'Grace' })
      flush()
      expect(screen.getByRole('option', { name: 'Grace' }).getAttribute('aria-selected')).toBe(
        'true',
      )
    })
  })

  describe('prop: itemToStringLabel', () => {
    it('formats single object value label in Select.Value', () => {
      render(() => (
        <Select.Root
          defaultValue={{ id: 1, name: 'Ada' }}
          itemToStringLabel={(u) => (u as { id: number; name: string }).name}
        >
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByRole('combobox').textContent).toBe('Ada')
    })

    it('formats multiple object values as comma-separated labels in Select.Value', () => {
      render(() => (
        <Select.Root
          multiple
          defaultValue={[
            { id: 1, name: 'Ada' },
            { id: 2, name: 'Linus' },
          ]}
          itemToStringLabel={(u) => (u as { id: number; name: string }).name}
        >
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByRole('combobox').textContent).toBe('Ada, Linus')
    })

    it('updates Select.Value when object value changes via item click', () => {
      const users = [
        { id: 1, name: 'Ada' },
        { id: 2, name: 'Linus' },
      ]
      render(() => (
        <Select.Root
          defaultOpen
          defaultValue={users[0]!}
          isItemEqualToValue={(a, b) => a.id === b.id}
          itemToStringLabel={(u) => `User: ${u.name}`}
        >
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value={users[0]!}>Ada</Select.Item>
                <Select.Item value={users[1]!}>Linus</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      expect(screen.getByRole('combobox', { hidden: true }).textContent).toBe('User: Ada')
      userClick(screen.getByRole('option', { name: 'Linus' }))
      expect(screen.getByRole('combobox').textContent).toBe('User: Linus')
    })

    it('formats primitive number values with custom label', () => {
      render(() => (
        <Select.Root defaultValue={5} itemToStringLabel={(n) => `${n} stars`}>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByRole('combobox').textContent).toBe('5 stars')
    })

    it('takes precedence over items lookup and object label property', () => {
      render(() => (
        <Select.Root
          defaultValue={{ label: 'Ignored', value: 'v1' }}
          itemToStringLabel={() => 'From Callback'}
        >
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByRole('combobox').textContent).toBe('From Callback')
    })

    it('falls back to object label property when itemToStringLabel is omitted', () => {
      render(() => (
        <Select.Root defaultValue={{ label: 'Fallback Label', value: 'v1' }}>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByRole('combobox').textContent).toBe('Fallback Label')
    })

    it('falls back to object value property when label property is absent', () => {
      render(() => (
        <Select.Root defaultValue={{ value: 'raw-v1' }}>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByRole('combobox').textContent).toBe('raw-v1')
    })

    it('works when popup has never been opened', () => {
      render(() => (
        <Select.Root defaultValue={{ code: 'US' }} itemToStringLabel={(v) => `Country ${v.code}`}>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByRole('combobox').textContent).toBe('Country US')
    })

    it('still passes raw object value to Select.Value children render function', () => {
      render(() => (
        <Select.Root defaultValue={{ id: 7, name: 'Bond' }} itemToStringLabel={(v) => v.name}>
          <Select.Trigger>
            <Select.Value>
              {(v) => {
                const obj = v as { id: number; name: string }
                return `#${obj.id}`
              }}
            </Select.Value>
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByRole('combobox').textContent).toBe('#7')
    })
  })

  describe('prop: itemToStringValue', () => {
    it('serializes single object value into hidden input value', () => {
      render(() => (
        <Select.Root
          name="user"
          defaultValue={{ id: 42, name: 'Ada' }}
          itemToStringValue={(u) => String((u as { id: number; name: string }).id)}
        >
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ))

      const hidden = document.querySelector('input[name="user"]') as HTMLInputElement
      expect(hidden.value).toBe('42')
    })

    it('serializes multiple object values as separate hidden inputs', () => {
      render(() => (
        <Select.Root
          multiple
          name="users"
          defaultValue={[
            { id: 1, name: 'Ada' },
            { id: 2, name: 'Linus' },
          ]}
          itemToStringValue={(u) => String((u as { id: number; name: string }).id)}
        >
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ))

      const hiddens = Array.from(document.querySelectorAll('input[name="users"]')).map(
        (el) => (el as HTMLInputElement).value,
      )
      expect(hiddens).toEqual(['1', '2'])
    })

    it('treats value as placeholder when itemToStringValue returns empty string', () => {
      render(() => (
        <Select.Root defaultValue={{ id: '' }} itemToStringValue={(u) => u.id}>
          <Select.Trigger>
            <Select.Value placeholder="Choose" />
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByRole('combobox').hasAttribute('data-placeholder')).toBe(true)
    })

    it('clears data-placeholder when itemToStringValue returns non-empty string', () => {
      render(() => (
        <Select.Root defaultValue={{ id: 'abc' }} itemToStringValue={(u) => u.id}>
          <Select.Trigger>
            <Select.Value placeholder="Choose" />
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByRole('combobox').hasAttribute('data-placeholder')).toBe(false)
    })

    it('marks hidden input as required when required is true and itemToStringValue returns empty string', () => {
      render(() => (
        <Select.Root name="user" required defaultValue={{ id: '' }} itemToStringValue={(u) => u.id}>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ))

      const hidden = document.querySelector('input[name="user"]') as HTMLInputElement
      expect(hidden.required).toBe(true)
    })

    it('serializes numeric values via custom itemToStringValue', () => {
      render(() => (
        <Select.Root name="rating" defaultValue={5} itemToStringValue={(n) => `r-${n}`}>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ))

      const hidden = document.querySelector('input[name="rating"]') as HTMLInputElement
      expect(hidden.value).toBe('r-5')
    })

    it('updates hidden input reactively when object value changes on click', () => {
      const users = [
        { id: 1, name: 'Ada' },
        { id: 2, name: 'Linus' },
      ]
      render(() => (
        <Select.Root
          name="user"
          defaultOpen
          defaultValue={users[0]!}
          isItemEqualToValue={(a, b) => a.id === b.id}
          itemToStringLabel={(u) => (u as { id: number; name: string }).name}
          itemToStringValue={(u) => String((u as { id: number; name: string }).id)}
        >
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value={users[0]!}>Ada</Select.Item>
                <Select.Item value={users[1]!}>Linus</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const hidden = document.querySelector('input[name="user"]') as HTMLInputElement
      expect(hidden.value).toBe('1')
      userClick(screen.getByRole('option', { name: 'Linus' }))
      expect(hidden.value).toBe('2')
    })

    it('falls back to String(value) when itemToStringValue is omitted', () => {
      render(() => (
        <Select.Root name="count" defaultValue={10}>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ))

      const hidden = document.querySelector('input[name="count"]') as HTMLInputElement
      expect(hidden.value).toBe('10')
    })

    it('serializes null value as empty string in hidden input', () => {
      render(() => (
        <Select.Root name="empty" defaultValue={null}>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ))

      const hidden = document.querySelector('input[name="empty"]') as HTMLInputElement
      expect(hidden.value).toBe('')
    })

    it('submits serialized custom value in native FormData', () => {
      render(() => (
        <form data-testid="form">
          <Select.Root
            name="user"
            defaultValue={{ id: 99, name: 'Grace' }}
            itemToStringValue={(u) => `user_${u.id}`}
          >
            <Select.Trigger>
              <Select.Value />
            </Select.Trigger>
          </Select.Root>
        </form>
      ))

      const formData = new FormData(screen.getByTestId('form') as HTMLFormElement)
      expect(formData.get('user')).toBe('user_99')
    })
  })

  describe('prop: multiple', () => {
    it('supports multiple selection without closing, toggles items, serializes form value, and updates required on hidden input', () => {
      render(() => (
        <Select.Root
          multiple
          required
          name="langs"
          defaultOpen
          defaultValue={['ts']}
          items={[
            { label: 'TypeScript', value: 'ts' },
            { label: 'Rust', value: 'rs' },
          ]}
        >
          <Select.Trigger>
            <Select.Value placeholder="Select languages" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="ts">
                  <Select.ItemText>TypeScript</Select.ItemText>
                </Select.Item>
                <Select.Item value="rs">
                  <Select.ItemText>Rust</Select.ItemText>
                </Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const validationInput = document.querySelector(
        'input[aria-hidden="true"]',
      ) as HTMLInputElement
      expect(
        Array.from(document.querySelectorAll('input[name="langs"]')).map(
          (el) => (el as HTMLInputElement).value,
        ),
      ).toEqual(['ts'])
      expect(validationInput.required).toBe(false)

      userClick(screen.getByRole('option', { name: 'Rust' }))
      expect(screen.getByRole('listbox')).toBeTruthy()
      expect(screen.getByRole('combobox', { hidden: true }).textContent).toContain(
        'TypeScript, Rust',
      )
      expect(
        Array.from(document.querySelectorAll('input[name="langs"]')).map(
          (el) => (el as HTMLInputElement).value,
        ),
      ).toEqual(['ts', 'rs'])

      userClick(screen.getByRole('option', { name: 'TypeScript' }))
      userClick(screen.getByRole('option', { name: 'Rust' }))
      expect(document.querySelectorAll('input[name="langs"]')).toHaveLength(0)
      expect(validationInput.value).toBe('')
      expect(validationInput.required).toBe(true)
    })

    it('selects multiple items sequentially via click', () => {
      render(() => <BasicSelect rootProps={{ multiple: true, defaultOpen: true }} />)
      userClick(screen.getByRole('option', { name: 'Apple' }))
      userClick(screen.getByRole('option', { name: 'Cherry' }))

      expect(screen.getByRole('option', { name: 'Apple' }).getAttribute('aria-selected')).toBe(
        'true',
      )
      expect(screen.getByRole('option', { name: 'Cherry' }).getAttribute('aria-selected')).toBe(
        'true',
      )
      expect(screen.getByRole('combobox', { hidden: true }).textContent).toContain('Apple, Cherry')
    })

    it('deselects an already selected item via click', () => {
      render(() => (
        <BasicSelect
          rootProps={{ multiple: true, defaultOpen: true, defaultValue: ['apple', 'banana'] }}
        />
      ))
      userClick(screen.getByRole('option', { name: 'Apple' }))
      expect(screen.getByRole('option', { name: 'Apple' }).getAttribute('aria-selected')).toBe(
        'false',
      )
      expect(screen.getByRole('option', { name: 'Banana' }).getAttribute('aria-selected')).toBe(
        'true',
      )
    })

    it('toggles items via Enter key without closing', () => {
      render(() => <BasicSelect rootProps={{ multiple: true, defaultOpen: true }} />)
      const listbox = screen.getByRole('listbox')
      fireEvent.keyDown(listbox, { key: 'Enter' })
      expect(screen.getByRole('option', { name: 'Apple' }).getAttribute('aria-selected')).toBe(
        'true',
      )
      expect(screen.getByRole('listbox')).toBeTruthy()

      fireEvent.keyDown(listbox, { key: 'Enter' })
      expect(screen.getByRole('option', { name: 'Apple' }).getAttribute('aria-selected')).toBe(
        'false',
      )
    })

    it('toggles items via Space key without closing', () => {
      render(() => <BasicSelect rootProps={{ multiple: true, defaultOpen: true }} />)
      const listbox = screen.getByRole('listbox')
      fireEvent.keyDown(listbox, { key: 'ArrowDown' })
      fireEvent.keyDown(listbox, { key: ' ' })
      expect(screen.getByRole('option', { name: 'Banana' }).getAttribute('aria-selected')).toBe(
        'true',
      )
      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    it('sets aria-multiselectable="true" on listbox', () => {
      render(() => <BasicSelect rootProps={{ multiple: true, defaultOpen: true }} />)
      expect(screen.getByRole('listbox').getAttribute('aria-multiselectable')).toBe('true')
    })

    it('shows data-placeholder when all items are deselected and clears it on selection', () => {
      render(() => (
        <BasicSelect rootProps={{ multiple: true, defaultOpen: true, defaultValue: ['apple'] }} />
      ))
      const trigger = screen.getByRole('combobox', { hidden: true })
      expect(trigger.hasAttribute('data-placeholder')).toBe(false)

      userClick(screen.getByRole('option', { name: 'Apple' }))
      expect(trigger.hasAttribute('data-placeholder')).toBe(true)

      userClick(screen.getByRole('option', { name: 'Banana' }))
      expect(trigger.hasAttribute('data-placeholder')).toBe(false)
    })

    it('renders multiple Select.ItemIndicator checkmarks simultaneously', () => {
      render(() => (
        <Select.Root multiple defaultOpen defaultValue={['apple', 'cherry']}>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="apple">
                  <Select.ItemIndicator data-testid="ind-apple" />
                  <Select.ItemText>Apple</Select.ItemText>
                </Select.Item>
                <Select.Item value="banana">
                  <Select.ItemIndicator data-testid="ind-banana" />
                  <Select.ItemText>Banana</Select.ItemText>
                </Select.Item>
                <Select.Item value="cherry">
                  <Select.ItemIndicator data-testid="ind-cherry" />
                  <Select.ItemText>Cherry</Select.ItemText>
                </Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      expect(screen.getByTestId('ind-apple')).toBeTruthy()
      expect(screen.queryByTestId('ind-banana')).toBeNull()
      expect(screen.getByTestId('ind-cherry')).toBeTruthy()
    })

    it('preserves all selected items after closing with Escape', () => {
      render(() => <BasicSelect rootProps={{ multiple: true, defaultOpen: true }} />)
      userClick(screen.getByRole('option', { name: 'Apple' }))
      userClick(screen.getByRole('option', { name: 'Banana' }))
      fireEvent.keyDown(document, { key: 'Escape' })

      expect(screen.queryByRole('listbox')).toBeNull()
      expect(screen.getByRole('combobox').textContent).toContain('Apple, Banana')
    })

    it('preserves all selected items after closing with outside press', () => {
      render(() => (
        <div>
          <button type="button" data-testid="out">
            Out
          </button>
          <BasicSelect rootProps={{ multiple: true, defaultOpen: true }} />
        </div>
      ))
      userClick(screen.getByRole('option', { name: 'Cherry' }))
      const out = screen.getByTestId('out')
      fireEvent.pointerDown(out)
      fireEvent.pointerUp(out)

      expect(screen.queryByRole('listbox')).toBeNull()
      expect(screen.getByRole('combobox').textContent).toContain('Cherry')
    })

    it('skips disabled items when selecting in multiple mode', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <BasicSelect
          items={[
            { label: 'Apple', value: 'apple' },
            { label: 'Banana', value: 'banana', disabled: true },
          ]}
          rootProps={{ multiple: true, defaultOpen: true, onValueChange }}
        />
      ))
      userClick(screen.getByRole('option', { name: 'Banana' }))
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('omits named hidden inputs when multiple selection is empty', () => {
      render(() => <BasicSelect rootProps={{ multiple: true, name: 'fruits' }} />)
      expect(document.querySelectorAll('input[name="fruits"]')).toHaveLength(0)
    })
  })

  describe('prop: readOnly', () => {
    it('opens the popup when clicked, marks listbox readonly, and does not commit values on click or Enter', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Select.Root readOnly defaultValue="a" onValueChange={onValueChange}>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.List>
                  <Select.Item value="a">
                    <Select.ItemText>Alpha</Select.ItemText>
                  </Select.Item>
                  <Select.Item value="b">
                    <Select.ItemText>Beta</Select.ItemText>
                  </Select.Item>
                </Select.List>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const trigger = screen.getByRole('combobox')
      expect(trigger.getAttribute('aria-readonly')).toBe('true')
      expect(trigger.hasAttribute('data-readonly')).toBe(true)

      fireEvent.click(trigger)
      const listbox = screen.getByRole('listbox')
      expect(listbox.getAttribute('aria-readonly')).toBe('true')

      userClick(screen.getByRole('option', { name: 'Beta' }))
      fireEvent.keyDown(listbox, { key: 'ArrowDown' })
      fireEvent.keyDown(listbox, { key: 'Enter' })
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('allows keyboard highlight navigation while readOnly', () => {
      render(() => <BasicSelect rootProps={{ defaultOpen: true, readOnly: true }} />)
      const listbox = screen.getByRole('listbox')
      fireEvent.keyDown(listbox, { key: 'ArrowDown' })
      expect(screen.getByRole('option', { name: 'Banana' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })

    it('does not commit value on Space while readOnly', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicSelect rootProps={{ defaultOpen: true, readOnly: true, onValueChange }} />)
      fireEvent.keyDown(screen.getByRole('listbox'), { key: ' ' })
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('does not commit value on click in multiple mode while readOnly', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <BasicSelect
          rootProps={{ multiple: true, defaultOpen: true, readOnly: true, onValueChange }}
        />
      ))
      userClick(screen.getByRole('option', { name: 'Apple' }))
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('does not run closed typeahead while readOnly', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicSelect keepMounted rootProps={{ readOnly: true, onValueChange }} />)
      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'c' })
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('allows toggling readOnly dynamically', () => {
      const [ro, setRo] = createSignal(true)
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Select.Root defaultOpen readOnly={ro()} onValueChange={onValueChange}>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">Alpha</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      userClick(screen.getByRole('option', { name: 'Alpha' }))
      expect(onValueChange).not.toHaveBeenCalled()

      setRo(false)
      flush()
      userClick(screen.getByRole('option', { name: 'Alpha' }))
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })

    it('still allows closing popup with Escape when readOnly', () => {
      render(() => <BasicSelect rootProps={{ defaultOpen: true, readOnly: true }} />)
      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByRole('listbox')).toBeNull()
    })
  })

  describe('prop: disabled', () => {
    it('prevents opening via click when disabled is true', () => {
      render(() => <BasicSelect rootProps={{ disabled: true }} />)
      fireEvent.click(screen.getByRole('combobox'))
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('prevents opening via keyboard when disabled is true', () => {
      render(() => <BasicSelect rootProps={{ disabled: true }} />)
      const trigger = screen.getByRole('combobox')
      fireEvent.keyDown(trigger, { key: 'ArrowDown' })
      fireEvent.keyDown(trigger, { key: 'Enter' })
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('disables all Select.Item children when root is disabled', () => {
      render(() => <BasicSelect rootProps={{ defaultOpen: true, disabled: true }} />)
      for (const option of screen.getAllByRole('option')) {
        expect(option.getAttribute('aria-disabled')).toBe('true')
        expect(option.hasAttribute('data-disabled')).toBe(true)
      }
    })

    it('disables the hidden input when root is disabled', () => {
      render(() => (
        <BasicSelect rootProps={{ name: 'fruit', disabled: true, defaultValue: 'apple' }} />
      ))
      const hidden = document.querySelector('input[name="fruit"]') as HTMLInputElement
      expect(hidden.disabled).toBe(true)
    })

    it('updates disabled state dynamically', () => {
      const [disabled, setDisabled] = createSignal(true)

      render(() => (
        <Select.Root id="my-select" disabled={disabled()}>
          <Select.Trigger>
            <Select.Value placeholder="Choose" />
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

      const trigger = screen.getByRole('combobox')
      expect(trigger.hasAttribute('disabled')).toBe(true)

      fireEvent.click(trigger)
      expect(screen.queryByRole('listbox')).toBeNull()

      setDisabled(false)
      flush()
      expect(trigger.hasAttribute('disabled')).toBe(false)
      fireEvent.click(trigger)
      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    it('omits hidden input value from FormData when disabled', () => {
      render(() => (
        <form data-testid="form">
          <BasicSelect rootProps={{ name: 'fruit', disabled: true, defaultValue: 'apple' }} />
        </form>
      ))
      const data = new FormData(screen.getByTestId('form') as HTMLFormElement)
      expect(data.get('fruit')).toBeNull()
    })

    it('does not fire onOpenChange when disabled trigger is clicked', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicSelect rootProps={{ disabled: true, onOpenChange }} />)
      fireEvent.click(screen.getByRole('combobox'))
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('preserves displayed value while disabled', () => {
      render(() => (
        <BasicSelect rootProps={{ disabled: true, defaultValue: 'cherry', items: FRUITS }} />
      ))
      expect(screen.getByRole('combobox').textContent).toContain('Cherry')
    })
  })

  describe('prop: onItemHighlighted', () => {
    it('reports initial highlighted item and index on open', () => {
      const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicSelect rootProps={{ defaultOpen: true, onItemHighlighted }} />)
      expect(onItemHighlighted).toHaveBeenCalledWith(
        'apple',
        expect.objectContaining({ index: 0, reason: 'none' }),
      )
    })

    it('reports highlighted value and index on ArrowDown and ArrowUp', () => {
      const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicSelect rootProps={{ defaultOpen: true, onItemHighlighted }} />)
      onItemHighlighted.mockClear()

      const listbox = screen.getByRole('listbox')
      fireEvent.keyDown(listbox, { key: 'ArrowDown' })
      expect(onItemHighlighted).toHaveBeenCalledWith(
        'banana',
        expect.objectContaining({ index: 1, reason: 'keyboard' }),
      )

      fireEvent.keyDown(listbox, { key: 'ArrowUp' })
      expect(onItemHighlighted).toHaveBeenCalledWith(
        'apple',
        expect.objectContaining({ index: 0, reason: 'keyboard' }),
      )
    })

    it('reports highlighted value and index on Home and End', () => {
      const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicSelect rootProps={{ defaultOpen: true, onItemHighlighted }} />)
      onItemHighlighted.mockClear()

      const listbox = screen.getByRole('listbox')
      fireEvent.keyDown(listbox, { key: 'End' })
      expect(onItemHighlighted).toHaveBeenCalledWith(
        'cherry',
        expect.objectContaining({ index: 2, reason: 'keyboard' }),
      )

      fireEvent.keyDown(listbox, { key: 'Home' })
      expect(onItemHighlighted).toHaveBeenCalledWith(
        'apple',
        expect.objectContaining({ index: 0, reason: 'keyboard' }),
      )
    })

    it('reports highlighted value and index on pointerMove hover', () => {
      const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicSelect rootProps={{ defaultOpen: true, onItemHighlighted }} />)
      onItemHighlighted.mockClear()

      fireEvent.pointerMove(screen.getByRole('option', { name: 'Cherry' }))
      expect(onItemHighlighted).toHaveBeenCalledWith(
        'cherry',
        expect.objectContaining({ index: 2, reason: 'pointer' }),
      )
    })

    it('reports undefined and index -1 on pointerLeave', () => {
      const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicSelect rootProps={{ defaultOpen: true, onItemHighlighted }} />)
      const cherry = screen.getByRole('option', { name: 'Cherry' })
      fireEvent.pointerMove(cherry)
      onItemHighlighted.mockClear()

      fireEvent.pointerLeave(cherry)
      expect(onItemHighlighted).toHaveBeenCalledWith(
        undefined,
        expect.objectContaining({ index: -1, reason: 'pointer' }),
      )
    })

    it('reports undefined and index -1 when popup closes', () => {
      const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicSelect rootProps={{ defaultOpen: true, onItemHighlighted }} />)
      onItemHighlighted.mockClear()

      fireEvent.keyDown(document, { key: 'Escape' })
      flush()
      expect(onItemHighlighted).toHaveBeenCalledWith(
        undefined,
        expect.objectContaining({ index: -1, reason: 'none' }),
      )
    })

    it('reports disabled items and the actual DOM index of the highlighted item', () => {
      const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <BasicSelect
          items={[
            { label: 'Apple', value: 'apple' },
            { label: 'Banana', value: 'banana', disabled: true },
            { label: 'Cherry', value: 'cherry' },
          ]}
          rootProps={{ defaultOpen: true, onItemHighlighted }}
        />
      ))
      onItemHighlighted.mockClear()

      const listbox = screen.getByRole('listbox')
      fireEvent.keyDown(listbox, { key: 'ArrowDown' })
      expect(onItemHighlighted).toHaveBeenLastCalledWith(
        'banana',
        expect.objectContaining({ index: 1, reason: 'keyboard' }),
      )

      fireEvent.keyDown(listbox, { key: 'ArrowDown' })
      expect(onItemHighlighted).toHaveBeenLastCalledWith(
        'cherry',
        expect.objectContaining({ index: 2, reason: 'keyboard' }),
      )
      // Focusing the newly highlighted item must not report it a second time.
      expect(onItemHighlighted).toHaveBeenCalledTimes(2)
    })

    it('does not fire duplicate callbacks when the same item remains highlighted', () => {
      const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()
      render(() => <BasicSelect rootProps={{ defaultOpen: true, onItemHighlighted }} />)
      const apple = screen.getByRole('option', { name: 'Apple' })
      onItemHighlighted.mockClear()

      fireEvent.pointerMove(apple)
      fireEvent.focus(apple)
      expect(onItemHighlighted).not.toHaveBeenCalled()
    })
  })

  describe('prop: items', () => {
    it('resolves label before popup mounts using array items', () => {
      render(() => <BasicSelect rootProps={{ defaultValue: 'banana', items: FRUITS }} />)
      expect(screen.getByRole('combobox').textContent).toContain('Banana')
    })

    it('resolves label before popup mounts using record items', () => {
      render(() => (
        <BasicSelect
          rootProps={{
            defaultValue: 'banana',
            items: { apple: 'Apple', banana: 'Yellow Banana' },
          }}
        />
      ))
      expect(screen.getByRole('combobox').textContent).toContain('Yellow Banana')
    })

    it('resolves JSX labels from items', () => {
      render(() => (
        <BasicSelect
          rootProps={{
            defaultValue: 'apple',
            items: { apple: <em data-testid="jsx-apple">Crispy Apple</em> },
          }}
        />
      ))
      expect(screen.getByTestId('jsx-apple').textContent).toBe('Crispy Apple')
    })

    it('resolves null label from items', () => {
      render(() => (
        <BasicSelect
          rootProps={{
            defaultValue: null,
            items: { null: 'No Fruit' },
          }}
        />
      ))
      expect(screen.getByRole('combobox').textContent).toContain('No Fruit')
    })

    it('updates displayed label when items updates reactively', () => {
      const [items, setItems] = createSignal<Record<string, string>>({ apple: 'Red Apple' })
      render(() => (
        <Select.Root defaultValue="apple" items={items()}>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByRole('combobox').textContent).toBe('Red Apple')
      setItems({ apple: 'Green Apple' })
      flush()
      expect(screen.getByRole('combobox').textContent).toBe('Green Apple')
    })

    it('falls back to registered item text when items prop is omitted', () => {
      render(() => (
        <BasicSelect rootProps={{ defaultValue: 'cherry', defaultOpen: true, items: undefined }} />
      ))
      expect(screen.getByRole('combobox', { hidden: true }).textContent).toContain('Cherry')
    })
  })

  describe('prop: name, required, autoComplete, form, and inputRef', () => {
    it('renders unnamed validation hidden input when name is omitted', () => {
      render(() => <BasicSelect rootProps={{ defaultValue: 'apple' }} />)
      const hidden = document.querySelector('input[aria-hidden="true"]') as HTMLInputElement
      expect(hidden).not.toBeNull()
      expect(hidden.getAttribute('name')).toBeNull()
      expect(hidden.tabIndex).toBe(-1)
      expect(hidden.value).toBe('apple')
    })

    it('renders hidden input with name and current value when name is provided', () => {
      render(() => <BasicSelect rootProps={{ name: 'fruit', defaultValue: 'banana' }} />)
      const hidden = document.querySelector('input[name="fruit"]') as HTMLInputElement
      expect(hidden).toBeTruthy()
      expect(hidden.value).toBe('banana')
    })

    it('forwards autoComplete, form, and inputRef to the hidden input', () => {
      let hiddenEl: HTMLInputElement | undefined
      render(() => (
        <Select.Root
          name="country"
          defaultValue="us"
          autoComplete="country"
          form="checkout-form"
          inputRef={(el) => {
            hiddenEl = el
          }}
        >
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ))
      expect(hiddenEl).toBeInstanceOf(HTMLInputElement)
      expect(hiddenEl?.getAttribute('autocomplete')).toBe('country')
      expect(hiddenEl?.getAttribute('form')).toBe('checkout-form')
      expect(hiddenEl?.value).toBe('us')
    })

    it('sets hidden input required when required is true and no value is selected', () => {
      render(() => <BasicSelect rootProps={{ name: 'fruit', required: true }} />)
      const hidden = document.querySelector('input[name="fruit"]') as HTMLInputElement
      expect(hidden.required).toBe(true)
    })

    it('clears hidden input required once a value is selected', () => {
      render(() => <BasicSelect rootProps={{ name: 'fruit', required: true, defaultOpen: true }} />)
      const hidden = document.querySelector('input[name="fruit"]') as HTMLInputElement
      expect(hidden.required).toBe(true)

      userClick(screen.getByRole('option', { name: 'Apple' }))
      expect(hidden.required).toBe(false)
    })

    it('updates hidden input value when selection changes in single mode', () => {
      render(() => <BasicSelect rootProps={{ name: 'fruit', defaultOpen: true }} />)
      const hidden = document.querySelector('input[name="fruit"]') as HTMLInputElement
      expect(hidden.value).toBe('')

      userClick(screen.getByRole('option', { name: 'Cherry' }))
      expect(hidden.value).toBe('cherry')
    })

    it('renders separate hidden inputs for each selected value in multiple mode', () => {
      render(() => (
        <BasicSelect rootProps={{ name: 'fruits', multiple: true, defaultOpen: true }} />
      ))

      userClick(screen.getByRole('option', { name: 'Apple' }))
      userClick(screen.getByRole('option', { name: 'Banana' }))
      const values = Array.from(document.querySelectorAll('input[name="fruits"]')).map(
        (el) => (el as HTMLInputElement).value,
      )
      expect(values).toEqual(['apple', 'banana'])
    })

    it('resets uncontrolled single select to defaultValue on native form.reset()', () => {
      render(() => (
        <form data-testid="form">
          <BasicSelect
            rootProps={{ name: 'fruit', defaultValue: 'apple', defaultOpen: true, items: FRUITS }}
          />
        </form>
      ))
      userClick(screen.getByRole('option', { name: 'Cherry' }))
      expect(screen.getByRole('combobox').textContent).toContain('Cherry')

      ;(screen.getByTestId('form') as HTMLFormElement).reset()
      flush()
      expect(screen.getByRole('combobox').textContent).toContain('Apple')
    })

    it('resets uncontrolled multiple select to defaultValue on native form.reset()', () => {
      render(() => (
        <form data-testid="form">
          <BasicSelect
            rootProps={{
              name: 'fruits',
              multiple: true,
              defaultValue: ['apple'],
              defaultOpen: true,
              items: FRUITS,
            }}
          />
        </form>
      ))
      userClick(screen.getByRole('option', { name: 'Cherry' }))
      expect(
        Array.from(document.querySelectorAll('input[name="fruits"]')).map(
          (el) => (el as HTMLInputElement).value,
        ),
      ).toEqual(['apple', 'cherry'])

      ;(screen.getByTestId('form') as HTMLFormElement).reset()
      flush()
      expect(
        Array.from(document.querySelectorAll('input[name="fruits"]')).map(
          (el) => (el as HTMLInputElement).value,
        ),
      ).toEqual(['apple'])
    })
  })

  describe('field and form integration', () => {
    it('inherits name and disabled from Field.Root', () => {
      render(() => (
        <Field.Root name="field-fruit" disabled>
          <BasicSelect rootProps={{ defaultValue: 'apple' }} />
        </Field.Root>
      ))

      const trigger = screen.getByRole('combobox')
      expect(trigger.hasAttribute('disabled')).toBe(true)
      const hidden = document.querySelector('input[name="field-fruit"]') as HTMLInputElement
      expect(hidden).toBeTruthy()
      expect(hidden.disabled).toBe(true)
    })

    it('sets data-filled on Field.Root when a value is selected', () => {
      render(() => (
        <Field.Root name="fruit" data-testid="field">
          <BasicSelect rootProps={{ defaultOpen: true }} />
        </Field.Root>
      ))

      const field = screen.getByTestId('field')
      expect(field.hasAttribute('data-filled')).toBe(false)

      userClick(screen.getByRole('option', { name: 'Apple' }))
      flush()
      expect(field.hasAttribute('data-filled')).toBe(true)
    })

    it('sets data-dirty on Field.Root when value changes from initial value', () => {
      render(() => (
        <Field.Root name="fruit" data-testid="field">
          <BasicSelect rootProps={{ defaultValue: 'apple', defaultOpen: true }} />
        </Field.Root>
      ))

      const field = screen.getByTestId('field')
      expect(field.hasAttribute('data-dirty')).toBe(false)

      userClick(screen.getByRole('option', { name: 'Banana' }))
      flush()
      expect(field.hasAttribute('data-dirty')).toBe(true)
    })

    it('resets data-dirty on Field.Root after native form.reset()', () => {
      render(() => (
        <form data-testid="form">
          <Field.Root name="fruit" data-testid="field">
            <BasicSelect rootProps={{ defaultValue: 'apple', defaultOpen: true }} />
          </Field.Root>
        </form>
      ))

      const field = screen.getByTestId('field')
      userClick(screen.getByRole('option', { name: 'Banana' }))
      flush()
      expect(field.hasAttribute('data-dirty')).toBe(true)

      ;(screen.getByTestId('form') as HTMLFormElement).reset()
      flush()
      expect(field.hasAttribute('data-dirty')).toBe(false)
    })

    it('clears server errors in Form when select value changes', () => {
      const [errors, setErrors] = createSignal<Record<string, string>>({ fruit: 'Invalid fruit' })

      render(() => (
        <Form errors={errors()} onClearErrors={setErrors}>
          <Field.Root name="fruit">
            <BasicSelect rootProps={{ defaultOpen: true }} />
            <Field.Error data-testid="error" />
          </Field.Root>
        </Form>
      ))

      expect(screen.getByTestId('error').textContent).toBe('Invalid fruit')

      userClick(screen.getByRole('option', { name: 'Apple' }))
      flush()
      expect(screen.queryByTestId('error')).toBeNull()
    })

    it('submits single value via Form onFormSubmit', () => {
      const onFormSubmit = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="fruit">
            <BasicSelect rootProps={{ defaultValue: 'banana' }} />
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
      expect(onFormSubmit).toHaveBeenCalledTimes(1)
      expect(onFormSubmit.mock.calls[0]?.[0]).toEqual({ fruit: 'banana' })
    })

    it('submits multiple values via Form onFormSubmit', () => {
      const onFormSubmit = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="fruits">
            <BasicSelect rootProps={{ multiple: true, defaultValue: ['apple', 'cherry'] }} />
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
      expect(onFormSubmit).toHaveBeenCalledTimes(1)
      expect(onFormSubmit.mock.calls[0]?.[0]).toEqual({ fruits: ['apple', 'cherry'] })
    })

    it('focuses trigger when clicking Select.Label', () => {
      render(() => <BasicSelect />)
      fireEvent.click(screen.getByText('Fruit'))
      expect(document.activeElement).toBe(screen.getByRole('combobox'))
    })
  })

  describe('keyboard navigation, typeahead, and accessibility', () => {
    it('opens listbox, navigates by keyboard through disabled items, and selects value', () => {
      const reasons: Array<string> = []

      render(() => (
        <Select.Root
          name="font"
          items={[
            { label: 'Sans-serif', value: 'sans' },
            { label: 'Serif', value: 'serif' },
            { label: 'Monospace', value: 'mono' },
          ]}
          onValueChange={(_value, details) => {
            reasons.push(details.reason)
          }}
        >
          <Select.Label>Font</Select.Label>
          <Select.Trigger>
            <Select.Value placeholder="Choose font" />
            <Select.Icon />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.List>
                  <Select.Item value="sans">
                    <Select.ItemIndicator />
                    <Select.ItemText>Sans-serif</Select.ItemText>
                  </Select.Item>
                  <Select.Item value="serif" disabled>
                    <Select.ItemIndicator />
                    <Select.ItemText>Serif</Select.ItemText>
                  </Select.Item>
                  <Select.Item value="mono">
                    <Select.ItemIndicator />
                    <Select.ItemText>Monospace</Select.ItemText>
                  </Select.Item>
                </Select.List>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const trigger = screen.getByRole('combobox')
      expect(trigger.getAttribute('aria-expanded')).toBe('false')
      expect(trigger.hasAttribute('data-placeholder')).toBe(true)
      expect(trigger.textContent).toContain('Choose font')

      fireEvent.click(trigger)
      expect(trigger.getAttribute('aria-expanded')).toBe('true')
      const listbox = screen.getByRole('listbox')
      const options = screen.getAllByRole('option')
      expect(options).toHaveLength(3)
      expect(options[0]!.hasAttribute('data-highlighted')).toBe(true)

      // The disabled option is reachable but cannot be selected.
      fireEvent.keyDown(listbox, { key: 'ArrowDown' })
      expect(options[1]!.hasAttribute('data-highlighted')).toBe(true)
      fireEvent.keyDown(listbox, { key: 'Enter' })
      expect(screen.getByRole('listbox')).toBe(listbox)
      expect(reasons).toEqual([])

      fireEvent.keyDown(listbox, { key: 'ArrowDown' })
      expect(options[2]!.hasAttribute('data-highlighted')).toBe(true)

      fireEvent.keyDown(listbox, { key: 'Enter' })
      expect(screen.queryByRole('listbox')).toBeNull()
      expect(trigger.textContent).toContain('Monospace')
      expect(reasons).toEqual([REASONS.itemPress])

      const hidden = document.querySelector('input[name="font"]') as HTMLInputElement | null
      expect(hidden?.value).toBe('mono')
    })

    it('navigates items in DOM order when items are dynamically reordered', () => {
      const [order, setOrder] = createSignal(['a', 'b', 'c'])
      render(() => (
        <Select.Root defaultOpen>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <For each={order()}>{(item) => <Select.Item value={item}>{item}</Select.Item>}</For>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      setOrder(['c', 'b', 'a'])
      flush()

      const listbox = screen.getByRole('listbox')
      fireEvent.keyDown(listbox, { key: 'Home' })
      expect(screen.getByRole('option', { name: 'c' }).hasAttribute('data-highlighted')).toBe(true)

      fireEvent.keyDown(listbox, { key: 'End' })
      expect(screen.getByRole('option', { name: 'a' }).hasAttribute('data-highlighted')).toBe(true)
    })

    it('handles dynamic item addition and removal while open', () => {
      const [list, setList] = createSignal(['a', 'b'])
      render(() => (
        <Select.Root defaultOpen>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <For each={list()}>{(item) => <Select.Item value={item}>{item}</Select.Item>}</For>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      expect(screen.getAllByRole('option')).toHaveLength(2)
      setList(['a', 'b', 'c'])
      flush()
      expect(screen.getAllByRole('option')).toHaveLength(3)

      setList(['a'])
      flush()
      expect(screen.getAllByRole('option')).toHaveLength(1)
    })

    it('supports Select.Portal keepMounted keeping popup in DOM when closed', () => {
      render(() => <BasicSelect keepMounted rootProps={{ defaultOpen: false }} />)
      expect(screen.getByTestId('popup')).toBeTruthy()
    })

    it('renders Select.Icon with data-popup-open reflecting open state', () => {
      render(() => (
        <Select.Root>
          <Select.Trigger>
            <Select.Value placeholder="Pick" />
            <Select.Icon data-testid="icon" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">Alpha</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const icon = screen.getByTestId('icon')
      expect(icon.hasAttribute('data-popup-open')).toBe(false)

      fireEvent.click(screen.getByRole('combobox'))
      expect(icon.hasAttribute('data-popup-open')).toBe(true)
    })

    it('renders Select.Arrow inside Select.Positioner', () => {
      render(() => (
        <Select.Root defaultOpen>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner alignItemWithTrigger={false}>
              <Select.Popup>
                <Select.Arrow data-testid="arrow" />
                <Select.Item value="a">Alpha</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      expect(screen.getByTestId('arrow')).toBeTruthy()
    })

    it('renders Select.Separator with role="separator"', () => {
      render(() => (
        <Select.Root defaultOpen>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">Alpha</Select.Item>
                <Select.Separator />
                <Select.Item value="b">Beta</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      expect(screen.getByRole('separator')).toBeTruthy()
    })

    it('handles empty select with no items without errors on keyboard navigation', () => {
      render(() => <BasicSelect items={[]} rootProps={{ defaultOpen: true }} />)
      const listbox = screen.getByRole('listbox')

      expect(() => {
        fireEvent.keyDown(listbox, { key: 'ArrowDown' })
        fireEvent.keyDown(listbox, { key: 'ArrowUp' })
        fireEvent.keyDown(listbox, { key: 'Home' })
        fireEvent.keyDown(listbox, { key: 'End' })
        fireEvent.keyDown(listbox, { key: 'Enter' })
        fireEvent.keyDown(document, { key: 'Escape' })
      }).not.toThrow()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('handles all-disabled items without errors on keyboard navigation', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <BasicSelect
          items={[
            { label: 'Apple', value: 'apple', disabled: true },
            { label: 'Banana', value: 'banana', disabled: true },
          ]}
          rootProps={{ defaultOpen: true, onValueChange }}
        />
      ))
      const listbox = screen.getByRole('listbox')

      fireEvent.keyDown(listbox, { key: 'ArrowDown' })
      fireEvent.keyDown(listbox, { key: 'ArrowUp' })
      fireEvent.keyDown(listbox, { key: 'Home' })
      fireEvent.keyDown(listbox, { key: 'End' })
      fireEvent.keyDown(listbox, { key: 'Enter' })
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })
})

describe('select selection projection regressions & lifecycle', () => {
  it('preserves Object.is semantics for -0/0, NaN, symbols, bigints, objects, functions, and duplicate values', () => {
    const symA = Symbol('opt-a')
    const symB = Symbol('opt-a')
    const objA = { id: 1 }
    const objB = { id: 1 }
    const fnA = () => 'a'
    const fnB = () => 'a'
    const [val, setVal] = createSignal<any>(-0)

    render(() => (
      <Select.Root open value={val()}>
        <Select.Positioner>
          <Select.Popup>
            <Select.Item value={-0}>Neg Zero</Select.Item>
            <Select.Item value={0}>Pos Zero</Select.Item>
            <Select.Item value={Number.NaN}>NaN Item</Select.Item>
            <Select.Item value={symA}>Sym A</Select.Item>
            <Select.Item value={symB}>Sym B</Select.Item>
            <Select.Item value={7n}>BigInt 7</Select.Item>
            <Select.Item value={objA}>Obj A</Select.Item>
            <Select.Item value={objB}>Obj B</Select.Item>
            <Select.Item value={fnA}>Fn A</Select.Item>
            <Select.Item value={fnB}>Fn B</Select.Item>
            <Select.Item value="dup">Dup 1</Select.Item>
            <Select.Item value="dup">Dup 2</Select.Item>
          </Select.Popup>
        </Select.Positioner>
      </Select.Root>
    ))

    flush()
    expect(screen.getByRole('option', { name: 'Neg Zero' }).getAttribute('aria-selected')).toBe(
      'true',
    )
    expect(screen.getByRole('option', { name: 'Pos Zero' }).getAttribute('aria-selected')).toBe(
      'false',
    )

    setVal(Number.NaN)
    flush()
    expect(screen.getByRole('option', { name: 'NaN Item' }).getAttribute('aria-selected')).toBe(
      'true',
    )

    setVal(symA)
    flush()
    expect(screen.getByRole('option', { name: 'Sym A' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('option', { name: 'Sym B' }).getAttribute('aria-selected')).toBe(
      'false',
    )

    setVal(7n)
    flush()
    expect(screen.getByRole('option', { name: 'BigInt 7' }).getAttribute('aria-selected')).toBe(
      'true',
    )

    setVal(objA)
    flush()
    expect(screen.getByRole('option', { name: 'Obj A' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('option', { name: 'Obj B' }).getAttribute('aria-selected')).toBe(
      'false',
    )

    setVal(() => fnA)
    flush()
    expect(screen.getByRole('option', { name: 'Fn A' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('option', { name: 'Fn B' }).getAttribute('aria-selected')).toBe('false')

    setVal('dup')
    flush()
    expect(screen.getByRole('option', { name: 'Dup 1' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('option', { name: 'Dup 2' }).getAttribute('aria-selected')).toBe('true')
  })

  it('preserves sparse-array semantics, legitimate undefined values, and multiple selection replacement', () => {
    const sparse: Array<unknown> = []
    sparse[1] = 'b'
    const [val, setVal] = createSignal<Array<unknown>>(sparse)

    render(() => (
      <Select.Root open multiple value={val()}>
        <Select.Positioner>
          <Select.Popup>
            <Select.Item value={undefined}>Undefined Item</Select.Item>
            <Select.Item value="a">Option A</Select.Item>
            <Select.Item value="b">Option B</Select.Item>
            <Select.Item value="c">Option C</Select.Item>
          </Select.Popup>
        </Select.Positioner>
      </Select.Root>
    ))

    flush()
    expect(
      screen.getByRole('option', { name: 'Undefined Item' }).getAttribute('aria-selected'),
    ).toBe('false')
    expect(screen.getByRole('option', { name: 'Option B' }).getAttribute('aria-selected')).toBe(
      'true',
    )

    // Explicit undefined element in array must still match an item whose value is undefined
    setVal([undefined, 'a'])
    flush()
    expect(
      screen.getByRole('option', { name: 'Undefined Item' }).getAttribute('aria-selected'),
    ).toBe('true')
    expect(screen.getByRole('option', { name: 'Option A' }).getAttribute('aria-selected')).toBe(
      'true',
    )
    expect(screen.getByRole('option', { name: 'Option B' }).getAttribute('aria-selected')).toBe(
      'false',
    )

    setVal(['a', 'c'])
    flush()
    expect(
      screen.getByRole('option', { name: 'Undefined Item' }).getAttribute('aria-selected'),
    ).toBe('false')
    expect(screen.getByRole('option', { name: 'Option A' }).getAttribute('aria-selected')).toBe(
      'true',
    )
    expect(screen.getByRole('option', { name: 'Option C' }).getAttribute('aria-selected')).toBe(
      'true',
    )

    setVal([])
    flush()
    expect(screen.getByRole('option', { name: 'Option A' }).getAttribute('aria-selected')).toBe(
      'false',
    )
    expect(screen.getByRole('option', { name: 'Option C' }).getAttribute('aria-selected')).toBe(
      'false',
    )
  })

  it('handles same-batch root+item updates, comparator switching, dynamic items, and repeated mount/unmount', () => {
    const itemA = { id: 1, label: 'A' }
    const itemAClone = { id: 1, label: 'A-clone' }
    const [val, setVal] = createSignal<any>(itemA)
    const [itemVal, setItemVal] = createSignal<any>(itemAClone)
    const [useCustomEq, setUseCustomEq] = createSignal(false)
    const [showExtra, setShowExtra] = createSignal(false)
    const [open, setOpen] = createSignal(true)

    render(() => (
      <Select.Root
        open={open()}
        value={val()}
        isItemEqualToValue={
          useCustomEq() ? (a: { id?: number }, b: { id?: number }) => a?.id === b?.id : undefined
        }
      >
        <Select.Positioner>
          <Show when={open()}>
            <Select.Popup>
              <Select.Item value={itemVal()}>Dynamic Item</Select.Item>
              <Select.Item value="static">Static Item</Select.Item>
              <Show when={showExtra()}>
                <Select.Item value="extra">Extra Item</Select.Item>
              </Show>
            </Select.Popup>
          </Show>
        </Select.Positioner>
      </Select.Root>
    ))

    flush()
    expect(screen.getByRole('option', { name: 'Dynamic Item' }).getAttribute('aria-selected')).toBe(
      'false',
    )

    setUseCustomEq(true)
    flush()
    expect(screen.getByRole('option', { name: 'Dynamic Item' }).getAttribute('aria-selected')).toBe(
      'true',
    )

    setUseCustomEq(false)
    flush()
    expect(screen.getByRole('option', { name: 'Dynamic Item' }).getAttribute('aria-selected')).toBe(
      'false',
    )

    // Root value and item value change together in the same reactive batch
    setVal('batched')
    setItemVal('batched')
    flush()
    expect(screen.getByRole('option', { name: 'Dynamic Item' }).getAttribute('aria-selected')).toBe(
      'true',
    )

    // Dynamically mount an item while selecting its value in the same batch
    setVal('extra')
    setShowExtra(true)
    flush()
    expect(screen.getByRole('option', { name: 'Extra Item' }).getAttribute('aria-selected')).toBe(
      'true',
    )
    expect(screen.getByRole('option', { name: 'Dynamic Item' }).getAttribute('aria-selected')).toBe(
      'false',
    )

    setShowExtra(false)
    flush()

    for (let i = 0; i < 500; i += 1) {
      setVal(`transient-${i}`)
      flush()
    }
    setVal('static')
    flush()
    expect(screen.getByRole('option', { name: 'Static Item' }).getAttribute('aria-selected')).toBe(
      'true',
    )

    setOpen(false)
    flush()
    setOpen(true)
    flush()
    expect(screen.getByRole('option', { name: 'Static Item' }).getAttribute('aria-selected')).toBe(
      'true',
    )
  })

  it('notifies only affected items during single and multiple selection updates', () => {
    const itemCount = 50
    const switches = 10
    const options = Array.from({ length: itemCount }, (_, i) => `opt-${i}`)

    let singleCallbacks = 0
    const [singleVal, setSingleVal] = createSignal('opt-0')
    const singleRender = render(() => (
      <Select.Root open value={singleVal()}>
        <Select.Positioner>
          <Select.Popup>
            <For each={options}>
              {(opt) => (
                <Select.Item
                  value={opt}
                  class={(state) => {
                    singleCallbacks += 1
                    return state.selected ? 'sel' : ''
                  }}
                >
                  {opt}
                </Select.Item>
              )}
            </For>
          </Select.Popup>
        </Select.Positioner>
      </Select.Root>
    ))
    flush()

    singleCallbacks = 0
    for (let i = 1; i <= switches; i += 1) {
      setSingleVal(`opt-${i}`)
      flush()
    }
    expect(singleCallbacks).toBe(switches * 2)
    singleRender.unmount()

    let multiCallbacks = 0
    const [multiVal, setMultiVal] = createSignal(options.slice(0, 10))
    const multiRender = render(() => (
      <Select.Root open multiple value={multiVal()}>
        <Select.Positioner>
          <Select.Popup>
            <For each={options}>
              {(opt) => (
                <Select.Item
                  value={opt}
                  class={(state) => {
                    multiCallbacks += 1
                    return state.selected ? 'sel' : ''
                  }}
                >
                  {opt}
                </Select.Item>
              )}
            </For>
          </Select.Popup>
        </Select.Positioner>
      </Select.Root>
    ))
    flush()

    multiCallbacks = 0
    for (let i = 0; i < switches; i += 1) {
      const next = options.slice(0, 9)
      next.push(`opt-${10 + i}`)
      setMultiVal(next)
      flush()
    }
    expect(multiCallbacks).toBe(switches * 2)
    multiRender.unmount()
  })
})

describe('audit regression D4: Select.Root preventScroll', () => {
  it('decouples scroll locking from modal/aria-hide for modal+false and nonmodal+true', () => {
    const [open1, setOpen1] = createSignal(true)
    const { unmount: unmount1 } = render(() => (
      <div>
        <div data-testid="outside-sibling">Outside</div>
        <Select.Root open={open1()} onOpenChange={setOpen1} modal preventScroll={false}>
          <Select.Trigger>
            <Select.Value placeholder="Choose" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner alignItemWithTrigger={false}>
              <Select.Popup>
                <Select.Item value="a">A</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      </div>
    ))
    flush()
    expect(document.body.style.overflow).not.toBe('hidden')
    expect(screen.getByTestId('outside-sibling').closest('[aria-hidden="true"]')).toBeTruthy()
    unmount1()
    flush()

    const [open2, setOpen2] = createSignal(true)
    const { unmount: unmount2 } = render(() => (
      <div>
        <div data-testid="outside-sibling-2">Outside</div>
        <Select.Root open={open2()} onOpenChange={setOpen2} modal={false} preventScroll>
          <Select.Trigger>
            <Select.Value placeholder="Choose" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner alignItemWithTrigger={false}>
              <Select.Popup>
                <Select.Item value="a">A</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      </div>
    ))
    flush()
    expect(document.body.style.overflow).toBe('hidden')
    expect(screen.getByTestId('outside-sibling-2').closest('[aria-hidden="true"]')).toBeNull()
    setOpen2(false)
    flush()
    expect(document.body.style.overflow).not.toBe('hidden')
    unmount2()
  })
})

describe('audit D2: isItemEqualToValue nullish safety', () => {
  it('does not throw during render with empty selection and non-nullish custom comparator', () => {
    const items = [
      { value: { id: 'a' }, label: 'Alice' },
      { value: { id: 'b' }, label: 'Bob' },
    ]
    const { getByRole } = render(() => (
      <Select.Root items={items} isItemEqualToValue={(a, b) => a.id === b.id} defaultOpen>
        <Select.Trigger>
          <Select.Value placeholder="Choose" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.List>
                <For each={items}>
                  {(item) => <Select.Item value={item.value}>{item.label}</Select.Item>}
                </For>
              </Select.List>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))
    flush()
    expect(getByRole('combobox', { hidden: true }).textContent).toContain('Choose')

    fireEvent.click(screen.getByText('Alice'))
    flush()
    expect(getByRole('combobox', { hidden: true }).textContent).toContain('Alice')
  })

  it('preserves explicit null item labels with custom comparator', () => {
    const items = [
      { value: null as { id: string } | null, label: 'None' },
      { value: { id: 'a' } as { id: string } | null, label: 'Alice' },
    ]
    const { getByRole } = render(() => (
      <Select.Root items={items} isItemEqualToValue={(a, b) => a!.id === b!.id}>
        <Select.Trigger>
          <Select.Value placeholder="Choose" />
        </Select.Trigger>
      </Select.Root>
    ))
    flush()
    expect(getByRole('combobox', { hidden: true }).textContent).toContain('None')
  })
})

describe('audit regression D9: readonly grouped items in Select', () => {
  it('resolves defaultValue label from readonly grouped items before popup mounts', () => {
    const groups = [
      {
        label: 'North America',
        items: [
          { value: 'ca', label: 'Canada' },
          { value: 'us', label: 'United States' },
        ],
      },
      {
        label: 'Europe',
        items: [{ value: 'de', label: 'Germany' }],
      },
    ] as const

    const { getByRole } = render(() => (
      <Select.Root items={groups} defaultValue="ca">
        <Select.Trigger>
          <Select.Value placeholder="Country" />
        </Select.Trigger>
      </Select.Root>
    ))
    flush()
    expect(getByRole('combobox', { hidden: true }).textContent).toContain('Canada')
  })
})

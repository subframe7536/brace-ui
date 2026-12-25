import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { defaultItemEquality } from '../../internals/item-equality'
import { Combobox } from '../index'

import type { ItemCollection } from './itemCollection'

interface Fruit {
  id: string
  name: string
  category?: string
}

const FRUITS: Array<Fruit> = [
  { id: 'f1', name: 'Apple', category: 'pome' },
  { id: 'f2', name: 'Apricot', category: 'stone' },
  { id: 'f3', name: 'Banana', category: 'tropical' },
  { id: 'f4', name: 'Cherry', category: 'stone' },
]

const GROUPED_FRUITS = [
  {
    value: 'Pome',
    items: [
      { id: 'f1', name: 'Apple' },
      { id: 'f5', name: 'Pear' },
    ],
  },
  {
    value: 'Tropical',
    items: [
      { id: 'f3', name: 'Banana' },
      { id: 'f6', name: 'Mango' },
    ],
  },
]

function asInternal<T, V>(col: unknown): ItemCollection<T, V> {
  return col as ItemCollection<T, V>
}

describe('Combobox.createItems', () => {
  describe('collection', () => {
    it('rejects an items object that is not a collection', () => {
      expect(() =>
        render(() => (
          <Combobox.Root items={{ invalid: true } as any}>
            <Combobox.Input />
          </Combobox.Root>
        )),
      ).toThrow(/not a collection/)
    })

    it('treats undefined data as the absence of items rather than as an empty list', () => {
      const collection = Combobox.createItems<Fruit, string>(undefined, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      expect(asInternal<Fruit, string>(collection).data).toBeUndefined()
      expect(asInternal<Fruit, string>(collection).hasValue('f1', defaultItemEquality)).toBe(false)
      expect(asInternal<Fruit, string>(collection).label('f1', defaultItemEquality)).toBe('f1')
    })

    it('derives primitive number values and resolves labels', () => {
      const nums = [
        { code: 1, title: 'One' },
        { code: 2, title: 'Two' },
      ]
      const col = asInternal<{ code: number; title: string }, number>(
        Combobox.createItems(nums, { getValue: (i) => i.code, getLabel: (i) => i.title }),
      )

      expect(col.value(nums[0]!)).toBe(1)
      expect(col.hasValue(2, defaultItemEquality)).toBe(true)
      expect(col.hasValue(99, defaultItemEquality)).toBe(false)
      expect(col.label(2, defaultItemEquality)).toBe('Two')
      expect(col.label(99, defaultItemEquality)).toBe('99')
    })

    it('derives boolean values and resolves labels', () => {
      const bools = [
        { flag: true, label: 'Yes' },
        { flag: false, label: 'No' },
      ]
      const col = asInternal<{ flag: boolean; label: string }, boolean>(
        Combobox.createItems(bools, { getValue: (i) => i.flag, getLabel: (i) => i.label }),
      )

      expect(col.label(true, defaultItemEquality)).toBe('Yes')
      expect(col.label(false, defaultItemEquality)).toBe('No')
    })

    it('derives bigint values and resolves labels', () => {
      const bigs = [
        { id: 10n, label: 'Ten' },
        { id: 20n, label: 'Twenty' },
      ]
      const col = asInternal<{ id: bigint; label: string }, bigint>(
        Combobox.createItems(bigs, { getValue: (i) => i.id, getLabel: (i) => i.label }),
      )

      expect(col.value(bigs[0]!)).toBe(10n)
      expect(col.label(20n, defaultItemEquality)).toBe('Twenty')
    })

    it('warns in development and keeps first label when duplicate derived values occur', () => {
      const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
      try {
        const dupes = [
          { id: 'dup', name: 'First' },
          { id: 'dup', name: 'Second' },
        ]
        const col = asInternal<Fruit, string>(
          Combobox.createItems(dupes, { getValue: (f) => f.id, getLabel: (f) => f.name }),
        )
        expect(col.label('dup', defaultItemEquality)).toBe('First')
        expect(spy).toHaveBeenCalledWith(
          expect.stringContaining('Two items passed to createItems()'),
        )
      } finally {
        spy.mockRestore()
      }
    })

    it('returns nullish input unchanged from value()', () => {
      const col = asInternal<Fruit, string>(
        Combobox.createItems(FRUITS, { getValue: (f) => f.id, getLabel: (f) => f.name }),
      )
      expect(col.value(null as any)).toBeNull()
      expect(col.value(undefined as any)).toBeUndefined()
    })

    it('uses fallback formatter when value is missing from collection', () => {
      const col = asInternal<Fruit, string>(
        Combobox.createItems(FRUITS, { getValue: (f) => f.id, getLabel: (f) => f.name }),
      )
      expect(col.label('missing', defaultItemEquality, (v) => `ID:${v}`)).toBe('ID:missing')
    })

    it('supports custom equality comparer in hasValue and label', () => {
      const col = asInternal<Fruit, string>(
        Combobox.createItems(FRUITS, { getValue: (f) => f.id, getLabel: (f) => f.name }),
      )
      const ciEqual = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()
      expect(col.hasValue('F2', ciEqual)).toBe(true)
      expect(col.label('F2', ciEqual)).toBe('Apricot')
    })
  })

  describe('lazy normalization', () => {
    it('does not call accessors when creating a flat collection', () => {
      const getValue = vi.fn<(f: Fruit) => string>((f) => f.id)
      const getLabel = vi.fn<(f: Fruit) => string>((f) => f.name)

      Combobox.createItems(FRUITS, { getValue, getLabel })

      expect(getValue).not.toHaveBeenCalled()
      expect(getLabel).not.toHaveBeenCalled()
    })

    it('does not call accessors when creating a grouped collection', () => {
      const getValue = vi.fn<(f: Fruit) => string>((f) => f.id)
      const getLabel = vi.fn<(f: Fruit) => string>((f) => f.name)

      Combobox.createItems(GROUPED_FRUITS, { getValue, getLabel })

      expect(getValue).not.toHaveBeenCalled()
      expect(getLabel).not.toHaveBeenCalled()
    })

    it('only projects the leaf items of grouped data on first lookup', () => {
      const seen: Array<unknown> = []
      const col = asInternal<Fruit, string>(
        Combobox.createItems(GROUPED_FRUITS, {
          getValue: (f) => {
            seen.push(f)
            return f.id
          },
          getLabel: (f) => f.name,
        }),
      )

      expect(col.label('f3', defaultItemEquality)).toBe('Banana')
      expect(seen).toHaveLength(4)
      expect(seen.every((x) => typeof (x as Fruit).id === 'string')).toBe(true)
    })

    it('resolves labels only for the values that need them', () => {
      const getLabel = vi.fn<(f: Fruit) => string>((f) => f.name)
      const col = asInternal<Fruit, string>(
        Combobox.createItems(FRUITS, { getValue: (f) => f.id, getLabel }),
      )

      expect(col.label('f1', defaultItemEquality)).toBe('Apple')
      expect(getLabel).toHaveBeenCalledTimes(1)
      expect(getLabel).toHaveBeenCalledWith(FRUITS[0])
    })

    it('caches derived map across repeated lookups', () => {
      const getValue = vi.fn<(f: Fruit) => string>((f) => f.id)
      const col = asInternal<Fruit, string>(
        Combobox.createItems(FRUITS, { getValue, getLabel: (f) => f.name }),
      )

      col.label('f1', defaultItemEquality)
      col.label('f2', defaultItemEquality)
      col.hasValue('f3', defaultItemEquality)

      expect(getValue).toHaveBeenCalledTimes(FRUITS.length)
    })
  })

  describe('integration', () => {
    it('uses derived value for selection and resolves label while closed', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      const collection = Combobox.createItems(FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root items={collection} onValueChange={onValueChange}>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: Fruit) => <Combobox.Item value={item}>{item.name}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      const input = screen.getByRole<HTMLInputElement>('combobox')
      fireEvent.click(input)
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Banana' }))
      flush()

      expect(onValueChange).toHaveBeenCalledWith('f3', expect.any(Object))
      expect(input.value).toBe('Banana')
    })

    it('supports rich API-loaded items with primitive ID values end to end', () => {
      const [items, setItems] = createSignal<Array<Fruit>>([])
      const [value, setValue] = createSignal<string | null>(null)

      render(() => (
        <Combobox.Root
          items={Combobox.createItems(items(), { getValue: (f) => f.id, getLabel: (f) => f.name })}
          value={value()}
          onValueChange={setValue}
          defaultOpen
        >
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.Empty>Loading...</Combobox.Empty>
                <Combobox.List>
                  {(item: Fruit) => <Combobox.Item value={item}>{item.name}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      expect(screen.getByRole('status').textContent?.replace('\u2060', '')).toBe('Loading...')

      setItems(FRUITS)
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Cherry' }))
      flush()

      expect(value()).toBe('f4')
      expect(screen.getByRole<HTMLInputElement>('combobox').value).toBe('Cherry')
    })

    it('falls back to raw selected ID when API results are cleared', () => {
      const [items, setItems] = createSignal<Array<Fruit>>(FRUITS)

      render(() => (
        <Combobox.Root
          items={Combobox.createItems(items(), { getValue: (f) => f.id, getLabel: (f) => f.name })}
          defaultValue="f3"
        >
          <div data-testid="val">
            <Combobox.Value />
          </div>
        </Combobox.Root>
      ))
      flush()
      expect(screen.getByTestId('val').textContent).toBe('Banana')

      setItems([])
      flush()
      expect(screen.getByTestId('val').textContent).toBe('f3')
    })

    it('keeps nullish entries out of accessors and out of filtered results', () => {
      const getValue = vi.fn<(f: Fruit) => string>((f) => f.id)
      const getLabel = vi.fn<(f: Fruit) => string>((f) => f.name)
      const noisy = [null, FRUITS[0], undefined, FRUITS[2]] as unknown as Array<Fruit>

      const col = asInternal<Fruit, string>(Combobox.createItems(noisy, { getValue, getLabel }))

      expect(col.hasValue('f1', defaultItemEquality)).toBe(true)
      expect(col.label('f3', defaultItemEquality)).toBe('Banana')
      expect(getValue).toHaveBeenCalledTimes(2)
    })

    it('treats a non-array items field as item data rather than as a group', () => {
      const records = [
        { id: 'r1', name: 'Order 1', items: '3 boxes' },
        { id: 'r2', name: 'Order 2', items: '5 boxes' },
      ]
      const collection = Combobox.createItems(records, {
        getValue: (r) => r.id,
        getLabel: (r) => r.name,
      })

      render(() => (
        <Combobox.Root items={collection} defaultValue="r2">
          <div data-testid="val">
            <Combobox.Value />
          </div>
        </Combobox.Root>
      ))
      flush()
      expect(screen.getByTestId('val').textContent).toBe('Order 2')
    })

    it('resolves the label of an initially selected defaultValue', () => {
      const collection = Combobox.createItems(FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root items={collection} defaultValue="f2">
          <Combobox.Input />
        </Combobox.Root>
      ))
      flush()
      expect(screen.getByRole<HTMLInputElement>('combobox').value).toBe('Apricot')
    })

    it('renders an empty list while data is undefined and fills in once it loads', () => {
      const [data, setData] = createSignal<Array<Fruit> | undefined>(undefined)

      render(() => (
        <Combobox.Root
          items={Combobox.createItems(data(), { getValue: (f) => f.id, getLabel: (f) => f.name })}
          defaultOpen
        >
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: Fruit) => <Combobox.Item value={item}>{item.name}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()
      expect(screen.queryAllByRole('option')).toHaveLength(0)

      setData(FRUITS)
      flush()
      expect(screen.getAllByRole('option')).toHaveLength(4)
    })

    it('resolves and degrades the selected label as data loads and shrinks', () => {
      const [data, setData] = createSignal<Array<Fruit>>([])

      render(() => (
        <Combobox.Root
          items={Combobox.createItems(data(), { getValue: (f) => f.id, getLabel: (f) => f.name })}
          defaultValue="f4"
        >
          <div data-testid="val">
            <Combobox.Value />
          </div>
        </Combobox.Root>
      ))
      flush()
      expect(screen.getByTestId('val').textContent).toBe('f4')

      setData(FRUITS)
      flush()
      expect(screen.getByTestId('val').textContent).toBe('Cherry')

      setData([FRUITS[0]!])
      flush()
      expect(screen.getByTestId('val').textContent).toBe('f4')
    })

    it('marks initially selected derived value as aria-selected when opened', () => {
      const collection = Combobox.createItems(FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root items={collection} defaultValue="f3" defaultOpen>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: Fruit) => <Combobox.Item value={item}>{item.name}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      expect(screen.getByRole('option', { name: 'Banana' }).getAttribute('aria-selected')).toBe(
        'true',
      )
      expect(screen.getByRole('option', { name: 'Apple' }).getAttribute('aria-selected')).toBe(
        'false',
      )
    })

    it('renders initially selected derived value in inline mode', () => {
      const collection = Combobox.createItems(FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root items={collection} defaultValue="f2" inline open>
          <Combobox.Input />
          <Combobox.List>
            {(item: Fruit) => <Combobox.Item value={item}>{item.name}</Combobox.Item>}
          </Combobox.List>
        </Combobox.Root>
      ))
      flush()

      expect(screen.getByRole('option', { name: 'Apricot' }).getAttribute('aria-selected')).toBe(
        'true',
      )
    })

    it('renders the selected label via Combobox.Value', () => {
      const collection = Combobox.createItems(FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root items={collection} defaultValue="f1">
          <div data-testid="val">
            <Combobox.Value />
          </div>
        </Combobox.Root>
      ))
      flush()
      expect(screen.getByTestId('val').textContent).toBe('Apple')
    })

    it('filters items by their derived labels', () => {
      const collection = Combobox.createItems(FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root items={collection} defaultOpen>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: Fruit) => <Combobox.Item value={item}>{item.name}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'ap' } })
      flush()

      expect(screen.getByRole('option', { name: 'Apple' })).toBeTruthy()
      expect(screen.getByRole('option', { name: 'Apricot' })).toBeTruthy()
      expect(screen.queryByRole('option', { name: 'Banana' })).toBeNull()
    })

    it('keeps filtering on collection label even when itemToStringLabel fallback is provided', () => {
      const collection = Combobox.createItems(FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root items={collection} itemToStringLabel={(v) => `Fallback:${v}`} defaultOpen>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: Fruit) => <Combobox.Item value={item}>{item.name}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'Cher' } })
      flush()
      expect(screen.getByRole('option', { name: 'Cherry' })).toBeTruthy()
      expect(screen.queryByRole('option', { name: 'Apple' })).toBeNull()
    })

    it('falls back to itemToStringLabel only for values the collection cannot resolve', () => {
      const collection = Combobox.createItems(FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })
      const [val, setVal] = createSignal<string | null>('f1')

      render(() => (
        <Combobox.Root items={collection} value={val()} itemToStringLabel={(v) => `Unknown(${v})`}>
          <div data-testid="val">
            <Combobox.Value />
          </div>
        </Combobox.Root>
      ))
      flush()
      expect(screen.getByTestId('val').textContent).toBe('Apple')

      setVal('f999')
      flush()
      expect(screen.getByTestId('val').textContent).toBe('Unknown(f999)')
    })

    it('uses the root locale for diacritic-insensitive filtering', () => {
      const pastries = [
        { id: 'p1', name: 'Éclair' },
        { id: 'p2', name: 'Croissant' },
      ]
      const collection = Combobox.createItems(pastries, {
        getValue: (p) => p.id,
        getLabel: (p) => p.name,
      })

      render(() => (
        <Combobox.Root items={collection} locale="en" defaultOpen>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: (typeof pastries)[number]) => (
                    <Combobox.Item value={item}>{item.name}</Combobox.Item>
                  )}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'eclair' } })
      flush()
      expect(screen.getByRole('option', { name: 'Éclair' })).toBeTruthy()
      expect(screen.queryByRole('option', { name: 'Croissant' })).toBeNull()
    })

    it('resolves a value that only a custom isItemEqualToValue comparer matches', () => {
      const collection = Combobox.createItems(FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root
          items={collection}
          defaultValue="F3"
          isItemEqualToValue={(a, b) => a.toLowerCase() === b.toLowerCase()}
        >
          <div data-testid="val">
            <Combobox.Value />
          </div>
        </Combobox.Root>
      ))
      flush()
      expect(screen.getByTestId('val').textContent).toBe('Banana')
    })

    it('passes source items to a custom root filter', () => {
      const seenItems: Array<Fruit> = []
      const collection = Combobox.createItems(FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root
          items={collection}
          defaultOpen
          filter={(item: Fruit, query: string) => {
            seenItems.push(item)
            return item.category?.includes(query) ?? false
          }}
        >
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: Fruit) => <Combobox.Item value={item}>{item.name}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'stone' } })
      flush()

      expect(screen.getByRole('option', { name: 'Apricot' })).toBeTruthy()
      expect(screen.getByRole('option', { name: 'Cherry' })).toBeTruthy()
      expect(screen.queryByRole('option', { name: 'Apple' })).toBeNull()
      expect(seenItems.length).toBeGreaterThan(0)
    })

    it('lets a custom root filter match source fields that are neither value nor label', () => {
      const collection = Combobox.createItems(FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root
          items={collection}
          defaultOpen
          filter={(item: Fruit, query: string) =>
            !query || (item.category ?? '').toLowerCase().includes(query.toLowerCase())
          }
        >
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: Fruit) => <Combobox.Item value={item}>{item.name}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'tropical' } })
      flush()
      expect(screen.getByRole('option', { name: 'Banana' })).toBeTruthy()
      expect(screen.queryByRole('option', { name: 'Apple' })).toBeNull()
    })

    it('labels a selected value that is not in the collection as itself', () => {
      const collection = Combobox.createItems(FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root items={collection} defaultValue="custom-id">
          <div data-testid="val">
            <Combobox.Value />
          </div>
        </Combobox.Root>
      ))
      flush()
      expect(screen.getByTestId('val').textContent).toBe('custom-id')
    })

    it('does not stringify null when no value is selected', () => {
      const collection = Combobox.createItems(FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root items={collection}>
          <Combobox.Input />
          <div data-testid="val">
            <Combobox.Value />
          </div>
        </Combobox.Root>
      ))
      flush()
      expect(screen.getByRole<HTMLInputElement>('combobox').value).toBe('')
      expect(screen.getByTestId('val').textContent).toBe('')
    })

    it('does not treat source value fields as derived selections when getValue differs', () => {
      const items = [
        { id: 'real-1', value: 'decoy-1', name: 'Item One' },
        { id: 'real-2', value: 'decoy-2', name: 'Item Two' },
      ]
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      const collection = Combobox.createItems(items, {
        getValue: (i) => i.id,
        getLabel: (i) => i.name,
      })

      render(() => (
        <Combobox.Root items={collection} defaultOpen onValueChange={onValueChange}>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: (typeof items)[number]) => (
                    <Combobox.Item value={item}>{item.name}</Combobox.Item>
                  )}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Item Two' }))
      flush()
      expect(onValueChange).toHaveBeenCalledWith('real-2', expect.any(Object))
    })

    it('toggles derived values in multiple mode', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      const collection = Combobox.createItems(FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root multiple items={collection} defaultOpen onValueChange={onValueChange}>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: Fruit) => <Combobox.Item value={item}>{item.name}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Apple' }))
      flush()
      expect(onValueChange).toHaveBeenLastCalledWith(['f1'], expect.any(Object))

      fireEvent.click(screen.getByRole('option', { name: 'Cherry' }))
      flush()
      expect(onValueChange).toHaveBeenLastCalledWith(['f1', 'f4'], expect.any(Object))

      fireEvent.click(screen.getByRole('option', { name: 'Apple' }))
      flush()
      expect(onValueChange).toHaveBeenLastCalledWith(['f4'], expect.any(Object))
    })

    it('serializes derived values in hidden form inputs in multiple mode', () => {
      const collection = Combobox.createItems(FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      const { container } = render(() => (
        <form>
          <Combobox.Root multiple name="fruits" items={collection} defaultValue={['f1', 'f3']}>
            <Combobox.Input />
          </Combobox.Root>
        </form>
      ))
      flush()

      const form = container.querySelector('form') as HTMLFormElement
      expect(new FormData(form).getAll('fruits')).toEqual(['f1', 'f3'])
    })

    it('serializes a derived value in hidden form input in single mode', () => {
      const collection = Combobox.createItems(FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      const { container } = render(() => (
        <form>
          <Combobox.Root name="fruit" items={collection} defaultValue="f2">
            <Combobox.Input />
          </Combobox.Root>
        </form>
      ))
      flush()

      const form = container.querySelector('form') as HTMLFormElement
      expect(new FormData(form).get('fruit')).toBe('f2')
    })

    it('serializes the derived value with custom itemToStringValue', () => {
      const collection = Combobox.createItems(FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      const { container } = render(() => (
        <form>
          <Combobox.Root
            name="fruit"
            items={collection}
            defaultValue="f2"
            itemToStringValue={(v) => `prefix:${v}`}
          >
            <Combobox.Input />
          </Combobox.Root>
        </form>
      ))
      flush()

      const form = container.querySelector('form') as HTMLFormElement
      expect(new FormData(form).get('fruit')).toBe('prefix:f2')
    })

    it('passes the derived value to Combobox.Value render function', () => {
      const collection = Combobox.createItems(FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root items={collection} defaultValue="f3">
          <div data-testid="val">
            <Combobox.Value>{(v: string | null) => `ID=${v}`}</Combobox.Value>
          </div>
        </Combobox.Root>
      ))
      flush()
      expect(screen.getByTestId('val').textContent).toBe('ID=f3')
    })

    it('renders every selected label via Combobox.Value in multiple mode', () => {
      const collection = Combobox.createItems(FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root multiple items={collection} defaultValue={['f1', 'f4']}>
          <div data-testid="val">
            <Combobox.Value />
          </div>
        </Combobox.Root>
      ))
      flush()
      expect(screen.getByTestId('val').textContent).toBe('Apple, Cherry')
    })

    it('labels a selection that arrives together with its externally filtered item', () => {
      const base = Combobox.createItems<Fruit, string>([], {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })
      const [filtered, setFiltered] = createSignal<Array<Fruit>>([])
      const [val, setVal] = createSignal<string | null>(null)

      render(() => (
        <Combobox.Root items={base} filteredItems={filtered()} value={val()} onValueChange={setVal}>
          <div data-testid="val">
            <Combobox.Value />
          </div>
        </Combobox.Root>
      ))
      flush()

      setFiltered([{ id: 'ext-1', name: 'Dragonfruit' }])
      setVal('ext-1')
      flush()
      expect(screen.getByTestId('val').textContent).toBe('Dragonfruit')
    })

    it('re-labels an unchanged selection when its item arrives in a later external window', () => {
      const base = Combobox.createItems<Fruit, string>([], {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })
      const [filtered, setFiltered] = createSignal<Array<Fruit>>([])

      render(() => (
        <Combobox.Root items={base} filteredItems={filtered()} defaultValue="ext-2">
          <div data-testid="val">
            <Combobox.Value />
          </div>
        </Combobox.Root>
      ))
      flush()
      expect(screen.getByTestId('val').textContent).toBe('ext-2')

      setFiltered([{ id: 'ext-2', name: 'Elderberry' }])
      flush()
      expect(screen.getByTestId('val').textContent).toBe('Elderberry')
    })

    it('labels a defaultValue whose item only exists in the externally filtered window', () => {
      const base = Combobox.createItems<Fruit, string>([], {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root
          items={base}
          filteredItems={[{ id: 'ext-3', name: 'Fig' }]}
          defaultValue="ext-3"
        >
          <div data-testid="val">
            <Combobox.Value />
          </div>
        </Combobox.Root>
      ))
      flush()
      expect(screen.getByTestId('val').textContent).toBe('Fig')
    })

    it('uses custom comparer to label a value from the externally filtered window', () => {
      const base = Combobox.createItems<Fruit, string>([], {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root
          items={base}
          filteredItems={[{ id: 'ext-4', name: 'Grape' }]}
          defaultValue="EXT-4"
          isItemEqualToValue={(a, b) => a.toLowerCase() === b.toLowerCase()}
        >
          <div data-testid="val">
            <Combobox.Value />
          </div>
        </Combobox.Root>
      ))
      flush()
      expect(screen.getByTestId('val').textContent).toBe('Grape')
    })

    it('projects externally filtered source items into the derived value domain on selection', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      const base = Combobox.createItems<Fruit, string>([], {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root
          items={base}
          filteredItems={[{ id: 'ext-5', name: 'Honeydew' }]}
          defaultOpen
          onValueChange={onValueChange}
        >
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: Fruit) => <Combobox.Item value={item}>{item.name}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Honeydew' }))
      flush()
      expect(onValueChange).toHaveBeenCalledWith('ext-5', expect.any(Object))
    })

    it('degrades the label of an externally filtered item after its window is gone', () => {
      const base = Combobox.createItems<Fruit, string>([], {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })
      const [filtered, setFiltered] = createSignal<Array<Fruit>>([{ id: 'ext-6', name: 'Kiwi' }])

      render(() => (
        <Combobox.Root items={base} filteredItems={filtered()} defaultValue="ext-6">
          <div data-testid="val">
            <Combobox.Value />
          </div>
        </Combobox.Root>
      ))
      flush()
      expect(screen.getByTestId('val').textContent).toBe('Kiwi')

      setFiltered([])
      flush()
      expect(screen.getByTestId('val').textContent).toBe('ext-6')
    })

    it('relabels a borrowed value when a later window carries a fresher item', () => {
      const base = Combobox.createItems<Fruit, string>([], {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })
      const [filtered, setFiltered] = createSignal<Array<Fruit>>([{ id: 'ext-7', name: 'Lemon' }])

      render(() => (
        <Combobox.Root items={base} filteredItems={filtered()} defaultValue="ext-7">
          <div data-testid="val">
            <Combobox.Value />
          </div>
        </Combobox.Root>
      ))
      flush()
      expect(screen.getByTestId('val').textContent).toBe('Lemon')

      setFiltered([{ id: 'ext-7', name: 'Meyer Lemon' }])
      flush()
      expect(screen.getByTestId('val').textContent).toBe('Meyer Lemon')
    })

    it('resolves each root against its own external window when the collection is shared', () => {
      const shared = Combobox.createItems<Fruit, string>([], {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <div>
          <Combobox.Root
            items={shared}
            filteredItems={[{ id: 'shared-1', name: 'Root One' }]}
            defaultValue="shared-1"
          >
            <div data-testid="val-1">
              <Combobox.Value />
            </div>
          </Combobox.Root>
          <Combobox.Root
            items={shared}
            filteredItems={[{ id: 'shared-1', name: 'Root Two' }]}
            defaultValue="shared-1"
          >
            <div data-testid="val-2">
              <Combobox.Value />
            </div>
          </Combobox.Root>
        </div>
      ))
      flush()
      expect(screen.getByTestId('val-1').textContent).toBe('Root One')
      expect(screen.getByTestId('val-2').textContent).toBe('Root Two')
    })

    it('labels multiple selected values from the current external window', () => {
      const base = Combobox.createItems<Fruit, string>([], {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root
          multiple
          items={base}
          filteredItems={[
            { id: 'm1', name: 'Lime' },
            { id: 'm2', name: 'Lychee' },
          ]}
          defaultValue={['m1', 'm2']}
        >
          <div data-testid="val">
            <Combobox.Value />
          </div>
        </Combobox.Root>
      ))
      flush()
      expect(screen.getByTestId('val').textContent).toBe('Lime, Lychee')
    })

    it('selects the derived value with the keyboard', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      const collection = Combobox.createItems(FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root items={collection} defaultOpen onValueChange={onValueChange}>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: Fruit) => <Combobox.Item value={item}>{item.name}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.keyDown(input, { key: 'Enter' })
      flush()

      expect(onValueChange).toHaveBeenCalledWith('f2', expect.any(Object))
    })

    it('uses explicit primitive item values in the derived value domain', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      const collection = Combobox.createItems(FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root items={collection} defaultOpen onValueChange={onValueChange}>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: Fruit) => <Combobox.Item value={item.id}>{item.name}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Cherry' }))
      flush()
      expect(onValueChange).toHaveBeenCalledWith('f4', expect.any(Object))
    })

    it('stops filtering when the limit is reached', () => {
      const collection = Combobox.createItems(FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root items={collection} limit={2} defaultOpen>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: Fruit) => <Combobox.Item value={item}>{item.name}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      expect(screen.getAllByRole('option')).toHaveLength(2)
    })

    it('preserves placeholder in Combobox.Value when collection has no selection', () => {
      const collection = Combobox.createItems(FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root items={collection}>
          <div data-testid="val">
            <Combobox.Value placeholder="Pick a fruit" />
          </div>
        </Combobox.Root>
      ))
      flush()
      expect(screen.getByTestId('val').textContent).toBe('Pick a fruit')
    })

    it('clears derived value via Combobox.Clear', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      const collection = Combobox.createItems(FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root items={collection} defaultValue="f1" onValueChange={onValueChange}>
          <Combobox.Input />
          <Combobox.Clear data-testid="clear">Clear</Combobox.Clear>
        </Combobox.Root>
      ))
      flush()

      fireEvent.click(screen.getByTestId('clear'))
      flush()
      expect(onValueChange).toHaveBeenCalledWith(
        null,
        expect.objectContaining({ reason: 'clear-press' }),
      )
    })

    it('renders chips for derived multiple values and removes by chip button', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      const collection = Combobox.createItems(FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root
          multiple
          items={collection}
          defaultValue={['f1', 'f3']}
          onValueChange={onValueChange}
        >
          <Combobox.Chips>
            <Combobox.Value>
              {(ids: Array<string>) =>
                ids.map((id) => (
                  <Combobox.Chip>
                    {id}
                    <Combobox.ChipRemove data-testid={`rm-${id}`}>x</Combobox.ChipRemove>
                  </Combobox.Chip>
                ))
              }
            </Combobox.Value>
            <Combobox.Input />
          </Combobox.Chips>
        </Combobox.Root>
      ))
      flush()

      fireEvent.click(screen.getByTestId('rm-f1'))
      flush()
      expect(onValueChange).toHaveBeenCalledWith(['f3'], expect.any(Object))
    })

    it('keeps all items visible in single mode when query matches selected derived label', () => {
      const collection = Combobox.createItems(FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root items={collection} defaultValue="f1" defaultOpen>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: Fruit) => <Combobox.Item value={item}>{item.name}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      expect(screen.getByRole<HTMLInputElement>('combobox').value).toBe('Apple')
      expect(screen.getAllByRole('option')).toHaveLength(4)
    })

    it('calls onItemHighlighted with derived value on keyboard navigation', () => {
      const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()
      const collection = Combobox.createItems(FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root items={collection} defaultOpen onItemHighlighted={onItemHighlighted}>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: Fruit) => <Combobox.Item value={item}>{item.name}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' })
      flush()
      expect(onItemHighlighted).toHaveBeenCalled()
    })

    it('supports autoHighlight with createItems collection', () => {
      const collection = Combobox.createItems(FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root items={collection} autoHighlight defaultOpen>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: Fruit) => <Combobox.Item value={item}>{item.name}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'Ban' } })
      flush()
      expect(screen.getByRole('option', { name: 'Banana' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })

    it('supports filter={null} with createItems collection to disable filtering', () => {
      const collection = Combobox.createItems(FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root items={collection} filter={null} defaultOpen>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: Fruit) => <Combobox.Item value={item}>{item.name}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'zzzz' } })
      flush()
      expect(screen.getAllByRole('option')).toHaveLength(4)
    })

    it('supports numeric derived IDs end to end', () => {
      const users = [
        { uid: 101, display: 'Alice' },
        { uid: 102, display: 'Bob' },
      ]
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      const collection = Combobox.createItems(users, {
        getValue: (u) => u.uid,
        getLabel: (u) => u.display,
      })

      render(() => (
        <Combobox.Root items={collection} defaultOpen onValueChange={onValueChange}>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(u: (typeof users)[number]) => (
                    <Combobox.Item value={u}>{u.display}</Combobox.Item>
                  )}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Bob' }))
      flush()
      expect(onValueChange).toHaveBeenCalledWith(102, expect.any(Object))
      expect(screen.getByRole<HTMLInputElement>('combobox').value).toBe('Bob')
    })

    it('renders Combobox.Empty when createItems query matches no items', () => {
      const collection = Combobox.createItems(FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root items={collection} defaultOpen>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.Empty data-testid="empty">No fruit</Combobox.Empty>
                <Combobox.List>
                  {(item: Fruit) => <Combobox.Item value={item}>{item.name}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'xyz' } })
      flush()
      expect(screen.getByTestId('empty').textContent).toBe('No fruit')
    })

    it('cancels derived selection when onValueChange calls details.cancel()', () => {
      const collection = Combobox.createItems(FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root
          items={collection}
          defaultValue="f1"
          defaultOpen
          onValueChange={(_, details) => {
            details.cancel()
          }}
        >
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: Fruit) => <Combobox.Item value={item}>{item.name}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Banana' }))
      flush()
      expect(screen.getByRole<HTMLInputElement>('combobox').value).toBe('Apple')
    })

    it('supports explicit index prop on items with createItems', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      const collection = Combobox.createItems(FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root items={collection} defaultOpen onValueChange={onValueChange}>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: Fruit, idx: number) => (
                    <Combobox.Item value={item} index={idx}>
                      {item.name}
                    </Combobox.Item>
                  )}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.keyDown(input, { key: 'Enter' })
      flush()
      expect(onValueChange).toHaveBeenCalledWith('f1', expect.any(Object))
    })

    it('switches cleanly from a plain array to a createItems collection', () => {
      const [useCol, setUseCol] = createSignal(false)
      const col = Combobox.createItems(FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        // oxlint-disable-next-line typescript/no-unnecessary-type-assertion -- required by tsrs for mixed string[]/collection switch
        <Combobox.Root items={useCol() ? col : (['Apple', 'Banana'] as any)} defaultValue="f1">
          <div data-testid="val">
            <Combobox.Value />
          </div>
        </Combobox.Root>
      ))
      flush()
      expect(screen.getByTestId('val').textContent).toBe('f1')

      setUseCol(true)
      flush()
      expect(screen.getByTestId('val').textContent).toBe('Apple')
    })

    it('preserves selection across controlled value updates with createItems', () => {
      const [val, setVal] = createSignal<string | null>('f1')
      const col = Combobox.createItems(FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root items={col} value={val()} onValueChange={setVal}>
          <Combobox.Input />
          <div data-testid="val">
            <Combobox.Value />
          </div>
        </Combobox.Root>
      ))
      flush()
      expect(screen.getByTestId('val').textContent).toBe('Apple')

      setVal('f4')
      flush()
      expect(screen.getByTestId('val').textContent).toBe('Cherry')
      expect(screen.getByRole<HTMLInputElement>('combobox').value).toBe('Cherry')
    })

    it('supports useFilter alongside createItems labels', () => {
      const filter = Combobox.useFilter({ value: 'Apple' })
      expect(filter.contains('Banana', 'Apple')).toBe(true)
      expect(filter.contains('Banana', 'App')).toBe(false)
    })

    it('supports Combobox.ItemIndicator with derived values', () => {
      const col = Combobox.createItems(FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root items={col} defaultValue="f2" inline open>
          <Combobox.List>
            {(item: Fruit) => (
              <Combobox.Item value={item}>
                <Combobox.ItemIndicator data-testid={`ind-${item.id}`}>✓</Combobox.ItemIndicator>
                {item.name}
              </Combobox.Item>
            )}
          </Combobox.List>
        </Combobox.Root>
      ))
      flush()
      expect(screen.getByTestId('ind-f2')).toBeTruthy()
      expect(screen.queryByTestId('ind-f1')).toBeNull()
    })

    it('clears derived value when input text is cleared in single mode', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      const col = Combobox.createItems(FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root items={col} defaultValue="f1" onValueChange={onValueChange}>
          <Combobox.Input />
        </Combobox.Root>
      ))
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: '' } })
      flush()
      expect(onValueChange).toHaveBeenCalledWith(
        null,
        expect.objectContaining({ reason: 'input-clear' }),
      )
    })

    it('restores derived label on blur after partial unmatched typing', () => {
      const col = Combobox.createItems(FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root items={col} defaultValue="f3" defaultOpen>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: Fruit) => <Combobox.Item value={item}>{item.name}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      const input = screen.getByRole<HTMLInputElement>('combobox')
      fireEvent.input(input, { target: { value: 'Ban' } })
      flush()
      expect(input.value).toBe('Ban')

      fireEvent.blur(input, { relatedTarget: document.body })
      flush()
      expect(input.value).toBe('Banana')
    })

    it('supports disabled items inside a createItems list', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      const col = Combobox.createItems(FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root items={col} defaultOpen onValueChange={onValueChange}>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: Fruit) => (
                    <Combobox.Item value={item} disabled={item.id === 'f2'}>
                      {item.name}
                    </Combobox.Item>
                  )}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Apricot' }))
      flush()
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('handles empty array passed to createItems cleanly', () => {
      const col = Combobox.createItems<Fruit, string>([], {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root items={col} defaultOpen>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.Empty data-testid="empty">Empty</Combobox.Empty>
                <Combobox.List>
                  {(item: Fruit) => <Combobox.Item value={item}>{item.name}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()
      expect(screen.getByTestId('empty').textContent?.replace('\u2060', '')).toBe('Empty')
    })

    it('preserves input value in multiple mode after selecting a derived item', () => {
      const col = Combobox.createItems(FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root
          multiple
          items={col}
          defaultOpen
          onOpenChange={(_open, details) => {
            if (details.reason === 'item-press') {
              details.cancel()
            }
          }}
        >
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: Fruit) => <Combobox.Item value={item}>{item.name}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      const input = screen.getByRole<HTMLInputElement>('combobox')
      fireEvent.input(input, { target: { value: 'Ap' } })
      flush()
      fireEvent.click(screen.getByRole('option', { name: 'Apple' }))
      flush()
      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    it('updates Combobox.Trigger data-placeholder with createItems selection', () => {
      const col = Combobox.createItems(FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root items={col}>
          <Combobox.Input />
          <Combobox.Trigger data-testid="trigger">Open</Combobox.Trigger>
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: Fruit) => <Combobox.Item value={item}>{item.name}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      const trigger = screen.getByTestId('trigger')
      expect(trigger.hasAttribute('data-placeholder')).toBe(true)

      fireEvent.click(trigger)
      flush()
      fireEvent.click(screen.getByRole('option', { name: 'Apple' }))
      flush()
      expect(trigger.hasAttribute('data-placeholder')).toBe(false)
    })

    it('supports loopFocus={false} with createItems list', () => {
      const col = Combobox.createItems(FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root items={col} loopFocus={false} defaultOpen>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: Fruit) => <Combobox.Item value={item}>{item.name}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(screen.getByRole('option', { name: 'Cherry' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })
  })

  describe('grouped items', () => {
    it('uses derived value for selection and resolves label while closed', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      const collection = Combobox.createItems(GROUPED_FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root items={collection} onValueChange={onValueChange}>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(group: (typeof GROUPED_FRUITS)[number]) => (
                    <Combobox.Group items={group.items}>
                      <Combobox.GroupLabel>{group.value}</Combobox.GroupLabel>
                      <Combobox.Collection>
                        {(item: Fruit) => <Combobox.Item value={item}>{item.name}</Combobox.Item>}
                      </Combobox.Collection>
                    </Combobox.Group>
                  )}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      const input = screen.getByRole<HTMLInputElement>('combobox')
      fireEvent.click(input)
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Mango' }))
      flush()

      expect(onValueChange).toHaveBeenCalledWith('f6', expect.any(Object))
      expect(input.value).toBe('Mango')
    })

    it('resolves the label of an initially selected value in grouped items', () => {
      const collection = Combobox.createItems(GROUPED_FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root items={collection} defaultValue="f5">
          <div data-testid="val">
            <Combobox.Value />
          </div>
        </Combobox.Root>
      ))
      flush()
      expect(screen.getByTestId('val').textContent).toBe('Pear')
    })

    it('filters grouped items by derived labels and drops empty groups', () => {
      const collection = Combobox.createItems(GROUPED_FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root items={collection} defaultOpen>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(group: (typeof GROUPED_FRUITS)[number]) => (
                    <Combobox.Group items={group.items}>
                      <Combobox.GroupLabel>{group.value}</Combobox.GroupLabel>
                      <Combobox.Collection>
                        {(item: Fruit) => <Combobox.Item value={item}>{item.name}</Combobox.Item>}
                      </Combobox.Collection>
                    </Combobox.Group>
                  )}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'Mang' } })
      flush()

      expect(screen.getByText('Tropical')).toBeTruthy()
      expect(screen.queryByText('Pome')).toBeNull()
      expect(screen.getByRole('option', { name: 'Mango' })).toBeTruthy()
    })

    it('passes leaf source items to a custom root filter in grouped mode', () => {
      const collection = Combobox.createItems(GROUPED_FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root
          items={collection}
          defaultOpen
          filter={(item: Fruit, query: string) =>
            !query || item.id.toLowerCase().includes(query.toLowerCase())
          }
        >
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(group: (typeof GROUPED_FRUITS)[number]) => (
                    <Combobox.Group items={group.items}>
                      <Combobox.GroupLabel>{group.value}</Combobox.GroupLabel>
                      <Combobox.Collection>
                        {(item: Fruit) => <Combobox.Item value={item}>{item.name}</Combobox.Item>}
                      </Combobox.Collection>
                    </Combobox.Group>
                  )}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'f5' } })
      flush()

      expect(screen.getByRole('option', { name: 'Pear' })).toBeTruthy()
      expect(screen.queryByRole('option', { name: 'Apple' })).toBeNull()
    })

    it('applies limit across groups and drops emptied groups', () => {
      const collection = Combobox.createItems(GROUPED_FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root items={collection} limit={2} defaultOpen>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(group: (typeof GROUPED_FRUITS)[number]) => (
                    <Combobox.Group items={group.items}>
                      <Combobox.GroupLabel>{group.value}</Combobox.GroupLabel>
                      <Combobox.Collection>
                        {(item: Fruit) => <Combobox.Item value={item}>{item.name}</Combobox.Item>}
                      </Combobox.Collection>
                    </Combobox.Group>
                  )}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      expect(screen.getAllByRole('option')).toHaveLength(2)
      expect(screen.getByText('Pome')).toBeTruthy()
      expect(screen.queryByText('Tropical')).toBeNull()
    })

    it('projects externally filtered grouped source items into the derived value domain', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      const base = Combobox.createItems<Fruit, string>([], {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root
          items={base}
          filteredItems={GROUPED_FRUITS}
          defaultOpen
          onValueChange={onValueChange}
        >
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(group: (typeof GROUPED_FRUITS)[number]) => (
                    <Combobox.Group items={group.items}>
                      <Combobox.GroupLabel>{group.value}</Combobox.GroupLabel>
                      <Combobox.Collection>
                        {(item: Fruit) => <Combobox.Item value={item}>{item.name}</Combobox.Item>}
                      </Combobox.Collection>
                    </Combobox.Group>
                  )}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Pear' }))
      flush()
      expect(onValueChange).toHaveBeenCalledWith('f5', expect.any(Object))
    })

    it('only applies accessors to group items and never to group objects', () => {
      const getValue = vi.fn<(f: Fruit) => string>((f) => f.id)
      const getLabel = vi.fn<(f: Fruit) => string>((f) => f.name)
      const col = asInternal<Fruit, string>(
        Combobox.createItems(GROUPED_FRUITS, { getValue, getLabel }),
      )

      expect(col.label('f6', defaultItemEquality)).toBe('Mango')
      for (const call of getValue.mock.calls) {
        expect('items' in call[0]).toBe(false)
      }
    })

    it('supports multiple selection across different groups', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      const collection = Combobox.createItems(GROUPED_FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root multiple items={collection} defaultOpen onValueChange={onValueChange}>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(group: (typeof GROUPED_FRUITS)[number]) => (
                    <Combobox.Group items={group.items}>
                      <Combobox.GroupLabel>{group.value}</Combobox.GroupLabel>
                      <Combobox.Collection>
                        {(item: Fruit) => <Combobox.Item value={item}>{item.name}</Combobox.Item>}
                      </Combobox.Collection>
                    </Combobox.Group>
                  )}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Apple' }))
      fireEvent.click(screen.getByRole('option', { name: 'Mango' }))
      flush()
      expect(onValueChange).toHaveBeenLastCalledWith(['f1', 'f6'], expect.any(Object))
    })

    it('renders multiple derived labels across groups via Combobox.Value', () => {
      const collection = Combobox.createItems(GROUPED_FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root multiple items={collection} defaultValue={['f5', 'f6']}>
          <div data-testid="val">
            <Combobox.Value />
          </div>
        </Combobox.Root>
      ))
      flush()
      expect(screen.getByTestId('val').textContent).toBe('Pear, Mango')
    })

    it('supports keyboard navigation across groups in a createItems collection', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      const collection = Combobox.createItems(GROUPED_FRUITS, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root items={collection} defaultOpen onValueChange={onValueChange}>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(group: (typeof GROUPED_FRUITS)[number]) => (
                    <Combobox.Group items={group.items}>
                      <Combobox.GroupLabel>{group.value}</Combobox.GroupLabel>
                      <Combobox.Collection>
                        {(item: Fruit) => <Combobox.Item value={item}>{item.name}</Combobox.Item>}
                      </Combobox.Collection>
                    </Combobox.Group>
                  )}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.keyDown(input, { key: 'Enter' })
      flush()
      expect(onValueChange).toHaveBeenCalledWith('f3', expect.any(Object))
    })

    it('handles grouped collection where all groups are empty', () => {
      const emptyGroups = [{ value: 'EmptyGroup', items: [] as Array<Fruit> }]
      const collection = Combobox.createItems(emptyGroups, {
        getValue: (f) => f.id,
        getLabel: (f) => f.name,
      })

      render(() => (
        <Combobox.Root items={collection} defaultOpen>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.Empty data-testid="empty">None</Combobox.Empty>
                <Combobox.List>
                  {(group: (typeof emptyGroups)[number]) => (
                    <Combobox.Group items={group.items}>
                      <Combobox.GroupLabel>{group.value}</Combobox.GroupLabel>
                      <Combobox.Collection>
                        {(item: Fruit) => <Combobox.Item value={item}>{item.name}</Combobox.Item>}
                      </Combobox.Collection>
                    </Combobox.Group>
                  )}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()
      expect(screen.getByTestId('empty').textContent?.replace('\u2060', '')).toBe('None')
    })

    it('handles reactive updates to grouped collection items', () => {
      const [groups, setGroups] = createSignal(GROUPED_FRUITS)

      render(() => (
        <Combobox.Root
          items={Combobox.createItems(groups(), { getValue: (f) => f.id, getLabel: (f) => f.name })}
          defaultOpen
        >
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(group: (typeof GROUPED_FRUITS)[number]) => (
                    <Combobox.Group items={group.items}>
                      <Combobox.GroupLabel>{group.value}</Combobox.GroupLabel>
                      <Combobox.Collection>
                        {(item: Fruit) => <Combobox.Item value={item}>{item.name}</Combobox.Item>}
                      </Combobox.Collection>
                    </Combobox.Group>
                  )}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()
      expect(screen.getAllByRole('option')).toHaveLength(4)

      setGroups([{ value: 'Only', items: [{ id: 'f9', name: 'Quince' }] }])
      flush()
      expect(screen.getAllByRole('option')).toHaveLength(1)
      expect(screen.getByRole('option', { name: 'Quince' })).toBeTruthy()
    })
  })
})

describe('audit regression D9: refreshed selected label without overwriting typed/controlled text', () => {
  it('updates Input when late-loaded createItems or replaced filteredItems resolves selected id, without overwriting typed text', () => {
    const [source, setSource] = createSignal<Array<{ id: number; name: string }>>([])
    const [filtered, setFiltered] = createSignal<Array<{ id: number; name: string }> | undefined>(
      undefined,
    )

    render(() => (
      <Combobox.Root
        items={Combobox.createItems(source(), {
          getValue: (x) => x.id,
          getLabel: (x) => x.name,
        })}
        filteredItems={filtered()}
        defaultValue={1}
      >
        <Combobox.Input data-testid="refresh-input" />
        <Combobox.Value>{(val) => <span data-testid="refresh-value">{val}</span>}</Combobox.Value>
      </Combobox.Root>
    ))
    flush()

    const input = screen.getByTestId<HTMLInputElement>('refresh-input')
    expect(input.value).toBe('1')

    // Late data arrives -> input refreshes to 'Alice'
    setSource([{ id: 1, name: 'Alice' }])
    flush()
    expect(input.value).toBe('Alice')

    // Replaced filteredItems with empty base source -> input refreshes to 'Alicia'
    setSource([])
    setFiltered([{ id: 1, name: 'Alicia' }])
    flush()
    expect(input.value).toBe('Alicia')

    // Negative control: once user types, late source updates must not overwrite typed text
    fireEvent.input(input, { target: { value: 'custom' } })
    flush()
    setSource([{ id: 1, name: 'Alison' }])
    flush()
    expect(input.value).toBe('custom')
  })
})

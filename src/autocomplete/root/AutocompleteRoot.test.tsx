import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush, omit, Show } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Field } from '../../field'
import { Form } from '../../form'
import { Autocomplete } from '../index'

const FRUITS = ['Apple', 'Apricot', 'Banana', 'Blueberry', 'Cherry', 'Date']
const TAGS = ['SolidJS', 'TypeScript', 'Vitest', 'Floating UI']

interface TestAutocompleteProps extends Omit<Autocomplete.Root.Props<any>, 'children'> {
  inputProps?: Autocomplete.Input.Props
  withTrigger?: boolean
  withClear?: boolean
  withEmpty?: boolean
  withStatus?: boolean
}

function getItemLabel(item: any): string {
  if (typeof item === 'string') {
    return item
  }
  return String(item?.label ?? item?.name ?? item?.value ?? item)
}

function TestAutocomplete(props: TestAutocompleteProps) {
  const rootProps = omit(props, 'inputProps', 'withTrigger', 'withClear', 'withEmpty', 'withStatus')
  return (
    <Autocomplete.Root items={FRUITS} {...rootProps}>
      <Autocomplete.Input placeholder="Search..." {...props.inputProps} />
      <Show when={props.withTrigger}>
        <Autocomplete.Trigger data-testid="trigger">Open</Autocomplete.Trigger>
      </Show>
      <Show when={props.withClear}>
        <Autocomplete.Clear data-testid="clear">Clear</Autocomplete.Clear>
      </Show>
      <Autocomplete.Portal>
        <Autocomplete.Positioner>
          <Autocomplete.Popup>
            <Show when={props.withEmpty}>
              <Autocomplete.Empty>No results</Autocomplete.Empty>
            </Show>
            <Show when={props.withStatus}>
              <Autocomplete.Status>Results updated</Autocomplete.Status>
            </Show>
            <Autocomplete.List>
              {(item: any) => (
                <Autocomplete.Item value={item} disabled={item === 'Disabled'}>
                  {getItemLabel(item)}
                </Autocomplete.Item>
              )}
            </Autocomplete.List>
          </Autocomplete.Popup>
        </Autocomplete.Positioner>
      </Autocomplete.Portal>
    </Autocomplete.Root>
  )
}

describe('<Autocomplete.Root />', () => {
  it.each([
    { mode: 'inline', keepHighlight: false },
    { mode: 'inline', keepHighlight: true },
    { mode: 'both', keepHighlight: false },
    { mode: 'both', keepHighlight: true },
  ] as const)(
    'preserves typed text after a pointer choice moves in $mode mode (keepHighlight=$keepHighlight)',
    ({ mode, keepHighlight }) => {
      const [items, setItems] = createSignal(['Apple', 'Apricot', 'Avocado'])
      const highlight = vi.fn<(...args: Array<any>) => void>()
      render(() => (
        <TestAutocomplete
          open
          items={items()}
          mode={mode}
          keepHighlight={keepHighlight}
          onItemHighlighted={highlight}
        />
      ))
      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.input(input, { target: { value: 'a' } })
      fireEvent.mouseMove(screen.getByText('Avocado'))
      expect(input.value).toBe('a')
      highlight.mockClear()
      setItems(keepHighlight ? ['Avocado'] : ['Avocado', 'Apple', 'Apricot'])
      flush()
      if (keepHighlight) {
        fireEvent.mouseLeave(screen.getByRole('listbox'))
      }
      expect(screen.getByText('Avocado').hasAttribute('data-highlighted')).toBe(true)
      expect(input.value).toBe('a')
      expect(highlight).toHaveBeenCalledExactlyOnceWith(
        'Avocado',
        expect.objectContaining({ index: 0, reason: 'none' }),
      )
      fireEvent.keyDown(input, { key: 'Enter' })
      expect(input.value).toBe('Avocado')
    },
  )
  it('restarts autoHighlight after editing the same trimmed query', () => {
    const [items, setItems] = createSignal(['Apple', 'Apricot'])
    render(() => <TestAutocomplete open items={items()} filter={null} autoHighlight />)
    const input = screen.getByRole('combobox') as HTMLInputElement
    fireEvent.input(input, { target: { value: 'ap' } })
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(screen.getByText('Apple').hasAttribute('data-highlighted')).toBe(true)
    fireEvent.input(input, { target: { value: 'ap ' } })
    expect(input.value).toBe('ap ')
    setItems(['Apricot', 'Apple'])
    flush()
    expect(screen.getByText('Apricot').hasAttribute('data-highlighted')).toBe(true)
  })
  describe('hidden-input autofill', () => {
    function popupInput(state?: 'disabled' | 'readOnly') {
      const change = vi.fn<(...args: Array<any>) => void>()
      const { container } = render(() => (
        <Autocomplete.Root
          name="search"
          disabled={state === 'disabled'}
          readOnly={state === 'readOnly'}
          onValueChange={change}
        >
          <Autocomplete.Trigger>
            <Autocomplete.Value />
          </Autocomplete.Trigger>
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.Input />
                <Autocomplete.List>
                  <Autocomplete.Item value="beta">beta</Autocomplete.Item>
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      ))
      const hidden = container.querySelector<HTMLInputElement>('input[name="search"]')!
      fireEvent.change(hidden, { target: { value: 'beta' } })
      return change
    }
    it('updates a popup input through its named form control', () => {
      const change = popupInput()
      expect(change).toHaveBeenCalledExactlyOnceWith(
        'beta',
        expect.objectContaining({ reason: 'none' }),
      )
      expect(screen.getByText('beta')).toBeTruthy()
    })
    it.each(['disabled', 'readOnly'] as const)('ignores autofill when %s', (state) => {
      expect(popupInput(state)).not.toHaveBeenCalled()
    })
    it('ignores autofill of a nameless control when the visible input owns the value', () => {
      const change = vi.fn<(...args: Array<any>) => void>()
      const { container } = render(() => (
        <Field.Root name="addressLine1">
          <TestAutocomplete onValueChange={change} />
        </Field.Root>
      ))
      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(input.name).toBe('addressLine1')
      fireEvent.input(input, { target: { value: '1 Test St' } })
      const hidden = container.querySelector<HTMLInputElement>('input[aria-hidden="true"]')!
      expect(hidden.hasAttribute('name')).toBe(false)
      fireEvent.change(hidden, { target: { value: 'Apt 4B' } })
      expect(input.value).toBe('1 Test St')
      expect(change).toHaveBeenCalledExactlyOnceWith(
        '1 Test St',
        expect.objectContaining({ reason: 'input-change' }),
      )
    })
  })
  it.each(['both', 'inline'] as const)(
    'preserves keyboard completion across a %s results refresh',
    (mode) => {
      const [items, setItems] = createSignal(['Apple', 'Apricot', 'Banana'])
      render(() => <TestAutocomplete defaultOpen mode={mode} items={items()} />)
      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      expect(input.value).toBe('Apricot')
      setItems(['Apricot', 'Apple'])
      flush()
      expect(screen.getByText('Apricot').hasAttribute('data-highlighted')).toBe(true)
      expect(input.value).toBe('Apricot')
    },
  )
  it('ignores an Enter that commits composition text', () => {
    render(() => <TestAutocomplete defaultOpen autoHighlight="always" />)
    const input = screen.getByRole('combobox') as HTMLInputElement
    fireEvent.compositionStart(input)
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true })
    expect(input.value).toBe('')
    expect(input.getAttribute('aria-expanded')).toBe('true')
  })
  describe('prop: value', () => {
    it('renders empty input by default when uncontrolled', () => {
      render(() => <TestAutocomplete />)
      flush()
      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(input.value).toBe('')
    })

    it('initializes uncontrolled input with defaultValue', () => {
      render(() => <TestAutocomplete defaultValue="Ban" defaultOpen />)
      flush()
      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(input.value).toBe('Ban')
      expect(screen.getByRole('option', { name: 'Banana' })).toBeTruthy()
      expect(screen.queryByRole('option', { name: 'Apple' })).toBeNull()
    })

    it('updates uncontrolled input on typing and item click', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestAutocomplete items={TAGS} onValueChange={onValueChange} withEmpty />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.input(input, { target: { value: 'so' } })
      flush()

      expect(screen.getByRole('listbox')).toBeTruthy()
      expect(screen.getByRole('option', { name: 'SolidJS' })).toBeTruthy()
      expect(screen.queryByRole('option', { name: 'Vitest' })).toBeNull()
      expect(onValueChange).toHaveBeenCalledWith(
        'so',
        expect.objectContaining({ reason: 'input-change' }),
      )

      fireEvent.click(screen.getByRole('option', { name: 'SolidJS' }))
      flush()

      expect(input.value).toBe('SolidJS')
      expect(onValueChange).toHaveBeenLastCalledWith(
        'SolidJS',
        expect.objectContaining({ reason: 'item-press' }),
      )
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('supports controlled value updates', () => {
      const [val, setVal] = createSignal('Vi')
      render(() => (
        <TestAutocomplete items={TAGS} value={val()} onValueChange={setVal} defaultOpen />
      ))
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(input.value).toBe('Vi')
      expect(screen.getByRole('option', { name: 'Vitest' })).toBeTruthy()
      expect(screen.queryByRole('option', { name: 'SolidJS' })).toBeNull()

      fireEvent.click(screen.getByRole('option', { name: 'Vitest' }))
      flush()
      expect(val()).toBe('Vitest')
      expect(input.value).toBe('Vitest')
    })

    it('updates input when controlled value changes externally', () => {
      const [val, setVal] = createSignal('App')
      render(() => <TestAutocomplete value={val()} defaultOpen />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(input.value).toBe('App')
      expect(screen.getByRole('option', { name: 'Apple' })).toBeTruthy()

      setVal('Cher')
      flush()
      expect(input.value).toBe('Cher')
      expect(screen.getByRole('option', { name: 'Cherry' })).toBeTruthy()
      expect(screen.queryByRole('option', { name: 'Apple' })).toBeNull()
    })

    it('treats a controlled null value as an empty query', () => {
      render(() => <TestAutocomplete value={null as unknown as string} defaultOpen />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(input.value).toBe('')
      expect(screen.getAllByRole('option')).toHaveLength(FRUITS.length)
    })

    it('fires onValueChange with input-clear when input is cleared', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestAutocomplete defaultValue="Apple" onValueChange={onValueChange} />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.input(input, { target: { value: '' } })
      flush()

      expect(onValueChange).toHaveBeenCalledWith(
        '',
        expect.objectContaining({ reason: 'input-clear' }),
      )
    })

    it('allows canceling value changes in onValueChange', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>((_, details) => {
        details.cancel()
      })
      render(() => (
        <TestAutocomplete defaultValue="Apple" defaultOpen onValueChange={onValueChange} />
      ))
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.click(screen.getByRole('option', { name: 'Apple' }))
      flush()

      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(screen.getByRole('listbox')).toBeTruthy()
      expect(input.value).toBe('Apple')
    })

    it('clears the value with Autocomplete.Clear and fires clear-press reason', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <TestAutocomplete defaultValue="Banana" onValueChange={onValueChange} withClear />
      ))
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(input.value).toBe('Banana')

      fireEvent.click(screen.getByTestId('clear'))
      flush()

      expect(input.value).toBe('')
      expect(onValueChange).toHaveBeenCalledWith(
        '',
        expect.objectContaining({ reason: 'clear-press' }),
      )
    })

    it('retains controlled value when onValueChange does not update state', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestAutocomplete value="Cherry" onValueChange={onValueChange} defaultOpen />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.input(input, { target: { value: 'Ch' } })
      flush()

      expect(onValueChange).toHaveBeenCalledWith('Ch', expect.anything())
      expect(screen.getByRole('option', { name: 'Cherry' })).toBeTruthy()
    })
  })

  describe('prop: mode', () => {
    it('mode="list" (default): sets aria-autocomplete="list" and does not update input on highlight', () => {
      render(() => <TestAutocomplete defaultOpen />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(input.getAttribute('aria-autocomplete')).toBe('list')

      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(input.value).toBe('')
      expect(screen.getByRole('option', { name: 'Apple' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })

    it('mode="both": sets aria-autocomplete="both", filters items, and previews highlighted item inline', () => {
      render(() => <TestAutocomplete items={TAGS} mode="both" defaultOpen />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(input.getAttribute('aria-autocomplete')).toBe('both')

      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(input.value).toBe('SolidJS')

      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(input.value).toBe('TypeScript')
    })

    it('mode="both": hovering items does not change the inline overlay', () => {
      render(() => <TestAutocomplete items={TAGS} mode="both" defaultOpen />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(input.value).toBe('SolidJS')

      fireEvent.mouseMove(screen.getByRole('option', { name: 'Vitest' }))
      flush()
      expect(input.value).toBe('SolidJS')
    })

    it('mode="both": external controlled updates replace the temporary inline value', () => {
      const [val, setVal] = createSignal('')
      render(() => (
        <TestAutocomplete
          items={TAGS}
          mode="both"
          value={val()}
          onValueChange={setVal}
          defaultOpen
        />
      ))
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(input.value).toBe('SolidJS')

      setVal('Custom')
      flush()
      expect(input.value).toBe('Custom')
    })

    it('mode="both": pointer highlight after typing does not overwrite typed value', () => {
      render(() => <TestAutocomplete items={TAGS} mode="both" />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.input(input, { target: { value: 't' } })
      flush()
      expect(input.value).toBe('t')

      fireEvent.mouseMove(screen.getByRole('option', { name: 'TypeScript' }))
      flush()
      expect(input.value).toBe('t')
    })

    it('mode="inline": keeps static items without filtering and previews highlighted item inline', () => {
      render(() => <TestAutocomplete mode="inline" />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(input.getAttribute('aria-autocomplete')).toBe('inline')

      fireEvent.input(input, { target: { value: 'xyz' } })
      flush()
      expect(screen.getAllByRole('option')).toHaveLength(FRUITS.length)

      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(input.value).toBe('Apple')
    })

    it('mode="none": keeps static items without filtering and without inline preview', () => {
      render(() => <TestAutocomplete mode="none" />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(input.getAttribute('aria-autocomplete')).toBe('none')

      fireEvent.input(input, { target: { value: 'xyz' } })
      flush()
      expect(screen.getAllByRole('option')).toHaveLength(FRUITS.length)

      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(input.value).toBe('xyz')
    })

    it('drops pending inline completion when readOnly is turned on', () => {
      const [isReadOnly, setIsReadOnly] = createSignal(false)
      render(() => <TestAutocomplete mode="both" readOnly={isReadOnly()} defaultOpen />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(input.value).toBe('Apple')

      setIsReadOnly(true)
      flush()
      expect(input.value).toBe('')
      expect(input.getAttribute('aria-autocomplete')).toBe('none')
    })

    it('clears inline completion when item is committed via Enter', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestAutocomplete mode="both" defaultOpen onValueChange={onValueChange} />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(input.value).toBe('Apple')
      expect(onValueChange).not.toHaveBeenCalled()

      fireEvent.keyDown(input, { key: 'Enter' })
      flush()
      expect(input.value).toBe('Apple')
      expect(onValueChange).toHaveBeenCalledWith(
        'Apple',
        expect.objectContaining({ reason: 'item-press' }),
      )
    })

    it('uses itemToStringValue for inline completion on object items', () => {
      const objects = [
        { id: 1, title: 'First Item' },
        { id: 2, title: 'Second Item' },
      ]
      render(() => (
        <Autocomplete.Root
          items={objects}
          mode="both"
          defaultOpen
          itemToStringValue={(item: { id: number; title: string }) => item.title}
        >
          <Autocomplete.Input />
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.List>
                  {(item: { id: number; title: string }) => (
                    <Autocomplete.Item value={item}>{item.title}</Autocomplete.Item>
                  )}
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      ))
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(input.value).toBe('First Item')
    })
  })

  describe('prop: filter', () => {
    it('filters case-insensitively with default collator filter', () => {
      render(() => <TestAutocomplete />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.input(input, { target: { value: 'AP' } })
      flush()

      const options = screen.getAllByRole('option')
      expect(options.map((o) => o.textContent)).toEqual(['Apple', 'Apricot'])
    })

    it('supports a custom filter function', () => {
      const startsWithFilter = vi.fn<(item: string, query: string) => boolean>((item, query) =>
        item.toLowerCase().startsWith(query.toLowerCase()),
      )
      render(() => <TestAutocomplete filter={startsWithFilter} />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.input(input, { target: { value: 'b' } })
      flush()

      expect(startsWithFilter).toHaveBeenCalled()
      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
        'Banana',
        'Blueberry',
      ])
    })

    it('disables built-in filtering when filter={null}', () => {
      render(() => <TestAutocomplete filter={null} />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.input(input, { target: { value: 'zzzzz' } })
      flush()

      expect(screen.getAllByRole('option')).toHaveLength(FRUITS.length)
    })

    it('mode="both": keeps filtering against the typed query during inline completion', () => {
      render(() => <TestAutocomplete mode="both" />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.input(input, { target: { value: 'ap' } })
      flush()
      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Apple', 'Apricot'])

      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(input.value).toBe('Apple')
      // Both Apple and Apricot remain visible because filterQuery is still 'ap'
      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Apple', 'Apricot'])
    })

    it('mode="inline": does not call a custom filter', () => {
      const customFilter = vi.fn<() => boolean>(() => true)
      render(() => <TestAutocomplete mode="inline" filter={customFilter} />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.input(input, { target: { value: 'app' } })
      flush()

      expect(customFilter).not.toHaveBeenCalled()
      expect(screen.getAllByRole('option')).toHaveLength(FRUITS.length)
    })

    it('mode="none": does not call a custom filter', () => {
      const customFilter = vi.fn<() => boolean>(() => true)
      render(() => <TestAutocomplete mode="none" filter={customFilter} />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.input(input, { target: { value: 'app' } })
      flush()

      expect(customFilter).not.toHaveBeenCalled()
      expect(screen.getAllByRole('option')).toHaveLength(FRUITS.length)
    })

    it('respects externally provided filteredItems', () => {
      const [filtered, setFiltered] = createSignal(['Cherry', 'Date'])
      render(() => <TestAutocomplete filteredItems={filtered()} defaultOpen />)
      flush()

      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Cherry', 'Date'])

      setFiltered(['Apple'])
      flush()
      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Apple'])
    })

    it('respects the limit prop on filtered results', () => {
      render(() => <TestAutocomplete limit={2} defaultOpen />)
      flush()

      expect(screen.getAllByRole('option')).toHaveLength(2)
      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Apple', 'Apricot'])
    })

    it('renders Empty part when filter produces no matches', () => {
      render(() => <TestAutocomplete withEmpty />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.input(input, { target: { value: 'nonexistent' } })
      flush()

      expect(screen.queryAllByRole('option')).toHaveLength(0)
      expect(screen.getByText('No results')).toBeTruthy()
    })

    it('supports locale-aware filtering with diacritics', () => {
      render(() => <TestAutocomplete items={['Café', 'Croissant', 'Éclair']} locale="fr" />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.input(input, { target: { value: 'cafe' } })
      flush()

      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Café'])
    })
  })

  describe('prop: autoHighlight', () => {
    it('does not auto-highlight when autoHighlight is false (default)', () => {
      render(() => <TestAutocomplete />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.input(input, { target: { value: 'ap' } })
      flush()

      const options = screen.getAllByRole('option')
      expect(options[0]!.hasAttribute('data-highlighted')).toBe(false)
      expect(input.getAttribute('aria-activedescendant')).toBeNull()
    })

    it('highlights the first item when typing and keeps it during filtering', () => {
      render(() => <TestAutocomplete autoHighlight />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.input(input, { target: { value: 'ap' } })
      flush()

      const apple = screen.getByRole('option', { name: 'Apple' })
      expect(apple.hasAttribute('data-highlighted')).toBe(true)

      fireEvent.input(input, { target: { value: 'apr' } })
      flush()

      const apricot = screen.getByRole('option', { name: 'Apricot' })
      expect(apricot.hasAttribute('data-highlighted')).toBe(true)
    })

    it('links aria-activedescendant to the highlighted item after filtering', () => {
      render(() => <TestAutocomplete autoHighlight />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.input(input, { target: { value: 'ch' } })
      flush()

      const cherry = screen.getByRole('option', { name: 'Cherry' })
      expect(input.getAttribute('aria-activedescendant')).toBe(cherry.id)
    })

    it('does not highlight on open via click when autoHighlight is true', () => {
      render(() => <TestAutocomplete autoHighlight openOnInputClick />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.click(input)
      flush()

      const apple = screen.getByRole('option', { name: 'Apple' })
      expect(apple.hasAttribute('data-highlighted')).toBe(false)
    })

    it('highlights the first item immediately on open when autoHighlight="always"', () => {
      const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <TestAutocomplete
          autoHighlight="always"
          openOnInputClick
          onItemHighlighted={onItemHighlighted}
        />
      ))
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.click(input)
      flush()

      const apple = screen.getByRole('option', { name: 'Apple' })
      expect(apple.hasAttribute('data-highlighted')).toBe(true)
      expect(onItemHighlighted).toHaveBeenCalledWith(
        'Apple',
        expect.objectContaining({ index: 0, reason: 'none' }),
      )
    })

    it('skips disabled first item when auto-highlighting', () => {
      render(() => (
        <TestAutocomplete
          items={['Disabled', 'Apple', 'Banana']}
          autoHighlight="always"
          defaultOpen
        />
      ))
      flush()

      expect(
        screen.getByRole('option', { name: 'Disabled' }).hasAttribute('data-highlighted'),
      ).toBe(false)
      expect(screen.getByRole('option', { name: 'Apple' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })

    it('retains highlight when clearing the query with autoHighlight enabled', () => {
      render(() => <TestAutocomplete autoHighlight />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.input(input, { target: { value: 'ban' } })
      flush()
      expect(screen.getByRole('option', { name: 'Banana' }).hasAttribute('data-highlighted')).toBe(
        true,
      )

      fireEvent.input(input, { target: { value: '' } })
      flush()
      expect(screen.getByRole('option', { name: 'Apple' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })

    it('clears highlight when all items are filtered out', () => {
      render(() => <TestAutocomplete autoHighlight withEmpty />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.input(input, { target: { value: 'ap' } })
      flush()
      expect(input.getAttribute('aria-activedescendant')).toBeTruthy()

      fireEvent.input(input, { target: { value: 'zzzz' } })
      flush()
      expect(input.getAttribute('aria-activedescendant')).toBeNull()
    })

    it('keeps highlight on mouse leave when autoHighlight="always"', () => {
      render(() => <TestAutocomplete autoHighlight="always" defaultOpen />)
      flush()

      const banana = screen.getByRole('option', { name: 'Banana' })
      fireEvent.mouseMove(banana)
      flush()
      expect(banana.hasAttribute('data-highlighted')).toBe(true)

      fireEvent.mouseLeave(screen.getByRole('listbox'))
      flush()
      expect(banana.hasAttribute('data-highlighted')).toBe(true)
    })

    it('highlights asynchronous items arriving after typing', () => {
      const [asyncItems, setAsyncItems] = createSignal<Array<string>>([])
      render(() => <TestAutocomplete items={asyncItems()} autoHighlight />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.input(input, { target: { value: 'ap' } })
      flush()
      expect(screen.queryAllByRole('option')).toHaveLength(0)

      setAsyncItems(['Apple', 'Apricot'])
      flush()
      expect(screen.getByRole('option', { name: 'Apple' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })

    it('highlights asynchronous results in inline mode while focused', () => {
      const [asyncItems, setAsyncItems] = createSignal<Array<string>>([])
      render(() => <TestAutocomplete items={asyncItems()} autoHighlight="always" inline />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      input.focus()
      flush()

      setAsyncItems(['Cherry', 'Date'])
      flush()
      expect(screen.getByRole('option', { name: 'Cherry' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })
  })

  describe('prop: keepHighlight', () => {
    it('keeps the current highlight when the pointer leaves the list', () => {
      render(() => <TestAutocomplete keepHighlight defaultOpen />)
      flush()

      const banana = screen.getByRole('option', { name: 'Banana' })
      fireEvent.mouseMove(banana)
      flush()
      expect(banana.hasAttribute('data-highlighted')).toBe(true)

      fireEvent.mouseLeave(screen.getByRole('listbox'))
      flush()
      expect(banana.hasAttribute('data-highlighted')).toBe(true)
    })

    it('clears the highlight when the pointer leaves the list without keepHighlight', () => {
      render(() => <TestAutocomplete defaultOpen />)
      flush()

      const banana = screen.getByRole('option', { name: 'Banana' })
      fireEvent.mouseMove(banana)
      flush()
      expect(banana.hasAttribute('data-highlighted')).toBe(true)

      fireEvent.mouseLeave(screen.getByRole('listbox'))
      flush()
      expect(banana.hasAttribute('data-highlighted')).toBe(false)
    })

    it('continues keyboard navigation from the kept highlight after pointer leave', () => {
      render(() => <TestAutocomplete keepHighlight defaultOpen />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      const banana = screen.getByRole('option', { name: 'Banana' })
      fireEvent.mouseMove(banana)
      flush()
      fireEvent.mouseLeave(screen.getByRole('listbox'))
      flush()
      expect(banana.hasAttribute('data-highlighted')).toBe(true)

      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(
        screen.getByRole('option', { name: 'Blueberry' }).hasAttribute('data-highlighted'),
      ).toBe(true)
    })

    it('restarts keyboard navigation from first item after pointer leave without keepHighlight', () => {
      render(() => <TestAutocomplete defaultOpen />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      const banana = screen.getByRole('option', { name: 'Banana' })
      fireEvent.mouseMove(banana)
      flush()
      fireEvent.mouseLeave(screen.getByRole('listbox'))
      flush()
      expect(banana.hasAttribute('data-highlighted')).toBe(false)

      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(screen.getByRole('option', { name: 'Apple' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })
  })

  describe('prop: onItemHighlighted', () => {
    it('fires with keyboard reason and index on ArrowDown and ArrowUp', () => {
      const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestAutocomplete defaultOpen onItemHighlighted={onItemHighlighted} />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()

      expect(onItemHighlighted).toHaveBeenLastCalledWith(
        'Apple',
        expect.objectContaining({ reason: 'keyboard', index: 0 }),
      )

      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()

      expect(onItemHighlighted).toHaveBeenLastCalledWith(
        'Apricot',
        expect.objectContaining({ reason: 'keyboard', index: 1 }),
      )
    })

    it('passes native mouse event and pointer reason for pointer highlights', () => {
      const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestAutocomplete defaultOpen onItemHighlighted={onItemHighlighted} />)
      flush()

      const cherry = screen.getByRole('option', { name: 'Cherry' })
      fireEvent.mouseMove(cherry)
      flush()

      expect(onItemHighlighted).toHaveBeenCalledTimes(1)
      const [val, details] = onItemHighlighted.mock.calls[0]!
      expect(val).toBe('Cherry')
      expect(details.reason).toBe('pointer')
      expect(details.index).toBe(4)
      expect(details.event).toBeInstanceOf(Event)
    })

    it('fires with undefined and index -1 when highlight clears on pointer leave', () => {
      const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestAutocomplete defaultOpen onItemHighlighted={onItemHighlighted} />)
      flush()

      fireEvent.mouseMove(screen.getByRole('option', { name: 'Apple' }))
      flush()
      fireEvent.mouseLeave(screen.getByRole('listbox'))
      flush()

      expect(onItemHighlighted).toHaveBeenLastCalledWith(
        undefined,
        expect.objectContaining({ reason: 'pointer', index: -1 }),
      )
    })

    it('does not highlight on hover when highlightItemOnHover is false', () => {
      const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <TestAutocomplete
          defaultOpen
          highlightItemOnHover={false}
          onItemHighlighted={onItemHighlighted}
        />
      ))
      flush()

      const apple = screen.getByRole('option', { name: 'Apple' })
      fireEvent.mouseMove(apple)
      flush()

      expect(apple.hasAttribute('data-highlighted')).toBe(false)
      expect(onItemHighlighted).not.toHaveBeenCalled()
    })

    it('does not highlight disabled items on hover', () => {
      const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <TestAutocomplete
          items={['Apple', 'Disabled', 'Banana']}
          defaultOpen
          onItemHighlighted={onItemHighlighted}
        />
      ))
      flush()

      const disabledItem = screen.getByRole('option', { name: 'Disabled' })
      fireEvent.mouseMove(disabledItem)
      flush()

      expect(disabledItem.hasAttribute('data-highlighted')).toBe(false)
      expect(onItemHighlighted).not.toHaveBeenCalled()
    })

    it('fires with undefined when popup closes while an item is highlighted', () => {
      const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestAutocomplete defaultOpen onItemHighlighted={onItemHighlighted} />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(onItemHighlighted).toHaveBeenLastCalledWith('Apple', expect.anything())

      fireEvent.keyDown(input, { key: 'Escape' })
      flush()
      expect(onItemHighlighted).toHaveBeenLastCalledWith(
        undefined,
        expect.objectContaining({ index: -1 }),
      )
    })
  })

  describe('prop: submitOnItemClick', () => {
    it('prevents submit on Enter when an item is highlighted by default (false)', () => {
      const handleSubmit = vi.fn<(...args: Array<any>) => any>((e: SubmitEvent) =>
        e.preventDefault(),
      )
      render(() => (
        <form onSubmit={handleSubmit}>
          <TestAutocomplete defaultOpen name="fruit" />
        </form>
      ))
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      fireEvent.keyDown(input, { key: 'Enter' })
      flush()

      expect(input.value).toBe('Apple')
      expect(handleSubmit).not.toHaveBeenCalled()
    })

    it('does not submit owning form on pointer click when submitOnItemClick is false', () => {
      const handleSubmit = vi.fn<(...args: Array<any>) => any>((e: SubmitEvent) =>
        e.preventDefault(),
      )
      render(() => (
        <form onSubmit={handleSubmit}>
          <TestAutocomplete defaultOpen name="fruit" />
        </form>
      ))
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Banana' }))
      flush()

      expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe('Banana')
      expect(handleSubmit).not.toHaveBeenCalled()
    })

    it('when true, clicking an item with pointer submits the owning form', () => {
      const handleSubmit = vi.fn<(...args: Array<any>) => any>((e: SubmitEvent) =>
        e.preventDefault(),
      )
      render(() => (
        <form onSubmit={handleSubmit}>
          <TestAutocomplete defaultOpen submitOnItemClick name="fruit" />
        </form>
      ))
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Banana' }))
      flush()

      expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe('Banana')
      expect(handleSubmit).toHaveBeenCalledTimes(1)
    })

    it('when true, pressing Enter on a highlighted item submits the owning form', () => {
      const handleSubmit = vi.fn<(...args: Array<any>) => any>((e: SubmitEvent) =>
        e.preventDefault(),
      )
      render(() => (
        <form onSubmit={handleSubmit}>
          <TestAutocomplete defaultOpen submitOnItemClick name="fruit" />
        </form>
      ))
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      fireEvent.keyDown(input, { key: 'Enter' })
      flush()

      expect(input.value).toBe('Apple')
      expect(handleSubmit).toHaveBeenCalledTimes(1)
    })

    it('submits the form of the input when only the input is inside the form', () => {
      const handleSubmit = vi.fn<(...args: Array<any>) => any>((e: SubmitEvent) =>
        e.preventDefault(),
      )
      render(() => (
        <Autocomplete.Root items={FRUITS} defaultOpen submitOnItemClick>
          <form onSubmit={handleSubmit}>
            <Autocomplete.Input name="fruit" />
          </form>
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.List>
                  {(item: string) => <Autocomplete.Item value={item}>{item}</Autocomplete.Item>}
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      ))
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Cherry' }))
      flush()

      expect(handleSubmit).toHaveBeenCalledTimes(1)
    })

    it('does not submit when onValueChange cancels the item press', () => {
      const handleSubmit = vi.fn<(...args: Array<any>) => any>((e: SubmitEvent) =>
        e.preventDefault(),
      )
      render(() => (
        <form onSubmit={handleSubmit}>
          <TestAutocomplete
            defaultOpen
            submitOnItemClick
            onValueChange={(_, details) => details.cancel()}
          />
        </form>
      ))
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Date' }))
      flush()

      expect(handleSubmit).not.toHaveBeenCalled()
    })
  })

  describe('popup, open state & manual unmount lifecycle', () => {
    it('does not open popup on input click by default (openOnInputClick=false)', () => {
      render(() => <TestAutocomplete />)
      flush()

      fireEvent.click(screen.getByRole('combobox'))
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('opens popup on input click when openOnInputClick is true', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestAutocomplete openOnInputClick onOpenChange={onOpenChange} />)
      flush()

      fireEvent.click(screen.getByRole('combobox'))
      flush()
      expect(screen.getByRole('listbox')).toBeTruthy()
      expect(onOpenChange).toHaveBeenCalledWith(
        true,
        expect.objectContaining({ reason: 'input-press' }),
      )
    })

    it('opens and closes popup via Autocomplete.Trigger', () => {
      render(() => <TestAutocomplete withTrigger />)
      flush()

      const trigger = screen.getByTestId('trigger')
      expect(screen.queryByRole('listbox')).toBeNull()

      fireEvent.click(trigger)
      flush()
      expect(screen.getByRole('listbox')).toBeTruthy()

      fireEvent.click(trigger)
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('supports controlled open state', () => {
      const [isOpen, setIsOpen] = createSignal(false)
      render(() => <TestAutocomplete open={isOpen()} onOpenChange={setIsOpen} openOnInputClick />)
      flush()

      expect(screen.queryByRole('listbox')).toBeNull()

      setIsOpen(true)
      flush()
      expect(screen.getByRole('listbox')).toBeTruthy()

      setIsOpen(false)
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('allows canceling open change via details.cancel()', () => {
      render(() => (
        <TestAutocomplete
          openOnInputClick
          onOpenChange={(_, details) => {
            details.cancel()
          }}
        />
      ))
      flush()

      fireEvent.click(screen.getByRole('combobox'))
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('renders list inline without popup when inline is true', () => {
      render(() => (
        <Autocomplete.Root items={FRUITS} inline>
          <Autocomplete.Input />
          <Autocomplete.List>
            {(item: string) => <Autocomplete.Item value={item}>{item}</Autocomplete.Item>}
          </Autocomplete.List>
        </Autocomplete.Root>
      ))
      flush()

      expect(screen.getByRole('listbox')).toBeTruthy()
      expect(screen.getAllByRole('option')).toHaveLength(FRUITS.length)
    })

    it('keeps list open after item click in inline mode', () => {
      render(() => (
        <Autocomplete.Root items={FRUITS} inline>
          <Autocomplete.Input />
          <Autocomplete.List>
            {(item: string) => <Autocomplete.Item value={item}>{item}</Autocomplete.Item>}
          </Autocomplete.List>
        </Autocomplete.Root>
      ))
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Banana' }))
      flush()
      expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe('Banana')
      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    it('closes popup imperatively via actionsRef callback close()', () => {
      let actions: Autocomplete.Root.Actions | undefined
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <TestAutocomplete
          defaultOpen
          actionsRef={(a) => {
            actions = a
          }}
          onOpenChange={onOpenChange}
        />
      ))
      flush()

      expect(screen.getByRole('listbox')).toBeTruthy()
      actions?.close()
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
      expect(onOpenChange).toHaveBeenCalledWith(
        false,
        expect.objectContaining({ reason: 'imperative-action' }),
      )
    })

    it('does not call onOpenChange when actionsRef close() is called while closed', () => {
      let actions: Autocomplete.Root.Actions | undefined
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <TestAutocomplete
          actionsRef={(a) => {
            actions = a
          }}
          onOpenChange={onOpenChange}
        />
      ))
      flush()

      actions?.close()
      flush()
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('supports callback actionsRef', () => {
      let actions: Autocomplete.Root.Actions | undefined
      render(() => (
        <TestAutocomplete
          defaultOpen
          actionsRef={(a) => {
            actions = a
          }}
        />
      ))
      flush()

      expect(screen.getByRole('listbox')).toBeTruthy()
      actions?.close()
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('ignores actionsRef unmount() while the popup is open', () => {
      let actions: Autocomplete.Root.Actions | undefined
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      const onOpenChangeComplete = vi.fn<(open: boolean) => void>()
      render(() => (
        <TestAutocomplete
          defaultOpen
          actionsRef={(a) => {
            actions = a
          }}
          onOpenChange={onOpenChange}
          onOpenChangeComplete={onOpenChangeComplete}
        />
      ))
      flush()
      const popup = screen.getByRole('listbox')

      actions?.unmount()
      flush()
      expect(screen.getByRole('listbox')).toBe(popup)
      expect(screen.getByRole('combobox').getAttribute('aria-expanded')).toBe('true')
      expect(onOpenChange).not.toHaveBeenCalled()
      expect(onOpenChangeComplete).not.toHaveBeenCalledWith(false)
    })

    it('defers onOpenChangeComplete(false) until actionsRef unmount() after an opt-out', () => {
      let actions: Autocomplete.Root.Actions | undefined
      const onOpenChangeComplete = vi.fn<(open: boolean) => void>()
      render(() => (
        <TestAutocomplete
          defaultOpen
          actionsRef={(a) => {
            actions = a
          }}
          onOpenChangeComplete={onOpenChangeComplete}
          onOpenChange={(nextOpen, details) => {
            if (!nextOpen) {
              details.preventUnmountOnClose()
            }
          }}
        />
      ))
      flush()

      actions?.close()
      flush()
      expect(screen.queryByRole('listbox')).not.toBeNull()
      expect(onOpenChangeComplete).not.toHaveBeenCalledWith(false)

      actions?.unmount()
      actions?.unmount()
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
      expect(onOpenChangeComplete.mock.calls.filter(([o]) => !o)).toHaveLength(1)
    })

    it('ignores an opt-out on a canceled close', () => {
      let cancel = true
      let actions: Autocomplete.Root.Actions | undefined
      render(() => (
        <TestAutocomplete
          defaultOpen
          actionsRef={(a) => {
            actions = a
          }}
          onOpenChange={(nextOpen, details) => {
            if (!nextOpen && cancel) {
              details.preventUnmountOnClose()
              details.cancel()
            }
          }}
        />
      ))
      flush()

      actions?.close()
      flush()
      expect(screen.getByRole('combobox').getAttribute('aria-expanded')).toBe('true')
      cancel = false
      actions?.close()
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('supports preventUnmountOnClose and actionsRef unmount()', () => {
      let actions: Autocomplete.Root.Actions | undefined
      render(() => (
        <TestAutocomplete
          defaultOpen
          actionsRef={(a) => {
            actions = a
          }}
          onOpenChange={(nextOpen, details) => {
            if (!nextOpen) {
              details.preventUnmountOnClose()
            }
          }}
        />
      ))
      flush()

      expect(screen.getByRole('listbox')).toBeTruthy()
      actions?.close()
      flush()
      actions?.unmount()
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('exposes the orientation attribute rendered by Separator', () => {
      render(() => (
        <Autocomplete.Root items={FRUITS} defaultOpen>
          <Autocomplete.Input />
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.List>
                  <Autocomplete.Item value="Apple">Apple</Autocomplete.Item>
                  <Autocomplete.Separator data-testid="sep" orientation="horizontal" />
                  <Autocomplete.Item value="Banana">Banana</Autocomplete.Item>
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      ))
      flush()

      const sep = screen.getByTestId('sep')
      expect(sep.getAttribute('role')).toBe('separator')
      expect(sep.getAttribute('aria-orientation')).toBe('horizontal')
    })

    it('renders Status region inside popup', () => {
      render(() => <TestAutocomplete defaultOpen withStatus />)
      flush()
      expect(screen.getByText('Results updated')).toBeTruthy()
    })

    it('renders InputGroup wrapping input and trigger without data-placeholder', () => {
      render(() => (
        <Autocomplete.Root items={FRUITS}>
          <Autocomplete.InputGroup data-testid="group">
            <Autocomplete.Input />
            <Autocomplete.Trigger data-testid="trigger">Toggle</Autocomplete.Trigger>
          </Autocomplete.InputGroup>
        </Autocomplete.Root>
      ))
      flush()

      expect(screen.getByTestId('group').hasAttribute('data-placeholder')).toBe(false)
      expect(screen.getByTestId('trigger').hasAttribute('data-placeholder')).toBe(false)
    })

    it('forwards inputRef prop to the hidden HTMLInputElement', () => {
      let inputEl: HTMLInputElement | null = null
      render(() => (
        <TestAutocomplete
          inputRef={(el) => {
            inputEl = el
          }}
        />
      ))
      flush()

      expect(inputEl).toBeInstanceOf(HTMLInputElement)
      expect(inputEl).not.toBe(screen.getByRole('combobox'))
      expect((inputEl as unknown as HTMLInputElement).getAttribute('aria-hidden')).toBe('true')
    })
  })

  describe('keyboard interactions', () => {
    it('opens popup with ArrowDown when closed', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestAutocomplete onOpenChange={onOpenChange} />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()

      expect(screen.getByRole('listbox')).toBeTruthy()
      expect(onOpenChange).toHaveBeenCalledWith(
        true,
        expect.objectContaining({ reason: 'list-navigation' }),
      )
    })

    it('opens popup with ArrowUp when closed', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestAutocomplete onOpenChange={onOpenChange} />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowUp' })
      flush()

      expect(screen.getByRole('listbox')).toBeTruthy()
      expect(onOpenChange).toHaveBeenCalledWith(
        true,
        expect.objectContaining({ reason: 'list-navigation' }),
      )
    })

    it('navigates items with ArrowDown and ArrowUp and loops by default', () => {
      render(() => <TestAutocomplete items={['A', 'B', 'C']} defaultOpen />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(screen.getByRole('option', { name: 'A' }).hasAttribute('data-highlighted')).toBe(true)

      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(screen.getByRole('option', { name: 'B' }).hasAttribute('data-highlighted')).toBe(true)

      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(screen.getByRole('option', { name: 'C' }).hasAttribute('data-highlighted')).toBe(true)

      // Passes through input (no highlight) before looping back to A
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(screen.getByRole('option', { name: 'A' }).hasAttribute('data-highlighted')).toBe(false)
      expect(screen.getByRole('option', { name: 'C' }).hasAttribute('data-highlighted')).toBe(false)

      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(screen.getByRole('option', { name: 'A' }).hasAttribute('data-highlighted')).toBe(true)

      // Passes through input before looping backwards to C
      fireEvent.keyDown(input, { key: 'ArrowUp' })
      flush()
      expect(screen.getByRole('option', { name: 'A' }).hasAttribute('data-highlighted')).toBe(false)

      fireEvent.keyDown(input, { key: 'ArrowUp' })
      flush()
      expect(screen.getByRole('option', { name: 'C' }).hasAttribute('data-highlighted')).toBe(true)
    })

    it('does not loop focus when loopFocus={false}', () => {
      render(() => <TestAutocomplete items={['A', 'B']} loopFocus={false} defaultOpen />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(screen.getByRole('option', { name: 'B' }).hasAttribute('data-highlighted')).toBe(true)

      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(screen.getByRole('option', { name: 'B' }).hasAttribute('data-highlighted')).toBe(true)
    })

    it('skips disabled items during keyboard navigation', () => {
      render(() => <TestAutocomplete items={['Apple', 'Disabled', 'Banana']} defaultOpen />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(screen.getByRole('option', { name: 'Apple' }).hasAttribute('data-highlighted')).toBe(
        true,
      )

      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(screen.getByRole('option', { name: 'Banana' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })

    it('moves input caret with Home and End without changing list highlight', () => {
      render(() => <TestAutocomplete defaultOpen defaultValue="ap" />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(screen.getByRole('option', { name: 'Apple' }).hasAttribute('data-highlighted')).toBe(
        true,
      )

      fireEvent.keyDown(input, { key: 'End' })
      flush()
      expect(input.selectionStart).toBe(2)
      expect(screen.getByRole('option', { name: 'Apple' }).hasAttribute('data-highlighted')).toBe(
        true,
      )

      fireEvent.keyDown(input, { key: 'Home' })
      flush()
      expect(input.selectionStart).toBe(0)
      expect(screen.getByRole('option', { name: 'Apple' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })

    it('closes popup on Escape and fires escape-key reason', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestAutocomplete defaultOpen onOpenChange={onOpenChange} />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'Escape' })
      flush()

      expect(screen.queryByRole('listbox')).toBeNull()
      expect(onOpenChange).toHaveBeenCalledWith(
        false,
        expect.objectContaining({ reason: 'escape-key' }),
      )
    })

    it('preserves typed value when popup is dismissed with Escape', () => {
      render(() => <TestAutocomplete />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.input(input, { target: { value: 'Ban' } })
      flush()
      expect(screen.getByRole('listbox')).toBeTruthy()

      fireEvent.keyDown(input, { key: 'Escape' })
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
      expect(input.value).toBe('Ban')
    })

    it('commits highlighted item on Enter and closes popup', () => {
      render(() => <TestAutocomplete defaultOpen />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      fireEvent.keyDown(input, { key: 'Enter' })
      flush()

      expect(input.value).toBe('Apricot')
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('commits highlighted item when Enter is pressed on the List element', () => {
      render(() => <TestAutocomplete defaultOpen />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()

      const list = screen.getByRole('listbox')
      fireEvent.keyDown(list, { key: 'Enter' })
      flush()

      expect(input.value).toBe('Apple')
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('closes popup on focus-out blur to an outside element', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <div>
          <TestAutocomplete defaultOpen onOpenChange={onOpenChange} />
          <button type="button" data-testid="outside">
            Outside
          </button>
        </div>
      ))
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      const outside = screen.getByTestId('outside')
      fireEvent.blur(input, { relatedTarget: outside })
      flush()

      expect(screen.queryByRole('listbox')).toBeNull()
      expect(onOpenChange).toHaveBeenCalledWith(
        false,
        expect.objectContaining({ reason: 'focus-out' }),
      )
    })

    it('keeps popup and query when the browser window loses focus', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <div>
          <TestAutocomplete onOpenChange={onOpenChange} />
          <button type="button" data-testid="outside">
            Outside
          </button>
        </div>
      ))
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      input.focus()
      fireEvent.input(input, { target: { value: 'ap' } })
      expect(screen.getByRole('listbox')).toBeTruthy()
      onOpenChange.mockClear()

      // Clicking outside the browser blurs the input without focusing another element.
      const hasFocus = vi.spyOn(document, 'hasFocus').mockReturnValue(false)
      try {
        fireEvent.blur(input, { relatedTarget: null })
      } finally {
        hasFocus.mockRestore()
      }

      expect(screen.getByRole('listbox')).toBeTruthy()
      expect(input.value).toBe('ap')
      expect(onOpenChange).not.toHaveBeenCalled()

      // Focus moving to another element on the page still closes it.
      fireEvent.blur(input, { relatedTarget: screen.getByTestId('outside') })
      expect(screen.queryByRole('listbox')).toBeNull()
      expect(onOpenChange).toHaveBeenCalledWith(
        false,
        expect.objectContaining({ reason: 'focus-out' }),
      )
    })

    it('keeps popup open when focus moves to trigger button', () => {
      render(() => <TestAutocomplete defaultOpen withTrigger />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      const trigger = screen.getByTestId('trigger')
      fireEvent.blur(input, { relatedTarget: trigger })
      flush()

      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    it('buffers IME composition until compositionEnd before committing input', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestAutocomplete onValueChange={onValueChange} />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.compositionStart(input, { target: { value: '' } })
      fireEvent.input(input, { target: { value: 'a' } })
      fireEvent.input(input, { target: { value: 'ap' } })
      flush()
      expect(onValueChange).not.toHaveBeenCalled()

      fireEvent.compositionEnd(input, { target: { value: 'ap' } })
      flush()
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange).toHaveBeenCalledWith(
        'ap',
        expect.objectContaining({ reason: 'input-change' }),
      )
    })

    it('ignores keyDown events while event.isComposing is true', () => {
      render(() => <TestAutocomplete defaultOpen />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowDown', isComposing: true })
      flush()

      expect(screen.getByRole('option', { name: 'Apple' }).hasAttribute('data-highlighted')).toBe(
        false,
      )
    })

    it('does not close inline list on Escape', () => {
      render(() => (
        <Autocomplete.Root items={FRUITS} inline>
          <Autocomplete.Input />
          <Autocomplete.List>
            {(item: string) => <Autocomplete.Item value={item}>{item}</Autocomplete.Item>}
          </Autocomplete.List>
        </Autocomplete.Root>
      ))
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'Escape' })
      flush()

      expect(screen.getByRole('listbox')).toBeTruthy()
    })
  })

  describe('disabled & readOnly', () => {
    it('disables input and prevents opening via click or keyboard when disabled', () => {
      render(() => <TestAutocomplete disabled openOnInputClick withTrigger />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(input.disabled).toBe(true)
      expect(input.hasAttribute('data-disabled')).toBe(true)

      fireEvent.click(input)
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.click(screen.getByTestId('trigger'))
      flush()

      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('prevents input changes and clear when disabled', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <TestAutocomplete disabled defaultValue="Apple" onValueChange={onValueChange} withClear />
      ))
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'Banana' } })
      fireEvent.click(screen.getByTestId('clear'))
      flush()

      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('exposes aria-readonly and aria-autocomplete="none" when readOnly', () => {
      render(() => <TestAutocomplete readOnly mode="both" />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(input.readOnly).toBe(true)
      expect(input.getAttribute('aria-readonly')).toBe('true')
      expect(input.getAttribute('aria-autocomplete')).toBe('none')
      expect(input.hasAttribute('data-readonly')).toBe(true)
    })

    it('opens the list with arrow keys but does not commit on item press when readOnly', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestAutocomplete readOnly defaultValue="Apple" onValueChange={onValueChange} />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(screen.getByRole('listbox')).toBeTruthy()

      fireEvent.click(screen.getByRole('option', { name: 'Apple' }))
      flush()
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('does not fill the input with highlighted item in mode="both" when readOnly', () => {
      render(() => <TestAutocomplete readOnly mode="both" defaultOpen />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()

      expect(input.value).toBe('')
    })

    it('ignores typing and clear button when readOnly', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <TestAutocomplete readOnly defaultValue="Apple" onValueChange={onValueChange} withClear />
      ))
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'Banana' } })
      fireEvent.click(screen.getByTestId('clear'))
      flush()

      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('object items, groups & hooks', () => {
    it('filters and displays using label for {label} objects', () => {
      const items = [
        { id: 1, label: 'Red Apple' },
        { id: 2, label: 'Yellow Banana' },
      ]
      render(() => <TestAutocomplete items={items} />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.input(input, { target: { value: 'yellow' } })
      flush()

      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Yellow Banana'])
      fireEvent.click(screen.getByRole('option', { name: 'Yellow Banana' }))
      flush()
      expect(input.value).toBe('Yellow Banana')
    })

    it('uses itemToStringValue when object lacks label', () => {
      const items = [
        { code: 'US', name: 'United States' },
        { code: 'JP', name: 'Japan' },
      ]
      render(() => (
        <TestAutocomplete
          items={items}
          itemToStringValue={(item: { code: string; name: string }) => item.name}
        />
      ))
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.input(input, { target: { value: 'jap' } })
      flush()

      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Japan'])
      fireEvent.click(screen.getByRole('option', { name: 'Japan' }))
      flush()
      expect(input.value).toBe('Japan')
    })

    it('filters and displays using value for {value} objects', () => {
      const items = [{ value: 'alpha-val' }, { value: 'beta-val' }]
      render(() => <TestAutocomplete items={items} />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.input(input, { target: { value: 'beta' } })
      flush()

      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['beta-val'])
      fireEvent.click(screen.getByRole('option', { name: 'beta-val' }))
      flush()
      expect(input.value).toBe('beta-val')
    })

    it('filters grouped items and hides empty groups', () => {
      const groups = [
        { value: 'Citrus', items: ['Orange', 'Lemon'] },
        { value: 'Berries', items: ['Strawberry', 'Blueberry'] },
      ]
      render(() => (
        <Autocomplete.Root items={groups} defaultOpen>
          <Autocomplete.Input />
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.List>
                  {(group: { value: string; items: Array<string> }) => (
                    <Autocomplete.Group items={group.items}>
                      <Autocomplete.GroupLabel>{group.value}</Autocomplete.GroupLabel>
                      <Autocomplete.Collection>
                        {(item: string) => (
                          <Autocomplete.Item value={item}>{item}</Autocomplete.Item>
                        )}
                      </Autocomplete.Collection>
                    </Autocomplete.Group>
                  )}
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      ))
      flush()

      expect(screen.getByText('Citrus')).toBeTruthy()
      expect(screen.getByText('Berries')).toBeTruthy()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.input(input, { target: { value: 'berry' } })
      flush()

      expect(screen.queryByText('Citrus')).toBeNull()
      expect(screen.getByText('Berries')).toBeTruthy()
      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
        'Strawberry',
        'Blueberry',
      ])
    })

    it('respects limit across grouped items', () => {
      const groups = [
        { value: 'Group 1', items: ['A1', 'A2'] },
        { value: 'Group 2', items: ['B1', 'B2'] },
      ]
      render(() => (
        <Autocomplete.Root items={groups} limit={3} defaultOpen>
          <Autocomplete.Input />
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.List>
                  {(group: { value: string; items: Array<string> }) => (
                    <Autocomplete.Group items={group.items}>
                      <Autocomplete.GroupLabel>{group.value}</Autocomplete.GroupLabel>
                      <Autocomplete.Collection>
                        {(item: string) => (
                          <Autocomplete.Item value={item}>{item}</Autocomplete.Item>
                        )}
                      </Autocomplete.Collection>
                    </Autocomplete.Group>
                  )}
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      ))
      flush()

      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['A1', 'A2', 'B1'])
    })

    it('exposes useFilteredItems hook returning current filtered items', () => {
      function FilteredCount() {
        return <span data-testid="count">{Autocomplete.useFilteredItems().length}</span>
      }

      render(() => (
        <Autocomplete.Root items={FRUITS} defaultOpen>
          <Autocomplete.Input />
          <FilteredCount />
        </Autocomplete.Root>
      ))
      flush()

      expect(screen.getByTestId('count').textContent).toBe('6')
      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'ap' } })
      flush()
      expect(screen.getByTestId('count').textContent).toBe('2')
    })

    it('exposes useFilter utility with contains, startsWith, and endsWith', () => {
      const filter = Autocomplete.useFilter()
      expect(filter.contains('Apple', 'ppl')).toBe(true)
      expect(filter.startsWith('Apple', 'app')).toBe(true)
      expect(filter.startsWith('Apple', 'ple')).toBe(false)
      expect(filter.endsWith('Apple', 'ple')).toBe(true)
      expect(filter.endsWith('Apple', 'app')).toBe(false)
    })

    it('supports grid mode with role="grid" and role="gridcell"', () => {
      render(() => (
        <Autocomplete.Root items={FRUITS} grid defaultOpen>
          <Autocomplete.Input />
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.List>
                  <Autocomplete.Row>
                    <Autocomplete.Item value="Apple">Apple</Autocomplete.Item>
                    <Autocomplete.Item value="Banana">Banana</Autocomplete.Item>
                  </Autocomplete.Row>
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      ))
      flush()

      const input = screen.getByRole('combobox')
      expect(input.getAttribute('aria-haspopup')).toBe('grid')
      expect(screen.getByRole('grid')).toBeTruthy()
      expect(screen.getAllByRole('gridcell')).toHaveLength(2)
    })
  })

  describe('form integration', () => {
    it('submits the typed input value when name is provided on Autocomplete.Root', () => {
      let submittedValue: FormDataEntryValue | null = null
      render(() => (
        <form
          data-testid="form"
          onSubmit={(e) => {
            e.preventDefault()
            submittedValue = new FormData(e.currentTarget).get('fruit')
          }}
        >
          <TestAutocomplete name="fruit" defaultValue="Mango" />
          <button type="submit">Submit</button>
        </form>
      ))
      flush()

      fireEvent.submit(screen.getByTestId('form'))
      expect(submittedValue).toBe('Mango')
    })

    it('submits the typed input value when wrapped in Field.Root', () => {
      let submittedValue: FormDataEntryValue | null = null
      render(() => (
        <Form
          data-testid="form"
          onSubmit={(e) => {
            e.preventDefault()
            submittedValue = new FormData(e.currentTarget).get('tag')
          }}
        >
          <Field.Root name="tag">
            <TestAutocomplete items={TAGS} defaultValue="Vitest" />
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))
      flush()

      fireEvent.submit(screen.getByTestId('form'))
      expect(submittedValue).toBe('Vitest')
    })

    it('associates input with external form via form prop', () => {
      render(() => (
        <div>
          <form id="external-form" />
          <TestAutocomplete form="external-form" name="search" />
        </div>
      ))
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(input.getAttribute('form')).toBe('external-form')
    })

    it('resets input value to defaultValue on native form reset', () => {
      render(() => (
        <form data-testid="form">
          <TestAutocomplete name="fruit" defaultValue="Apple" />
        </form>
      ))
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.input(input, { target: { value: 'Cherry' } })
      flush()
      expect(input.value).toBe('Cherry')

      ;(screen.getByTestId('form') as HTMLFormElement).reset()
      flush()
      expect(input.value).toBe('Apple')
    })

    it('sets required attribute on the visible input when required is true', () => {
      render(() => (
        <form>
          <TestAutocomplete name="fruit" required />
        </form>
      ))
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(input.required).toBe(true)
      expect(input.getAttribute('aria-required')).toBe('true')
      expect(input.hasAttribute('data-required')).toBe(true)
    })

    it('allows Enter to bubble when no item is highlighted', () => {
      const handleKeyDown = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <div onKeyDown={handleKeyDown}>
          <TestAutocomplete defaultOpen />
        </div>
      ))
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'Enter' })
      flush()

      expect(handleKeyDown).toHaveBeenCalledTimes(1)
    })

    it('submits updated value after selecting an item from the list', () => {
      let submittedValue: FormDataEntryValue | null = null
      render(() => (
        <form
          data-testid="form"
          onSubmit={(e) => {
            e.preventDefault()
            submittedValue = new FormData(e.currentTarget).get('fruit')
          }}
        >
          <TestAutocomplete name="fruit" defaultOpen />
        </form>
      ))
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Date' }))
      flush()

      fireEvent.submit(screen.getByTestId('form'))
      expect(submittedValue).toBe('Date')
    })

    it('does not render an extra hidden input in autocomplete selectionMode="none"', () => {
      const { container } = render(() => <TestAutocomplete name="fruit" defaultValue="Apple" />)
      flush()

      const namedInputs = container.querySelectorAll('input[name="fruit"]')
      expect(namedInputs).toHaveLength(1)
      expect(namedInputs[0]).toBe(screen.getByRole('combobox'))
    })

    it('submits inline input value through native FormData', () => {
      let submittedValue: FormDataEntryValue | null = null
      render(() => (
        <form
          data-testid="form"
          onSubmit={(e) => {
            e.preventDefault()
            submittedValue = new FormData(e.currentTarget).get('query')
          }}
        >
          <Autocomplete.Root items={FRUITS} name="query" defaultValue="Apricot" inline>
            <Autocomplete.Input />
            <Autocomplete.List>
              {(item: string) => <Autocomplete.Item value={item}>{item}</Autocomplete.Item>}
            </Autocomplete.List>
          </Autocomplete.Root>
        </form>
      ))
      flush()

      fireEvent.submit(screen.getByTestId('form'))
      expect(submittedValue).toBe('Apricot')
    })
  })

  describe('field integration', () => {
    it('inherits disabled state from Field.Root', () => {
      render(() => (
        <Field.Root disabled>
          <TestAutocomplete />
        </Field.Root>
      ))
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(input.disabled).toBe(true)
      expect(input.hasAttribute('data-disabled')).toBe(true)
    })

    it('sets [data-touched] after input loses focus', () => {
      render(() => (
        <Field.Root data-testid="field">
          <TestAutocomplete />
        </Field.Root>
      ))
      flush()

      const field = screen.getByTestId('field')
      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(field.hasAttribute('data-touched')).toBe(false)
      expect(input.hasAttribute('data-touched')).toBe(false)

      input.focus()
      fireEvent.blur(input)
      flush()

      expect(field.hasAttribute('data-touched')).toBe(true)
      expect(input.hasAttribute('data-touched')).toBe(true)
    })

    it('sets [data-dirty] when input value changes from initial value', () => {
      render(() => (
        <Field.Root data-testid="field">
          <TestAutocomplete defaultValue="Apple" />
        </Field.Root>
      ))
      flush()

      const field = screen.getByTestId('field')
      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(field.hasAttribute('data-dirty')).toBe(false)

      fireEvent.input(input, { target: { value: 'Banana' } })
      flush()
      expect(field.hasAttribute('data-dirty')).toBe(true)
      expect(input.hasAttribute('data-dirty')).toBe(true)

      fireEvent.input(input, { target: { value: 'Apple' } })
      flush()
      expect(field.hasAttribute('data-dirty')).toBe(false)
    })

    it('sets [data-filled] when input has content and clears when emptied', () => {
      render(() => (
        <Field.Root data-testid="field">
          <TestAutocomplete />
        </Field.Root>
      ))
      flush()

      const field = screen.getByTestId('field')
      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(field.hasAttribute('data-filled')).toBe(false)

      fireEvent.input(input, { target: { value: 'a' } })
      flush()
      expect(field.hasAttribute('data-filled')).toBe(true)
      expect(input.hasAttribute('data-filled')).toBe(true)

      fireEvent.input(input, { target: { value: '' } })
      flush()
      expect(field.hasAttribute('data-filled')).toBe(false)
    })

    it('sets [data-filled] initially when defaultValue is non-empty', () => {
      render(() => (
        <Field.Root data-testid="field">
          <TestAutocomplete defaultValue="Cherry" />
        </Field.Root>
      ))
      flush()

      expect(screen.getByTestId('field').hasAttribute('data-filled')).toBe(true)
      expect(screen.getByRole('combobox').hasAttribute('data-filled')).toBe(true)
    })

    it('sets [data-focused] while input is focused', () => {
      render(() => (
        <Field.Root data-testid="field">
          <TestAutocomplete />
        </Field.Root>
      ))
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(input.hasAttribute('data-focused')).toBe(false)

      fireEvent.focus(input)
      flush()
      expect(input.hasAttribute('data-focused')).toBe(true)

      fireEvent.blur(input)
      flush()
      expect(input.hasAttribute('data-focused')).toBe(false)
    })

    it('sets [data-invalid] when Field.Root is invalid', () => {
      render(() => (
        <Field.Root invalid data-testid="field">
          <TestAutocomplete />
        </Field.Root>
      ))
      flush()

      expect(screen.getByRole('combobox').hasAttribute('data-invalid')).toBe(true)
      expect(screen.getByTestId('field').hasAttribute('data-invalid')).toBe(true)
    })

    it('validates on blur with Field.Root validate prop', () => {
      render(() => (
        <Field.Root
          validationMode="onBlur"
          validate={(val) => (val === 'bad' ? 'Invalid choice' : null)}
        >
          <TestAutocomplete defaultValue="bad" />
          <Field.Error />
        </Field.Root>
      ))
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.focus(input)
      fireEvent.blur(input)
      flush()

      expect(screen.getByText('Invalid choice')).toBeTruthy()
      expect(input.hasAttribute('data-invalid')).toBe(true)
    })

    it('marks field valid after passing validation on blur', () => {
      render(() => (
        <Field.Root validationMode="onBlur" validate={(val) => (val === '' ? 'Required' : null)}>
          <TestAutocomplete defaultValue="Apple" />
        </Field.Root>
      ))
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.focus(input)
      fireEvent.blur(input)
      flush()

      expect(input.hasAttribute('data-valid')).toBe(true)
    })

    it('renders Field.Label and Field.Description alongside Autocomplete.Input', () => {
      render(() => (
        <Field.Root>
          <Field.Label>Favorite fruit</Field.Label>
          <TestAutocomplete />
          <Field.Description>Pick a fruit from the list</Field.Description>
        </Field.Root>
      ))
      flush()

      expect(screen.getByText('Favorite fruit')).toBeTruthy()
      expect(screen.getByText('Pick a fruit from the list')).toBeTruthy()
      expect(screen.getByRole('combobox', { name: 'Favorite fruit' })).toBeTruthy()
    })
  })

  describe('accessibility & state attributes', () => {
    it('sets role="combobox", aria-expanded, and aria-controls on input', () => {
      render(() => <TestAutocomplete openOnInputClick />)
      flush()

      const input = screen.getByRole('combobox')
      expect(input.getAttribute('aria-expanded')).toBe('false')
      expect(input.getAttribute('aria-controls')).toBeNull()
      expect(input.getAttribute('aria-haspopup')).toBe('listbox')

      fireEvent.click(input)
      flush()

      const list = screen.getByRole('listbox')
      expect(input.getAttribute('aria-expanded')).toBe('true')
      expect(input.getAttribute('aria-controls')).toBe(list.id)
    })

    it('sets data-popup-open on input when popup is open', () => {
      render(() => <TestAutocomplete openOnInputClick />)
      flush()

      const input = screen.getByRole('combobox')
      expect(input.hasAttribute('data-popup-open')).toBe(false)

      fireEvent.click(input)
      flush()
      expect(input.hasAttribute('data-popup-open')).toBe(true)
    })

    it('sets data-list-empty on input when filtered list has no items', () => {
      render(() => <TestAutocomplete defaultOpen />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(input.hasAttribute('data-list-empty')).toBe(false)

      fireEvent.input(input, { target: { value: 'no-match' } })
      flush()
      expect(input.hasAttribute('data-list-empty')).toBe(true)
    })

    it('sets data-pressed on input during pointer down and clears on pointer up', () => {
      render(() => <TestAutocomplete />)
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.pointerDown(input)
      flush()
      expect(input.hasAttribute('data-pressed')).toBe(true)

      fireEvent.pointerUp(input)
      flush()
      expect(input.hasAttribute('data-pressed')).toBe(false)
    })

    it('supports custom id prop on Autocomplete.Root', () => {
      render(() => <TestAutocomplete id="my-ac" defaultOpen />)
      flush()

      const input = screen.getByRole('combobox')
      expect(input.id).toBe('my-ac')
      expect(screen.getByRole('listbox').id).toBe('my-ac-list')
    })

    it('supports function class and style on Autocomplete.Input', () => {
      render(() => (
        <TestAutocomplete
          openOnInputClick
          inputProps={{
            class: (s) => (s.open ? 'ac-open' : 'ac-closed'),
            style: (s) => ({ 'border-color': s.open ? 'blue' : 'gray' }),
          }}
        />
      ))
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(input.classList.contains('ac-closed')).toBe(true)

      fireEvent.click(input)
      flush()
      expect(input.classList.contains('ac-open')).toBe(true)
    })

    it('supports custom render prop on Autocomplete.Input', () => {
      render(() => (
        <TestAutocomplete
          defaultOpen
          inputProps={{
            render: (p, s) => (
              <input {...(p as Record<string, unknown>)} data-is-open={String(s.open)} />
            ),
          }}
        />
      ))
      flush()

      expect(screen.getByRole('combobox').getAttribute('data-is-open')).toBe('true')
    })

    it('supports function class and render prop on Autocomplete.Item', () => {
      render(() => (
        <Autocomplete.Root items={['Alpha']} defaultOpen>
          <Autocomplete.Input />
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.List>
                  <Autocomplete.Item
                    value="Alpha"
                    class={(s) => (s.highlighted ? 'hi' : 'idle')}
                    render={(p, s) => (
                      <div {...(p as Record<string, unknown>)} data-hi={String(s.highlighted)} />
                    )}
                  >
                    Alpha
                  </Autocomplete.Item>
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      ))
      flush()

      const item = screen.getByRole('option', { name: 'Alpha' })
      expect(item.classList.contains('idle')).toBe(true)

      fireEvent.mouseMove(item)
      flush()
      expect(item.classList.contains('hi')).toBe(true)
    })

    it('renders Autocomplete.Backdrop and Autocomplete.Arrow when popup is open', () => {
      render(() => (
        <Autocomplete.Root items={FRUITS} defaultOpen>
          <Autocomplete.Input />
          <Autocomplete.Portal>
            <Autocomplete.Backdrop data-testid="backdrop" />
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.Arrow data-testid="arrow" />
                <Autocomplete.List>
                  {(item: string) => <Autocomplete.Item value={item}>{item}</Autocomplete.Item>}
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      ))
      flush()

      expect(screen.getByTestId('backdrop')).toBeTruthy()
      expect(screen.getByTestId('arrow')).toBeTruthy()
    })

    it('renders Autocomplete.Icon inside trigger', () => {
      render(() => (
        <Autocomplete.Root items={FRUITS}>
          <Autocomplete.Input />
          <Autocomplete.Trigger>
            <Autocomplete.Icon data-testid="icon">v</Autocomplete.Icon>
          </Autocomplete.Trigger>
        </Autocomplete.Root>
      ))
      flush()

      const icon = screen.getByTestId('icon')
      expect(icon.getAttribute('aria-hidden')).toBe('true')
      expect(icon.textContent).toBe('v')
    })

    it('sets aria-readonly on listbox when readOnly is true', () => {
      render(() => <TestAutocomplete readOnly defaultOpen />)
      flush()

      expect(screen.getByRole('listbox').getAttribute('aria-readonly')).toBe('true')
    })

    it('sets autocomplete="off" on input by default', () => {
      render(() => <TestAutocomplete />)
      flush()

      expect(screen.getByRole('combobox').getAttribute('autocomplete')).toBe('off')
    })

    it('allows overriding input autocomplete attribute directly on Autocomplete.Input', () => {
      render(() => <TestAutocomplete inputProps={{ autocomplete: 'country-name' }} />)
      flush()

      expect(screen.getByRole('combobox').getAttribute('autocomplete')).toBe('country-name')
    })

    it('sets tabindex="0" on highlighted item and "-1" on non-highlighted items', () => {
      render(() => <TestAutocomplete items={['A', 'B']} defaultOpen />)
      flush()

      const a = screen.getByRole('option', { name: 'A' })
      const b = screen.getByRole('option', { name: 'B' })
      expect(a.getAttribute('tabindex')).toBe('-1')
      expect(b.getAttribute('tabindex')).toBe('-1')

      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' })
      flush()
      expect(a.getAttribute('tabindex')).toBe('0')
      expect(b.getAttribute('tabindex')).toBe('-1')
    })

    it('keeps focus on input when clicking an option (mousedown preventDefault)', () => {
      render(() => <TestAutocomplete defaultOpen />)
      flush()

      const option = screen.getByRole('option', { name: 'Apple' })
      expect(fireEvent.mouseDown(option)).toBe(false)
    })

    it('handles empty items array gracefully', () => {
      render(() => <TestAutocomplete items={[]} defaultOpen withEmpty />)
      flush()

      expect(screen.queryAllByRole('option')).toHaveLength(0)
      expect(screen.getByText('No results')).toBeTruthy()
    })

    it('supports static children items without items prop', () => {
      render(() => (
        <Autocomplete.Root defaultOpen>
          <Autocomplete.Input />
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.List>
                  <Autocomplete.Item value="One">One</Autocomplete.Item>
                  <Autocomplete.Item value="Two">Two</Autocomplete.Item>
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      ))
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.click(screen.getByRole('option', { name: 'Two' }))
      flush()
      expect(input.value).toBe('Two')
    })

    it('supports explicit index prop on Autocomplete.Item', () => {
      render(() => (
        <Autocomplete.Root defaultOpen>
          <Autocomplete.Input />
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.List>
                  <Autocomplete.Item index={0} value="First">
                    First
                  </Autocomplete.Item>
                  <Autocomplete.Item index={1} value="Second">
                    Second
                  </Autocomplete.Item>
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      ))
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(screen.getByRole('option', { name: 'First' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })

    it('reopens popup when typing after selecting an item', () => {
      render(() => <TestAutocomplete defaultOpen />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.click(screen.getByRole('option', { name: 'Apple' }))
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()

      fireEvent.input(input, { target: { value: 'Ba' } })
      flush()
      expect(screen.getByRole('listbox')).toBeTruthy()
      expect(screen.getByRole('option', { name: 'Banana' })).toBeTruthy()
    })

    it('updates filtered list dynamically when items prop changes', () => {
      const [list, setList] = createSignal(['Alpha', 'Beta'])
      render(() => <TestAutocomplete items={list()} defaultOpen />)
      flush()

      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Alpha', 'Beta'])

      setList(['Gamma', 'Delta', 'Epsilon'])
      flush()
      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
        'Gamma',
        'Delta',
        'Epsilon',
      ])
    })

    it('calls onOpenChangeComplete when popup closes', () => {
      const onOpenChangeComplete = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestAutocomplete defaultOpen onOpenChangeComplete={onOpenChangeComplete} />)
      flush()

      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Escape' })
      flush()
      expect(onOpenChangeComplete).toHaveBeenCalledWith(false)
    })

    it('trims leading and trailing whitespace in filter query', () => {
      render(() => <TestAutocomplete />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.input(input, { target: { value: '  cherry  ' } })
      flush()

      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Cherry'])
    })

    it('renders modal popup state when modal is true', () => {
      render(() => <TestAutocomplete modal defaultOpen />)
      flush()

      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    it('supports custom id on Autocomplete.List reflected in aria-controls', () => {
      render(() => (
        <Autocomplete.Root items={FRUITS} defaultOpen>
          <Autocomplete.Input />
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.List id="custom-list-id">
                  {(item: string) => <Autocomplete.Item value={item}>{item}</Autocomplete.Item>}
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      ))
      flush()

      expect(screen.getByRole('combobox').getAttribute('aria-controls')).toBe('custom-list-id')
    })

    it('does not trigger highlight when pressing ArrowDown on empty list', () => {
      const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <TestAutocomplete items={[]} defaultOpen onItemHighlighted={onItemHighlighted} />
      ))
      flush()

      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' })
      flush()
      expect(onItemHighlighted).not.toHaveBeenCalled()
    })

    it('handles change event on input when value differs from current inputValue', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestAutocomplete onValueChange={onValueChange} />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.change(input, { target: { value: 'Date' } })
      flush()

      expect(onValueChange).toHaveBeenCalledWith(
        'Date',
        expect.objectContaining({ reason: 'input-change' }),
      )
    })

    it('keeps input focused when Clear button is clicked', () => {
      render(() => <TestAutocomplete defaultValue="Apple" withClear />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.click(screen.getByTestId('clear'))
      flush()

      expect(document.activeElement).toBe(input)
    })

    it('clears active highlight when Clear button is clicked', () => {
      render(() => <TestAutocomplete defaultValue="Ap" defaultOpen withClear />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(screen.getByRole('option', { name: 'Apple' }).hasAttribute('data-highlighted')).toBe(
        true,
      )

      fireEvent.click(screen.getByTestId('clear'))
      flush()
      expect(input.getAttribute('aria-activedescendant')).toBeNull()
    })

    it('allows custom onKeyDown on Autocomplete.Input to call preventDefault', () => {
      const handleKeyDown = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestAutocomplete inputProps={{ onKeyDown: handleKeyDown }} />)
      flush()

      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'a' })
      expect(handleKeyDown).toHaveBeenCalledTimes(1)
    })

    it('supports defaultValue with mode="inline" and ArrowDown navigation', () => {
      render(() => <TestAutocomplete mode="inline" defaultValue="Ap" defaultOpen />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(input.value).toBe('Ap')

      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(input.value).toBe('Apple')
    })

    it('supports defaultValue with mode="none" without filtering out non-matching items', () => {
      render(() => <TestAutocomplete mode="none" defaultValue="NotInList" defaultOpen />)
      flush()

      expect(screen.getAllByRole('option')).toHaveLength(FRUITS.length)
    })

    it('supports ArrowUp when no item is highlighted to highlight the last item', () => {
      render(() => <TestAutocomplete items={['First', 'Middle', 'Last']} defaultOpen />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowUp' })
      flush()

      expect(screen.getByRole('option', { name: 'Last' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })

    it('does not move highlight with Home/End when input has non-empty text', () => {
      render(() => <TestAutocomplete defaultValue="a" defaultOpen />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'End' })
      flush()

      expect(input.getAttribute('aria-activedescendant')).toBeNull()
    })
  })
})

describe('audit D1: submitOnItemClick commits selection before submit', () => {
  it('submits the committed item text via FormData on mouse click and ArrowDown+Enter', () => {
    const submitted: Array<string> = []
    const { getByRole } = render(() => (
      <form
        onSubmit={(e) => {
          e.preventDefault()
          submitted.push(String(new FormData(e.currentTarget).get('query')))
        }}
      >
        <Autocomplete.Root
          name="query"
          items={['apple', 'apricot']}
          defaultValue="ap"
          defaultOpen
          submitOnItemClick
        >
          <Autocomplete.Input />
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.List>
                  {(item: string) => <Autocomplete.Item value={item}>{item}</Autocomplete.Item>}
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      </form>
    ))
    flush()

    fireEvent.click(screen.getByText('apple'))
    flush()
    expect(submitted).toEqual(['apple'])
    expect((getByRole('combobox') as HTMLInputElement).value).toBe('apple')

    // Reopen and select via ArrowDown + Enter
    const input = getByRole('combobox') as HTMLInputElement
    fireEvent.input(input, { target: { value: 'ap' } })
    flush()
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    flush()
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    flush()
    fireEvent.keyDown(input, { key: 'Enter' })
    flush()
    expect(submitted).toEqual(['apple', 'apricot'])
  })

  it('supports external form association and respects onValueChange cancellation', () => {
    const submitted: Array<string> = []
    let cancelNext = true
    render(() => (
      <div>
        <form
          id="ext-ac-form"
          onSubmit={(e) => {
            e.preventDefault()
            submitted.push(String(new FormData(e.currentTarget).get('query')))
          }}
        />
        <Autocomplete.Root
          form="ext-ac-form"
          name="query"
          items={['apple']}
          defaultValue="ap"
          defaultOpen
          submitOnItemClick
          onValueChange={(_val, details) => {
            if (cancelNext) {
              details.cancel()
            }
          }}
        >
          <Autocomplete.Input />
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.List>
                  {(item: string) => <Autocomplete.Item value={item}>{item}</Autocomplete.Item>}
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      </div>
    ))
    flush()

    fireEvent.click(screen.getByText('apple'))
    flush()
    expect(submitted).toEqual([])

    cancelNext = false
    fireEvent.click(screen.getByText('apple'))
    flush()
    expect(submitted).toEqual(['apple'])
  })
})

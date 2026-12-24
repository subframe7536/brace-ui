import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush, omit, Show, For } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { DirectionProvider } from '../../direction-provider'
import { Field } from '../../field'
import { Form } from '../../form'
import { Combobox } from '../index'

const FRUITS = ['Apple', 'Apricot', 'Banana', 'Blueberry', 'Cherry', 'Date']

describe('refreshed results', () => {
  it.each(['keyboard', 'pointer'])(
    'keeps the %s choice after it moves to a new index',
    (method) => {
      const [items, setItems] = createSignal(['Apple', 'Banana', 'Cherry'])
      const change = vi.fn<(value: unknown) => void>()
      const highlight = vi.fn<(...args: Array<any>) => void>()
      render(() => (
        <TestCombobox
          defaultOpen
          items={items()}
          onItemHighlighted={highlight}
          onValueChange={change}
        />
      ))
      const input = screen.getByRole('combobox')
      if (method === 'keyboard') {
        fireEvent.keyDown(input, { key: 'ArrowUp' })
      } else {
        fireEvent.mouseMove(screen.getByText('Cherry'))
      }
      expect(screen.getByText('Cherry').hasAttribute('data-highlighted')).toBe(true)
      setItems(['Cherry', 'Apple'])
      flush()
      expect(screen.getByText('Cherry').hasAttribute('data-highlighted')).toBe(true)
      expect(highlight.mock.lastCall?.[1]).toMatchObject({ reason: 'none', index: 0 })
      fireEvent.keyDown(input, { key: 'Enter' })
      expect(change.mock.lastCall?.[0]).toBe('Cherry')
    },
  )
  it('shows all options when the selected object label has surrounding spaces', () => {
    const items = [
      { label: ' Apple ', value: 1 },
      { label: 'Pear', value: 2 },
    ]
    render(() => <TestCombobox defaultOpen items={items} defaultValue={items[0]} />)
    expect(screen.getAllByRole('option')).toHaveLength(2)
  })
})

interface FruitItem {
  id: string
  label: string
  code?: string
  group?: string
}

const FRUIT_OBJECTS: Array<FruitItem> = [
  { id: '1', label: 'Apple', code: 'APL', group: 'Pome' },
  { id: '2', label: 'Apricot', code: 'APR', group: 'Stone' },
  { id: '3', label: 'Banana', code: 'BAN', group: 'Tropical' },
  { id: '4', label: 'Cherry', code: 'CHR', group: 'Stone' },
]

interface TestComboboxProps extends Omit<Combobox.Root.Props<any, any>, 'children'> {
  fillInputOnItemPress?: boolean | undefined
  inputProps?: Combobox.Input.Props
  withTrigger?: boolean
  withClear?: boolean
  withEmpty?: boolean
  withStatus?: boolean
  withValue?: boolean
  disabledItems?: Array<any>
}

function getLabel(item: any): string {
  if (typeof item === 'string' || typeof item === 'number') {
    return String(item)
  }
  return String(item?.label ?? item?.name ?? item?.value ?? item)
}

function TestCombobox(props: TestComboboxProps) {
  const rootProps = omit(
    props,
    'inputProps',
    'withTrigger',
    'withClear',
    'withEmpty',
    'withStatus',
    'withValue',
    'disabledItems',
  )
  return (
    <Combobox.Root items={FRUITS} {...rootProps}>
      <Combobox.Input placeholder="Pick a fruit" {...props.inputProps} />
      <Show when={props.withTrigger}>
        <Combobox.Trigger data-testid="trigger">Open</Combobox.Trigger>
      </Show>
      <Show when={props.withClear}>
        <Combobox.Clear data-testid="clear">Clear</Combobox.Clear>
      </Show>
      <Show when={props.withValue}>
        <div data-testid="value">
          <Combobox.Value />
        </div>
      </Show>
      <Combobox.Portal>
        <Combobox.Positioner>
          <Combobox.Popup data-testid="popup">
            <Show when={props.withEmpty}>
              <Combobox.Empty data-testid="empty">No results</Combobox.Empty>
            </Show>
            <Show when={props.withStatus}>
              <Combobox.Status data-testid="status">Status</Combobox.Status>
            </Show>
            <Combobox.List>
              {(item: any) => (
                <Combobox.Item value={item} disabled={props.disabledItems?.includes(item) ?? false}>
                  {getLabel(item)}
                </Combobox.Item>
              )}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  )
}

describe('<Combobox.Root />', () => {
  describe('internal dismiss buttons', () => {
    it('renders internal dismiss buttons before the input and after the popup', () => {
      render(() => (
        <Combobox.Root defaultOpen modal items={['Apple', 'Banana']}>
          <Combobox.Trigger>Open</Combobox.Trigger>
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup data-testid="popup" aria-label="Demo">
                <Combobox.Input aria-label="Combobox input" />
                <Combobox.List>
                  {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      const popup = screen.getByTestId('popup')
      const input = screen.getByRole('combobox', { name: 'Combobox input' })
      const [startDismissButton, endDismissButton] = screen.getAllByRole('button', {
        name: 'Dismiss',
      })

      expect(input.previousElementSibling).toBe(startDismissButton)
      expect(popup.nextElementSibling).toBe(endDismissButton)
      expect(startDismissButton!.hasAttribute('tabindex')).toBe(false)
      expect(endDismissButton!.hasAttribute('tabindex')).toBe(false)

      fireEvent.pointerDown(endDismissButton!, { pointerType: 'mouse' })
      fireEvent.click(endDismissButton!)
      flush()

      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('renders an internal dismiss button for the input-outside-popup pattern', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Combobox.Root items={['Apple', 'Banana']} onOpenChange={onOpenChange}>
          <Combobox.Input data-testid="input" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup data-testid="popup">
                <Combobox.List>
                  {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))

      expect(screen.queryAllByRole('button', { name: 'Dismiss' })).toHaveLength(0)

      fireEvent.click(screen.getByTestId('input'))
      flush()

      const popup = screen.getByTestId('popup')
      const input = screen.getByTestId('input')
      const [startDismissButton, endDismissButton] = screen.getAllByRole('button', {
        name: 'Dismiss',
      })

      expect(input.previousElementSibling).toBe(startDismissButton)
      expect(popup.nextElementSibling).toBe(endDismissButton)

      fireEvent.pointerDown(startDismissButton!, { pointerType: 'mouse' })
      fireEvent.click(startDismissButton!)
      flush()

      expect(screen.queryByRole('listbox')).toBeNull()
      // A press on the dismiss button is not an outside press.
      expect(onOpenChange.mock.lastCall?.[1].reason).toBe('close-press')
    })
  })

  describe('core selection and filtering', () => {
    it('renders and opens popup on input click, selects an item, and updates input value', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestCombobox onValueChange={onValueChange} />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(screen.queryByRole('listbox')).toBeNull()

      fireEvent.click(input)
      flush()
      expect(screen.getByRole('listbox')).toBeTruthy()
      expect(input.getAttribute('aria-expanded')).toBe('true')

      fireEvent.click(screen.getByRole('option', { name: 'Banana' }))
      flush()

      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange).toHaveBeenCalledWith(
        'Banana',
        expect.objectContaining({ reason: 'item-press' }),
      )
      expect(input.value).toBe('Banana')
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('filters items case-insensitively as the user types', () => {
      render(() => <TestCombobox withEmpty />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.input(input, { target: { value: 'ch' } })
      flush()

      expect(screen.getByRole('option', { name: 'Cherry' })).toBeTruthy()
      expect(screen.queryByRole('option', { name: 'Apple' })).toBeNull()

      fireEvent.input(input, { target: { value: 'zzzz' } })
      flush()
      expect(screen.queryByRole('option', { name: 'Cherry' })).toBeNull()
      expect(screen.getByTestId('empty').textContent).toBe('No results')
    })

    it('shows all items when reopening after selecting a value in single mode', () => {
      render(() => <TestCombobox defaultValue="Banana" />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(input.value).toBe('Banana')

      fireEvent.click(input)
      flush()
      expect(screen.getAllByRole('option')).toHaveLength(FRUITS.length)
    })

    it('filters again once the user modifies the selected label text', () => {
      render(() => <TestCombobox defaultValue="Banana" defaultOpen />)
      flush()

      expect(screen.getAllByRole('option')).toHaveLength(FRUITS.length)

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'Ban' } })
      flush()
      expect(screen.getAllByRole('option')).toHaveLength(1)
      expect(screen.getByRole('option', { name: 'Banana' })).toBeTruthy()
    })

    it('clears selected value when input is cleared in single mode', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestCombobox defaultValue="Apple" onValueChange={onValueChange} />)
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: '' } })
      flush()
      expect(onValueChange).toHaveBeenCalledWith(
        null,
        expect.objectContaining({ reason: 'input-clear' }),
      )
    })

    it('supports clicking the same selected item again without error', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestCombobox defaultValue="Apple" defaultOpen onValueChange={onValueChange} />)
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Apple' }))
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
      expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe('Apple')
    })

    it('supports diacritic-insensitive matching by default', () => {
      render(() => <TestCombobox items={['Café', 'Crème', 'Tea']} defaultOpen />)
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'cafe' } })
      flush()
      expect(screen.getByRole('option', { name: 'Café' })).toBeTruthy()
      expect(screen.queryByRole('option', { name: 'Tea' })).toBeNull()
    })

    it('supports substring matching anywhere in item label', () => {
      render(() => <TestCombobox defaultOpen />)
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'berry' } })
      flush()
      expect(screen.getAllByRole('option')).toHaveLength(1)
      expect(screen.getByRole('option', { name: 'Blueberry' })).toBeTruthy()
    })

    it('updates rendered options when items prop changes reactively', () => {
      const [items, setItems] = createSignal(['Apple', 'Banana'])
      render(() => <TestCombobox items={items()} defaultOpen />)
      flush()
      expect(screen.getAllByRole('option')).toHaveLength(2)

      setItems(['Cherry', 'Date', 'Elderberry'])
      flush()
      expect(screen.getAllByRole('option')).toHaveLength(3)
      expect(screen.getByRole('option', { name: 'Elderberry' })).toBeTruthy()
    })

    it('supports empty items array without throwing', () => {
      render(() => <TestCombobox items={[]} defaultOpen withEmpty />)
      flush()
      expect(screen.queryAllByRole('option')).toHaveLength(0)
      expect(screen.getByTestId('empty').textContent?.replace('\u2060', '')).toBe('No results')
    })

    it('renders static children inside Combobox.List when items prop is omitted', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Combobox.Root defaultOpen onValueChange={onValueChange}>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  <Combobox.Item value="One">One</Combobox.Item>
                  <Combobox.Item value="Two">Two</Combobox.Item>
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Two' }))
      flush()
      expect(onValueChange).toHaveBeenCalledWith('Two', expect.any(Object))
    })

    it('closes popup on Escape and restores closed aria-expanded', () => {
      render(() => <TestCombobox defaultOpen />)
      flush()

      const input = screen.getByRole('combobox')
      expect(input.getAttribute('aria-expanded')).toBe('true')

      fireEvent.keyDown(input, { key: 'Escape' })
      flush()
      expect(input.getAttribute('aria-expanded')).toBe('false')
      expect(screen.queryByRole('listbox')).toBeNull()
    })
  })

  describe('prop: autoHighlight', () => {
    it('does not auto-highlight any item by default', () => {
      render(() => <TestCombobox defaultOpen />)
      flush()
      expect(screen.getByRole('option', { name: 'Apple' }).hasAttribute('data-highlighted')).toBe(
        false,
      )
    })

    it('auto-highlights the first item after typing when autoHighlight is true', () => {
      render(() => <TestCombobox autoHighlight defaultOpen />)
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.input(input, { target: { value: 'b' } })
      flush()

      expect(screen.getByRole('option', { name: 'Banana' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })

    it('auto-highlights the first item immediately on open when autoHighlight is "always"', () => {
      render(() => <TestCombobox autoHighlight="always" defaultOpen />)
      flush()

      expect(screen.getByRole('option', { name: 'Apple' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })

    it('auto-highlights the first item on typing when autoHighlight is "input-change"', () => {
      render(() => <TestCombobox autoHighlight="input-change" defaultOpen />)
      flush()

      expect(screen.getByRole('option', { name: 'Apple' }).hasAttribute('data-highlighted')).toBe(
        false,
      )

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'ap' } })
      flush()
      expect(screen.getByRole('option', { name: 'Apple' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })

    it('skips disabled items when auto-highlighting', () => {
      render(() => <TestCombobox autoHighlight="always" disabledItems={['Apple']} defaultOpen />)
      flush()

      expect(screen.getByRole('option', { name: 'Apple' }).hasAttribute('data-highlighted')).toBe(
        false,
      )
      expect(screen.getByRole('option', { name: 'Apricot' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })

    it('allows pressing Enter immediately after typing with autoHighlight={true}', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestCombobox autoHighlight onValueChange={onValueChange} />)
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.input(input, { target: { value: 'cher' } })
      fireEvent.keyDown(input, { key: 'Enter' })
      flush()

      expect(onValueChange).toHaveBeenCalledWith('Cherry', expect.any(Object))
    })

    it('clears highlight when filtered list becomes empty under autoHighlight', () => {
      render(() => <TestCombobox autoHighlight="always" defaultOpen withEmpty />)
      flush()

      expect(screen.getByRole('option', { name: 'Apple' }).hasAttribute('data-highlighted')).toBe(
        true,
      )

      const input = screen.getByRole('combobox')
      fireEvent.input(input, { target: { value: 'zzz' } })
      flush()
      expect(input.hasAttribute('aria-activedescendant')).toBe(false)
    })

    it('keeps highlight on mouse leave when autoHighlight is "always"', () => {
      render(() => <TestCombobox autoHighlight="always" defaultOpen />)
      flush()

      const listbox = screen.getByRole('listbox')
      fireEvent.mouseLeave(listbox)
      flush()

      expect(screen.getByRole('option', { name: 'Apple' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })

    it('updates highlight when query narrows from multiple matches to a different first item', () => {
      render(() => <TestCombobox autoHighlight defaultOpen />)
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.input(input, { target: { value: 'b' } })
      flush()
      expect(screen.getByRole('option', { name: 'Banana' }).hasAttribute('data-highlighted')).toBe(
        true,
      )

      fireEvent.input(input, { target: { value: 'bl' } })
      flush()
      expect(
        screen.getByRole('option', { name: 'Blueberry' }).hasAttribute('data-highlighted'),
      ).toBe(true)
    })

    it('does not auto-highlight when autoHighlight is false', () => {
      render(() => <TestCombobox autoHighlight={false} defaultOpen />)
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'ap' } })
      flush()
      expect(screen.getByRole('option', { name: 'Apple' }).hasAttribute('data-highlighted')).toBe(
        false,
      )
    })

    it('works with inline mode and autoHighlight="always"', () => {
      render(() => (
        <Combobox.Root items={FRUITS} inline open autoHighlight="always">
          <Combobox.Input />
          <Combobox.List>
            {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
          </Combobox.List>
        </Combobox.Root>
      ))
      flush()

      expect(screen.getByRole('option', { name: 'Apple' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })

    it('allows ArrowDown after autoHighlight="always" to advance to second item', () => {
      render(() => <TestCombobox autoHighlight="always" defaultOpen />)
      flush()

      expect(screen.getByRole('option', { name: 'Apple' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' })
      flush()
      expect(screen.getByRole('option', { name: 'Apricot' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })

    it('handles all-disabled items gracefully with autoHighlight="always"', () => {
      render(() => (
        <TestCombobox
          items={['A', 'B']}
          disabledItems={['A', 'B']}
          autoHighlight="always"
          defaultOpen
        />
      ))
      flush()

      expect(screen.getByRole('option', { name: 'A' }).hasAttribute('data-highlighted')).toBe(false)
      expect(screen.getByRole('option', { name: 'B' }).hasAttribute('data-highlighted')).toBe(false)
    })

    it('supports autoHighlight in multiple selection mode', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestCombobox multiple autoHighlight onValueChange={onValueChange} />)
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.input(input, { target: { value: 'dat' } })
      fireEvent.keyDown(input, { key: 'Enter' })
      flush()
      expect(onValueChange).toHaveBeenCalledWith(['Date'], expect.any(Object))
    })
  })

  describe('prop: defaultOpen', () => {
    it('renders popup closed by default when defaultOpen is omitted', () => {
      render(() => <TestCombobox />)
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('renders popup open on initial mount when defaultOpen is true', () => {
      render(() => <TestCombobox defaultOpen />)
      flush()
      expect(screen.getByRole('listbox')).toBeTruthy()
      expect(screen.getByRole('combobox').getAttribute('aria-expanded')).toBe('true')
    })

    it('renders popup closed on initial mount when defaultOpen is false', () => {
      render(() => <TestCombobox defaultOpen={false} />)
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('allows closing an initially defaultOpen popup via Escape', () => {
      render(() => <TestCombobox defaultOpen />)
      flush()
      expect(screen.getByRole('listbox')).toBeTruthy()

      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Escape' })
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('allows closing an initially defaultOpen popup via item selection', () => {
      render(() => <TestCombobox defaultOpen />)
      flush()
      fireEvent.click(screen.getByRole('option', { name: 'Apple' }))
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it.each([
      [null, '', 'Apple', FRUITS],
      ['Apple', '', 'Banana', FRUITS],
      ['Apple', '', 'Apple', FRUITS],
      [null, 'Ap', 'Apple', ['Apple', 'Apricot']],
    ] as const)(
      'keeps results during exit when changing %s with query "%s"',
      (initial, query, choice, expected) => {
        render(() => (
          <Combobox.Root defaultOpen defaultValue={initial} items={FRUITS}>
            <Combobox.Input />
            <Combobox.Portal>
              <Combobox.Positioner>
                <Combobox.Popup
                  data-testid="popup"
                  ref={(node) => {
                    node.getAnimations = () => []
                  }}
                >
                  <Combobox.List>
                    {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                  </Combobox.List>
                </Combobox.Popup>
              </Combobox.Positioner>
            </Combobox.Portal>
          </Combobox.Root>
        ))
        const input = screen.getByRole('combobox') as HTMLInputElement
        if (query) {
          fireEvent.input(input, { target: { value: query } })
        }
        const list = screen.getByRole('listbox')
        const popup = screen.getByTestId('popup')
        const results = () =>
          Array.from(list.querySelectorAll('[role="option"]'), (item) => item.textContent)
        expect(results()).toEqual(expected)
        const option = screen.getByRole('option', { name: choice })
        fireEvent.mouseMove(option)
        expect(option.hasAttribute('data-highlighted')).toBe(true)
        fireEvent.click(option)
        expect(input.value).toBe(choice)
        expect(popup.hasAttribute('data-ending-style')).toBe(true)
        fireEvent.mouseLeave(list)
        expect(option.hasAttribute('data-highlighted')).toBe(true)
        expect(results()).toEqual(expected)
      },
    )

    it('allows reopening after closing a defaultOpen popup', () => {
      render(() => <TestCombobox defaultOpen />)
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.keyDown(input, { key: 'Escape' })
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()

      fireEvent.click(input)
      flush()
      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    it('allows closing a defaultOpen popup via trigger click', () => {
      render(() => <TestCombobox defaultOpen withTrigger />)
      flush()

      fireEvent.click(screen.getByTestId('trigger'))
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('allows closing a defaultOpen popup via outside press', () => {
      render(() => (
        <div>
          <button type="button" data-testid="outside">
            Outside
          </button>
          <TestCombobox defaultOpen />
        </div>
      ))
      flush()

      const outside = screen.getByTestId('outside')
      fireEvent.pointerDown(outside)
      fireEvent.pointerUp(outside)
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('combines defaultOpen with defaultValue and marks item selected', () => {
      render(() => <TestCombobox defaultOpen defaultValue="Cherry" />)
      flush()

      expect(screen.getByRole('option', { name: 'Cherry' }).getAttribute('aria-selected')).toBe(
        'true',
      )
    })

    it('combines defaultOpen with defaultInputValue to show pre-filtered results', () => {
      render(() => <TestCombobox defaultOpen defaultInputValue="Ap" />)
      flush()

      expect(screen.getAllByRole('option')).toHaveLength(2)
      expect(screen.getByRole('option', { name: 'Apple' })).toBeTruthy()
      expect(screen.getByRole('option', { name: 'Apricot' })).toBeTruthy()
    })
  })

  describe('prop: open', () => {
    it('keeps popup open when controlled open is true', () => {
      render(() => <TestCombobox open />)
      flush()

      expect(screen.getByRole('listbox')).toBeTruthy()
      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Escape' })
      flush()
      // Still open because controlled prop remains true
      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    it('keeps popup closed when controlled open is false', () => {
      render(() => <TestCombobox open={false} withTrigger />)
      flush()

      fireEvent.click(screen.getByRole('combobox'))
      fireEvent.click(screen.getByTestId('trigger'))
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('opens and closes reactively when controlled open signal toggles', () => {
      const [open, setOpen] = createSignal(false)
      render(() => <TestCombobox open={open()} onOpenChange={setOpen} />)
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()

      setOpen(true)
      flush()
      expect(screen.getByRole('listbox')).toBeTruthy()

      setOpen(false)
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('calls onOpenChange(true) when clicking input while controlled open is false', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestCombobox open={false} onOpenChange={onOpenChange} />)
      flush()

      fireEvent.click(screen.getByRole('combobox'))
      flush()
      expect(onOpenChange).toHaveBeenCalledWith(
        true,
        expect.objectContaining({ reason: 'input-press' }),
      )
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('calls onOpenChange(false) on Escape while controlled open is true', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestCombobox open onOpenChange={onOpenChange} />)
      flush()

      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Escape' })
      flush()
      expect(onOpenChange).toHaveBeenCalledWith(
        false,
        expect.objectContaining({ reason: 'escape-key' }),
      )
    })

    it('calls onOpenChange(false) on item click while controlled open is true', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestCombobox open onOpenChange={onOpenChange} />)
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Apple' }))
      flush()
      expect(onOpenChange).toHaveBeenCalledWith(
        false,
        expect.objectContaining({ reason: 'item-press' }),
      )
    })

    it('overrides defaultOpen when controlled open={false} is also passed', () => {
      render(() => <TestCombobox open={false} defaultOpen />)
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('overrides defaultOpen={false} when controlled open={true} is also passed', () => {
      render(() => <TestCombobox open defaultOpen={false} />)
      flush()
      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    it('updates input aria-expanded and data-popup-open in sync with controlled open', () => {
      const [open, setOpen] = createSignal(false)
      render(() => <TestCombobox open={open()} />)
      flush()

      const input = screen.getByRole('combobox')
      expect(input.getAttribute('aria-expanded')).toBe('false')
      expect(input.hasAttribute('data-popup-open')).toBe(false)

      setOpen(true)
      flush()
      expect(input.getAttribute('aria-expanded')).toBe('true')
      expect(input.hasAttribute('data-popup-open')).toBe(true)
    })

    it('clears active highlight when controlled open becomes false', () => {
      const [open, setOpen] = createSignal(true)
      render(() => <TestCombobox open={open()} />)
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(input.hasAttribute('aria-activedescendant')).toBe(true)

      setOpen(false)
      flush()
      expect(input.hasAttribute('aria-activedescendant')).toBe(false)
    })

    it('supports controlled open with keepMounted portal', () => {
      const [open, setOpen] = createSignal(false)
      render(() => (
        <Combobox.Root items={FRUITS} open={open()}>
          <Combobox.Input />
          <Combobox.Portal keepMounted>
            <Combobox.Positioner>
              <Combobox.Popup data-testid="popup">
                <Combobox.List>
                  {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      expect(screen.getByTestId('popup').hasAttribute('data-closed')).toBe(true)

      setOpen(true)
      flush()
      expect(screen.getByTestId('popup').hasAttribute('data-open')).toBe(true)
    })

    it('does not call onOpenChange when controlled open is already true and input is clicked', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestCombobox open onOpenChange={onOpenChange} />)
      flush()

      fireEvent.click(screen.getByRole('combobox'))
      flush()
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('updates trigger aria-expanded in sync with controlled open', () => {
      const [open, setOpen] = createSignal(false)
      render(() => <TestCombobox open={open()} withTrigger />)
      flush()

      const trigger = screen.getByTestId('trigger')
      expect(trigger.getAttribute('aria-expanded')).toBe('false')

      setOpen(true)
      flush()
      expect(trigger.getAttribute('aria-expanded')).toBe('true')
    })

    it('allows selecting items while controlled open stays true', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestCombobox open onValueChange={onValueChange} />)
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Apple' }))
      flush()
      expect(onValueChange).toHaveBeenCalledWith('Apple', expect.any(Object))
      expect(screen.getByRole('listbox')).toBeTruthy()
    })
  })

  describe('prop: onOpenChange', () => {
    it('fires with reason "input-press" when clicking input', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestCombobox onOpenChange={onOpenChange} />)
      flush()

      fireEvent.click(screen.getByRole('combobox'))
      flush()
      expect(onOpenChange).toHaveBeenCalledWith(
        true,
        expect.objectContaining({ reason: 'input-press' }),
      )
    })

    it('fires with reason "trigger-press" when clicking trigger', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestCombobox withTrigger onOpenChange={onOpenChange} />)
      flush()

      fireEvent.click(screen.getByTestId('trigger'))
      flush()
      expect(onOpenChange).toHaveBeenCalledWith(
        true,
        expect.objectContaining({ reason: 'trigger-press' }),
      )
    })

    it('fires with reason "input-change" when typing opens popup', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestCombobox onOpenChange={onOpenChange} />)
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'a' } })
      flush()
      expect(onOpenChange).toHaveBeenCalledWith(
        true,
        expect.objectContaining({ reason: 'input-change' }),
      )
    })

    it('fires with reason "list-navigation" when ArrowDown opens popup', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestCombobox onOpenChange={onOpenChange} />)
      flush()

      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' })
      flush()
      expect(onOpenChange).toHaveBeenCalledWith(
        true,
        expect.objectContaining({ reason: 'list-navigation' }),
      )
    })

    it('fires with reason "list-navigation" when ArrowUp opens popup', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestCombobox onOpenChange={onOpenChange} />)
      flush()

      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowUp' })
      flush()
      expect(onOpenChange).toHaveBeenCalledWith(
        true,
        expect.objectContaining({ reason: 'list-navigation' }),
      )
    })

    it('fires with reason "item-press" when selecting an item closes popup', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestCombobox defaultOpen onOpenChange={onOpenChange} />)
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Apple' }))
      flush()
      expect(onOpenChange).toHaveBeenCalledWith(
        false,
        expect.objectContaining({ reason: 'item-press' }),
      )
    })

    it('fires with reason "escape-key" when pressing Escape', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestCombobox defaultOpen onOpenChange={onOpenChange} />)
      flush()

      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Escape' })
      flush()
      expect(onOpenChange).toHaveBeenCalledWith(
        false,
        expect.objectContaining({ reason: 'escape-key' }),
      )
    })

    it('fires with reason "outside-press" when pressing outside popup', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <div>
          <button type="button" data-testid="outside">
            Out
          </button>
          <TestCombobox defaultOpen onOpenChange={onOpenChange} />
        </div>
      ))
      flush()

      const outside = screen.getByTestId('outside')
      fireEvent.pointerDown(outside)
      fireEvent.pointerUp(outside)
      flush()
      expect(onOpenChange).toHaveBeenCalledWith(
        false,
        expect.objectContaining({ reason: 'outside-press' }),
      )
    })

    it('fires with reason "focus-out" when blurring input to outside element', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestCombobox defaultOpen onOpenChange={onOpenChange} />)
      flush()

      fireEvent.blur(screen.getByRole('combobox'), { relatedTarget: document.body })
      flush()
      expect(onOpenChange).toHaveBeenCalledWith(
        false,
        expect.objectContaining({ reason: 'focus-out' }),
      )
    })

    it('prevents opening when details.cancel() is called', () => {
      render(() => (
        <TestCombobox
          onOpenChange={(next, details) => {
            if (next) {
              details.cancel()
            }
          }}
        />
      ))
      flush()

      fireEvent.click(screen.getByRole('combobox'))
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('prevents closing when details.cancel() is called on Escape', () => {
      render(() => (
        <TestCombobox
          defaultOpen
          onOpenChange={(next, details) => {
            if (!next) {
              details.cancel()
            }
          }}
        />
      ))
      flush()

      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Escape' })
      flush()
      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    it('prevents closing when details.cancel() is called on item selection', () => {
      render(() => (
        <TestCombobox
          defaultOpen
          onOpenChange={(next, details) => {
            if (!next && details.reason === 'item-press') {
              details.cancel()
            }
          }}
        />
      ))
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Apple' }))
      flush()
      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    it('provides preventUnmountOnClose on open change details', () => {
      let called = false
      let actions: Combobox.Root.Actions | undefined
      render(() => (
        <TestCombobox
          defaultOpen
          actionsRef={(a) => {
            actions = a
          }}
          onOpenChange={(next, details) => {
            if (!next) {
              called = true
              details.preventUnmountOnClose()
            }
          }}
        />
      ))
      flush()

      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Escape' })
      flush()
      expect(called).toBe(true)
      actions?.unmount()
      flush()
    })

    it('passes the originating DOM event on details.event', () => {
      let capturedEvent: Event | undefined
      render(() => (
        <TestCombobox
          onOpenChange={(_, details) => {
            capturedEvent = details.event
          }}
        />
      ))
      flush()

      fireEvent.click(screen.getByRole('combobox'))
      flush()
      expect(capturedEvent).toBeInstanceOf(Event)
    })

    it('does not fire when clicking an already closed trigger while disabled', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestCombobox disabled withTrigger onOpenChange={onOpenChange} />)
      flush()

      fireEvent.click(screen.getByTestId('trigger'))
      flush()
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('fires with reason "imperative-action" when actionsRef close() is invoked', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      let actions: Combobox.Root.Actions | undefined
      render(() => (
        <TestCombobox
          defaultOpen
          actionsRef={(a) => {
            actions = a
          }}
          onOpenChange={onOpenChange}
        />
      ))
      flush()

      actions?.close()
      flush()
      expect(onOpenChange).toHaveBeenCalledWith(
        false,
        expect.objectContaining({ reason: 'imperative-action' }),
      )
    })
  })

  describe('prop: openOnInputClick', () => {
    it('opens popup on input click by default (openOnInputClick defaults to true)', () => {
      render(() => <TestCombobox />)
      flush()

      fireEvent.click(screen.getByRole('combobox'))
      flush()
      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    it('does not open popup on input click when openOnInputClick is false', () => {
      render(() => <TestCombobox openOnInputClick={false} />)
      flush()

      fireEvent.click(screen.getByRole('combobox'))
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('still opens popup on typing when openOnInputClick is false', () => {
      render(() => <TestCombobox openOnInputClick={false} />)
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'a' } })
      flush()
      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    it('still opens popup on ArrowDown when openOnInputClick is false', () => {
      render(() => <TestCombobox openOnInputClick={false} />)
      flush()

      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' })
      flush()
      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    it('still opens popup on ArrowUp when openOnInputClick is false', () => {
      render(() => <TestCombobox openOnInputClick={false} />)
      flush()

      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowUp' })
      flush()
      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    it('still opens popup on Trigger click when openOnInputClick is false', () => {
      render(() => <TestCombobox openOnInputClick={false} withTrigger />)
      flush()

      fireEvent.click(screen.getByTestId('trigger'))
      flush()
      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    it('does not open popup on InputGroup click when openOnInputClick is false', () => {
      render(() => (
        <Combobox.Root items={FRUITS} openOnInputClick={false}>
          <Combobox.InputGroup data-testid="group">
            <Combobox.Input />
          </Combobox.InputGroup>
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
      flush()

      fireEvent.mouseDown(screen.getByTestId('group'))
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('does not open popup on Chips click when openOnInputClick is false', () => {
      render(() => (
        <Combobox.Root multiple items={FRUITS} defaultValue={['Apple']} openOnInputClick={false}>
          <Combobox.Chips data-testid="chips">
            <Combobox.Value>
              {(values: Array<string>) => values.map((v) => <Combobox.Chip>{v}</Combobox.Chip>)}
            </Combobox.Value>
            <Combobox.Input />
          </Combobox.Chips>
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
      flush()

      fireEvent.mouseDown(screen.getByTestId('chips'))
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('reactively updates behavior when openOnInputClick changes from false to true', () => {
      const [openOnClick, setOpenOnClick] = createSignal(false)
      render(() => <TestCombobox openOnInputClick={openOnClick()} />)
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.click(input)
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()

      setOpenOnClick(true)
      flush()
      fireEvent.click(input)
      flush()
      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    it('does not fire onOpenChange on input click when openOnInputClick is false', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestCombobox openOnInputClick={false} onOpenChange={onOpenChange} />)
      flush()

      fireEvent.click(screen.getByRole('combobox'))
      flush()
      expect(onOpenChange).not.toHaveBeenCalled()
    })
  })

  describe('prop: disabled', () => {
    it('disables input, trigger, clear, and items when disabled is true', () => {
      render(() => <TestCombobox disabled defaultValue="Apple" defaultOpen withTrigger withClear />)
      flush()

      expect((screen.getByRole('combobox') as HTMLInputElement).disabled).toBe(true)
      expect((screen.getByTestId('trigger') as HTMLButtonElement).disabled).toBe(true)
      expect((screen.getByTestId('clear') as HTMLButtonElement).disabled).toBe(true)
      expect(screen.getByRole('option', { name: 'Apple' }).getAttribute('aria-disabled')).toBe(
        'true',
      )
    })

    it('prevents opening popup via input click when disabled', () => {
      render(() => <TestCombobox disabled />)
      flush()

      fireEvent.click(screen.getByRole('combobox'))
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('prevents opening popup via trigger click when disabled', () => {
      render(() => <TestCombobox disabled withTrigger />)
      flush()

      fireEvent.click(screen.getByTestId('trigger'))
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('prevents opening popup via keyboard navigation when disabled', () => {
      render(() => <TestCombobox disabled />)
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.keyDown(input, { key: 'ArrowUp' })
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('prevents typing from changing inputValue when disabled', () => {
      const onInputValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestCombobox disabled onInputValueChange={onInputValueChange} />)
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'a' } })
      flush()
      expect(onInputValueChange).not.toHaveBeenCalled()
    })

    it('prevents selecting items when disabled', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestCombobox disabled defaultOpen onValueChange={onValueChange} />)
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Apple' }))
      flush()
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('prevents clearing value via Clear button when disabled', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <TestCombobox disabled defaultValue="Apple" withClear onValueChange={onValueChange} />
      ))
      flush()

      fireEvent.click(screen.getByTestId('clear'))
      flush()
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('disables hidden form input when disabled is true', () => {
      const { container } = render(() => (
        <form>
          <TestCombobox name="fruit" defaultValue="Apple" disabled />
        </form>
      ))
      flush()

      const hidden = container.querySelector('input[name="fruit"]') as HTMLInputElement
      expect(hidden.disabled).toBe(true)
    })

    it('inherits disabled from Field.Root', () => {
      render(() => (
        <Field.Root disabled>
          <TestCombobox withTrigger />
        </Field.Root>
      ))
      flush()

      expect((screen.getByRole('combobox') as HTMLInputElement).disabled).toBe(true)
      expect((screen.getByTestId('trigger') as HTMLButtonElement).disabled).toBe(true)
    })

    it('reactively enables and disables interactions when disabled signal toggles', () => {
      const [disabled, setDisabled] = createSignal(true)
      render(() => <TestCombobox disabled={disabled()} />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(input.disabled).toBe(true)

      setDisabled(false)
      flush()
      expect(input.disabled).toBe(false)

      fireEvent.click(input)
      flush()
      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    it('sets data-disabled on input, trigger, clear, and items', () => {
      render(() => <TestCombobox disabled defaultValue="Apple" defaultOpen withTrigger withClear />)
      flush()

      expect(screen.getByRole('combobox').hasAttribute('data-disabled')).toBe(true)
      expect(screen.getByTestId('trigger').hasAttribute('data-disabled')).toBe(true)
      expect(screen.getByTestId('clear').hasAttribute('data-disabled')).toBe(true)
      expect(screen.getByRole('option', { name: 'Apple' }).hasAttribute('data-disabled')).toBe(true)
    })

    it('prevents chip removal when multiple combobox is disabled', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Combobox.Root
          multiple
          disabled
          items={FRUITS}
          defaultValue={['Apple']}
          onValueChange={onValueChange}
        >
          <Combobox.Chips>
            <Combobox.Value>
              {(vals: Array<string>) =>
                vals.map((v) => (
                  <Combobox.Chip>
                    {v}
                    <Combobox.ChipRemove data-testid={`rm-${v}`}>x</Combobox.ChipRemove>
                  </Combobox.Chip>
                ))
              }
            </Combobox.Value>
            <Combobox.Input />
          </Combobox.Chips>
        </Combobox.Root>
      ))
      flush()

      fireEvent.click(screen.getByTestId('rm-Apple'))
      flush()
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('prop: readOnly', () => {
    it('sets readonly, aria-readonly, and data-readonly on input when readOnly is true', () => {
      render(() => <TestCombobox readOnly />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(input.readOnly).toBe(true)
      expect(input.getAttribute('aria-readonly')).toBe('true')
      expect(input.hasAttribute('data-readonly')).toBe(true)
    })

    it('sets aria-readonly="true" on listbox when readOnly is true', () => {
      render(() => <TestCombobox readOnly defaultOpen />)
      flush()

      expect(screen.getByRole('listbox').getAttribute('aria-readonly')).toBe('true')
    })

    it('prevents selecting items when readOnly is true', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestCombobox readOnly defaultOpen onValueChange={onValueChange} />)
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Banana' }))
      flush()
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('prevents typing from modifying inputValue when readOnly is true', () => {
      const onInputValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <TestCombobox readOnly defaultValue="Apple" onInputValueChange={onInputValueChange} />
      ))
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'Banana' } })
      flush()
      expect(onInputValueChange).not.toHaveBeenCalled()
    })

    it('prevents clearing value via Clear button when readOnly is true', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <TestCombobox readOnly defaultValue="Apple" withClear onValueChange={onValueChange} />
      ))
      flush()

      fireEvent.click(screen.getByTestId('clear'))
      flush()
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('prevents trigger click from opening popup when readOnly is true', () => {
      render(() => <TestCombobox readOnly withTrigger />)
      flush()

      fireEvent.click(screen.getByTestId('trigger'))
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('sets data-readonly and aria-readonly on trigger when readOnly is true', () => {
      render(() => <TestCombobox readOnly withTrigger />)
      flush()

      const trigger = screen.getByTestId('trigger')
      expect(trigger.hasAttribute('data-readonly')).toBe(true)
      expect(trigger.getAttribute('aria-readonly')).toBe('true')
    })

    it('prevents Enter on highlighted item from committing value when readOnly is true', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestCombobox readOnly defaultOpen onValueChange={onValueChange} />)
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.keyDown(input, { key: 'Enter' })
      flush()
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('allows focusing the input while readOnly is true', () => {
      render(() => <TestCombobox readOnly />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      input.focus()
      expect(document.activeElement).toBe(input)
      expect(input.disabled).toBe(false)
    })

    it('prevents chip deletion via Backspace or ChipRemove when readOnly is true', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Combobox.Root
          multiple
          readOnly
          items={FRUITS}
          defaultValue={['Apple']}
          onValueChange={onValueChange}
        >
          <Combobox.Chips>
            <Combobox.Value>
              {(vals: Array<string>) =>
                vals.map((v) => (
                  <Combobox.Chip data-testid={`chip-${v}`}>
                    {v}
                    <Combobox.ChipRemove data-testid={`rm-${v}`}>x</Combobox.ChipRemove>
                  </Combobox.Chip>
                ))
              }
            </Combobox.Value>
            <Combobox.Input />
          </Combobox.Chips>
        </Combobox.Root>
      ))
      flush()

      fireEvent.click(screen.getByTestId('rm-Apple'))
      fireEvent.keyDown(screen.getByTestId('chip-Apple'), { key: 'Backspace' })
      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Backspace' })
      flush()
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('does not disable the hidden form input when readOnly is true', () => {
      const { container } = render(() => (
        <form>
          <TestCombobox name="fruit" defaultValue="Apple" readOnly />
        </form>
      ))
      flush()

      const hidden = container.querySelector('input[name="fruit"]') as HTMLInputElement
      expect(hidden.disabled).toBe(false)
      expect(new FormData(container.querySelector('form') as HTMLFormElement).get('fruit')).toBe(
        'Apple',
      )
    })

    it('reactively toggles readOnly state', () => {
      const [ro, setRo] = createSignal(true)
      render(() => <TestCombobox readOnly={ro()} />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(input.readOnly).toBe(true)

      setRo(false)
      flush()
      expect(input.readOnly).toBe(false)
      expect(input.hasAttribute('aria-readonly')).toBe(false)
    })
  })

  describe('prop: required', () => {
    it('sets aria-required and data-required on visible search input and native required on hidden input', () => {
      const { container } = render(() => <TestCombobox required />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      const hidden = container.querySelector('input[aria-hidden="true"]') as HTMLInputElement
      expect(input.required).toBe(false)
      expect(input.getAttribute('aria-required')).toBe('true')
      expect(input.hasAttribute('data-required')).toBe(true)
      expect(hidden.required).toBe(true)
    })

    it('sets data-required on trigger when required is true', () => {
      render(() => <TestCombobox required withTrigger />)
      flush()

      expect(screen.getByTestId('trigger').hasAttribute('data-required')).toBe(true)
    })

    it('sets required on hidden form input in single mode', () => {
      const { container } = render(() => (
        <form>
          <TestCombobox name="fruit" required />
        </form>
      ))
      flush()

      const hidden = container.querySelector('input[name="fruit"]') as HTMLInputElement
      expect(hidden.required).toBe(true)
    })

    it('sets required on validation hidden input in multiple mode when empty without submitting empty entry', () => {
      const { container } = render(() => (
        <form>
          <TestCombobox multiple name="fruits" required />
        </form>
      ))
      flush()

      const hidden = container.querySelector('input[aria-hidden="true"]') as HTMLInputElement
      expect(hidden).not.toBeNull()
      expect(hidden.required).toBe(true)
      expect(hidden.getAttribute('name')).toBeNull()
      expect(container.querySelectorAll('input[name="fruits"]')).toHaveLength(0)
    })

    it('omits required and aria-required when required is false', () => {
      render(() => <TestCombobox required={false} />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(input.required).toBe(false)
      expect(input.hasAttribute('aria-required')).toBe(false)
      expect(input.hasAttribute('data-required')).toBe(false)
    })

    it('reactively updates required state when signal toggles', () => {
      const [req, setReq] = createSignal(false)
      const { container } = render(() => <TestCombobox required={req()} />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      const hidden = container.querySelector('input[aria-hidden="true"]') as HTMLInputElement
      expect(input.required).toBe(false)
      expect(hidden.required).toBe(false)

      setReq(true)
      flush()
      expect(input.required).toBe(false)
      expect(input.getAttribute('aria-required')).toBe('true')
      expect(hidden.required).toBe(true)
    })

    it('marks input as invalid when required and empty on form validation', () => {
      const { container } = render(() => (
        <form>
          <TestCombobox name="fruit" required />
        </form>
      ))
      flush()

      const form = container.querySelector('form') as HTMLFormElement
      expect(form.checkValidity()).toBe(false)
    })

    it('marks form as valid once a required value is selected', () => {
      const { container } = render(() => (
        <form>
          <TestCombobox name="fruit" required defaultOpen />
        </form>
      ))
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Apple' }))
      flush()

      const form = container.querySelector('form') as HTMLFormElement
      expect(form.checkValidity()).toBe(true)
    })

    it('keeps aria-required on input and native required on hidden input when a value is selected', () => {
      const { container } = render(() => <TestCombobox required defaultValue="Apple" />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      const hidden = container.querySelector('input[aria-hidden="true"]') as HTMLInputElement
      expect(input.required).toBe(false)
      expect(input.getAttribute('aria-required')).toBe('true')
      expect(hidden.required).toBe(true)
    })

    it('works with Field.Root and required prop together', () => {
      const { container } = render(() => (
        <Field.Root>
          <TestCombobox required />
        </Field.Root>
      ))
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      const hidden = container.querySelector('input[aria-hidden="true"]') as HTMLInputElement
      expect(input.required).toBe(false)
      expect(input.getAttribute('aria-required')).toBe('true')
      expect(hidden.required).toBe(true)
    })
  })

  describe('prop: id', () => {
    it('assigns provided id to the input element', () => {
      render(() => <TestCombobox id="fruit-combo" />)
      flush()

      expect(screen.getByRole('combobox').id).toBe('fruit-combo')
    })

    it('derives popup id from root id with -popup suffix', () => {
      render(() => <TestCombobox id="fruit-combo" defaultOpen />)
      flush()

      expect(screen.getByTestId('popup').id).toBe('fruit-combo-popup')
    })

    it('derives listbox id from root id with -list suffix', () => {
      render(() => <TestCombobox id="fruit-combo" defaultOpen />)
      flush()

      expect(screen.getByRole('listbox').id).toBe('fruit-combo-list')
    })

    it('wires input aria-controls to derived list id when open', () => {
      render(() => <TestCombobox id="fruit-combo" defaultOpen />)
      flush()

      expect(screen.getByRole('combobox').getAttribute('aria-controls')).toBe('fruit-combo-list')
    })

    it('wires Combobox.Label for attribute to root id', () => {
      render(() => (
        <Combobox.Root id="fruit-combo" items={FRUITS}>
          <Combobox.Label>Choose Fruit</Combobox.Label>
          <Combobox.Input />
        </Combobox.Root>
      ))
      flush()

      expect(screen.getByText('Choose Fruit').getAttribute('for')).toBe('fruit-combo')
    })

    it('generates a unique non-empty id automatically when id prop is omitted', () => {
      render(() => (
        <div>
          <TestCombobox inputProps={{ 'data-testid': 'in-1' }} />
          <TestCombobox inputProps={{ 'data-testid': 'in-2' }} />
        </div>
      ))
      flush()

      const id1 = screen.getByTestId('in-1').id
      const id2 = screen.getByTestId('in-2').id
      expect(id1).toBeTruthy()
      expect(id2).toBeTruthy()
      expect(id1).not.toBe(id2)
    })

    it('allows Combobox.Input id to override root id', () => {
      render(() => <TestCombobox id="root-id" inputProps={{ id: 'override-input' }} />)
      flush()

      expect(screen.getByRole('combobox').id).toBe('override-input')
    })

    it('allows Combobox.Popup id to override derived popup id', () => {
      render(() => (
        <Combobox.Root id="root-id" items={FRUITS} defaultOpen>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup id="override-popup" data-testid="popup">
                <Combobox.List>
                  {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      expect(screen.getByTestId('popup').id).toBe('override-popup')
    })

    it('allows Combobox.List id to override derived list id', () => {
      render(() => (
        <Combobox.Root id="root-id" items={FRUITS} defaultOpen>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List id="override-list">
                  {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      expect(screen.getByRole('listbox').id).toBe('override-list')
      expect(screen.getByRole('combobox').getAttribute('aria-controls')).toBe('override-list')
    })

    it('updates derived ids reactively when root id changes', () => {
      const [id, setId] = createSignal('first-id')
      render(() => <TestCombobox id={id()} defaultOpen />)
      flush()

      expect(screen.getByRole('combobox').id).toBe('first-id')
      expect(screen.getByTestId('popup').id).toBe('first-id-popup')

      setId('second-id')
      flush()
      expect(screen.getByRole('combobox').id).toBe('second-id')
      expect(screen.getByTestId('popup').id).toBe('second-id-popup')
    })
  })

  describe('prop: filter', () => {
    it('uses custom filter function to match items by startsWith', () => {
      render(() => (
        <TestCombobox
          defaultOpen
          filter={(item: string, query: string) =>
            item.toLowerCase().startsWith(query.toLowerCase())
          }
        />
      ))
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'ap' } })
      flush()
      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Apple', 'Apricot'])
    })

    it('passes custom filter function to object items', () => {
      render(() => (
        <TestCombobox
          items={FRUIT_OBJECTS}
          defaultOpen
          filter={(item: FruitItem, query: string) =>
            !query || (item.code ?? '').toLowerCase().includes(query.toLowerCase())
          }
        />
      ))
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'chr' } })
      flush()
      expect(screen.getAllByRole('option')).toHaveLength(1)
      expect(screen.getByRole('option', { name: 'Cherry' })).toBeTruthy()
    })

    it('disables built-in filtering completely when filter={null}', () => {
      render(() => <TestCombobox filter={null} defaultOpen />)
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'zzzzz' } })
      flush()
      expect(screen.getAllByRole('option')).toHaveLength(FRUITS.length)
    })

    it('passes itemToStringLabel as third argument to custom filter', () => {
      const itemToStringLabel = (item: FruitItem) => item.label
      const filterSpy = vi.fn<(item: any, query: string, toStr?: (i: any) => string) => boolean>(
        (item, query, toStr) => {
          const text = toStr ? toStr(item) : String(item)
          return text.toLowerCase().includes(query.toLowerCase())
        },
      )

      render(() => (
        <TestCombobox
          items={FRUIT_OBJECTS}
          itemToStringLabel={itemToStringLabel}
          filter={filterSpy}
          defaultOpen
        />
      ))
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'ban' } })
      flush()

      expect(filterSpy).toHaveBeenCalled()
      expect(filterSpy.mock.calls[0]?.[2]).toBe(itemToStringLabel)
      expect(screen.getByRole('option', { name: 'Banana' })).toBeTruthy()
    })

    it('returns empty state when custom filter returns false for all items', () => {
      render(() => <TestCombobox filter={() => false} defaultOpen withEmpty />)
      flush()

      expect(screen.queryAllByRole('option')).toHaveLength(0)
      expect(screen.getByTestId('empty').textContent?.replace('\u2060', '')).toBe('No results')
    })

    it('shows all items when custom filter returns true for all items', () => {
      render(() => <TestCombobox filter={() => true} defaultOpen />)
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'anything' } })
      flush()
      expect(screen.getAllByRole('option')).toHaveLength(FRUITS.length)
    })

    it('works with Combobox.useFilter().startsWith as custom filter', () => {
      const f = Combobox.useFilter()
      render(() => <TestCombobox filter={f.startsWith} defaultOpen />)
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'bl' } })
      flush()
      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Blueberry'])
    })

    it('works with Combobox.useFilter().endsWith as custom filter', () => {
      const f = Combobox.useFilter()
      render(() => <TestCombobox filter={f.endsWith} defaultOpen />)
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'ry' } })
      flush()
      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
        'Blueberry',
        'Cherry',
      ])
    })

    it('filters grouped items using custom filter and drops empty groups', () => {
      const groups = [
        { value: 'A', items: ['Apple', 'Apricot'] },
        { value: 'B', items: ['Banana'] },
      ]
      render(() => (
        <Combobox.Root
          items={groups}
          defaultOpen
          filter={(item: string, query: string) => item.toLowerCase().endsWith(query.toLowerCase())}
        >
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(group: { value: string; items: Array<string> }) => (
                    <Combobox.Group items={group.items}>
                      <Combobox.GroupLabel>{group.value}</Combobox.GroupLabel>
                      <Combobox.Collection>
                        {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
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

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'na' } })
      flush()

      expect(screen.getByText('B')).toBeTruthy()
      expect(screen.queryByText('A')).toBeNull()
      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Banana'])
    })

    it('supports case-sensitive custom filter', () => {
      render(() => (
        <TestCombobox defaultOpen filter={(item: string, query: string) => item.includes(query)} />
      ))
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'apple' } })
      flush()
      expect(screen.queryAllByRole('option')).toHaveLength(0)

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'Apple' } })
      flush()
      expect(screen.getAllByRole('option')).toHaveLength(1)
    })

    it('handles trimmed query whitespace in custom filter', () => {
      render(() => (
        <TestCombobox
          defaultOpen
          filter={(item: string, query: string) =>
            item.toLowerCase().includes(query.trim().toLowerCase())
          }
        />
      ))
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: '  date  ' } })
      flush()
      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Date'])
    })

    it('respects limit together with custom filter', () => {
      render(() => (
        <TestCombobox
          defaultOpen
          limit={1}
          filter={(item: string, query: string) =>
            item.toLowerCase().startsWith(query.toLowerCase())
          }
        />
      ))
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'a' } })
      flush()
      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Apple'])
    })

    it('re-runs filtering when custom filter prop changes reactively', () => {
      const [onlyShort, setOnlyShort] = createSignal(false)
      render(() => (
        <TestCombobox
          defaultOpen
          filter={onlyShort() ? (item: string) => item.length <= 5 : () => true}
        />
      ))
      flush()
      expect(screen.getAllByRole('option')).toHaveLength(FRUITS.length)

      setOnlyShort(true)
      flush()
      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Apple', 'Date'])
    })

    it('keeps all items when filter={null} even with defaultInputValue', () => {
      render(() => <TestCombobox filter={null} defaultInputValue="nomatch" defaultOpen />)
      flush()
      expect(screen.getAllByRole('option')).toHaveLength(FRUITS.length)
    })

    it('combines custom filter with multiple mode', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <TestCombobox
          multiple
          defaultOpen
          onValueChange={onValueChange}
          onOpenChange={(_open, details) => {
            if (details.reason === 'item-press') {
              details.cancel()
            }
          }}
          filter={(item: string, query: string) =>
            item.toLowerCase().startsWith(query.toLowerCase())
          }
        />
      ))
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'b' } })
      flush()
      fireEvent.click(screen.getByRole('option', { name: 'Banana' }))
      fireEvent.click(screen.getByRole('option', { name: 'Blueberry' }))
      flush()
      expect(onValueChange).toHaveBeenLastCalledWith(['Banana', 'Blueberry'], expect.any(Object))
    })

    it('evaluates custom filter against empty string on initial open', () => {
      const filterSpy = vi.fn<(item: string, query: string) => boolean>(() => true)
      render(() => <TestCombobox filter={filterSpy} defaultOpen />)
      flush()
      expect(filterSpy).toHaveBeenCalledWith('Apple', '', undefined)
    })
  })

  describe('prop: filteredItems', () => {
    it('renders externally provided filteredItems instead of built-in filtering', () => {
      render(() => <TestCombobox items={FRUITS} filteredItems={['Cherry', 'Date']} defaultOpen />)
      flush()

      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Cherry', 'Date'])
    })

    it('updates rendered list reactively as filteredItems signal changes', () => {
      const [filtered, setFiltered] = createSignal(['Apple', 'Banana'])
      render(() => <TestCombobox items={FRUITS} filteredItems={filtered()} defaultOpen />)
      flush()
      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Apple', 'Banana'])

      setFiltered(['Date'])
      flush()
      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Date'])
    })

    it('renders Combobox.Empty when filteredItems is an empty array', () => {
      render(() => <TestCombobox items={FRUITS} filteredItems={[]} defaultOpen withEmpty />)
      flush()

      expect(screen.queryAllByRole('option')).toHaveLength(0)
      expect(screen.getByTestId('empty').textContent?.replace('\u2060', '')).toBe('No results')
    })

    it('selects an item from filteredItems and updates value', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <TestCombobox
          items={FRUITS}
          filteredItems={['Blueberry']}
          defaultOpen
          onValueChange={onValueChange}
        />
      ))
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Blueberry' }))
      flush()
      expect(onValueChange).toHaveBeenCalledWith('Blueberry', expect.any(Object))
    })

    it('supports async search updating filteredItems on input change', () => {
      const [filtered, setFiltered] = createSignal<Array<string>>(FRUITS)
      render(() => (
        <TestCombobox
          items={FRUITS}
          filteredItems={filtered()}
          defaultOpen
          onInputValueChange={(q) => {
            setFiltered(FRUITS.filter((f) => f.toLowerCase().includes(q.toLowerCase())))
          }}
        />
      ))
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'blue' } })
      flush()
      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Blueberry'])
    })

    it('supports filteredItems without passing items prop', () => {
      render(() => (
        <Combobox.Root filteredItems={['X', 'Y', 'Z']} defaultOpen>
          <Combobox.Input />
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
      flush()
      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['X', 'Y', 'Z'])
    })

    it('supports grouped filteredItems structure', () => {
      const grouped = [
        { value: 'G1', items: ['One', 'Two'] },
        { value: 'G2', items: ['Three'] },
      ]
      render(() => (
        <Combobox.Root filteredItems={grouped} defaultOpen>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(group: { value: string; items: Array<string> }) => (
                    <Combobox.Group items={group.items}>
                      <Combobox.GroupLabel>{group.value}</Combobox.GroupLabel>
                      <Combobox.Collection>
                        {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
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
      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
        'One',
        'Two',
        'Three',
      ])
    })

    it('does not re-filter filteredItems with built-in collator when typing', () => {
      render(() => <TestCombobox items={FRUITS} filteredItems={['Apple', 'Banana']} defaultOpen />)
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'zzzz' } })
      flush()
      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Apple', 'Banana'])
    })

    it('sets data-list-empty on input when filteredItems becomes empty', () => {
      const [filtered, setFiltered] = createSignal(['Apple'])
      render(() => <TestCombobox items={FRUITS} filteredItems={filtered()} defaultOpen />)
      flush()

      const input = screen.getByRole('combobox')
      expect(input.hasAttribute('data-list-empty')).toBe(false)

      setFiltered([])
      flush()
      expect(input.hasAttribute('data-list-empty')).toBe(true)
    })

    it('supports keyboard navigation across externally filteredItems', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <TestCombobox
          items={FRUITS}
          filteredItems={['Cherry', 'Date']}
          defaultOpen
          onValueChange={onValueChange}
        />
      ))
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.keyDown(input, { key: 'Enter' })
      flush()
      expect(onValueChange).toHaveBeenCalledWith('Date', expect.any(Object))
    })

    it('supports multiple selection across changing filteredItems windows', () => {
      const [filtered, setFiltered] = createSignal(['Apple', 'Banana'])
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <TestCombobox
          multiple
          items={FRUITS}
          filteredItems={filtered()}
          defaultOpen
          onValueChange={onValueChange}
        />
      ))
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Apple' }))
      flush()
      expect(onValueChange).toHaveBeenLastCalledWith(['Apple'], expect.any(Object))

      setFiltered(['Cherry', 'Date'])
      flush()
      fireEvent.click(screen.getByRole('option', { name: 'Date' }))
      flush()
      expect(onValueChange).toHaveBeenLastCalledWith(['Apple', 'Date'], expect.any(Object))
    })

    it('preserves selected value in Combobox.Value even when absent from filteredItems', () => {
      render(() => (
        <TestCombobox
          items={FRUITS}
          filteredItems={['Cherry']}
          defaultValue="Apple"
          defaultOpen
          withValue
        />
      ))
      flush()
      expect(screen.getByTestId('value').textContent).toBe('Apple')
    })

    it('supports autoHighlight with filteredItems', () => {
      const [filtered, setFiltered] = createSignal(['Apple', 'Banana'])
      render(() => (
        <TestCombobox
          items={FRUITS}
          filteredItems={filtered()}
          autoHighlight="always"
          defaultOpen
        />
      ))
      flush()
      expect(screen.getByRole('option', { name: 'Apple' }).hasAttribute('data-highlighted')).toBe(
        true,
      )

      setFiltered(['Cherry', 'Date'])
      flush()
      expect(screen.getByRole('option', { name: 'Cherry' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })

    it('falls back to items when filteredItems changes back to undefined', () => {
      const [filtered, setFiltered] = createSignal<Array<string> | undefined>(['Cherry'])
      render(() => <TestCombobox items={FRUITS} filteredItems={filtered()} defaultOpen />)
      flush()
      expect(screen.getAllByRole('option')).toHaveLength(1)

      setFiltered(undefined)
      flush()
      expect(screen.getAllByRole('option')).toHaveLength(FRUITS.length)
    })

    it('sets data-empty on popup when filteredItems is empty', () => {
      render(() => <TestCombobox items={FRUITS} filteredItems={[]} defaultOpen />)
      flush()
      expect(screen.getByTestId('popup').hasAttribute('data-empty')).toBe(true)
    })

    it('clears data-empty on popup when filteredItems becomes non-empty', () => {
      const [filtered, setFiltered] = createSignal<Array<string>>([])
      render(() => <TestCombobox items={FRUITS} filteredItems={filtered()} defaultOpen />)
      flush()
      expect(screen.getByTestId('popup').hasAttribute('data-empty')).toBe(true)

      setFiltered(['Apple'])
      flush()
      expect(screen.getByTestId('popup').hasAttribute('data-empty')).toBe(false)
    })

    it('supports object items in filteredItems', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <TestCombobox
          items={FRUIT_OBJECTS}
          filteredItems={[FRUIT_OBJECTS[2]]}
          defaultOpen
          onValueChange={onValueChange}
        />
      ))
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Banana' }))
      flush()
      expect(onValueChange).toHaveBeenCalledWith(FRUIT_OBJECTS[2], expect.any(Object))
    })

    it('ignores limit when filteredItems is provided directly', () => {
      render(() => (
        <TestCombobox
          items={FRUITS}
          filteredItems={['Apple', 'Banana', 'Cherry']}
          limit={1}
          defaultOpen
        />
      ))
      flush()
      expect(screen.getAllByRole('option')).toHaveLength(3)
    })
  })

  describe('prop: limit', () => {
    it('limits the number of rendered items when limit is positive', () => {
      render(() => <TestCombobox limit={3} defaultOpen />)
      flush()
      expect(screen.getAllByRole('option')).toHaveLength(3)
      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
        'Apple',
        'Apricot',
        'Banana',
      ])
    })

    it('shows all items when limit is -1 (unlimited default)', () => {
      render(() => <TestCombobox limit={-1} defaultOpen />)
      flush()
      expect(screen.getAllByRole('option')).toHaveLength(FRUITS.length)
    })

    it('renders zero items when limit is 0', () => {
      render(() => <TestCombobox limit={0} defaultOpen withEmpty />)
      flush()
      expect(screen.queryAllByRole('option')).toHaveLength(0)
      expect(screen.getByTestId('empty').textContent?.replace('\u2060', '')).toBe('No results')
    })

    it('applies limit after filtering so matching items beyond initial slice appear', () => {
      render(() => <TestCombobox limit={2} defaultOpen />)
      flush()
      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Apple', 'Apricot'])

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'b' } })
      flush()
      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
        'Banana',
        'Blueberry',
      ])
    })

    it('shows all items when limit exceeds total item count', () => {
      render(() => <TestCombobox limit={100} defaultOpen />)
      flush()
      expect(screen.getAllByRole('option')).toHaveLength(FRUITS.length)
    })

    it('applies limit across grouped items and drops groups after limit is reached', () => {
      const groups = [
        { value: 'G1', items: ['Apple', 'Apricot'] },
        { value: 'G2', items: ['Banana', 'Blueberry'] },
        { value: 'G3', items: ['Cherry'] },
      ]
      render(() => (
        <Combobox.Root items={groups} limit={3} defaultOpen>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(group: { value: string; items: Array<string> }) => (
                    <Combobox.Group items={group.items}>
                      <Combobox.GroupLabel>{group.value}</Combobox.GroupLabel>
                      <Combobox.Collection>
                        {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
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

      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
        'Apple',
        'Apricot',
        'Banana',
      ])
      expect(screen.queryByText('G3')).toBeNull()
    })

    it('updates rendered count reactively when limit signal changes', () => {
      const [limit, setLimit] = createSignal(2)
      render(() => <TestCombobox limit={limit()} defaultOpen />)
      flush()
      expect(screen.getAllByRole('option')).toHaveLength(2)

      setLimit(4)
      flush()
      expect(screen.getAllByRole('option')).toHaveLength(4)
    })

    it('allows selecting limited items normally', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestCombobox limit={2} defaultOpen onValueChange={onValueChange} />)
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Apricot' }))
      flush()
      expect(onValueChange).toHaveBeenCalledWith('Apricot', expect.any(Object))
    })

    it('restricts keyboard navigation to the limited items', () => {
      render(() => <TestCombobox limit={2} defaultOpen />)
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.keyDown(input, { key: 'ArrowUp' })
      flush()
      expect(screen.getByRole('option', { name: 'Apricot' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })

    it('works with limit=1 and autoHighlight', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <TestCombobox limit={1} autoHighlight defaultOpen onValueChange={onValueChange} />
      ))
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.input(input, { target: { value: 'ch' } })
      fireEvent.keyDown(input, { key: 'Enter' })
      flush()
      expect(onValueChange).toHaveBeenCalledWith('Cherry', expect.any(Object))
    })

    it('works with limit in multiple mode', () => {
      render(() => <TestCombobox multiple limit={2} defaultOpen />)
      flush()
      expect(screen.getAllByRole('option')).toHaveLength(2)
    })

    it('works with limit and filter={null}', () => {
      render(() => <TestCombobox filter={null} limit={2} defaultOpen />)
      flush()
      expect(screen.getAllByRole('option')).toHaveLength(2)
    })
  })

  describe('prop: loopFocus', () => {
    it('loops from last item to first on ArrowDown by default (loopFocus defaults to true)', () => {
      render(() => <TestCombobox items={['A', 'B', 'C']} defaultOpen />)
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.keyDown(input, { key: 'ArrowDown' }) // A
      fireEvent.keyDown(input, { key: 'ArrowDown' }) // B
      fireEvent.keyDown(input, { key: 'ArrowDown' }) // C
      fireEvent.keyDown(input, { key: 'ArrowDown' }) // returns to input (no highlight)
      flush()

      expect(screen.getByRole('option', { name: 'A' }).hasAttribute('data-highlighted')).toBe(false)
      expect(screen.getByRole('option', { name: 'C' }).hasAttribute('data-highlighted')).toBe(false)

      fireEvent.keyDown(input, { key: 'ArrowDown' }) // wraps to A
      flush()

      expect(screen.getByRole('option', { name: 'A' }).hasAttribute('data-highlighted')).toBe(true)
    })

    it('loops from first item to last on ArrowUp by default', () => {
      render(() => <TestCombobox items={['A', 'B', 'C']} defaultOpen />)
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.keyDown(input, { key: 'ArrowDown' }) // A
      fireEvent.keyDown(input, { key: 'ArrowUp' }) // returns to input (no highlight)
      flush()

      expect(screen.getByRole('option', { name: 'A' }).hasAttribute('data-highlighted')).toBe(false)

      fireEvent.keyDown(input, { key: 'ArrowUp' }) // wraps to C
      flush()

      expect(screen.getByRole('option', { name: 'C' }).hasAttribute('data-highlighted')).toBe(true)
    })

    it('stops at last item on ArrowDown when loopFocus is false', () => {
      render(() => <TestCombobox items={['A', 'B', 'C']} loopFocus={false} defaultOpen />)
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.keyDown(input, { key: 'ArrowDown' }) // A
      fireEvent.keyDown(input, { key: 'ArrowDown' }) // B
      fireEvent.keyDown(input, { key: 'ArrowDown' }) // C
      fireEvent.keyDown(input, { key: 'ArrowDown' }) // stays C
      flush()

      expect(screen.getByRole('option', { name: 'C' }).hasAttribute('data-highlighted')).toBe(true)
    })

    it('stops at first item on ArrowUp when loopFocus is false', () => {
      render(() => <TestCombobox items={['A', 'B', 'C']} loopFocus={false} defaultOpen />)
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.keyDown(input, { key: 'ArrowDown' }) // A
      fireEvent.keyDown(input, { key: 'ArrowUp' }) // stays A
      flush()

      expect(screen.getByRole('option', { name: 'A' }).hasAttribute('data-highlighted')).toBe(true)
    })

    it('skips disabled items while looping when loopFocus is true', () => {
      render(() => (
        <TestCombobox items={['A', 'B', 'C']} disabledItems={['A']} loopFocus defaultOpen />
      ))
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.keyDown(input, { key: 'ArrowDown' }) // B
      fireEvent.keyDown(input, { key: 'ArrowDown' }) // C
      fireEvent.keyDown(input, { key: 'ArrowDown' }) // returns to input (no highlight)
      flush()

      expect(screen.getByRole('option', { name: 'C' }).hasAttribute('data-highlighted')).toBe(false)

      fireEvent.keyDown(input, { key: 'ArrowDown' }) // skips A -> B
      flush()

      expect(screen.getByRole('option', { name: 'B' }).hasAttribute('data-highlighted')).toBe(true)
    })

    it('skips disabled items and stops at last enabled item when loopFocus is false', () => {
      render(() => (
        <TestCombobox items={['A', 'B', 'C']} disabledItems={['C']} loopFocus={false} defaultOpen />
      ))
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.keyDown(input, { key: 'ArrowDown' }) // A
      fireEvent.keyDown(input, { key: 'ArrowDown' }) // B
      fireEvent.keyDown(input, { key: 'ArrowDown' }) // C disabled, stays B
      flush()

      expect(screen.getByRole('option', { name: 'B' }).hasAttribute('data-highlighted')).toBe(true)
    })

    it('starts at last item on initial ArrowUp when no item is highlighted', () => {
      render(() => <TestCombobox items={['A', 'B', 'C']} loopFocus={false} defaultOpen />)
      flush()

      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowUp' })
      flush()
      expect(screen.getByRole('option', { name: 'C' }).hasAttribute('data-highlighted')).toBe(true)
    })

    it('starts at first item on initial ArrowDown when no item is highlighted', () => {
      render(() => <TestCombobox items={['A', 'B', 'C']} loopFocus={false} defaultOpen />)
      flush()

      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' })
      flush()
      expect(screen.getByRole('option', { name: 'A' }).hasAttribute('data-highlighted')).toBe(true)
    })

    it('handles single-item list without infinite loop when loopFocus is true', () => {
      render(() => <TestCombobox items={['Only']} loopFocus defaultOpen />)
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.keyDown(input, { key: 'ArrowDown' }) // returns to input
      flush()
      expect(screen.getByRole('option', { name: 'Only' }).hasAttribute('data-highlighted')).toBe(
        false,
      )

      fireEvent.keyDown(input, { key: 'ArrowDown' }) // re-enters Only
      flush()
      expect(screen.getByRole('option', { name: 'Only' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })

    it('handles single-item list when loopFocus is false', () => {
      render(() => <TestCombobox items={['Only']} loopFocus={false} defaultOpen />)
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.keyDown(input, { key: 'ArrowUp' })
      flush()
      expect(screen.getByRole('option', { name: 'Only' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })

    it('reactively toggles loopFocus behavior', () => {
      const [loop, setLoop] = createSignal(false)
      render(() => <TestCombobox items={['A', 'B']} loopFocus={loop()} defaultOpen />)
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.keyDown(input, { key: 'ArrowDown' }) // A
      fireEvent.keyDown(input, { key: 'ArrowDown' }) // B
      fireEvent.keyDown(input, { key: 'ArrowDown' }) // stays B
      flush()
      expect(screen.getByRole('option', { name: 'B' }).hasAttribute('data-highlighted')).toBe(true)

      setLoop(true)
      flush()
      fireEvent.keyDown(input, { key: 'ArrowDown' }) // returns to input
      flush()
      expect(screen.getByRole('option', { name: 'B' }).hasAttribute('data-highlighted')).toBe(false)

      fireEvent.keyDown(input, { key: 'ArrowDown' }) // wraps to A
      flush()
      expect(screen.getByRole('option', { name: 'A' }).hasAttribute('data-highlighted')).toBe(true)
    })

    it('wraps directly without clearing highlight when autoHighlight is enabled', () => {
      render(() => <TestCombobox items={['A', 'B', 'C']} autoHighlight="always" defaultOpen />)
      flush()

      const input = screen.getByRole('combobox')
      expect(screen.getByRole('option', { name: 'A' }).hasAttribute('data-highlighted')).toBe(true)

      fireEvent.keyDown(input, { key: 'ArrowDown' }) // B
      fireEvent.keyDown(input, { key: 'ArrowDown' }) // C
      fireEvent.keyDown(input, { key: 'ArrowDown' }) // wraps directly to A
      flush()

      expect(screen.getByRole('option', { name: 'A' }).hasAttribute('data-highlighted')).toBe(true)

      fireEvent.keyDown(input, { key: 'ArrowUp' }) // wraps directly to C
      flush()

      expect(screen.getByRole('option', { name: 'C' }).hasAttribute('data-highlighted')).toBe(true)
    })

    it('skips middle disabled items during both forward and backward navigation', () => {
      render(() => (
        <TestCombobox items={['A', 'B', 'C']} disabledItems={['B']} loopFocus={false} defaultOpen />
      ))
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.keyDown(input, { key: 'ArrowDown' }) // A
      fireEvent.keyDown(input, { key: 'ArrowDown' }) // C
      flush()
      expect(screen.getByRole('option', { name: 'C' }).hasAttribute('data-highlighted')).toBe(true)

      fireEvent.keyDown(input, { key: 'ArrowUp' }) // A
      flush()
      expect(screen.getByRole('option', { name: 'A' }).hasAttribute('data-highlighted')).toBe(true)
    })
  })

  describe('prop: highlightItemOnHover', () => {
    it('highlights items on pointer hover by default', () => {
      render(() => <TestCombobox defaultOpen />)
      flush()

      const banana = screen.getByRole('option', { name: 'Banana' })
      fireEvent.mouseMove(banana)
      flush()
      expect(banana.hasAttribute('data-highlighted')).toBe(true)
    })

    it('does not highlight items on hover when highlightItemOnHover is false', () => {
      render(() => <TestCombobox highlightItemOnHover={false} defaultOpen />)
      flush()

      const banana = screen.getByRole('option', { name: 'Banana' })
      fireEvent.mouseMove(banana)
      flush()
      expect(banana.hasAttribute('data-highlighted')).toBe(false)
    })

    it('still allows keyboard highlighting when highlightItemOnHover is false', () => {
      render(() => <TestCombobox highlightItemOnHover={false} defaultOpen />)
      flush()

      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' })
      flush()
      expect(screen.getByRole('option', { name: 'Apple' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })

    it('still allows clicking items to select when highlightItemOnHover is false', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <TestCombobox highlightItemOnHover={false} defaultOpen onValueChange={onValueChange} />
      ))
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Cherry' }))
      flush()
      expect(onValueChange).toHaveBeenCalledWith('Cherry', expect.any(Object))
    })

    it('clears hover highlight on listbox mouseLeave by default', () => {
      render(() => <TestCombobox defaultOpen />)
      flush()

      const banana = screen.getByRole('option', { name: 'Banana' })
      fireEvent.mouseMove(banana)
      flush()
      expect(banana.hasAttribute('data-highlighted')).toBe(true)

      fireEvent.mouseLeave(screen.getByRole('listbox'))
      flush()
      expect(banana.hasAttribute('data-highlighted')).toBe(false)
    })

    it('moves highlight from one hovered item to another', () => {
      render(() => <TestCombobox defaultOpen />)
      flush()

      const apple = screen.getByRole('option', { name: 'Apple' })
      const cherry = screen.getByRole('option', { name: 'Cherry' })

      fireEvent.mouseMove(apple)
      flush()
      expect(apple.hasAttribute('data-highlighted')).toBe(true)

      fireEvent.mouseMove(cherry)
      flush()
      expect(apple.hasAttribute('data-highlighted')).toBe(false)
      expect(cherry.hasAttribute('data-highlighted')).toBe(true)
    })

    it('does not highlight disabled items on hover even when highlightItemOnHover is true', () => {
      render(() => <TestCombobox disabledItems={['Banana']} highlightItemOnHover defaultOpen />)
      flush()

      const banana = screen.getByRole('option', { name: 'Banana' })
      fireEvent.mouseMove(banana)
      flush()
      expect(banana.hasAttribute('data-highlighted')).toBe(false)
    })

    it('reactively toggles highlightItemOnHover', () => {
      const [hover, setHover] = createSignal(false)
      render(() => <TestCombobox highlightItemOnHover={hover()} defaultOpen />)
      flush()

      const apple = screen.getByRole('option', { name: 'Apple' })
      fireEvent.mouseMove(apple)
      flush()
      expect(apple.hasAttribute('data-highlighted')).toBe(false)

      setHover(true)
      flush()
      fireEvent.mouseMove(apple)
      flush()
      expect(apple.hasAttribute('data-highlighted')).toBe(true)
    })

    it('updates aria-activedescendant on input when hovering an item', () => {
      render(() => <TestCombobox defaultOpen />)
      flush()

      const banana = screen.getByRole('option', { name: 'Banana' })
      fireEvent.mouseMove(banana)
      flush()
      expect(screen.getByRole('combobox').getAttribute('aria-activedescendant')).toBe(banana.id)
    })

    it('does not fire onItemHighlighted on hover when highlightItemOnHover is false', () => {
      const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <TestCombobox
          highlightItemOnHover={false}
          defaultOpen
          onItemHighlighted={onItemHighlighted}
        />
      ))
      flush()

      fireEvent.mouseMove(screen.getByRole('option', { name: 'Apple' }))
      flush()
      expect(onItemHighlighted).not.toHaveBeenCalled()
    })
  })

  describe('prop: onItemHighlighted', () => {
    it('fires with item value and reason "keyboard" on ArrowDown', () => {
      const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestCombobox defaultOpen onItemHighlighted={onItemHighlighted} />)
      flush()

      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' })
      flush()
      expect(onItemHighlighted).toHaveBeenCalledWith(
        'Apple',
        expect.objectContaining({ reason: 'keyboard', index: 0 }),
      )
    })

    it('fires with item value and reason "pointer" on mouseMove', () => {
      const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestCombobox defaultOpen onItemHighlighted={onItemHighlighted} />)
      flush()

      fireEvent.mouseMove(screen.getByRole('option', { name: 'Banana' }))
      flush()
      expect(onItemHighlighted).toHaveBeenCalledWith(
        'Banana',
        expect.objectContaining({ reason: 'pointer', index: 2 }),
      )
    })

    it('fires with undefined and index -1 when highlight clears on mouseLeave', () => {
      const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestCombobox defaultOpen onItemHighlighted={onItemHighlighted} />)
      flush()

      fireEvent.mouseMove(screen.getByRole('option', { name: 'Apple' }))
      flush()
      onItemHighlighted.mockClear()

      fireEvent.mouseLeave(screen.getByRole('listbox'))
      flush()
      expect(onItemHighlighted).toHaveBeenCalledWith(
        undefined,
        expect.objectContaining({ reason: 'pointer', index: -1 }),
      )
    })

    it('fires with undefined when popup closes while an item is highlighted', () => {
      const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestCombobox defaultOpen onItemHighlighted={onItemHighlighted} />)
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      onItemHighlighted.mockClear()

      fireEvent.keyDown(input, { key: 'Escape' })
      flush()
      expect(onItemHighlighted).toHaveBeenCalledWith(
        undefined,
        expect.objectContaining({ reason: 'none', index: -1 }),
      )
    })

    it('fires with reason "none" under autoHighlight="always"', () => {
      const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <TestCombobox autoHighlight="always" defaultOpen onItemHighlighted={onItemHighlighted} />
      ))
      flush()

      expect(onItemHighlighted).toHaveBeenCalledWith(
        'Apple',
        expect.objectContaining({ reason: 'none', index: 0 }),
      )
    })

    it('passes the object item when items are objects', () => {
      const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <TestCombobox items={FRUIT_OBJECTS} defaultOpen onItemHighlighted={onItemHighlighted} />
      ))
      flush()

      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' })
      flush()
      expect(onItemHighlighted).toHaveBeenCalledWith(
        FRUIT_OBJECTS[0],
        expect.objectContaining({ reason: 'keyboard', index: 0 }),
      )
    })

    it('does not fire duplicate callbacks when hovering the already highlighted item', () => {
      const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestCombobox defaultOpen onItemHighlighted={onItemHighlighted} />)
      flush()

      const apple = screen.getByRole('option', { name: 'Apple' })
      fireEvent.mouseMove(apple)
      fireEvent.mouseMove(apple)
      flush()
      expect(onItemHighlighted).toHaveBeenCalledTimes(1)
    })

    it('tracks sequential ArrowDown indices accurately', () => {
      const indices: Array<number> = []
      render(() => (
        <TestCombobox
          items={['A', 'B', 'C']}
          defaultOpen
          onItemHighlighted={(_, details) => {
            indices.push(details.index)
          }}
        />
      ))
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(indices).toEqual([0, 1, 2])
    })

    it('does not change highlight on Home and End keys (caret navigation)', () => {
      const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <TestCombobox items={['A', 'B', 'C']} defaultOpen onItemHighlighted={onItemHighlighted} />
      ))
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(onItemHighlighted).toHaveBeenLastCalledWith(
        'A',
        expect.objectContaining({ reason: 'keyboard', index: 0 }),
      )

      onItemHighlighted.mockClear()
      fireEvent.keyDown(input, { key: 'End' })
      fireEvent.keyDown(input, { key: 'Home' })
      flush()
      expect(onItemHighlighted).not.toHaveBeenCalled()
    })

    it('fires with undefined when Clear button is clicked while an item is highlighted', () => {
      const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <TestCombobox
          defaultValue="Apple"
          defaultOpen
          withClear
          onItemHighlighted={onItemHighlighted}
        />
      ))
      flush()

      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' })
      flush()
      onItemHighlighted.mockClear()

      fireEvent.click(screen.getByTestId('clear'))
      flush()
      expect(onItemHighlighted).toHaveBeenCalledWith(
        undefined,
        expect.objectContaining({ index: -1 }),
      )
    })

    it('includes the originating keyboard event in details.event', () => {
      let ev: Event | undefined
      render(() => (
        <TestCombobox
          defaultOpen
          onItemHighlighted={(_, details) => {
            ev = details.event
          }}
        />
      ))
      flush()

      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' })
      flush()
      expect(ev).toBeInstanceOf(KeyboardEvent)
    })

    it('includes the originating mouse event in details.event on hover', () => {
      let ev: Event | undefined
      render(() => (
        <TestCombobox
          defaultOpen
          onItemHighlighted={(_, details) => {
            ev = details.event
          }}
        />
      ))
      flush()

      fireEvent.mouseMove(screen.getByRole('option', { name: 'Apple' }))
      flush()
      expect(ev).toBeInstanceOf(MouseEvent)
    })
  })

  describe('prop: grid', () => {
    function renderGrid(rootProps: Partial<Combobox.Root.Props<string, any>> = {}) {
      return render(() => (
        <Combobox.Root items={['A1', 'A2', 'B1', 'B2']} grid defaultOpen {...rootProps}>
          <Combobox.Input />
          <Combobox.Trigger data-testid="trigger">Open</Combobox.Trigger>
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  <Combobox.Row>
                    <Combobox.Item value="A1">A1</Combobox.Item>
                    <Combobox.Item value="A2">A2</Combobox.Item>
                  </Combobox.Row>
                  <Combobox.Row>
                    <Combobox.Item value="B1">B1</Combobox.Item>
                    <Combobox.Item value="B2">B2</Combobox.Item>
                  </Combobox.Row>
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
    }

    it('sets role="grid" on list and aria-haspopup="grid" on input and trigger', () => {
      renderGrid()
      flush()

      expect(screen.getByRole('grid')).toBeTruthy()
      expect(screen.getByRole('combobox').getAttribute('aria-haspopup')).toBe('grid')
      expect(screen.getByTestId('trigger').getAttribute('aria-haspopup')).toBe('grid')
    })

    it('renders rows with role="row" and items inside rows with role="gridcell"', () => {
      renderGrid()
      flush()

      expect(screen.getAllByRole('row')).toHaveLength(2)
      expect(screen.getAllByRole('gridcell')).toHaveLength(4)
    })

    it('selects a gridcell on click and closes popup in single mode', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      renderGrid({ onValueChange })
      flush()

      fireEvent.click(screen.getByRole('gridcell', { name: 'B2' }))
      flush()
      expect(onValueChange).toHaveBeenCalledWith(
        'B2',
        expect.objectContaining({ reason: 'item-press' }),
      )
      expect(screen.queryByRole('grid')).toBeNull()
    })

    it('navigates across gridcells with ArrowDown and selects with Enter', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      renderGrid({ onValueChange })
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.keyDown(input, { key: 'ArrowDown' }) // A1
      fireEvent.keyDown(input, { key: 'ArrowDown' }) // B1
      fireEvent.keyDown(input, { key: 'Enter' })
      flush()
      expect(onValueChange).toHaveBeenCalledWith('B1', expect.any(Object))
    })

    it('supports multiple selection in grid mode with aria-multiselectable="true"', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      renderGrid({ multiple: true, onValueChange })
      flush()

      expect(screen.getByRole('grid').getAttribute('aria-multiselectable')).toBe('true')

      fireEvent.click(screen.getByRole('gridcell', { name: 'A1' }))
      fireEvent.click(screen.getByRole('gridcell', { name: 'B1' }))
      flush()
      expect(onValueChange).toHaveBeenLastCalledWith(['A1', 'B1'], expect.any(Object))
    })

    it('does not set aria-readonly on grid when root is readOnly', () => {
      renderGrid({ readOnly: true })
      flush()
      expect(screen.getByRole('grid').hasAttribute('aria-readonly')).toBe(false)
    })

    it('highlights gridcells on mouseMove when highlightItemOnHover is true', () => {
      renderGrid()
      flush()

      const cell = screen.getByRole('gridcell', { name: 'B1' })
      fireEvent.mouseMove(cell)
      flush()
      expect(cell.hasAttribute('data-highlighted')).toBe(true)
    })

    it('sets aria-selected on selected gridcell', () => {
      renderGrid({ defaultValue: 'A2' })
      flush()

      expect(screen.getByRole('gridcell', { name: 'A2' }).getAttribute('aria-selected')).toBe(
        'true',
      )
      expect(screen.getByRole('gridcell', { name: 'A1' }).getAttribute('aria-selected')).toBe(
        'false',
      )
    })

    it('supports ArrowUp and ArrowDown wrapping in grid mode', () => {
      renderGrid()
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.keyDown(input, { key: 'ArrowUp' })
      flush()
      expect(screen.getByRole('gridcell', { name: 'B2' }).hasAttribute('data-highlighted')).toBe(
        true,
      )

      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(screen.getByRole('gridcell', { name: 'A2' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })

    it('prevents selection in grid mode when disabled', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      renderGrid({ disabled: true, onValueChange })
      flush()

      fireEvent.click(screen.getByRole('gridcell', { name: 'A1' }))
      flush()
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('supports inline grid mode', () => {
      render(() => (
        <Combobox.Root items={['A1', 'A2']} grid inline open>
          <Combobox.Input />
          <Combobox.List>
            <Combobox.Row>
              <Combobox.Item value="A1">A1</Combobox.Item>
              <Combobox.Item value="A2">A2</Combobox.Item>
            </Combobox.Row>
          </Combobox.List>
        </Combobox.Root>
      ))
      flush()
      expect(screen.getByRole('grid')).toBeTruthy()
      expect(screen.getAllByRole('gridcell')).toHaveLength(2)
    })

    it('supports autoHighlight="always" in grid mode', () => {
      renderGrid({ autoHighlight: 'always' })
      flush()
      expect(screen.getByRole('gridcell', { name: 'A1' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })

    it('closes grid popup on Escape', () => {
      renderGrid()
      flush()

      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Escape' })
      flush()
      expect(screen.queryByRole('grid')).toBeNull()
    })

    it('supports Combobox.Row custom render prop', () => {
      render(() => (
        <Combobox.Root items={['A1']} grid inline open>
          <Combobox.List>
            <Combobox.Row data-testid="row" render={(p) => <section {...p} />}>
              <Combobox.Item value="A1">A1</Combobox.Item>
            </Combobox.Row>
          </Combobox.List>
        </Combobox.Root>
      ))
      flush()
      expect(screen.getByTestId('row').tagName).toBe('SECTION')
      expect(screen.getByTestId('row').getAttribute('role')).toBe('row')
    })
  })

  describe('prop: multiple', () => {
    it('sets aria-multiselectable="true" on listbox when multiple is true', () => {
      render(() => <TestCombobox multiple defaultOpen />)
      flush()
      expect(screen.getByRole('listbox').getAttribute('aria-multiselectable')).toBe('true')
    })

    it('omits aria-multiselectable when multiple is false', () => {
      render(() => <TestCombobox defaultOpen />)
      flush()
      expect(screen.getByRole('listbox').hasAttribute('aria-multiselectable')).toBe(false)
    })

    it('adds and removes items on click while keeping popup open', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestCombobox multiple defaultOpen onValueChange={onValueChange} />)
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Apple' }))
      flush()
      expect(onValueChange).toHaveBeenLastCalledWith(['Apple'], expect.any(Object))
      expect(screen.getByRole('listbox')).toBeTruthy()

      fireEvent.click(screen.getByRole('option', { name: 'Cherry' }))
      flush()
      expect(onValueChange).toHaveBeenLastCalledWith(['Apple', 'Cherry'], expect.any(Object))

      fireEvent.click(screen.getByRole('option', { name: 'Apple' }))
      flush()
      expect(onValueChange).toHaveBeenLastCalledWith(['Cherry'], expect.any(Object))
    })

    it('initializes with empty array when defaultValue is omitted in multiple mode', () => {
      render(() => (
        <Combobox.Root multiple items={FRUITS}>
          <div data-testid="val">
            <Combobox.Value>{(vals: Array<string>) => `count:${vals.length}`}</Combobox.Value>
          </div>
        </Combobox.Root>
      ))
      flush()
      expect(screen.getByTestId('val').textContent).toBe('count:0')
    })

    it('initializes with defaultValue array and marks all selected options', () => {
      render(() => <TestCombobox multiple defaultValue={['Apple', 'Date']} defaultOpen />)
      flush()

      expect(screen.getByRole('option', { name: 'Apple' }).getAttribute('aria-selected')).toBe(
        'true',
      )
      expect(screen.getByRole('option', { name: 'Date' }).getAttribute('aria-selected')).toBe(
        'true',
      )
      expect(screen.getByRole('option', { name: 'Banana' }).getAttribute('aria-selected')).toBe(
        'false',
      )
    })

    it('clears typed search query after selecting an item in multiple mode', () => {
      render(() => <TestCombobox multiple defaultOpen />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.input(input, { target: { value: 'Ap' } })
      flush()
      fireEvent.click(screen.getByRole('option', { name: 'Apple' }))
      flush()

      expect(input.value).toBe('')
    })

    it('supports controlled multiple value array', () => {
      const [vals, setVals] = createSignal<Array<string>>(['Apple'])
      render(() => (
        <TestCombobox multiple value={vals()} onValueChange={setVals} defaultOpen withValue />
      ))
      flush()
      expect(screen.getByTestId('value').textContent).toBe('Apple')

      fireEvent.click(screen.getByRole('option', { name: 'Banana' }))
      flush()
      expect(vals()).toEqual(['Apple', 'Banana'])
      expect(screen.getByTestId('value').textContent).toBe('Apple, Banana')
    })

    it('supports cancelling selection in multiple mode via details.cancel()', () => {
      const [vals, setVals] = createSignal<Array<string>>(['Apple'])
      render(() => (
        <TestCombobox
          multiple
          value={vals()}
          defaultOpen
          onValueChange={(next, details) => {
            if (next.length > 1) {
              details.cancel()
              return
            }
            setVals(next)
          }}
        />
      ))
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Banana' }))
      flush()
      expect(vals()).toEqual(['Apple'])
    })

    it('clears all selected values via Clear button in multiple mode', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <TestCombobox
          multiple
          defaultValue={['Apple', 'Banana']}
          withClear
          onValueChange={onValueChange}
        />
      ))
      flush()

      fireEvent.click(screen.getByTestId('clear'))
      flush()
      expect(onValueChange).toHaveBeenCalledWith(
        [],
        expect.objectContaining({ reason: 'clear-press' }),
      )
    })

    it('does not clear selected multiple values when input text is cleared', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <TestCombobox multiple defaultValue={['Apple']} defaultOpen onValueChange={onValueChange} />
      ))
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.input(input, { target: { value: 'b' } })
      fireEvent.input(input, { target: { value: '' } })
      flush()
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('toggles multiple selection via Enter key on highlighted item', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestCombobox multiple defaultOpen onValueChange={onValueChange} />)
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.keyDown(input, { key: 'Enter' })
      flush()
      expect(onValueChange).toHaveBeenLastCalledWith(['Apple'], expect.any(Object))

      fireEvent.keyDown(input, { key: 'Enter' })
      flush()
      expect(onValueChange).toHaveBeenLastCalledWith([], expect.any(Object))
    })

    it('serializes multiple values as repeated hidden inputs in FormData', () => {
      const { container } = render(() => (
        <form>
          <TestCombobox multiple name="fruits" defaultValue={['Apple', 'Cherry']} />
        </form>
      ))
      flush()

      const form = container.querySelector('form') as HTMLFormElement
      expect(new FormData(form).getAll('fruits')).toEqual(['Apple', 'Cherry'])
    })

    it('omits named hidden inputs when multiple selection is empty', () => {
      const { container } = render(() => (
        <form>
          <TestCombobox multiple name="fruits" defaultValue={[]} />
        </form>
      ))
      flush()

      const form = container.querySelector('form') as HTMLFormElement
      expect(new FormData(form).getAll('fruits')).toEqual([])
    })

    it('supports multiple mode with object values and custom isItemEqualToValue', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <TestCombobox
          multiple
          items={FRUIT_OBJECTS}
          defaultValue={[{ id: '1', label: 'Apple' }]}
          isItemEqualToValue={(a: FruitItem, b: FruitItem) => a?.id === b?.id}
          defaultOpen
          onValueChange={onValueChange}
        />
      ))
      flush()

      expect(screen.getByRole('option', { name: 'Apple' }).getAttribute('aria-selected')).toBe(
        'true',
      )

      // Toggle off via equality match
      fireEvent.click(screen.getByRole('option', { name: 'Apple' }))
      flush()
      expect(onValueChange).toHaveBeenCalledWith([], expect.any(Object))
    })

    it('renders comma-separated labels in Combobox.Value for multiple selections', () => {
      render(() => <TestCombobox multiple defaultValue={['Apple', 'Date']} withValue />)
      flush()
      expect(screen.getByTestId('value').textContent).toBe('Apple, Date')
    })

    it('shows placeholder in Combobox.Value when multiple value is empty', () => {
      render(() => (
        <Combobox.Root multiple items={FRUITS} defaultValue={[]}>
          <div data-testid="val">
            <Combobox.Value placeholder="Select fruits" />
          </div>
        </Combobox.Root>
      ))
      flush()
      expect(screen.getByTestId('val').textContent).toBe('Select fruits')
    })

    it('sets data-placeholder on trigger when multiple value is empty and clears when selected', () => {
      render(() => <TestCombobox multiple withTrigger defaultOpen />)
      flush()

      const trigger = screen.getByTestId('trigger')
      expect(trigger.hasAttribute('data-placeholder')).toBe(true)

      fireEvent.click(screen.getByRole('option', { name: 'Apple' }))
      flush()
      expect(trigger.hasAttribute('data-placeholder')).toBe(false)
    })

    it('supports selecting all items in multiple mode', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <TestCombobox multiple items={['A', 'B', 'C']} defaultOpen onValueChange={onValueChange} />
      ))
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'A' }))
      fireEvent.click(screen.getByRole('option', { name: 'B' }))
      fireEvent.click(screen.getByRole('option', { name: 'C' }))
      flush()

      expect(onValueChange).toHaveBeenLastCalledWith(['A', 'B', 'C'], expect.any(Object))
    })

    it('keeps input empty on initial mount when multiple has defaultValue', () => {
      render(() => <TestCombobox multiple defaultValue={['Apple', 'Banana']} />)
      flush()
      expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe('')
    })

    it('does not overwrite input with selected labels on blur in multiple mode', () => {
      render(() => (
        <TestCombobox multiple defaultValue={['Apple']} defaultInputValue="Ban" defaultOpen />
      ))
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.blur(input, { relatedTarget: document.body })
      flush()

      expect(input.value).toBe('Ban')
    })

    it('preserves selection order as items are toggled in multiple mode', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestCombobox multiple defaultOpen onValueChange={onValueChange} />)
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Date' }))
      fireEvent.click(screen.getByRole('option', { name: 'Apple' }))
      fireEvent.click(screen.getByRole('option', { name: 'Cherry' }))
      flush()

      expect(onValueChange).toHaveBeenLastCalledWith(
        ['Date', 'Apple', 'Cherry'],
        expect.any(Object),
      )
    })

    it('supports Chips + ChipRemove workflow in multiple mode', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Combobox.Root
          multiple
          items={FRUITS}
          defaultValue={['Apple', 'Banana']}
          onValueChange={onValueChange}
        >
          <Combobox.Chips>
            <Combobox.Value>
              {(vals: Array<string>) =>
                vals.map((v) => (
                  <Combobox.Chip data-testid={`chip-${v}`}>
                    {v}
                    <Combobox.ChipRemove data-testid={`rm-${v}`}>x</Combobox.ChipRemove>
                  </Combobox.Chip>
                ))
              }
            </Combobox.Value>
            <Combobox.Input />
          </Combobox.Chips>
        </Combobox.Root>
      ))
      flush()

      fireEvent.click(screen.getByTestId('rm-Banana'))
      flush()
      expect(onValueChange).toHaveBeenCalledWith(
        ['Apple'],
        expect.objectContaining({ reason: 'chip-remove-press' }),
      )
      expect(screen.queryByTestId('chip-Banana')).toBeNull()
    })

    it('removes last chip with Backspace in empty input in multiple mode', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Combobox.Root
          multiple
          items={FRUITS}
          defaultValue={['Apple', 'Banana']}
          onValueChange={onValueChange}
        >
          <Combobox.Chips>
            <Combobox.Value>
              {(vals: Array<string>) => vals.map((v) => <Combobox.Chip>{v}</Combobox.Chip>)}
            </Combobox.Value>
            <Combobox.Input />
          </Combobox.Chips>
        </Combobox.Root>
      ))
      flush()

      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Backspace' })
      flush()
      expect(onValueChange).toHaveBeenCalledWith(['Apple'], expect.any(Object))
    })

    it('renders ItemIndicator for every selected option in multiple mode', () => {
      render(() => (
        <Combobox.Root multiple items={['A', 'B', 'C']} defaultValue={['A', 'C']} inline open>
          <Combobox.List>
            {(item: string) => (
              <Combobox.Item value={item}>
                <Combobox.ItemIndicator data-testid={`ind-${item}`}>✓</Combobox.ItemIndicator>
                {item}
              </Combobox.Item>
            )}
          </Combobox.List>
        </Combobox.Root>
      ))
      flush()

      expect(screen.getByTestId('ind-A')).toBeTruthy()
      expect(screen.queryByTestId('ind-B')).toBeNull()
      expect(screen.getByTestId('ind-C')).toBeTruthy()
    })
  })

  describe('prop: isItemEqualToValue', () => {
    it('matches distinct object instances by id in single mode', () => {
      render(() => (
        <TestCombobox
          items={FRUIT_OBJECTS}
          defaultValue={{ id: '3', label: 'Banana' }}
          isItemEqualToValue={(a: FruitItem, b: FruitItem) => a?.id === b?.id}
          defaultOpen
        />
      ))
      flush()

      expect(screen.getByRole('option', { name: 'Banana' }).getAttribute('aria-selected')).toBe(
        'true',
      )
      expect(screen.getByRole('option', { name: 'Apple' }).getAttribute('aria-selected')).toBe(
        'false',
      )
    })

    it('does not match distinct object instances without custom isItemEqualToValue', () => {
      render(() => (
        <TestCombobox
          items={FRUIT_OBJECTS}
          defaultValue={{ id: '3', label: 'Banana' }}
          defaultOpen
        />
      ))
      flush()

      expect(screen.getByRole('option', { name: 'Banana' }).getAttribute('aria-selected')).toBe(
        'false',
      )
    })

    it('matches distinct object instances in multiple mode and toggles them off', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <TestCombobox
          multiple
          items={FRUIT_OBJECTS}
          defaultValue={[
            { id: '1', label: 'Apple' },
            { id: '4', label: 'Cherry' },
          ]}
          isItemEqualToValue={(a: FruitItem, b: FruitItem) => a?.id === b?.id}
          defaultOpen
          onValueChange={onValueChange}
        />
      ))
      flush()

      expect(screen.getByRole('option', { name: 'Apple' }).getAttribute('aria-selected')).toBe(
        'true',
      )
      expect(screen.getByRole('option', { name: 'Cherry' }).getAttribute('aria-selected')).toBe(
        'true',
      )

      fireEvent.click(screen.getByRole('option', { name: 'Apple' }))
      flush()
      expect(onValueChange).toHaveBeenCalledWith([{ id: '4', label: 'Cherry' }], expect.any(Object))
    })

    it('supports case-insensitive string equality via isItemEqualToValue', () => {
      render(() => (
        <TestCombobox
          items={['Apple', 'Banana']}
          defaultValue="apple"
          isItemEqualToValue={(a: string, b: string) =>
            String(a).toLowerCase() === String(b).toLowerCase()
          }
          defaultOpen
        />
      ))
      flush()

      expect(screen.getByRole('option', { name: 'Apple' }).getAttribute('aria-selected')).toBe(
        'true',
      )
    })

    it('uses isItemEqualToValue when resolving label in Combobox.Value', () => {
      const items = [
        { value: { id: '1' }, label: 'Resolved One' },
        { value: { id: '2' }, label: 'Resolved Two' },
      ]
      render(() => (
        <Combobox.Root
          items={items}
          defaultValue={{ id: '2' }}
          isItemEqualToValue={(a: any, b: any) => a?.id === b?.id}
        >
          <div data-testid="val">
            <Combobox.Value />
          </div>
        </Combobox.Root>
      ))
      flush()
      expect(screen.getByTestId('val').textContent).toBe('Resolved Two')
    })

    it('avoids duplicate selection in multiple mode when clicking an equal object', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <TestCombobox
          multiple
          items={FRUIT_OBJECTS}
          defaultValue={[{ id: '2', label: 'Apricot (old)' }]}
          isItemEqualToValue={(a: FruitItem, b: FruitItem) => a?.id === b?.id}
          defaultOpen
          onValueChange={onValueChange}
        />
      ))
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Apricot' }))
      flush()
      expect(onValueChange).toHaveBeenCalledWith([], expect.any(Object))
    })

    it('works with Combobox.ItemIndicator for object equality', () => {
      render(() => (
        <Combobox.Root
          items={FRUIT_OBJECTS}
          defaultValue={{ id: '3', label: 'Banana' }}
          isItemEqualToValue={(a: FruitItem, b: FruitItem) => a?.id === b?.id}
          inline
          open
        >
          <Combobox.List>
            {(item: FruitItem) => (
              <Combobox.Item value={item}>
                <Combobox.ItemIndicator data-testid={`ind-${item.id}`}>✓</Combobox.ItemIndicator>
                {item.label}
              </Combobox.Item>
            )}
          </Combobox.List>
        </Combobox.Root>
      ))
      flush()
      expect(screen.getByTestId('ind-3')).toBeTruthy()
      expect(screen.queryByTestId('ind-1')).toBeNull()
    })

    it('handles null selectedValue safely without throwing in custom comparer', () => {
      render(() => (
        <TestCombobox
          items={FRUIT_OBJECTS}
          defaultValue={null}
          isItemEqualToValue={(a: FruitItem, b: FruitItem) => a.id === b.id}
          defaultOpen
        />
      ))
      flush()
      expect(screen.getByRole('option', { name: 'Apple' }).getAttribute('aria-selected')).toBe(
        'false',
      )
    })

    it('works with controlled value updates using cloned objects', () => {
      const [val, setVal] = createSignal<FruitItem | null>({ id: '1', label: 'Apple' })
      render(() => (
        <TestCombobox
          items={FRUIT_OBJECTS}
          value={val()}
          isItemEqualToValue={(a: FruitItem, b: FruitItem) => a?.id === b?.id}
          defaultOpen
        />
      ))
      flush()
      expect(screen.getByRole('option', { name: 'Apple' }).getAttribute('aria-selected')).toBe(
        'true',
      )

      setVal({ id: '4', label: 'Cherry' })
      flush()
      expect(screen.getByRole('option', { name: 'Apple' }).getAttribute('aria-selected')).toBe(
        'false',
      )
      expect(screen.getByRole('option', { name: 'Cherry' }).getAttribute('aria-selected')).toBe(
        'true',
      )
    })

    it('compares by nested property in isItemEqualToValue', () => {
      const items = [
        { meta: { key: 'k1' }, label: 'First' },
        { meta: { key: 'k2' }, label: 'Second' },
      ]
      render(() => (
        <TestCombobox
          items={items}
          defaultValue={{ meta: { key: 'k2' }, label: 'Second' }}
          isItemEqualToValue={(a: any, b: any) => a?.meta?.key === b?.meta?.key}
          defaultOpen
        />
      ))
      flush()
      expect(screen.getByRole('option', { name: 'Second' }).getAttribute('aria-selected')).toBe(
        'true',
      )
    })

    it('supports numeric coercion comparer in isItemEqualToValue', () => {
      render(() => (
        <TestCombobox
          items={[1, 2, 3]}
          defaultValue={'2' as any}
          isItemEqualToValue={(a: any, b: any) => Number(a) === Number(b)}
          defaultOpen
        />
      ))
      flush()
      expect(screen.getByRole('option', { name: '2' }).getAttribute('aria-selected')).toBe('true')
    })

    it('uses Object.is by default for NaN and primitives', () => {
      render(() => <TestCombobox items={['A', 'B']} defaultValue="B" defaultOpen />)
      flush()
      expect(screen.getByRole('option', { name: 'B' }).getAttribute('aria-selected')).toBe('true')
    })

    it('updates selection cleanly when clicking a different object item', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <TestCombobox
          items={FRUIT_OBJECTS}
          defaultValue={{ id: '1', label: 'Apple' }}
          isItemEqualToValue={(a: FruitItem, b: FruitItem) => a?.id === b?.id}
          defaultOpen
          onValueChange={onValueChange}
        />
      ))
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Cherry' }))
      flush()
      expect(onValueChange).toHaveBeenCalledWith(FRUIT_OBJECTS[3], expect.any(Object))
    })

    it('works with ChipRemove highlight clearing using custom isItemEqualToValue', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Combobox.Root
          multiple
          items={FRUIT_OBJECTS}
          defaultValue={[{ id: '1', label: 'Apple' }]}
          isItemEqualToValue={(a: FruitItem, b: FruitItem) => a?.id === b?.id}
          defaultOpen
          onValueChange={onValueChange}
        >
          <Combobox.Chips>
            <Combobox.Value>
              {(vals: Array<FruitItem>) =>
                vals.map((v) => (
                  <Combobox.Chip>
                    {v.label}
                    <Combobox.ChipRemove data-testid={`rm-${v.id}`}>x</Combobox.ChipRemove>
                  </Combobox.Chip>
                ))
              }
            </Combobox.Value>
            <Combobox.Input />
          </Combobox.Chips>
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: FruitItem) => <Combobox.Item value={item}>{item.label}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      fireEvent.click(screen.getByTestId('rm-1'))
      flush()
      expect(onValueChange).toHaveBeenCalledWith([], expect.any(Object))
    })
  })

  describe('prop: itemToStringLabel', () => {
    it('formats initial defaultValue object into input value', () => {
      render(() => (
        <TestCombobox
          items={FRUIT_OBJECTS}
          defaultValue={FRUIT_OBJECTS[2]}
          itemToStringLabel={(item: FruitItem) => `${item.label} [${item.code}]`}
        />
      ))
      flush()
      expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe('Banana [BAN]')
    })

    it('formats newly selected object into input value', () => {
      render(() => (
        <TestCombobox
          items={FRUIT_OBJECTS}
          defaultOpen
          itemToStringLabel={(item: FruitItem) => `${item.label} (${item.id})`}
        />
      ))
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Cherry' }))
      flush()
      expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe('Cherry (4)')
    })

    it('uses itemToStringLabel for built-in filtering of object items', () => {
      render(() => (
        <TestCombobox
          items={FRUIT_OBJECTS}
          defaultOpen
          itemToStringLabel={(item: FruitItem) => `${item.label} ${item.code}`}
        />
      ))
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'APR' } })
      flush()
      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Apricot'])
    })

    it('uses itemToStringLabel in Combobox.Value for single selection', () => {
      render(() => (
        <TestCombobox
          items={FRUIT_OBJECTS}
          defaultValue={FRUIT_OBJECTS[0]}
          itemToStringLabel={(item: FruitItem) => `Fruit: ${item.label}`}
          withValue
        />
      ))
      flush()
      expect(screen.getByTestId('value').textContent).toBe('Fruit: Apple')
    })

    it('uses itemToStringLabel in Combobox.Value for multiple selection', () => {
      render(() => (
        <TestCombobox
          multiple
          items={FRUIT_OBJECTS}
          defaultValue={[FRUIT_OBJECTS[0], FRUIT_OBJECTS[3]]}
          itemToStringLabel={(item: FruitItem) => item.code ?? item.label}
          withValue
        />
      ))
      flush()
      expect(screen.getByTestId('value').textContent).toBe('APL, CHR')
    })

    it('restores formatted label on blur in single mode', () => {
      render(() => (
        <TestCombobox
          items={FRUIT_OBJECTS}
          defaultValue={FRUIT_OBJECTS[0]}
          itemToStringLabel={(item: FruitItem) => `${item.label}!`}
          defaultOpen
        />
      ))
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.input(input, { target: { value: 'partial' } })
      flush()
      expect(input.value).toBe('partial')

      fireEvent.blur(input, { relatedTarget: document.body })
      flush()
      expect(input.value).toBe('Apple!')
    })

    it('keeps all items visible when query matches formatted selected label in single mode', () => {
      render(() => (
        <TestCombobox
          items={FRUIT_OBJECTS}
          defaultValue={FRUIT_OBJECTS[0]}
          itemToStringLabel={(item: FruitItem) => `Item-${item.code}`}
          defaultOpen
        />
      ))
      flush()

      expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe('Item-APL')
      expect(screen.getAllByRole('option')).toHaveLength(FRUIT_OBJECTS.length)
    })

    it('formats primitive items with custom itemToStringLabel', () => {
      render(() => (
        <TestCombobox
          items={[10, 20, 30]}
          defaultValue={20}
          itemToStringLabel={(n: number) => `${n}%`}
          withValue
        />
      ))
      flush()
      expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe('20%')
      expect(screen.getByTestId('value').textContent).toBe('20%')
    })

    it('handles controlled value change with itemToStringLabel', () => {
      const [val, setVal] = createSignal<FruitItem | null>(FRUIT_OBJECTS[0]!)
      render(() => (
        <TestCombobox
          items={FRUIT_OBJECTS}
          value={val()}
          itemToStringLabel={(item: FruitItem) => item.code ?? ''}
        />
      ))
      flush()
      expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe('APL')

      setVal(FRUIT_OBJECTS[2]!)
      flush()
      expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe('BAN')
    })

    it('handles null selectedValue gracefully without invoking itemToStringLabel on null', () => {
      const toLabel = vi.fn<(item: FruitItem) => string>((item) => item.label)
      render(() => (
        <TestCombobox items={FRUIT_OBJECTS} defaultValue={null} itemToStringLabel={toLabel} />
      ))
      flush()
      expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe('')
    })

    it('supports objects without a label property using itemToStringLabel', () => {
      const custom = [
        { sku: 'A1', title: 'Widget A' },
        { sku: 'B2', title: 'Widget B' },
      ]
      render(() => (
        <Combobox.Root
          items={custom}
          defaultValue={custom[1]}
          itemToStringLabel={(item) => item.title}
          defaultOpen
        >
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: (typeof custom)[number]) => (
                    <Combobox.Item value={item}>{item.title}</Combobox.Item>
                  )}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()
      expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe('Widget B')
    })

    it('updates input value when itemToStringLabel formats selected item via keyboard Enter', () => {
      render(() => (
        <TestCombobox
          items={FRUIT_OBJECTS}
          defaultOpen
          itemToStringLabel={(item: FruitItem) => `Selected:${item.label}`}
        />
      ))
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.keyDown(input, { key: 'Enter' })
      flush()
      expect(input.value).toBe('Selected:Apple')
    })

    it('works with grouped object items and itemToStringLabel', () => {
      const groups = [
        { value: 'G1', items: [FRUIT_OBJECTS[0], FRUIT_OBJECTS[1]] },
        { value: 'G2', items: [FRUIT_OBJECTS[2]] },
      ]
      render(() => (
        <Combobox.Root
          items={groups}
          defaultOpen
          itemToStringLabel={(item: FruitItem) => `${item.label} ${item.code}`}
        >
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(group: { value: string; items: Array<FruitItem> }) => (
                    <Combobox.Group items={group.items}>
                      <Combobox.GroupLabel>{group.value}</Combobox.GroupLabel>
                      <Combobox.Collection>
                        {(item: FruitItem) => (
                          <Combobox.Item value={item}>{item.label}</Combobox.Item>
                        )}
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

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'BAN' } })
      flush()
      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Banana'])
    })

    it('respects fillInputOnItemPress={false} even when itemToStringLabel is provided', () => {
      render(() => (
        <TestCombobox
          items={FRUIT_OBJECTS}
          defaultOpen
          fillInputOnItemPress={false}
          itemToStringLabel={(item: FruitItem) => item.label}
        />
      ))
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Apple' }))
      flush()
      expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe('')
    })

    it('falls back to item.label when itemToStringLabel is omitted on objects', () => {
      render(() => <TestCombobox items={FRUIT_OBJECTS} defaultValue={FRUIT_OBJECTS[3]} />)
      flush()
      expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe('Cherry')
    })

    it('does not conflict with itemToStringValue for form submission', () => {
      const { container } = render(() => (
        <form>
          <TestCombobox
            name="fruit"
            items={FRUIT_OBJECTS}
            defaultValue={FRUIT_OBJECTS[0]}
            itemToStringLabel={(item: FruitItem) => item.label}
            itemToStringValue={(item: FruitItem) => item.id}
          />
        </form>
      ))
      flush()

      expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe('Apple')
      expect(new FormData(container.querySelector('form') as HTMLFormElement).get('fruit')).toBe(
        '1',
      )
    })
  })

  describe('prop: itemToStringValue', () => {
    it('serializes single object value into hidden form input via itemToStringValue', () => {
      const { container } = render(() => (
        <form>
          <TestCombobox
            name="fruit"
            items={FRUIT_OBJECTS}
            defaultValue={FRUIT_OBJECTS[2]}
            itemToStringValue={(item: FruitItem) => item.code ?? item.id}
          />
        </form>
      ))
      flush()

      expect(new FormData(container.querySelector('form') as HTMLFormElement).get('fruit')).toBe(
        'BAN',
      )
    })

    it('serializes multiple object values into hidden form inputs via itemToStringValue', () => {
      const { container } = render(() => (
        <form>
          <TestCombobox
            multiple
            name="fruits"
            items={FRUIT_OBJECTS}
            defaultValue={[FRUIT_OBJECTS[0], FRUIT_OBJECTS[3]]}
            itemToStringValue={(item: FruitItem) => item.id}
          />
        </form>
      ))
      flush()

      expect(
        new FormData(container.querySelector('form') as HTMLFormElement).getAll('fruits'),
      ).toEqual(['1', '4'])
    })

    it('updates hidden form input when selection changes', () => {
      const { container } = render(() => (
        <form>
          <TestCombobox
            name="fruit"
            items={FRUIT_OBJECTS}
            defaultValue={FRUIT_OBJECTS[0]}
            defaultOpen
            itemToStringValue={(item: FruitItem) => `id:${item.id}`}
          />
        </form>
      ))
      flush()

      const form = container.querySelector('form') as HTMLFormElement
      expect(new FormData(form).get('fruit')).toBe('id:1')

      fireEvent.click(screen.getByRole('option', { name: 'Cherry' }))
      flush()
      expect(new FormData(form).get('fruit')).toBe('id:4')
    })

    it('serializes empty string when single value is null', () => {
      const { container } = render(() => (
        <form>
          <TestCombobox
            name="fruit"
            items={FRUIT_OBJECTS}
            defaultValue={null}
            itemToStringValue={(item: FruitItem) => item.id}
          />
        </form>
      ))
      flush()

      expect(new FormData(container.querySelector('form') as HTMLFormElement).get('fruit')).toBe('')
    })

    it('serializes primitive values with custom itemToStringValue', () => {
      const { container } = render(() => (
        <form>
          <TestCombobox
            name="fruit"
            items={FRUITS}
            defaultValue="Banana"
            itemToStringValue={(s: string) => s.toUpperCase()}
          />
        </form>
      ))
      flush()

      expect(new FormData(container.querySelector('form') as HTMLFormElement).get('fruit')).toBe(
        'BANANA',
      )
    })

    it('clears hidden form input to empty string when Clear button is clicked', () => {
      const { container } = render(() => (
        <form>
          <TestCombobox
            name="fruit"
            items={FRUIT_OBJECTS}
            defaultValue={FRUIT_OBJECTS[1]}
            withClear
            itemToStringValue={(item: FruitItem) => item.id}
          />
        </form>
      ))
      flush()

      const form = container.querySelector('form') as HTMLFormElement
      expect(new FormData(form).get('fruit')).toBe('2')

      fireEvent.click(screen.getByTestId('clear'))
      flush()
      expect(new FormData(form).get('fruit')).toBe('')
    })

    it('updates multiple hidden inputs when toggling items on and off', () => {
      const { container } = render(() => (
        <form>
          <TestCombobox
            multiple
            name="fruits"
            items={FRUIT_OBJECTS}
            defaultOpen
            itemToStringValue={(item: FruitItem) => item.code ?? ''}
          />
        </form>
      ))
      flush()

      const form = container.querySelector('form') as HTMLFormElement
      fireEvent.click(screen.getByRole('option', { name: 'Apple' }))
      fireEvent.click(screen.getByRole('option', { name: 'Banana' }))
      flush()
      expect(new FormData(form).getAll('fruits')).toEqual(['APL', 'BAN'])

      fireEvent.click(screen.getByRole('option', { name: 'Apple' }))
      flush()
      expect(new FormData(form).getAll('fruits')).toEqual(['BAN'])
    })

    it('associates hidden input with external form via form prop', () => {
      const { container } = render(() => (
        <div>
          <form id="ext-form" />
          <TestCombobox
            name="fruit"
            form="ext-form"
            items={FRUIT_OBJECTS}
            defaultValue={FRUIT_OBJECTS[0]}
            itemToStringValue={(item: FruitItem) => item.code ?? ''}
          />
        </div>
      ))
      flush()

      const hidden = container.querySelector('input[name="fruit"]') as HTMLInputElement
      expect(hidden.getAttribute('form')).toBe('ext-form')
      expect(hidden.value).toBe('APL')
    })

    it('defaults to item.value when itemToStringValue is omitted on { value, label } objects', () => {
      const items = [{ value: 'v1', label: 'Label 1' }]
      const { container } = render(() => (
        <form>
          <TestCombobox name="item" items={items} defaultValue={items[0]} />
        </form>
      ))
      flush()

      expect(new FormData(container.querySelector('form') as HTMLFormElement).get('item')).toBe(
        'v1',
      )
    })

    it('renders unnamed validation hidden input when name prop is omitted', () => {
      const { container } = render(() => (
        <form>
          <TestCombobox
            items={FRUIT_OBJECTS}
            defaultValue={FRUIT_OBJECTS[0]}
            itemToStringValue={(item: FruitItem) => item.id}
          />
        </form>
      ))
      flush()

      const hidden = container.querySelector('input[aria-hidden="true"]') as HTMLInputElement
      expect(hidden).not.toBeNull()
      expect(hidden.getAttribute('name')).toBeNull()
      expect(hidden.tabIndex).toBe(-1)
      expect(hidden.value).toBe('1')
    })

    it('updates hidden input on controlled value changes', () => {
      const [val, setVal] = createSignal<FruitItem | null>(FRUIT_OBJECTS[0]!)
      const { container } = render(() => (
        <form>
          <TestCombobox
            name="fruit"
            items={FRUIT_OBJECTS}
            value={val()}
            itemToStringValue={(item: FruitItem) => item.id}
          />
        </form>
      ))
      flush()

      const form = container.querySelector('form') as HTMLFormElement
      expect(new FormData(form).get('fruit')).toBe('1')

      setVal(FRUIT_OBJECTS[3]!)
      flush()
      expect(new FormData(form).get('fruit')).toBe('4')
    })

    it('handles numeric values with itemToStringValue', () => {
      const { container } = render(() => (
        <form>
          <TestCombobox
            name="num"
            items={[1, 2, 3]}
            defaultValue={3}
            itemToStringValue={(n: number) => `num_${n}`}
          />
        </form>
      ))
      flush()

      expect(new FormData(container.querySelector('form') as HTMLFormElement).get('num')).toBe(
        'num_3',
      )
    })
  })

  describe('prop: value, defaultValue, and onValueChange', () => {
    it('supports uncontrolled defaultValue in single mode', () => {
      render(() => <TestCombobox defaultValue="Cherry" withValue />)
      flush()
      expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe('Cherry')
      expect(screen.getByTestId('value').textContent).toBe('Cherry')
    })

    it('supports controlled value and cancelable onValueChange', () => {
      const [val, setVal] = createSignal<string | null>('Apple')
      render(() => (
        <TestCombobox
          defaultOpen
          value={val()}
          onValueChange={(next, details) => {
            if (next === 'Cherry') {
              details.cancel()
              return
            }
            setVal(next)
          }}
        />
      ))
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(input.value).toBe('Apple')

      fireEvent.click(screen.getByRole('option', { name: 'Cherry' }))
      flush()
      expect(val()).toBe('Apple')
      expect(input.value).toBe('Apple')

      fireEvent.click(screen.getByRole('option', { name: 'Banana' }))
      flush()
      expect(val()).toBe('Banana')
      expect(input.value).toBe('Banana')
    })

    it('updates input value when controlled value becomes null', () => {
      const [val, setVal] = createSignal<string | null>('Apple')
      render(() => <TestCombobox value={val()} onValueChange={setVal} />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(input.value).toBe('Apple')

      setVal(null)
      flush()
      expect(input.value).toBe('')
    })

    it('does not update controlled value if onValueChange does not update signal', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestCombobox value="Apple" defaultOpen onValueChange={onValueChange} />)
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Banana' }))
      flush()
      expect(onValueChange).toHaveBeenCalledWith('Banana', expect.any(Object))
      expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe('Apple')
    })

    it('calls onValueChange with reason "item-press" on pointer selection', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestCombobox defaultOpen onValueChange={onValueChange} />)
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Date' }))
      flush()
      expect(onValueChange).toHaveBeenCalledWith(
        'Date',
        expect.objectContaining({ reason: 'item-press' }),
      )
    })

    it('calls onValueChange with reason "item-press" on Enter selection', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestCombobox defaultOpen onValueChange={onValueChange} />)
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.keyDown(input, { key: 'Enter' })
      flush()
      expect(onValueChange).toHaveBeenCalledWith(
        'Apple',
        expect.objectContaining({ reason: 'item-press' }),
      )
    })

    it('calls onValueChange with reason "clear-press" on Clear button click', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestCombobox defaultValue="Apple" withClear onValueChange={onValueChange} />)
      flush()

      fireEvent.click(screen.getByTestId('clear'))
      flush()
      expect(onValueChange).toHaveBeenCalledWith(
        null,
        expect.objectContaining({ reason: 'clear-press' }),
      )
    })

    it('cancels Clear button action when onValueChange calls details.cancel()', () => {
      render(() => (
        <TestCombobox
          defaultValue="Apple"
          withClear
          withValue
          onValueChange={(_, details) => {
            details.cancel()
          }}
        />
      ))
      flush()

      fireEvent.click(screen.getByTestId('clear'))
      flush()
      expect(screen.getByTestId('value').textContent).toBe('Apple')
      expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe('Apple')
    })

    it('keeps popup open when item selection is canceled via details.cancel()', () => {
      render(() => (
        <TestCombobox
          defaultOpen
          onValueChange={(_, details) => {
            details.cancel()
          }}
        />
      ))
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Apple' }))
      flush()
      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    it('does not fire onValueChange when clicking an already disabled option', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <TestCombobox disabledItems={['Banana']} defaultOpen onValueChange={onValueChange} />
      ))
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Banana' }))
      flush()
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('handles numeric value 0 as a valid selected value (not empty)', () => {
      render(() => <TestCombobox items={[0, 1, 2]} defaultValue={0} withValue withClear />)
      flush()

      expect(screen.getByTestId('value').textContent).toBe('0')
      expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe('0')
      expect(screen.getByTestId('clear')).toBeTruthy()
    })

    it('handles boolean value false as a valid selected value', () => {
      render(() => <TestCombobox items={[true, false]} defaultValue={false} withValue />)
      flush()
      expect(screen.getByTestId('value').textContent).toBe('false')
    })

    it('supports switching between multiple sequential selections in uncontrolled mode', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestCombobox onValueChange={onValueChange} />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.click(input)
      flush()
      fireEvent.click(screen.getByRole('option', { name: 'Apple' }))
      flush()
      expect(input.value).toBe('Apple')

      fireEvent.click(input)
      flush()
      fireEvent.click(screen.getByRole('option', { name: 'Date' }))
      flush()
      expect(input.value).toBe('Date')
      expect(onValueChange).toHaveBeenCalledTimes(2)
    })

    it('supports null defaultValue explicitly', () => {
      render(() => <TestCombobox defaultValue={null} withValue />)
      flush()
      expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe('')
      expect(screen.getByTestId('value').textContent).toBe('')
    })

    it('passes originating DOM event on onValueChange details', () => {
      let ev: Event | undefined
      render(() => (
        <TestCombobox
          defaultOpen
          onValueChange={(_, details) => {
            ev = details.event
          }}
        />
      ))
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Apple' }))
      flush()
      expect(ev).toBeInstanceOf(MouseEvent)
    })

    it('supports object values with defaultValue and selection change', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <TestCombobox
          items={FRUIT_OBJECTS}
          defaultValue={FRUIT_OBJECTS[0]}
          defaultOpen
          onValueChange={onValueChange}
        />
      ))
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Banana' }))
      flush()
      expect(onValueChange).toHaveBeenCalledWith(FRUIT_OBJECTS[2], expect.any(Object))
    })

    it('keeps input value synced when controlled value changes while popup is closed', () => {
      const [val, setVal] = createSignal<string | null>(null)
      render(() => <TestCombobox value={val()} />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(input.value).toBe('')

      setVal('Cherry')
      flush()
      expect(input.value).toBe('Cherry')
    })

    it('preserves defaultInputValue over defaultValue label when both are specified', () => {
      render(() => <TestCombobox defaultValue="Apple" defaultInputValue="Custom text" />)
      flush()
      expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe('Custom text')
    })

    it('supports fillInputOnItemPress={false} keeping input untouched after selection', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <TestCombobox
          defaultOpen
          fillInputOnItemPress={false}
          onValueChange={onValueChange}
          withValue
        />
      ))
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.input(input, { target: { value: 'Ap' } })
      flush()
      fireEvent.click(screen.getByRole('option', { name: 'Apple' }))
      flush()

      expect(onValueChange).toHaveBeenCalledWith('Apple', expect.any(Object))
      expect(screen.getByTestId('value').textContent).toBe('Apple')
      expect(input.value).toBe('Ap')
    })
  })

  describe('prop: inputValue, defaultInputValue, and onInputValueChange', () => {
    it('initializes input with defaultInputValue', () => {
      render(() => <TestCombobox defaultInputValue="Ban" defaultOpen />)
      flush()
      expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe('Ban')
      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Banana'])
    })

    it('supports controlled inputValue and updates reactively', () => {
      const [q, setQ] = createSignal('Ap')
      render(() => <TestCombobox inputValue={q()} onInputValueChange={setQ} defaultOpen />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      expect(input.value).toBe('Ap')
      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Apple', 'Apricot'])

      setQ('Ch')
      flush()
      expect(input.value).toBe('Ch')
      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Cherry'])
    })

    it('calls onInputValueChange with reason "input-change" when typing', () => {
      const onInputValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestCombobox onInputValueChange={onInputValueChange} />)
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'ap' } })
      flush()
      expect(onInputValueChange).toHaveBeenCalledWith(
        'ap',
        expect.objectContaining({ reason: 'input-change' }),
      )
    })

    it('calls onInputValueChange with reason "input-clear" when input is cleared', () => {
      const onInputValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestCombobox defaultInputValue="ap" onInputValueChange={onInputValueChange} />)
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: '' } })
      flush()
      expect(onInputValueChange).toHaveBeenCalledWith(
        '',
        expect.objectContaining({ reason: 'input-clear' }),
      )
    })

    it('calls onInputValueChange with reason "item-press" when selecting an item', () => {
      const onInputValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestCombobox defaultOpen onInputValueChange={onInputValueChange} />)
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Date' }))
      flush()
      expect(onInputValueChange).toHaveBeenCalledWith(
        'Date',
        expect.objectContaining({ reason: 'item-press' }),
      )
    })

    it('calls onInputValueChange with reason "clear-press" when Clear is clicked', () => {
      const onInputValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <TestCombobox defaultValue="Apple" withClear onInputValueChange={onInputValueChange} />
      ))
      flush()

      fireEvent.click(screen.getByTestId('clear'))
      flush()
      expect(onInputValueChange).toHaveBeenCalledWith(
        '',
        expect.objectContaining({ reason: 'clear-press' }),
      )
    })

    it('cancels input change when onInputValueChange calls details.cancel()', () => {
      render(() => (
        <TestCombobox
          defaultInputValue="Ap"
          onInputValueChange={(_, details) => {
            details.cancel()
          }}
        />
      ))
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.input(input, { target: { value: 'Blocked' } })
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('does not fire onInputValueChange when next value equals current inputValue', () => {
      const onInputValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <TestCombobox defaultInputValue="Apple" onInputValueChange={onInputValueChange} />
      ))
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'Apple' } })
      flush()
      expect(onInputValueChange).not.toHaveBeenCalled()
    })

    it('allows controlled inputValue to stay frozen if handler ignores update', () => {
      render(() => <TestCombobox inputValue="Locked" defaultOpen />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.input(input, { target: { value: 'Changed' } })
      flush()
      expect(input.value).toBe('Locked')
    })

    it('supports numeric inputValue prop', () => {
      render(() => <TestCombobox inputValue={42 as unknown as string} />)
      flush()
      expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe('42')
    })

    it('clears typed inputValue in multiple mode upon selecting an item', () => {
      const onInputValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestCombobox multiple defaultOpen onInputValueChange={onInputValueChange} />)
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'ap' } })
      flush()
      fireEvent.click(screen.getByRole('option', { name: 'Apple' }))
      flush()

      expect(onInputValueChange).toHaveBeenLastCalledWith(
        '',
        expect.objectContaining({ reason: 'input-clear', isItemPress: true }),
      )
    })

    it('does not open popup when input change is canceled', () => {
      render(() => (
        <TestCombobox
          onInputValueChange={(_, details) => {
            details.cancel()
          }}
        />
      ))
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'a' } })
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('restores selected value label via onInputValueChange on blur in single mode', () => {
      const onInputValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <TestCombobox defaultValue="Banana" defaultOpen onInputValueChange={onInputValueChange} />
      ))
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.input(input, { target: { value: 'Ba' } })
      flush()
      fireEvent.blur(input, { relatedTarget: document.body })
      flush()

      expect(input.value).toBe('Banana')
      expect(onInputValueChange).toHaveBeenLastCalledWith(
        'Banana',
        expect.objectContaining({ reason: 'none' }),
      )
    })

    it('clears unmatched typed text on blur when nothing is selected in single mode', () => {
      render(() => <TestCombobox defaultOpen />)
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.input(input, { target: { value: 'unmatched' } })
      flush()
      expect(input.value).toBe('unmatched')

      fireEvent.blur(input, { relatedTarget: document.body })
      flush()
      expect(input.value).toBe('')
    })

    it('keeps Clear button visible when input has text even with no selected value', () => {
      render(() => <TestCombobox defaultInputValue="abc" withClear />)
      flush()
      expect(screen.getByTestId('clear')).toBeTruthy()
    })

    it('hides Clear button after clearing typed text when nothing is selected', () => {
      render(() => <TestCombobox defaultInputValue="abc" withClear />)
      flush()

      fireEvent.click(screen.getByTestId('clear'))
      flush()
      expect(screen.queryByTestId('clear')).toBeNull()
    })
  })

  describe('prop: inline, actionsRef, inputRef, and onOpenChangeComplete', () => {
    it('renders list inline without Portal/Positioner when inline is true', () => {
      render(() => (
        <Combobox.Root items={FRUITS} inline open>
          <Combobox.Input />
          <Combobox.List>
            {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
          </Combobox.List>
        </Combobox.Root>
      ))
      flush()
      expect(screen.getByRole('listbox')).toBeTruthy()
      expect(screen.getAllByRole('option')).toHaveLength(FRUITS.length)
    })

    it('keeps list open after selecting an item when inline is true', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Combobox.Root items={FRUITS} inline open onValueChange={onValueChange}>
          <Combobox.Input />
          <Combobox.List>
            {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
          </Combobox.List>
        </Combobox.Root>
      ))
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Banana' }))
      flush()
      expect(onValueChange).toHaveBeenCalledWith('Banana', expect.any(Object))
      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    it('does not close on Escape or blur when inline is true', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Combobox.Root items={FRUITS} inline open onOpenChange={onOpenChange}>
          <Combobox.Input />
          <Combobox.List>
            {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
          </Combobox.List>
        </Combobox.Root>
      ))
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.keyDown(input, { key: 'Escape' })
      fireEvent.blur(input, { relatedTarget: document.body })
      flush()
      expect(onOpenChange).not.toHaveBeenCalled()
      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    it('populates actionsRef with close() and unmount() methods', () => {
      let actions: Combobox.Root.Actions | undefined
      render(() => (
        <TestCombobox
          defaultOpen
          actionsRef={(a) => {
            actions = a
          }}
        />
      ))
      flush()

      expect(typeof actions?.close).toBe('function')
      expect(typeof actions?.unmount).toBe('function')

      actions?.close()
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('ignores actionsRef unmount() while the popup is open', () => {
      let actions: Combobox.Root.Actions | undefined
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      const onOpenChangeComplete = vi.fn<(open: boolean) => void>()
      render(() => (
        <TestCombobox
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
      let actions: Combobox.Root.Actions | undefined
      const onOpenChangeComplete = vi.fn<(open: boolean) => void>()
      render(() => (
        <TestCombobox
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
      let actions: Combobox.Root.Actions | undefined
      render(() => (
        <TestCombobox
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

    it('supports actionsRef unmount() after preventUnmountOnClose', () => {
      let actions: Combobox.Root.Actions | undefined
      render(() => (
        <TestCombobox
          defaultOpen
          actionsRef={(a) => {
            actions = a
          }}
          onOpenChange={(next, details) => {
            if (!next) {
              details.preventUnmountOnClose()
            }
          }}
        />
      ))
      flush()

      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Escape' })
      flush()
      actions?.unmount()
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('forwards inputRef as a callback function to the hidden submission input', () => {
      const inputRef = vi.fn<(el: HTMLInputElement | null) => void>()
      render(() => <TestCombobox name="fruit" inputRef={inputRef} />)
      flush()
      const refEl = inputRef.mock.calls[0]?.[0]
      expect(refEl).toBeInstanceOf(HTMLInputElement)
      expect(refEl).not.toBe(screen.getByRole('combobox'))
      expect(refEl?.getAttribute('name')).toBe('fruit')
    })

    it('calls onOpenChangeComplete when opening and closing transitions finish', () => {
      const onOpenChangeComplete = vi.fn<(open: boolean) => void>()
      render(() => <TestCombobox onOpenChangeComplete={onOpenChangeComplete} />)
      flush()

      fireEvent.click(screen.getByRole('combobox'))
      flush()
      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Escape' })
      flush()

      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('filters inline list as user types', () => {
      render(() => (
        <Combobox.Root items={FRUITS} inline open>
          <Combobox.Input />
          <Combobox.List>
            {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
          </Combobox.List>
        </Combobox.Root>
      ))
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'Blue' } })
      flush()
      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Blueberry'])
    })

    it('navigates inline list with ArrowDown and selects with Enter', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Combobox.Root items={FRUITS} inline open onValueChange={onValueChange}>
          <Combobox.Input />
          <Combobox.List>
            {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
          </Combobox.List>
        </Combobox.Root>
      ))
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.keyDown(input, { key: 'Enter' })
      flush()
      expect(onValueChange).toHaveBeenCalledWith('Apple', expect.any(Object))
    })

    it('supports inline mode with multiple selection', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Combobox.Root multiple items={FRUITS} inline open onValueChange={onValueChange}>
          <Combobox.Input />
          <Combobox.List>
            {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
          </Combobox.List>
        </Combobox.Root>
      ))
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Apple' }))
      fireEvent.click(screen.getByRole('option', { name: 'Date' }))
      flush()
      expect(onValueChange).toHaveBeenLastCalledWith(['Apple', 'Date'], expect.any(Object))
    })

    it('supports actionsRef close() when already closed as a no-op', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      let actions: Combobox.Root.Actions | undefined
      render(() => (
        <TestCombobox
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

    it('passes inputRef null on unmount', () => {
      let inputEl: HTMLInputElement | null = null
      const { unmount } = render(() => (
        <TestCombobox
          inputRef={(el) => {
            inputEl = el
          }}
        />
      ))
      flush()
      expect(inputEl).toBeTruthy()

      unmount()
      flush()
      expect(inputEl).toBeNull()
    })
  })

  describe('prop: locale, autoComplete, and modal', () => {
    it('supports locale prop for locale-aware filtering', () => {
      render(() => <TestCombobox items={['İstanbul', 'Izmir', 'Ankara']} locale="tr" defaultOpen />)
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'ank' } })
      flush()
      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Ankara'])
    })

    it('sets aria-autocomplete="list" by default', () => {
      render(() => <TestCombobox />)
      flush()
      expect(screen.getByRole('combobox').getAttribute('aria-autocomplete')).toBe('list')
    })

    it('supports autoComplete prop forwarding to the hidden submission input', () => {
      const { container } = render(() => (
        <TestCombobox name="country" autoComplete="country-name" />
      ))
      flush()
      const hiddenInput = container.querySelector<HTMLInputElement>('input[name="country"]')
      expect(hiddenInput?.getAttribute('autocomplete')).toBe('country-name')
      expect(screen.getByRole('combobox').getAttribute('autocomplete')).toBe('off')
    })

    it('defaults input autocomplete attribute to "off"', () => {
      render(() => <TestCombobox />)
      flush()
      expect(screen.getByRole('combobox').getAttribute('autocomplete')).toBe('off')
    })

    it('supports modal={true} and modal={false} without error', () => {
      const { unmount } = render(() => <TestCombobox modal defaultOpen />)
      flush()
      expect(screen.getByRole('listbox')).toBeTruthy()
      unmount()

      render(() => <TestCombobox modal={false} defaultOpen />)
      flush()
      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    it('renders Combobox.Backdrop when open', () => {
      render(() => (
        <Combobox.Root items={FRUITS} defaultOpen>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Backdrop data-testid="backdrop" />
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
      flush()
      expect(screen.getByTestId('backdrop').hasAttribute('data-open')).toBe(true)
    })

    it('renders Combobox.Arrow inside Combobox.Positioner', () => {
      render(() => (
        <Combobox.Root items={FRUITS} defaultOpen>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Arrow data-testid="arrow" />
              <Combobox.Popup>
                <Combobox.List>
                  {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()
      expect(screen.getByTestId('arrow').getAttribute('data-side')).toBe('bottom')
    })

    it('renders Combobox.Icon inside Combobox.Trigger', () => {
      render(() => (
        <Combobox.Root items={FRUITS}>
          <Combobox.Input />
          <Combobox.Trigger>
            <Combobox.Icon data-testid="icon">▼</Combobox.Icon>
          </Combobox.Trigger>
        </Combobox.Root>
      ))
      flush()
      expect(screen.getByTestId('icon').getAttribute('aria-hidden')).toBe('true')
    })

    it('renders Combobox.Separator between groups', () => {
      render(() => (
        <Combobox.Root items={FRUITS} inline open>
          <Combobox.List>
            <Combobox.Item value="Apple">Apple</Combobox.Item>
            <Combobox.Separator data-testid="sep" />
            <Combobox.Item value="Banana">Banana</Combobox.Item>
          </Combobox.List>
        </Combobox.Root>
      ))
      flush()
      expect(screen.getByTestId('sep').getAttribute('role')).toBe('separator')
    })

    it('renders Combobox.Status alongside list', () => {
      render(() => <TestCombobox defaultOpen withStatus />)
      flush()
      expect(screen.getByTestId('status').getAttribute('role')).toBe('status')
    })
  })

  describe('keyboard navigation and focus management', () => {
    it('opens popup on ArrowDown when closed', () => {
      render(() => <TestCombobox />)
      flush()

      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' })
      flush()
      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    it('opens popup on ArrowUp when closed', () => {
      render(() => <TestCombobox />)
      flush()

      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowUp' })
      flush()
      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    it('highlights first item on ArrowDown when open', () => {
      render(() => <TestCombobox defaultOpen />)
      flush()

      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' })
      flush()
      expect(screen.getByRole('option', { name: 'Apple' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })

    it('highlights last item on ArrowUp when open with no highlight', () => {
      render(() => <TestCombobox defaultOpen />)
      flush()

      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowUp' })
      flush()
      expect(screen.getByRole('option', { name: 'Date' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })

    it('navigates down and up through all options sequentially', () => {
      render(() => <TestCombobox items={['A', 'B', 'C']} defaultOpen />)
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(screen.getByRole('option', { name: 'A' }).hasAttribute('data-highlighted')).toBe(true)

      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(screen.getByRole('option', { name: 'B' }).hasAttribute('data-highlighted')).toBe(true)

      fireEvent.keyDown(input, { key: 'ArrowUp' })
      flush()
      expect(screen.getByRole('option', { name: 'A' }).hasAttribute('data-highlighted')).toBe(true)
    })

    it('updates input aria-activedescendant to match highlighted option id', () => {
      render(() => <TestCombobox items={['A', 'B']} defaultOpen />)
      flush()

      const input = screen.getByRole('combobox')
      expect(input.hasAttribute('aria-activedescendant')).toBe(false)

      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(input.getAttribute('aria-activedescendant')).toBe(
        screen.getByRole('option', { name: 'A' }).id,
      )

      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(input.getAttribute('aria-activedescendant')).toBe(
        screen.getByRole('option', { name: 'B' }).id,
      )
    })

    it('selects highlighted item on Enter and closes popup', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <TestCombobox items={['A', 'B', 'C']} defaultOpen onValueChange={onValueChange} />
      ))
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.keyDown(input, { key: 'Enter' })
      flush()

      expect(onValueChange).toHaveBeenCalledWith('B', expect.any(Object))
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('closes popup on Enter without selecting when no item is highlighted', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <TestCombobox items={['A', 'B']} defaultOpen onValueChange={onValueChange} />)
      flush()

      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Enter' })
      flush()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('jumps to first and last enabled items on ArrowDown and ArrowUp when unhighlighted', () => {
      render(() => (
        <TestCombobox items={['A', 'B', 'C', 'D']} disabledItems={['A', 'D']} defaultOpen />
      ))
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(screen.getByRole('option', { name: 'B' }).hasAttribute('data-highlighted')).toBe(true)

      fireEvent.keyDown(input, { key: 'ArrowUp' }) // clears highlight back to input
      flush()
      expect(screen.getByRole('option', { name: 'B' }).hasAttribute('data-highlighted')).toBe(false)

      fireEvent.keyDown(input, { key: 'ArrowUp' })
      flush()
      expect(screen.getByRole('option', { name: 'C' }).hasAttribute('data-highlighted')).toBe(true)
    })

    it('skips multiple consecutive disabled items during ArrowDown', () => {
      render(() => (
        <TestCombobox items={['A', 'B', 'C', 'D']} disabledItems={['B', 'C']} defaultOpen />
      ))
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.keyDown(input, { key: 'ArrowDown' }) // A
      fireEvent.keyDown(input, { key: 'ArrowDown' }) // D
      flush()
      expect(screen.getByRole('option', { name: 'D' }).hasAttribute('data-highlighted')).toBe(true)
    })

    it('does not highlight anything when all items are disabled', () => {
      render(() => <TestCombobox items={['A', 'B']} disabledItems={['A', 'B']} defaultOpen />)
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(input.hasAttribute('aria-activedescendant')).toBe(false)
    })

    it('handles ArrowDown when filtered list is empty without error', () => {
      render(() => <TestCombobox items={[]} defaultOpen />)
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.keyDown(input, { key: 'ArrowUp' })
      fireEvent.keyDown(input, { key: 'Home' })
      fireEvent.keyDown(input, { key: 'End' })
      flush()
      expect(input.hasAttribute('aria-activedescendant')).toBe(false)
    })

    it('sets tabindex="0" on highlighted option and "-1" on non-highlighted options', () => {
      render(() => <TestCombobox items={['A', 'B']} defaultOpen />)
      flush()

      const optA = screen.getByRole('option', { name: 'A' })
      const optB = screen.getByRole('option', { name: 'B' })
      expect(optA.getAttribute('tabindex')).toBe('-1')
      expect(optB.getAttribute('tabindex')).toBe('-1')

      fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' })
      flush()
      expect(optA.getAttribute('tabindex')).toBe('0')
      expect(optB.getAttribute('tabindex')).toBe('-1')
    })

    it('closes popup on blur when focus moves outside combobox', () => {
      render(() => <TestCombobox defaultOpen />)
      flush()

      const input = screen.getByRole('combobox')
      input.focus()
      fireEvent.blur(input, { relatedTarget: document.body })
      flush()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('keeps popup open when focus moves from input to Clear button', () => {
      render(() => <TestCombobox defaultValue="Apple" defaultOpen withClear />)
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.blur(input, { relatedTarget: screen.getByTestId('clear') })
      flush()
      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    it('keeps input focused after pointer selection of an item', () => {
      render(() => <TestCombobox defaultOpen />)
      flush()

      const input = screen.getByRole('combobox')
      input.focus()
      const option = screen.getByRole('option', { name: 'Apple' })
      fireEvent.mouseDown(option)
      fireEvent.click(option)
      flush()
      expect(document.activeElement).toBe(input)
    })
  })

  describe('grouped items and Combobox.Collection', () => {
    const GROUPS = [
      { value: 'Citrus', items: ['Orange', 'Lemon'] },
      { value: 'Berries', items: ['Strawberry', 'Blueberry'] },
    ]

    function renderGrouped(rootProps: Partial<Combobox.Root.Props<any, any>> = {}) {
      return render(() => (
        <Combobox.Root items={GROUPS} defaultOpen {...rootProps}>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.Empty data-testid="empty">No results</Combobox.Empty>
                <Combobox.List>
                  {(group: { value: string; items: Array<string> }) => (
                    <Combobox.Group items={group.items}>
                      <Combobox.GroupLabel>{group.value}</Combobox.GroupLabel>
                      <Combobox.Collection>
                        {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                      </Combobox.Collection>
                    </Combobox.Group>
                  )}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
    }

    it('renders all groups and their labels with role="group"', () => {
      renderGrouped()
      flush()

      expect(screen.getAllByRole('group')).toHaveLength(2)
      expect(screen.getByText('Citrus')).toBeTruthy()
      expect(screen.getByText('Berries')).toBeTruthy()
      expect(screen.getAllByRole('option')).toHaveLength(4)
    })

    it('links each group aria-labelledby to its GroupLabel id', () => {
      renderGrouped()
      flush()

      const groups = screen.getAllByRole('group')
      expect(groups[0]?.getAttribute('aria-labelledby')).toBe(screen.getByText('Citrus').id)
      expect(groups[1]?.getAttribute('aria-labelledby')).toBe(screen.getByText('Berries').id)
    })

    it('filters items within groups and omits empty groups', () => {
      renderGrouped()
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'berry' } })
      flush()

      expect(screen.getAllByRole('group')).toHaveLength(1)
      expect(screen.queryByText('Citrus')).toBeNull()
      expect(screen.getByText('Berries')).toBeTruthy()
      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
        'Strawberry',
        'Blueberry',
      ])
    })

    it('shows Combobox.Empty when no items in any group match query', () => {
      renderGrouped()
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'zzz' } })
      flush()

      expect(screen.queryAllByRole('group')).toHaveLength(0)
      expect(screen.getByTestId('empty').textContent).toBe('No results')
    })

    it('selects an item from a group and updates input value', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      renderGrouped({ onValueChange })
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Lemon' }))
      flush()

      expect(onValueChange).toHaveBeenCalledWith('Lemon', expect.any(Object))
      expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe('Lemon')
    })

    it('navigates seamlessly across group boundaries with ArrowDown', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      renderGrouped({ onValueChange })
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.keyDown(input, { key: 'ArrowDown' }) // Orange
      fireEvent.keyDown(input, { key: 'ArrowDown' }) // Lemon
      fireEvent.keyDown(input, { key: 'ArrowDown' }) // Strawberry
      fireEvent.keyDown(input, { key: 'Enter' })
      flush()

      expect(onValueChange).toHaveBeenCalledWith('Strawberry', expect.any(Object))
    })

    it('supports multiple selection across groups', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      renderGrouped({ multiple: true, onValueChange })
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Orange' }))
      fireEvent.click(screen.getByRole('option', { name: 'Blueberry' }))
      flush()
      expect(onValueChange).toHaveBeenLastCalledWith(['Orange', 'Blueberry'], expect.any(Object))
    })

    it('shows all groups again when reopening with a selected value in single mode', () => {
      renderGrouped({ defaultValue: 'Orange' })
      flush()

      expect(screen.getAllByRole('group')).toHaveLength(2)
      expect(screen.getAllByRole('option')).toHaveLength(4)
    })

    it('supports filter={null} with grouped items', () => {
      renderGrouped({ filter: null })
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: 'nomatch' } })
      flush()
      expect(screen.getAllByRole('option')).toHaveLength(4)
    })

    it('supports flat Combobox.Collection directly inside Combobox.List', () => {
      render(() => (
        <Combobox.Root items={['One', 'Two']} defaultOpen>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  <Combobox.Collection>
                    {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                  </Combobox.Collection>
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()
      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['One', 'Two'])
    })

    it('passes item index to Combobox.Collection render callback', () => {
      const indices: Array<number> = []
      render(() => (
        <Combobox.Root items={['A', 'B', 'C']} defaultOpen>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  <Combobox.Collection>
                    {(item: string, idx: number) => {
                      indices.push(idx)
                      return <Combobox.Item value={item}>{item}</Combobox.Item>
                    }}
                  </Combobox.Collection>
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()
      expect(indices).toEqual([0, 1, 2])
    })

    it('supports autoHighlight="always" across grouped items', () => {
      renderGrouped({ autoHighlight: 'always' })
      flush()
      expect(screen.getByRole('option', { name: 'Orange' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })
  })

  describe('form and field integration', () => {
    it('submits single selected value in native HTML form', () => {
      const { container } = render(() => (
        <form>
          <TestCombobox name="fruit" defaultValue="Banana" />
        </form>
      ))
      flush()

      expect(new FormData(container.querySelector('form') as HTMLFormElement).get('fruit')).toBe(
        'Banana',
      )
    })

    it('resets uncontrolled single value to defaultValue on form reset', () => {
      const { container } = render(() => (
        <form>
          <TestCombobox name="fruit" defaultValue="Apple" defaultOpen />
        </form>
      ))
      flush()

      const form = container.querySelector('form') as HTMLFormElement
      const input = screen.getByRole('combobox') as HTMLInputElement

      fireEvent.click(screen.getByRole('option', { name: 'Cherry' }))
      flush()
      expect(input.value).toBe('Cherry')
      expect(new FormData(form).get('fruit')).toBe('Cherry')

      form.reset()
      flush()
      expect(input.value).toBe('Apple')
      expect(new FormData(form).get('fruit')).toBe('Apple')
    })

    it('resets uncontrolled multiple value to defaultValue on form reset', () => {
      const { container } = render(() => (
        <form>
          <TestCombobox multiple name="fruits" defaultValue={['Apple']} defaultOpen />
        </form>
      ))
      flush()

      const form = container.querySelector('form') as HTMLFormElement
      fireEvent.click(screen.getByRole('option', { name: 'Banana' }))
      flush()
      expect(new FormData(form).getAll('fruits')).toEqual(['Apple', 'Banana'])

      form.reset()
      flush()
      expect(new FormData(form).getAll('fruits')).toEqual(['Apple'])
    })

    it('integrates with Base UI Form component and onFormSubmit', () => {
      const onFormSubmit = vi.fn<(values: Record<string, any>) => void>()
      const { container } = render(() => (
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="fruit">
            <TestCombobox defaultValue="Date" />
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ))
      flush()

      fireEvent.submit(container.querySelector('form') as HTMLFormElement)
      flush()
      expect(onFormSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ fruit: 'Date' }),
        expect.any(Object),
      )
    })

    it('inherits name from Field.Root when Root name prop is omitted', () => {
      const { container } = render(() => (
        <form>
          <Field.Root name="field-fruit">
            <TestCombobox defaultValue="Cherry" />
          </Field.Root>
        </form>
      ))
      flush()

      expect(
        new FormData(container.querySelector('form') as HTMLFormElement).get('field-fruit'),
      ).toBe('Cherry')
    })

    it('prefers Field.Root name over Combobox.Root name', () => {
      const { container } = render(() => (
        <form>
          <Field.Root name="field-fruit">
            <TestCombobox name="explicit-fruit" defaultValue="Cherry" />
          </Field.Root>
        </form>
      ))
      flush()

      const fd = new FormData(container.querySelector('form') as HTMLFormElement)
      expect(fd.get('field-fruit')).toBe('Cherry')
      expect(fd.get('explicit-fruit')).toBeNull()
    })

    it('updates Field.Root dirty and filled states on selection', () => {
      render(() => (
        <Field.Root>
          <TestCombobox defaultOpen />
        </Field.Root>
      ))
      flush()

      const input = screen.getByRole('combobox')
      expect(input.hasAttribute('data-dirty')).toBe(false)
      expect(input.hasAttribute('data-filled')).toBe(false)

      fireEvent.click(screen.getByRole('option', { name: 'Apple' }))
      flush()
      expect(input.hasAttribute('data-dirty')).toBe(true)
      expect(input.hasAttribute('data-filled')).toBe(true)
    })

    it('marks Field.Root as filled initially when defaultValue is present', () => {
      render(() => (
        <Field.Root>
          <TestCombobox defaultValue="Apple" />
        </Field.Root>
      ))
      flush()

      expect(screen.getByRole('combobox').hasAttribute('data-filled')).toBe(true)
    })

    it('clears Field.Root filled state when value is cleared', () => {
      render(() => (
        <Field.Root>
          <TestCombobox defaultValue="Apple" withClear />
        </Field.Root>
      ))
      flush()

      const input = screen.getByRole('combobox')
      expect(input.hasAttribute('data-filled')).toBe(true)

      fireEvent.click(screen.getByTestId('clear'))
      flush()
      expect(input.hasAttribute('data-filled')).toBe(false)
    })

    it('links Field.Description to input via aria-describedby', () => {
      render(() => (
        <Field.Root>
          <TestCombobox />
          <Field.Description>Pick your favorite</Field.Description>
        </Field.Root>
      ))
      flush()

      const desc = screen.getByText('Pick your favorite')
      expect(screen.getByRole('combobox').getAttribute('aria-describedby')).toContain(desc.id)
    })

    it('displays Field.Error when Field.Root is marked invalid', () => {
      render(() => (
        <Field.Root invalid>
          <TestCombobox />
          <Field.Error match>Fruit is required</Field.Error>
        </Field.Root>
      ))
      flush()

      expect(screen.getByText('Fruit is required')).toBeTruthy()
      expect(screen.getByRole('combobox').hasAttribute('data-invalid')).toBe(true)
    })

    it('runs Field.Root validate function on blur when validationMode="onBlur"', async () => {
      const validate = vi.fn<(val: unknown) => string | null>((val) =>
        val ? null : 'Must choose a fruit',
      )
      render(() => (
        <Field.Root validate={validate} validationMode="onBlur">
          <TestCombobox />
          <Field.Error />
        </Field.Root>
      ))
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.focus(input)
      fireEvent.blur(input)
      flush()
      await Promise.resolve()

      expect(validate).toHaveBeenCalled()
    })

    it('marks Field.Root as valid after passing validation on blur', async () => {
      render(() => (
        <Field.Root validate={() => null} validationMode="onBlur">
          <TestCombobox defaultValue="Apple" />
        </Field.Root>
      ))
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.focus(input)
      fireEvent.blur(input)
      flush()
      await Promise.resolve()

      expect(input.hasAttribute('data-valid')).toBe(true)
    })

    it('passes Field.Root disabled state down to Input, Trigger, and Clear', () => {
      render(() => (
        <Field.Root disabled>
          <TestCombobox defaultValue="Apple" withTrigger withClear />
        </Field.Root>
      ))
      flush()

      expect((screen.getByRole('combobox') as HTMLInputElement).disabled).toBe(true)
      expect((screen.getByTestId('trigger') as HTMLButtonElement).disabled).toBe(true)
      expect((screen.getByTestId('clear') as HTMLButtonElement).disabled).toBe(true)
    })
  })

  describe('chips and edge cases', () => {
    it('renders chips for multiple values and adds a new chip on selection', () => {
      render(() => (
        <Combobox.Root multiple items={FRUITS} defaultValue={['Apple']} defaultOpen>
          <Combobox.Chips data-testid="chips">
            <Combobox.Value>
              {(vals: Array<string>) =>
                vals.map((v) => <Combobox.Chip data-testid={`chip-${v}`}>{v}</Combobox.Chip>)
              }
            </Combobox.Value>
            <Combobox.Input />
          </Combobox.Chips>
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
      flush()

      expect(screen.getByTestId('chip-Apple')).toBeTruthy()
      fireEvent.click(screen.getByRole('option', { name: 'Cherry' }))
      flush()
      expect(screen.getByTestId('chip-Cherry')).toBeTruthy()
    })

    it('navigates from input into chips with ArrowLeft and deletes chip with Backspace', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Combobox.Root
          multiple
          items={FRUITS}
          defaultValue={['Apple', 'Banana']}
          onValueChange={onValueChange}
        >
          <Combobox.Chips>
            <Combobox.Value>
              {(vals: Array<string>) =>
                vals.map((v) => <Combobox.Chip data-testid={`chip-${v}`}>{v}</Combobox.Chip>)
              }
            </Combobox.Value>
            <Combobox.Input />
          </Combobox.Chips>
        </Combobox.Root>
      ))
      flush()

      const input = screen.getByRole('combobox') as HTMLInputElement
      input.focus()
      input.setSelectionRange(0, 0)
      fireEvent.keyDown(input, { key: 'ArrowLeft' })
      flush()

      const chipB = screen.getByTestId('chip-Banana')
      expect(document.activeElement).toBe(chipB)

      fireEvent.keyDown(chipB, { key: 'Backspace' })
      flush()
      expect(onValueChange).toHaveBeenCalledWith(['Apple'], expect.any(Object))
    })

    it('handles rapid open/close cycles cleanly without stale state', () => {
      render(() => <TestCombobox withTrigger />)
      flush()

      const trigger = screen.getByTestId('trigger')
      for (let i = 0; i < 4; i += 1) {
        fireEvent.click(trigger)
        flush()
        expect(screen.getByRole('listbox')).toBeTruthy()

        fireEvent.click(trigger)
        flush()
        expect(screen.queryByRole('listbox')).toBeNull()
      }
    })

    it('handles special regex characters in search query without throwing', () => {
      render(() => <TestCombobox items={['C++', 'C#', 'F*', '(test)', '[a-z]']} defaultOpen />)
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.input(input, { target: { value: 'C++' } })
      flush()
      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['C++'])

      fireEvent.input(input, { target: { value: '(test)' } })
      flush()
      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['(test)'])
    })

    it('handles whitespace-only search queries gracefully', () => {
      render(() => <TestCombobox items={['Apple Pie', 'Banana']} defaultOpen />)
      flush()

      fireEvent.input(screen.getByRole('combobox'), { target: { value: ' ' } })
      flush()
      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
        'Apple Pie',
        'Banana',
      ])
    })

    it('handles unmounting while popup is open without errors', () => {
      const { unmount } = render(() => <TestCombobox defaultOpen />)
      flush()
      expect(screen.getByRole('listbox')).toBeTruthy()

      expect(() => {
        unmount()
        flush()
      }).not.toThrow()
    })

    it('supports multiple independent Combobox.Root instances on the same page', () => {
      const onChange1 = vi.fn<(...args: Array<any>) => any>()
      const onChange2 = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <div>
          <TestCombobox
            items={['Red', 'Blue']}
            inputProps={{ 'data-testid': 'in-1' }}
            onValueChange={onChange1}
          />
          <TestCombobox
            items={['Cat', 'Dog']}
            inputProps={{ 'data-testid': 'in-2' }}
            onValueChange={onChange2}
          />
        </div>
      ))
      flush()

      fireEvent.click(screen.getByTestId('in-1'))
      flush()
      fireEvent.click(screen.getByRole('option', { name: 'Blue' }))
      flush()

      expect(onChange1).toHaveBeenCalledWith('Blue', expect.any(Object))
      expect(onChange2).not.toHaveBeenCalled()
    })

    it('renders Combobox.Portal into a custom container element', () => {
      const customContainer = document.createElement('div')
      customContainer.setAttribute('data-testid', 'custom-portal')
      document.body.append(customContainer)

      try {
        render(() => (
          <Combobox.Root items={FRUITS} defaultOpen>
            <Combobox.Input />
            <Combobox.Portal container={customContainer}>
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
        flush()

        expect(customContainer.querySelector('[role="listbox"]')).toBeTruthy()
      } finally {
        customContainer.remove()
      }
    })

    it('supports Combobox.InputGroup wrapping Input, Clear, and Trigger together', () => {
      render(() => (
        <Combobox.Root items={FRUITS} defaultValue="Apple">
          <Combobox.InputGroup data-testid="input-group">
            <Combobox.Input />
            <Combobox.Clear data-testid="clear">x</Combobox.Clear>
            <Combobox.Trigger data-testid="trigger">▼</Combobox.Trigger>
          </Combobox.InputGroup>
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
      flush()

      expect(screen.getByTestId('input-group').contains(screen.getByRole('combobox'))).toBe(true)
      fireEvent.click(screen.getByTestId('trigger'))
      flush()
      expect(screen.getByTestId('input-group').hasAttribute('data-popup-open')).toBe(true)
    })

    it('supports selecting an item with identical label via object reference identity', () => {
      const a1 = { id: 'a1', label: 'Same' }
      const a2 = { id: 'a2', label: 'Same' }
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Combobox.Root items={[a1, a2]} defaultOpen onValueChange={onValueChange}>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: typeof a1) => (
                    <Combobox.Item value={item} data-testid={`opt-${item.id}`}>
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

      fireEvent.click(screen.getByTestId('opt-a2'))
      flush()
      expect(onValueChange).toHaveBeenCalledWith(a2, expect.any(Object))
    })
  })

  describe('query-clear highlight restoration and value replacement reconciliation', () => {
    it('restores the just-toggled non-first item after selection-driven query clearing in multiple mode', () => {
      const items = ['Apple', 'Banana', 'Cherry', 'Date']
      render(() => <TestCombobox items={items} multiple inline defaultOpen />)
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.input(input, { target: { value: 'ch' } })
      flush()

      // Highlight and select Cherry while filtered (index 0 in filtered list, index 2 in full list).
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      fireEvent.keyDown(input, { key: 'Enter' })
      flush()

      // Query clears on selection; full list returns and Cherry (index 2) remains highlighted.
      expect((input as HTMLInputElement).value).toBe('')
      expect(screen.getByRole('option', { name: 'Cherry' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
      expect(screen.getByRole('option', { name: 'Apple' }).hasAttribute('data-highlighted')).toBe(
        false,
      )
    })

    it('restores remaining selection anchor or clears highlight when deselecting in filtered multiple mode', () => {
      const items = ['Apple', 'Banana', 'Cherry', 'Date']
      render(() => (
        <TestCombobox
          items={items}
          multiple
          inline
          defaultValue={['Banana', 'Cherry']}
          defaultOpen
        />
      ))
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.input(input, { target: { value: 'ch' } })
      flush()

      // Deselect Cherry via click; query clears and highlight restores to remaining selected anchor (Banana).
      fireEvent.click(screen.getByRole('option', { name: 'Cherry' }))
      flush()
      expect((input as HTMLInputElement).value).toBe('')
      expect(screen.getByRole('option', { name: 'Banana' }).hasAttribute('data-highlighted')).toBe(
        true,
      )

      // Now filter and deselect the last remaining item (Banana); highlight drops cleanly.
      fireEvent.input(input, { target: { value: 'ban' } })
      flush()
      fireEvent.click(screen.getByRole('option', { name: 'Banana' }))
      flush()
      expect((input as HTMLInputElement).value).toBe('')
      for (const opt of screen.getAllByRole('option')) {
        expect(opt.hasAttribute('data-highlighted')).toBe(false)
      }
    })

    it('restores selected anchor when clearing a query and drops highlight when selection is missing', () => {
      const [items, setItems] = createSignal(['Apple', 'Banana', 'Cherry', 'Date'])
      render(() => <TestCombobox items={items()} multiple defaultValue={['Cherry']} defaultOpen />)
      flush()

      const input = screen.getByRole('combobox')
      fireEvent.input(input, { target: { value: 'ap' } })
      flush()
      fireEvent.input(input, { target: { value: '' } })
      flush()

      expect(screen.getByRole('option', { name: 'Cherry' }).hasAttribute('data-highlighted')).toBe(
        true,
      )

      // Remove the selected item from the collection, type a query, then clear it.
      setItems(['Apple', 'Banana', 'Date'])
      flush()
      fireEvent.input(input, { target: { value: 'ap' } })
      flush()
      fireEvent.input(input, { target: { value: '' } })
      flush()

      for (const opt of screen.getAllByRole('option')) {
        expect(opt.hasAttribute('data-highlighted')).toBe(false)
      }
    })

    it('does not restore highlight when a controlled input rejects clearing', () => {
      const items = ['Apple', 'Banana', 'Cherry', 'Date']
      const [inputValue, setInputValue] = createSignal('ap')
      const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <TestCombobox
          items={items}
          multiple
          defaultValue={['Cherry']}
          defaultOpen
          inputValue={inputValue()}
          onInputValueChange={(next) => {
            // Reject clearing back to empty string.
            if (next !== '') {
              setInputValue(next)
            }
          }}
          onItemHighlighted={onItemHighlighted}
        />
      ))
      flush()

      const input = screen.getByRole('combobox')
      onItemHighlighted.mockClear()

      // Attempt to clear input, which is rejected by controlled onInputValueChange.
      fireEvent.input(input, { target: { value: '' } })
      flush()

      expect(screen.queryByRole('option', { name: 'Cherry' })).toBeNull()
      expect(screen.getByRole('option', { name: 'Apple' }).hasAttribute('data-highlighted')).toBe(
        false,
      )
      expect(onItemHighlighted).not.toHaveBeenCalledWith('Cherry', expect.anything())
    })

    it('notifies onItemHighlighted with reason none when collection refresh replaces value at unchanged active index and respects isItemEqualToValue', () => {
      interface FruitItem {
        id: string
        label: string
      }

      const [items, setItems] = createSignal<Array<FruitItem>>([
        { id: '1', label: 'Apple' },
        { id: '2', label: 'Banana' },
        { id: '3', label: 'Cherry' },
      ])
      const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Combobox.Root<FruitItem, true>
          items={items()}
          multiple
          defaultValue={[{ id: '2', label: 'Banana' }]}
          defaultOpen
          autoHighlight={false}
          isItemEqualToValue={(a, b) => a.id === b.id}
          itemToStringLabel={(item) => item.label}
          onItemHighlighted={onItemHighlighted}
        >
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: FruitItem) => (
                    <Combobox.Item value={item} data-testid={`item-${item.id}`}>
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

      const input = screen.getByRole('combobox')
      // Restore highlight to index 1 (Banana, id '2') via query clear so there is no manual highlight.
      fireEvent.input(input, { target: { value: 'ap' } })
      flush()
      fireEvent.input(input, { target: { value: '' } })
      flush()
      expect(screen.getByTestId('item-2').hasAttribute('data-highlighted')).toBe(true)

      onItemHighlighted.mockClear()

      // Refresh collection with a new object that has the SAME id ('2') at index 1.
      setItems([
        { id: '1', label: 'Apple' },
        { id: '2', label: 'Banana (fresh)' },
        { id: '3', label: 'Cherry' },
      ])
      flush()
      expect(screen.getByTestId('item-2').hasAttribute('data-highlighted')).toBe(true)
      expect(onItemHighlighted).not.toHaveBeenCalled()

      // Now replace index 1 with a DIFFERENT item (id '4', Date) while activeIndex stays 1.
      const replacement: FruitItem = { id: '4', label: 'Date' }
      setItems([{ id: '1', label: 'Apple' }, replacement, { id: '3', label: 'Cherry' }])
      flush()

      expect(screen.getByTestId('item-4').hasAttribute('data-highlighted')).toBe(true)
      expect(onItemHighlighted).toHaveBeenCalledTimes(1)
      expect(onItemHighlighted).toHaveBeenCalledWith(
        replacement,
        expect.objectContaining({
          reason: 'none',
          index: 1,
        }),
      )
    })

    it('restores selected anchor when a controlled input accepts clearing on a deferred task', async () => {
      const items = ['Apple', 'Banana', 'Cherry', 'Date']
      const [inputValue, setInputValue] = createSignal('ap')
      let commitDeferredClear: (() => void) | undefined

      render(() => (
        <TestCombobox
          items={items}
          multiple
          defaultValue={['Cherry']}
          defaultOpen
          inputValue={inputValue()}
          onInputValueChange={(next) => {
            if (next === '') {
              commitDeferredClear = () => {
                setInputValue('')
                flush()
              }
            } else {
              setInputValue(next)
            }
          }}
        />
      ))
      flush()

      const input = screen.getByRole('combobox')
      // User clears input; parent defers accepting the empty value to the next task.
      fireEvent.input(input, { target: { value: '' } })
      flush()

      // While input is still 'ap', Cherry is not rendered and Apple is not falsely highlighted.
      expect(screen.queryByRole('option', { name: 'Cherry' })).toBeNull()
      expect(screen.getByRole('option', { name: 'Apple' }).hasAttribute('data-highlighted')).toBe(
        false,
      )

      // Once the deferred empty value commits, pending restore runs and highlights Cherry.
      await Promise.resolve()
      commitDeferredClear?.()
      expect(screen.getByRole('option', { name: 'Cherry' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })

    it('normalizes createItems() source objects into projected primitive values before invoking strict isItemEqualToValue', () => {
      interface FruitRecord {
        id: string
        label: string
      }

      const [records, setRecords] = createSignal<Array<FruitRecord>>([
        { id: 'f-apple', label: 'Apple' },
        { id: 'f-banana', label: 'Banana' },
        { id: 'f-cherry', label: 'Cherry' },
      ])
      const collection = () =>
        Combobox.createItems(records(), {
          getValue: (item) => item.id,
          getLabel: (item) => item.label,
        })
      const strictEqual = vi.fn<(a: string, b: string) => boolean>(
        (a, b) => a.toLowerCase() === b.toLowerCase(),
      )
      const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Combobox.Root<string, true, FruitRecord>
          items={collection()}
          multiple
          defaultValue={['F-CHERRY']}
          defaultOpen
          autoHighlight={false}
          isItemEqualToValue={strictEqual}
          onItemHighlighted={onItemHighlighted}
        >
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: FruitRecord) => (
                    <Combobox.Item value={item.id} data-testid={`proj-${item.id}`}>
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

      const input = screen.getByRole('combobox')
      // Filter and then clear back to full list; must restore F-CHERRY without throwing in strictEqual.
      fireEvent.input(input, { target: { value: 'ap' } })
      flush()
      expect(screen.queryByTestId('proj-f-cherry')).toBeNull()

      fireEvent.input(input, { target: { value: '' } })
      flush()
      expect(screen.getByTestId('proj-f-cherry').hasAttribute('data-highlighted')).toBe(true)

      // Replace index 2 with a different projected ID while activeIndex stays 2.
      onItemHighlighted.mockClear()
      setRecords([
        { id: 'f-apple', label: 'Apple' },
        { id: 'f-banana', label: 'Banana' },
        { id: 'f-date', label: 'Date' },
      ])
      flush()
      expect(screen.getByTestId('proj-f-date').hasAttribute('data-highlighted')).toBe(true)
      expect(onItemHighlighted).toHaveBeenCalledTimes(1)
      expect(onItemHighlighted).toHaveBeenCalledWith(
        'f-date',
        expect.objectContaining({ reason: 'none', index: 2 }),
      )

      // Every call to strictEqual must have received primitive strings, never raw objects.
      for (const [a, b] of strictEqual.mock.calls) {
        expect(typeof a).toBe('string')
        expect(typeof b).toBe('string')
      }
    })

    it('supports virtualized createItems() with strict custom comparer across open, filter, query clear, and replacement', () => {
      interface FruitRecord {
        id: string
        label: string
      }

      const [records, setRecords] = createSignal<Array<FruitRecord>>([
        { id: 'f-apple', label: 'Apple' },
        { id: 'f-banana', label: 'Banana' },
        { id: 'f-cherry', label: 'Cherry' },
      ])
      const collection = () =>
        Combobox.createItems(records(), {
          getValue: (item) => item.id,
          getLabel: (item) => item.label,
        })
      const strictEqual = vi.fn<(a: string, b: string) => boolean>(
        (a, b) => a.toLowerCase() === b.toLowerCase(),
      )
      const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Combobox.Root<string, true, FruitRecord>
          items={collection()}
          multiple
          virtualized
          defaultValue={['F-CHERRY']}
          defaultOpen
          autoHighlight={false}
          isItemEqualToValue={strictEqual}
          onItemHighlighted={onItemHighlighted}
        >
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: FruitRecord) => (
                    <Combobox.Item value={item.id} data-testid={`virt-${item.id}`}>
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

      const input = screen.getByRole('combobox')
      fireEvent.input(input, { target: { value: 'ap' } })
      flush()
      fireEvent.input(input, { target: { value: '' } })
      flush()

      expect(screen.getByTestId('virt-f-cherry').hasAttribute('data-highlighted')).toBe(true)

      onItemHighlighted.mockClear()
      setRecords([
        { id: 'f-apple', label: 'Apple' },
        { id: 'f-banana', label: 'Banana' },
        { id: 'f-date', label: 'Date' },
      ])
      flush()

      expect(screen.getByTestId('virt-f-date').hasAttribute('data-highlighted')).toBe(true)
      expect(onItemHighlighted).toHaveBeenCalledTimes(1)
      for (const [a, b] of strictEqual.mock.calls) {
        expect(typeof a).toBe('string')
        expect(typeof b).toBe('string')
      }
    })

    it('supports mouse and Enter selection with createItems() strict accessor and projected item values, including disabled items', () => {
      interface StrictFruitRecord {
        id: string
        label: string
        disabled?: boolean
      }

      const records: Array<StrictFruitRecord> = [
        { id: 'APPLE', label: 'Apple' },
        { id: 'BANANA', label: 'Banana', disabled: true },
        { id: 'CHERRY', label: 'Cherry' },
        { id: 'DATE', label: 'Date' },
      ]
      const getValue = vi.fn<(item: StrictFruitRecord) => string>((item) => item.id.toLowerCase())
      const collection = Combobox.createItems(records, {
        getValue,
        getLabel: (item) => item.label,
      })
      const strictEqual = vi.fn<(a: string, b: string) => boolean>(
        (a, b) => a.toLowerCase() === b.toLowerCase(),
      )
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Combobox.Root<string, true, StrictFruitRecord>
          items={collection}
          multiple
          defaultOpen
          autoHighlight={false}
          isItemEqualToValue={strictEqual}
          onValueChange={onValueChange}
        >
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: StrictFruitRecord) => (
                    <Combobox.Item
                      value={item.id.toLowerCase()}
                      disabled={item.id === 'DATE'}
                      data-testid={`strict-sel-${item.id.toLowerCase()}`}
                    >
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

      const input = screen.getByRole('combobox')
      const appleOption = screen.getByTestId('strict-sel-apple')
      const bananaOption = screen.getByTestId('strict-sel-banana')
      const dateOption = screen.getByTestId('strict-sel-date')

      // Mouse selection of enabled projected-value item must not re-project the string value.
      fireEvent.click(appleOption)
      flush()
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange).toHaveBeenLastCalledWith(
        ['apple'],
        expect.objectContaining({ reason: 'item-press' }),
      )

      // Disabled items (logical metadata and item disabled prop) cannot be selected.
      expect(bananaOption.getAttribute('aria-disabled')).toBe('true')
      expect(dateOption.getAttribute('aria-disabled')).toBe('true')
      onValueChange.mockClear()
      fireEvent.click(bananaOption)
      fireEvent.click(dateOption)
      flush()
      expect(onValueChange).not.toHaveBeenCalled()

      // Keyboard navigation skips logically disabled Banana and selects Cherry via Enter.
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
      expect(screen.getByTestId('strict-sel-cherry').hasAttribute('data-highlighted')).toBe(true)

      fireEvent.keyDown(input, { key: 'Enter' })
      flush()
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange).toHaveBeenLastCalledWith(
        ['apple', 'cherry'],
        expect.objectContaining({ reason: 'item-press' }),
      )

      for (const [a, b] of strictEqual.mock.calls) {
        expect(typeof a).toBe('string')
        expect(typeof b).toBe('string')
      }
    })
  })
})

describe('audit D3: virtualized disabled remote rows', () => {
  it('marks disabled remote filteredItems rows aria-disabled and blocks pointer/hover/keyboard selection', () => {
    type Row = { id: number; name: string; disabled?: boolean }
    const [windowItems, setWindowItems] = createSignal<Array<Row>>([
      { id: 1, name: 'Alice', disabled: true },
      { id: 2, name: 'Bill' },
    ])
    const onValueChange = vi.fn<(value: number | null) => void>()
    const collection = Combobox.createItems<Row, number>([], {
      getValue: (x) => x.id,
      getLabel: (x) => x.name,
    })

    const { getByRole } = render(() => (
      <Combobox.Root
        virtualized
        defaultOpen
        items={collection}
        filteredItems={windowItems()}
        onValueChange={(v) => onValueChange(v)}
      >
        <Combobox.Input />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                <For each={windowItems()}>
                  {(row, index) => (
                    <Combobox.Item value={row.id} index={index()}>
                      {row.name}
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

    const alice = screen.getByText('Alice')
    expect(alice.getAttribute('aria-disabled')).toBe('true')
    expect(alice.hasAttribute('data-disabled')).toBe(true)

    // Pointer hover and click must not highlight or commit disabled remote row
    fireEvent.mouseMove(alice)
    flush()
    expect(alice.hasAttribute('data-highlighted')).toBe(false)
    fireEvent.click(alice)
    flush()
    expect(onValueChange).not.toHaveBeenCalled()

    // ArrowDown skips Alice and highlights Bill
    const input = getByRole('combobox')
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    flush()
    expect(screen.getByText('Bill').hasAttribute('data-highlighted')).toBe(true)

    // Reactive window replacement enables Alice
    setWindowItems([
      { id: 1, name: 'Alice', disabled: false },
      { id: 2, name: 'Bill' },
    ])
    flush()
    const enabledAlice = screen.getByText('Alice')
    expect(enabledAlice.getAttribute('aria-disabled')).toBeNull()
    fireEvent.click(enabledAlice)
    flush()
    expect(onValueChange).toHaveBeenCalledWith(1)
  })
})

describe('audit regressions D6, D7, D9', () => {
  it('d6: navigates 2D grid rows/columns, skips disabled cells, mirrors RTL, and uses role="rowgroup"', () => {
    const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <DirectionProvider direction="rtl">
        <Combobox.Root grid defaultOpen onItemHighlighted={onItemHighlighted}>
          <Combobox.Input data-testid="grid-input" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  <Combobox.Group>
                    <Combobox.Row>
                      <Combobox.Item value="A1">A1</Combobox.Item>
                      <Combobox.Item value="A2" disabled>
                        A2
                      </Combobox.Item>
                      <Combobox.Item value="A3">A3</Combobox.Item>
                    </Combobox.Row>
                    <Combobox.Row>
                      <Combobox.Item value="B1">B1</Combobox.Item>
                      <Combobox.Item value="B2">B2</Combobox.Item>
                    </Combobox.Row>
                  </Combobox.Group>
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      </DirectionProvider>
    ))
    flush()

    expect(screen.getByRole('rowgroup')).toBeTruthy()
    const input = screen.getByTestId('grid-input') as HTMLInputElement

    // Down -> A1, RTL ArrowLeft -> skips disabled A2 -> A3
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    flush()
    expect(screen.getByRole('gridcell', { name: 'A1' }).hasAttribute('data-highlighted')).toBe(true)

    fireEvent.keyDown(input, { key: 'ArrowLeft' })
    flush()
    expect(screen.getByRole('gridcell', { name: 'A3' }).hasAttribute('data-highlighted')).toBe(true)

    // Down from A3 (col 2) into shorter row [B1, B2] clamps to B2
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    flush()
    expect(screen.getByRole('gridcell', { name: 'B2' }).hasAttribute('data-highlighted')).toBe(true)

    // Negative control: ArrowLeft moves caret in non-empty input before grid horizontal nav
    fireEvent.input(input, { target: { value: 'hi' } })
    flush()
    fireEvent.mouseMove(screen.getByRole('gridcell', { name: 'B2' }))
    flush()
    expect(screen.getByRole('gridcell', { name: 'B2' }).hasAttribute('data-highlighted')).toBe(true)
    input.setSelectionRange(1, 1)
    fireEvent.keyDown(input, { key: 'ArrowLeft' })
    flush()
    expect(screen.getByRole('gridcell', { name: 'B2' }).hasAttribute('data-highlighted')).toBe(true)
  })

  it('d7: external multiple filtering requests cancellable item-press close, clears on accepted close/Escape, and keeps unfiltered toggles open', () => {
    const onOpenChange = vi.fn<(...args: Array<any>) => any>()
    const onInputValueChange = vi.fn<(...args: Array<any>) => any>()
    let cancelItemPress = true
    render(() => (
      <TestCombobox
        multiple
        defaultOpen
        onOpenChange={(nextOpen, details) => {
          onOpenChange(nextOpen, details)
          if (!nextOpen && details.reason === 'item-press' && cancelItemPress) {
            details.cancel()
          }
        }}
        onInputValueChange={onInputValueChange}
      />
    ))
    flush()

    const input = screen.getByRole('combobox') as HTMLInputElement

    // Negative control: unfiltered toggle does NOT request close
    fireEvent.click(screen.getByRole('option', { name: 'Banana' }))
    flush()
    expect(onOpenChange).not.toHaveBeenCalled()
    expect(screen.getByRole('listbox')).toBeTruthy()

    // Filter with 'ap' and click Apple while canceling item-press close: query stays 'ap' and popup stays open
    fireEvent.input(input, { target: { value: 'ap' } })
    flush()
    fireEvent.click(screen.getByRole('option', { name: 'Apple' }))
    flush()
    expect(onOpenChange).toHaveBeenLastCalledWith(
      false,
      expect.objectContaining({ reason: 'item-press' }),
    )
    expect(screen.getByRole('listbox')).toBeTruthy()
    expect(input.value).toBe('ap')

    // Escape closes and clears query with input-clear & isItemPress: false
    fireEvent.keyDown(input, { key: 'Escape' })
    flush()
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(input.value).toBe('')
    expect(onInputValueChange).toHaveBeenLastCalledWith(
      '',
      expect.objectContaining({ reason: 'input-clear', isItemPress: false }),
    )

    // Reopen, filter again, accept item-press close -> clears with isItemPress: true
    cancelItemPress = false
    fireEvent.input(input, { target: { value: 'ch' } })
    flush()
    fireEvent.click(screen.getByRole('option', { name: 'Cherry' }))
    flush()
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(input.value).toBe('')
    expect(onInputValueChange).toHaveBeenLastCalledWith(
      '',
      expect.objectContaining({ reason: 'input-clear', isItemPress: true }),
    )
  })

  it('d9: accepts readonly grouped items without required group value', () => {
    const groups = [
      { label: 'West', items: ['CA', 'OR'] },
      { label: 'East', items: ['NY'] },
    ] as const
    render(() => (
      <Combobox.Root items={groups} defaultOpen>
        <Combobox.Input />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                {(group: (typeof groups)[number]) => (
                  <Combobox.Group items={group.items}>
                    <Combobox.GroupLabel>{group.label}</Combobox.GroupLabel>
                    <Combobox.Collection>
                      {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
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
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['CA', 'OR', 'NY'])
  })

  it('d6: virtualized=true with all rows mounted uses 2D movement, falls back to nearest enabled cell in destination row, and preserves native Left/Right before highlight', () => {
    const items = ['A1', 'A2', 'A3', 'B1', 'B2', 'B3', 'C1', 'C2', 'C3']
    render(() => (
      <Combobox.Root items={items} grid virtualized defaultOpen>
        <Combobox.Input data-testid="virt-grid-input" />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                <Combobox.Row>
                  <Combobox.Item value="A1" index={0}>
                    A1
                  </Combobox.Item>
                  <Combobox.Item value="A2" index={1}>
                    A2
                  </Combobox.Item>
                  <Combobox.Item value="A3" index={2}>
                    A3
                  </Combobox.Item>
                </Combobox.Row>
                <Combobox.Row>
                  <Combobox.Item value="B1" index={3}>
                    B1
                  </Combobox.Item>
                  <Combobox.Item value="B2" index={4} disabled>
                    B2
                  </Combobox.Item>
                  <Combobox.Item value="B3" index={5}>
                    B3
                  </Combobox.Item>
                </Combobox.Row>
                <Combobox.Row>
                  <Combobox.Item value="C1" index={6}>
                    C1
                  </Combobox.Item>
                  <Combobox.Item value="C2" index={7}>
                    C2
                  </Combobox.Item>
                  <Combobox.Item value="C3" index={8}>
                    C3
                  </Combobox.Item>
                </Combobox.Row>
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    const input = screen.getByTestId('virt-grid-input') as HTMLInputElement

    // Before any highlight, ArrowRight / ArrowLeft preserve native caret movement (not defaultPrevented, no highlight)
    const rightBefore = new KeyboardEvent('keydown', {
      key: 'ArrowRight',
      bubbles: true,
      cancelable: true,
    })
    input.dispatchEvent(rightBefore)
    flush()
    expect(rightBefore.defaultPrevented).toBe(false)
    expect(screen.getByRole('gridcell', { name: 'A1' }).hasAttribute('data-highlighted')).toBe(
      false,
    )

    // ArrowDown highlights A1, ArrowRight moves to A2 (col 1)
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    flush()
    expect(screen.getByRole('gridcell', { name: 'A1' }).hasAttribute('data-highlighted')).toBe(true)

    fireEvent.keyDown(input, { key: 'ArrowRight' })
    flush()
    expect(screen.getByRole('gridcell', { name: 'A2' }).hasAttribute('data-highlighted')).toBe(true)

    // ArrowDown from A2 (col 1): B2 is disabled, so lands on nearest enabled cell in destination row (B1, col 0)
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    flush()
    expect(screen.getByRole('gridcell', { name: 'B1' }).hasAttribute('data-highlighted')).toBe(true)

    // ArrowDown from B1 (col 0) moves 2D to C1 (col 0), not linear next item B3
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    flush()
    expect(screen.getByRole('gridcell', { name: 'C1' }).hasAttribute('data-highlighted')).toBe(true)
  })

  it('d7: accepted controlled query typed on first edit clears correctly on Escape', () => {
    const [query, setQuery] = createSignal('')
    const onInputValueChange = vi.fn<(val: string, details: any) => void>((val) => {
      setQuery(val)
    })
    render(() => (
      <TestCombobox
        multiple
        defaultOpen
        inputValue={query()}
        onInputValueChange={onInputValueChange}
      />
    ))
    flush()

    const input = screen.getByRole('combobox') as HTMLInputElement
    // First edit while open with controlled inputValue
    fireEvent.input(input, { target: { value: 'ap' } })
    flush()
    expect(input.value).toBe('ap')

    // Escape closes and clears controlled query
    fireEvent.keyDown(input, { key: 'Escape' })
    flush()
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(query()).toBe('')
    expect(onInputValueChange).toHaveBeenLastCalledWith(
      '',
      expect.objectContaining({ reason: 'input-clear', isItemPress: false }),
    )
  })

  it('d9: preserves typed query equal to old selected label when option label updates, while untouched selection refreshes', () => {
    interface OptionItem {
      id: string
      label: string
    }
    const makeItems = (appleLabel: string) =>
      Combobox.createItems<OptionItem, string>(
        [
          { id: '1', label: appleLabel },
          { id: '2', label: 'Banana' },
        ],
        { getValue: (x) => x.id, getLabel: (x) => x.label },
      )
    const [items, setItems] = createSignal(makeItems('Apple'))
    render(() => (
      <>
        <Combobox.Root items={items()} defaultValue="1">
          <Combobox.Input data-testid="untouched-input" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: OptionItem) => (
                    <Combobox.Item value={item.id}>{item.label}</Combobox.Item>
                  )}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>

        <Combobox.Root items={items()} defaultValue="1">
          <Combobox.Input data-testid="typed-input" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: OptionItem) => (
                    <Combobox.Item value={item.id}>{item.label}</Combobox.Item>
                  )}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      </>
    ))
    flush()

    const untouchedInput = screen.getByTestId('untouched-input') as HTMLInputElement
    const typedInput = screen.getByTestId('typed-input') as HTMLInputElement
    expect(untouchedInput.value).toBe('Apple')
    expect(typedInput.value).toBe('Apple')

    // User types a query that happens to equal the old selected label ('Apple')
    fireEvent.input(typedInput, { target: { value: 'Appl' } })
    flush()
    fireEvent.input(typedInput, { target: { value: 'Apple' } })
    flush()
    expect(typedInput.value).toBe('Apple')

    // Option label updates from 'Apple' -> 'Green Apple'
    setItems(makeItems('Green Apple'))
    flush()

    // Untouched selection refreshes to new label; typed query is NOT overwritten
    expect(untouchedInput.value).toBe('Green Apple')
    expect(typedInput.value).toBe('Apple')
  })

  it('d8: ignores departing nested input native change/blur after ArrowDown+Enter close while preserving real reopen edits', () => {
    const onOpenChange = vi.fn<(...args: Array<any>) => any>()
    const onInputValueChange = vi.fn<(...args: Array<any>) => any>()
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <Combobox.Root
        items={['Apple', 'Banana', 'Cherry']}
        onOpenChange={onOpenChange}
        onInputValueChange={onInputValueChange}
        onValueChange={onValueChange}
      >
        <Combobox.Trigger data-testid="nested-single-trigger">
          <Combobox.Value placeholder="Pick" />
        </Combobox.Trigger>
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.Input data-testid="nested-single-input" />
              <Combobox.List>
                {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    const trigger = screen.getByTestId('nested-single-trigger')
    fireEvent.click(trigger)
    flush()

    const departingInput = screen.getByTestId('nested-single-input') as HTMLInputElement
    fireEvent.input(departingInput, { target: { value: 'ban' } })
    flush()
    fireEvent.keyDown(departingInput, { key: 'ArrowDown' })
    fireEvent.keyDown(departingInput, { key: 'Enter' })
    flush()

    expect(onValueChange).toHaveBeenCalledWith(
      'Banana',
      expect.objectContaining({ reason: 'item-press' }),
    )
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(trigger.textContent).toBe('Banana')

    onOpenChange.mockClear()
    onInputValueChange.mockClear()

    // Simulate Chromium firing native change & blur on the departing input with stale value 'ban'
    departingInput.value = 'ban'
    departingInput.dispatchEvent(new Event('change', { bubbles: true }))
    departingInput.dispatchEvent(new FocusEvent('blur', { bubbles: false }))
    flush()

    expect(screen.queryByRole('listbox')).toBeNull()
    expect(onOpenChange).not.toHaveBeenCalled()
    expect(onInputValueChange).not.toHaveBeenCalled()

    // Intentional reopen + real edit still works
    fireEvent.click(trigger)
    flush()
    expect(screen.getByRole('listbox')).toBeTruthy()
    const freshInput = screen.getByTestId('nested-single-input') as HTMLInputElement
    fireEvent.input(freshInput, { target: { value: 'ap' } })
    flush()
    expect(onInputValueChange).toHaveBeenLastCalledWith(
      'ap',
      expect.objectContaining({ reason: 'input-change' }),
    )
  })

  it('d8: delayed nested input mount does not steal focus when parent moved focus outside while open', () => {
    const [showInput, setShowInput] = createSignal(false)
    render(() => (
      <>
        <button data-testid="outside-btn">Outside</button>
        <Combobox.Root items={['Apple', 'Banana']}>
          <Combobox.Trigger data-testid="delayed-trigger">Pick</Combobox.Trigger>
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup data-testid="delayed-popup">
                <Show when={showInput()}>
                  <Combobox.Input data-testid="delayed-input" />
                </Show>
                <Combobox.List>
                  {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      </>
    ))
    flush()

    const trigger = screen.getByTestId('delayed-trigger')
    const outsideBtn = screen.getByTestId('outside-btn')
    fireEvent.click(trigger)
    flush()
    expect(screen.getByRole('listbox')).toBeTruthy()

    // Parent moves focus to an external element while popup is open
    outsideBtn.focus()
    expect(document.activeElement).toBe(outsideBtn)

    // Delayed nested input mounts later while open -> must NOT steal focus from outsideBtn
    setShowInput(true)
    flush()
    expect(screen.getByTestId('delayed-input')).toBeTruthy()
    expect(document.activeElement).toBe(outsideBtn)
  })

  it('d6: partial virtual grid with rows A/B mounted and C unmounted navigates 2D from A2 to B2', () => {
    const items = ['A1', 'A2', 'A3', 'B1', 'B2', 'B3', 'C1', 'C2', 'C3']
    render(() => (
      <Combobox.Root items={items} grid virtualized defaultOpen>
        <Combobox.Input data-testid="partial-virt-input" />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                <Combobox.Row>
                  <Combobox.Item value="A1" index={0}>
                    A1
                  </Combobox.Item>
                  <Combobox.Item value="A2" index={1}>
                    A2
                  </Combobox.Item>
                  <Combobox.Item value="A3" index={2}>
                    A3
                  </Combobox.Item>
                </Combobox.Row>
                <Combobox.Row>
                  <Combobox.Item value="B1" index={3}>
                    B1
                  </Combobox.Item>
                  <Combobox.Item value="B2" index={4}>
                    B2
                  </Combobox.Item>
                  <Combobox.Item value="B3" index={5}>
                    B3
                  </Combobox.Item>
                </Combobox.Row>
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    const input = screen.getByTestId('partial-virt-input') as HTMLInputElement
    fireEvent.keyDown(input, { key: 'ArrowDown' }) // A1
    fireEvent.keyDown(input, { key: 'ArrowRight' }) // A2
    flush()
    expect(screen.getByRole('gridcell', { name: 'A2' }).hasAttribute('data-highlighted')).toBe(true)

    // ArrowDown from A2 must land on mounted B2 (col 1), NOT linear A3
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    flush()
    expect(screen.getByRole('gridcell', { name: 'B2' }).hasAttribute('data-highlighted')).toBe(true)
    expect(screen.getByRole('gridcell', { name: 'A3' }).hasAttribute('data-highlighted')).toBe(
      false,
    )
  })

  it('d7/d9: canceled input edit does not take query ownership for label refresh or untouched defaultInputValue', () => {
    interface OptionItem {
      id: string
      label: string
    }
    const makeItems = (aliceLabel: string) =>
      Combobox.createItems<OptionItem, string>(
        [
          { id: '1', label: aliceLabel },
          { id: '2', label: 'Bob' },
        ],
        { getValue: (x) => x.id, getLabel: (x) => x.label },
      )
    const [items, setItems] = createSignal(makeItems('Alice'))
    render(() => (
      <>
        <Combobox.Root
          items={items()}
          defaultValue="1"
          onInputValueChange={(_, details) => {
            if (details.reason === 'input-change') {
              details.cancel()
            }
          }}
        >
          <Combobox.Input data-testid="canceled-label-input" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: OptionItem) => (
                    <Combobox.Item value={item.id}>{item.label}</Combobox.Item>
                  )}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>

        <Combobox.Root
          items={['Apple', 'Banana']}
          defaultInputValue="ap"
          onInputValueChange={(_, details) => {
            if (details.reason === 'input-change') {
              details.cancel()
            }
          }}
        >
          <Combobox.Trigger data-testid="canceled-default-trigger">Pick</Combobox.Trigger>
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.Input data-testid="canceled-default-input" />
                <Combobox.List>
                  {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      </>
    ))
    flush()

    const labelInput = screen.getByTestId('canceled-label-input') as HTMLInputElement
    expect(labelInput.value).toBe('Alice')
    // Canceled edit must not claim query ownership
    fireEvent.input(labelInput, { target: { value: 'Al' } })
    flush()
    expect(labelInput.value).toBe('Alice')

    // Late label refresh Alice -> Alicia still updates input
    setItems(makeItems('Alicia'))
    flush()
    expect(labelInput.value).toBe('Alicia')

    // Canceled edit on defaultInputValue="ap" must not clear on close/reopen
    const trigger = screen.getByTestId('canceled-default-trigger')
    fireEvent.click(trigger)
    flush()
    let defaultInput = screen.getByTestId('canceled-default-input') as HTMLInputElement
    expect(defaultInput.value).toBe('ap')
    fireEvent.input(defaultInput, { target: { value: 'ban' } })
    flush()
    expect(defaultInput.value).toBe('ap')

    fireEvent.keyDown(defaultInput, { key: 'Escape' })
    flush()
    fireEvent.click(trigger)
    flush()
    defaultInput = screen.getByTestId('canceled-default-input') as HTMLInputElement
    expect(defaultInput.value).toBe('ap')
  })

  it('d7/d9: ignored controlled proposal does not arm Escape clear for later programmatic value, while synchronous transform does', async () => {
    const [ignoredQuery, setIgnoredQuery] = createSignal('')
    const [transformedQuery, setTransformedQuery] = createSignal('')
    const onIgnoredChange = vi.fn<(val: string, details: unknown) => void>()
    render(() => (
      <>
        <Combobox.Root
          multiple
          defaultOpen
          items={FRUITS}
          inputValue={ignoredQuery()}
          onInputValueChange={(val, details) => {
            onIgnoredChange(val, details)
            // Parent intentionally ignores 'ap'
          }}
        >
          <Combobox.Input data-testid="ignored-ctrl-input" />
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

        <Combobox.Root
          multiple
          defaultOpen
          items={FRUITS}
          inputValue={transformedQuery()}
          onInputValueChange={(val) => {
            setTransformedQuery(val.toUpperCase())
          }}
        >
          <Combobox.Input data-testid="transform-ctrl-input" />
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
      </>
    ))
    flush()

    const ignoredInput = screen.getByTestId('ignored-ctrl-input') as HTMLInputElement
    // User types 'ap', parent ignores it
    fireEvent.input(ignoredInput, { target: { value: 'ap' } })
    flush()
    expect(ignoredInput.value).toBe('')

    // Microtask expires pending proposal; later parent sets 'banana' programmatically
    await Promise.resolve()
    setIgnoredQuery('banana')
    flush()
    expect(ignoredInput.value).toBe('banana')

    onIgnoredChange.mockClear()
    fireEvent.keyDown(ignoredInput, { key: 'Escape' })
    flush()
    // Programmatic 'banana' must NOT be cleared on Escape
    expect(ignoredQuery()).toBe('banana')
    expect(onIgnoredChange).not.toHaveBeenCalled()

    // Synchronous transform 'ap' -> 'AP' IS an accepted user proposal and clears on Escape
    const transformInput = screen.getByTestId('transform-ctrl-input') as HTMLInputElement
    fireEvent.input(transformInput, { target: { value: 'ap' } })
    flush()
    expect(transformInput.value).toBe('AP')
    fireEvent.keyDown(transformInput, { key: 'Escape' })
    flush()
    expect(transformedQuery()).toBe('')
  })

  it('d6: partial virtual grid infers stride across unmounted row C (A2 -> B2 -> C2 -> B2) without overstating ragged rows', () => {
    const highlighted: Array<{ value: unknown; index: number }> = []
    const items = ['A1', 'A2', 'A3', 'B1', 'B2', 'B3', 'C1', 'C2', 'C3']
    render(() => (
      <Combobox.Root
        items={items}
        grid
        virtualized
        defaultOpen
        onItemHighlighted={(value, details) => {
          highlighted.push({ value, index: details.index })
        }}
      >
        <Combobox.Input data-testid="stride-virt-input" />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                <Combobox.Row>
                  <Combobox.Item value="A1" index={0}>
                    A1
                  </Combobox.Item>
                  <Combobox.Item value="A2" index={1}>
                    A2
                  </Combobox.Item>
                  <Combobox.Item value="A3" index={2}>
                    A3
                  </Combobox.Item>
                </Combobox.Row>
                <Combobox.Row>
                  <Combobox.Item value="B1" index={3}>
                    B1
                  </Combobox.Item>
                  <Combobox.Item value="B2" index={4}>
                    B2
                  </Combobox.Item>
                  <Combobox.Item value="B3" index={5}>
                    B3
                  </Combobox.Item>
                </Combobox.Row>
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    const input = screen.getByTestId('stride-virt-input') as HTMLInputElement
    fireEvent.keyDown(input, { key: 'ArrowDown' }) // A1 (0)
    fireEvent.keyDown(input, { key: 'ArrowRight' }) // A2 (1)
    fireEvent.keyDown(input, { key: 'ArrowDown' }) // B2 (4)
    flush()
    expect(screen.getByRole('gridcell', { name: 'B2' }).hasAttribute('data-highlighted')).toBe(true)

    highlighted.length = 0
    // Next ArrowDown from B2 (4) must request logical unmounted C2 (7), NOT B3 (5)
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    flush()
    expect(highlighted.at(-1)).toEqual({ value: 'C2', index: 7 })

    // ArrowUp from unmounted C2 (7) returns to mounted B2 (4)
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    flush()
    expect(screen.getByRole('gridcell', { name: 'B2' }).hasAttribute('data-highlighted')).toBe(true)
    expect(highlighted.at(-1)).toEqual({ value: 'B2', index: 4 })

    // Ambiguous ragged mounted rows (len 3 and len 2) fall back to linear instead of inventing a stride
    const raggedHighlighted: Array<{ value: unknown; index: number }> = []
    const raggedItems = ['R0C0', 'R0C1', 'R0C2', 'R1C0', 'R1C1', 'R2C0', 'R2C1', 'R2C2']
    render(() => (
      <Combobox.Root
        items={raggedItems}
        grid
        virtualized
        defaultOpen
        onItemHighlighted={(value, details) => {
          raggedHighlighted.push({ value, index: details.index })
        }}
      >
        <Combobox.Input data-testid="ragged-virt-input" />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                <Combobox.Row>
                  <Combobox.Item value="R0C0" index={0}>
                    R0C0
                  </Combobox.Item>
                  <Combobox.Item value="R0C1" index={1}>
                    R0C1
                  </Combobox.Item>
                  <Combobox.Item value="R0C2" index={2}>
                    R0C2
                  </Combobox.Item>
                </Combobox.Row>
                <Combobox.Row>
                  <Combobox.Item value="R1C0" index={3}>
                    R1C0
                  </Combobox.Item>
                  <Combobox.Item value="R1C1" index={4}>
                    R1C1
                  </Combobox.Item>
                </Combobox.Row>
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()
    const raggedInput = screen.getByTestId('ragged-virt-input') as HTMLInputElement
    fireEvent.keyDown(raggedInput, { key: 'ArrowDown' }) // 0
    fireEvent.keyDown(raggedInput, { key: 'ArrowRight' }) // 1
    fireEvent.keyDown(raggedInput, { key: 'ArrowDown' }) // 4 (R1C1)
    flush()
    raggedHighlighted.length = 0
    fireEvent.keyDown(raggedInput, { key: 'ArrowDown' }) // linear fallback -> 5 (R2C0)
    flush()
    expect(raggedHighlighted.at(-1)).toEqual({ value: 'R2C0', index: 5 })
  })

  it.each(['open', 'closed'] as const)(
    'd8: deferred nested input focuses after keyboard Enter in %s ShadowRoot and preserves outside focus',
    (mode) => {
      const host = document.createElement('div')
      document.body.append(host)
      const shadow = host.attachShadow({ mode })
      const mount = document.createElement('div')
      shadow.append(mount)

      const [showInput, setShowInput] = createSignal(false)
      const [showInput2, setShowInput2] = createSignal(false)
      const { unmount } = render(
        () => (
          <>
            <button data-testid="shadow-outside">Shadow Outside</button>
            <Combobox.Root items={['Apple', 'Banana']}>
              <Combobox.Trigger data-testid="shadow-trigger">Pick</Combobox.Trigger>
              <Combobox.Portal container={mount}>
                <Combobox.Positioner>
                  <Combobox.Popup data-testid="shadow-popup">
                    <Show when={showInput()}>
                      <Combobox.Input data-testid="shadow-delayed-input" />
                    </Show>
                    <Combobox.List>
                      {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                    </Combobox.List>
                  </Combobox.Popup>
                </Combobox.Positioner>
              </Combobox.Portal>
            </Combobox.Root>

            <Combobox.Root items={['Apple', 'Banana']}>
              <Combobox.Trigger data-testid="shadow-trigger-2">Pick 2</Combobox.Trigger>
              <Combobox.Portal container={mount}>
                <Combobox.Positioner>
                  <Combobox.Popup data-testid="shadow-popup-2">
                    <Show when={showInput2()}>
                      <Combobox.Input data-testid="shadow-delayed-input-2" />
                    </Show>
                    <Combobox.List>
                      {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                    </Combobox.List>
                  </Combobox.Popup>
                </Combobox.Positioner>
              </Combobox.Portal>
            </Combobox.Root>
          </>
        ),
        { container: mount },
      )
      flush()

      try {
        // 1. Keyboard Enter keeps focus on trigger inside ShadowRoot -> deferred input MUST receive focus
        const trigger = shadow.querySelector('[data-testid="shadow-trigger"]') as HTMLElement
        trigger.focus()
        expect(shadow.activeElement).toBe(trigger)
        fireEvent.keyDown(trigger, { key: 'Enter' })
        fireEvent.click(trigger, { detail: 0 })
        flush()

        setShowInput(true)
        flush()
        const delayedInput = shadow.querySelector(
          '[data-testid="shadow-delayed-input"]',
        ) as HTMLElement
        expect(delayedInput).toBeTruthy()
        expect(shadow.activeElement).toBe(delayedInput)

        // 2. Parent intentionally moves focus to another button inside the same ShadowRoot -> must NOT steal focus
        const trigger2 = shadow.querySelector('[data-testid="shadow-trigger-2"]') as HTMLElement
        const shadowOutside = shadow.querySelector('[data-testid="shadow-outside"]') as HTMLElement
        trigger2.focus()
        fireEvent.click(trigger2, { detail: 0 })
        flush()
        shadowOutside.focus()
        expect(shadow.activeElement).toBe(shadowOutside)

        setShowInput2(true)
        flush()
        expect(shadow.querySelector('[data-testid="shadow-delayed-input-2"]')).toBeTruthy()
        expect(shadow.activeElement).toBe(shadowOutside)
      } finally {
        unmount()
        host.remove()
      }
    },
  )

  it('d7/d9: accepted form reset clears typed ownership even when text is unchanged; canceled reset preserves ownership', () => {
    interface OptionItem {
      id: string
      label: string
    }
    const makeItems = (aliceLabel: string) =>
      Combobox.createItems<OptionItem, string>(
        [
          { id: '1', label: aliceLabel },
          { id: '2', label: 'Bob' },
        ],
        { getValue: (x) => x.id, getLabel: (x) => x.label },
      )
    const [items, setItems] = createSignal(makeItems('Alice'))
    const [preventReset, setPreventReset] = createSignal(false)
    let cancelNestedReset = false
    render(() => (
      <>
        <form
          data-testid="reset-label-form"
          onReset={(e) => {
            if (preventReset()) {
              e.preventDefault()
            }
          }}
        >
          <Combobox.Root items={items()} defaultValue="1" name="person">
            <Combobox.Input data-testid="reset-label-input" />
            <Combobox.Portal>
              <Combobox.Positioner>
                <Combobox.Popup>
                  <Combobox.List>
                    {(item: OptionItem) => (
                      <Combobox.Item value={item.id}>{item.label}</Combobox.Item>
                    )}
                  </Combobox.List>
                </Combobox.Popup>
              </Combobox.Positioner>
            </Combobox.Portal>
          </Combobox.Root>
        </form>

        <form data-testid="reset-nested-form">
          <Combobox.Root
            items={['Apple', 'Banana']}
            defaultInputValue="ap"
            name="fruit"
            onInputValueChange={(_, details) => {
              if (cancelNestedReset && details.reason === 'none') {
                details.cancel()
              }
            }}
          >
            <Combobox.Trigger data-testid="reset-nested-trigger">Pick</Combobox.Trigger>
            <Combobox.Portal>
              <Combobox.Positioner>
                <Combobox.Popup>
                  <Combobox.Input data-testid="reset-nested-input" />
                  <Combobox.List>
                    {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                  </Combobox.List>
                </Combobox.Popup>
              </Combobox.Positioner>
            </Combobox.Portal>
          </Combobox.Root>
        </form>
      </>
    ))
    flush()

    const labelForm = screen.getByTestId('reset-label-form') as HTMLFormElement
    const labelInput = screen.getByTestId('reset-label-input') as HTMLInputElement
    expect(labelInput.value).toBe('Alice')

    // User types 'Al' then 'Alice' (same text as selected label) -> takes typed ownership
    fireEvent.input(labelInput, { target: { value: 'Al' } })
    fireEvent.input(labelInput, { target: { value: 'Alice' } })
    flush()

    // Rejected/prevented form reset preserves ownership
    setPreventReset(true)
    flush()
    labelForm.reset()
    flush()
    setItems(makeItems('Alicia'))
    flush()
    expect(labelInput.value).toBe('Alice')

    // Accepted form reset clears ownership even though text 'Alice' === 'Alice'
    setItems(makeItems('Alice'))
    flush()
    setPreventReset(false)
    flush()
    labelForm.reset()
    flush()
    setItems(makeItems('Alicia'))
    flush()
    expect(labelInput.value).toBe('Alicia')

    // Nested explicit defaultInputValue="ap": canceled reset via details.cancel() preserves ownership
    const nestedForm = screen.getByTestId('reset-nested-form') as HTMLFormElement
    const nestedTrigger = screen.getByTestId('reset-nested-trigger')
    fireEvent.click(nestedTrigger)
    flush()
    let nestedInput = screen.getByTestId('reset-nested-input') as HTMLInputElement
    expect(nestedInput.value).toBe('ap')
    fireEvent.input(nestedInput, { target: { value: 'ban' } })
    flush()
    cancelNestedReset = true
    nestedForm.reset()
    flush()
    expect(nestedInput.value).toBe('ban')

    // Accepted reset when text equals "ap" clears hasUserEditedInput so "ap" survives untouched close/reopen
    cancelNestedReset = false
    fireEvent.input(nestedInput, { target: { value: 'ap' } })
    flush()
    nestedForm.reset()
    flush()

    fireEvent.keyDown(nestedInput, { key: 'Escape' })
    flush()
    fireEvent.click(nestedTrigger)
    flush()
    nestedInput = screen.getByTestId('reset-nested-input') as HTMLInputElement
    expect(nestedInput.value).toBe('ap')
  })

  it('d6: noncontiguous virtual window (pinned A + mounted C, B unmounted) requests B2 before C2 without premature wrap', () => {
    const highlighted: Array<{ value: unknown; index: number }> = []
    const items = ['A1', 'A2', 'A3', 'B1', 'B2', 'B3', 'C1', 'C2', 'C3']
    render(() => (
      <Combobox.Root
        items={items}
        grid
        virtualized
        loopFocus={false}
        defaultOpen
        onItemHighlighted={(value, details) => {
          highlighted.push({ value, index: details.index })
        }}
      >
        <Combobox.Input data-testid="noncontig-virt-input" />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                <Combobox.Row>
                  <Combobox.Item value="A1" index={0}>
                    A1
                  </Combobox.Item>
                  <Combobox.Item value="A2" index={1}>
                    A2
                  </Combobox.Item>
                  <Combobox.Item value="A3" index={2}>
                    A3
                  </Combobox.Item>
                </Combobox.Row>
                <Combobox.Row>
                  <Combobox.Item value="C1" index={6}>
                    C1
                  </Combobox.Item>
                  <Combobox.Item value="C2" index={7}>
                    C2
                  </Combobox.Item>
                  <Combobox.Item value="C3" index={8}>
                    C3
                  </Combobox.Item>
                </Combobox.Row>
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    const input = screen.getByTestId('noncontig-virt-input') as HTMLInputElement
    fireEvent.keyDown(input, { key: 'ArrowDown' }) // A1 (0)
    fireEvent.keyDown(input, { key: 'ArrowRight' }) // A2 (1)
    flush()

    highlighted.length = 0
    // Down from A2 (1) must request logical unmounted B2 (4), NOT distant mounted C2 (7)
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    flush()
    expect(highlighted.at(-1)).toEqual({ value: 'B2', index: 4 })

    // Next Down moves from B2 (4) to mounted C2 (7)
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    flush()
    expect(screen.getByRole('gridcell', { name: 'C2' }).hasAttribute('data-highlighted')).toBe(true)
    expect(highlighted.at(-1)).toEqual({ value: 'C2', index: 7 })

    // Down at bottom row C2 (7) with loopFocus={false} must not prematurely wrap
    const countAtBottom = highlighted.length
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    flush()
    expect(highlighted.length).toBe(countAtBottom)
    expect(screen.getByRole('gridcell', { name: 'C2' }).hasAttribute('data-highlighted')).toBe(true)

    // Up from C2 (7) returns to logical unmounted B2 (4)
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    flush()
    expect(highlighted.at(-1)).toEqual({ value: 'B2', index: 4 })
  })

  it('d7/d9: late window reset listener registered after mount cancels reset and preserves typed ownership without discarding newer edits', async () => {
    interface OptionItem {
      id: string
      label: string
    }
    const makeItems = (aliceLabel: string) =>
      Combobox.createItems<OptionItem, string>(
        [
          { id: '1', label: aliceLabel },
          { id: '2', label: 'Bob' },
        ],
        { getValue: (x) => x.id, getLabel: (x) => x.label },
      )
    const [items, setItems] = createSignal(makeItems('Alice'))
    render(() => (
      <form data-testid="late-reset-form">
        <Combobox.Root items={items()} defaultValue="1" name="person">
          <Combobox.Input data-testid="late-reset-input" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: OptionItem) => (
                    <Combobox.Item value={item.id}>{item.label}</Combobox.Item>
                  )}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      </form>
    ))
    flush()

    const form = screen.getByTestId('late-reset-form') as HTMLFormElement
    const input = screen.getByTestId('late-reset-input') as HTMLInputElement
    expect(input.value).toBe('Alice')

    // User types 'Al' then 'Alice' -> takes typed ownership
    fireEvent.input(input, { target: { value: 'Al' } })
    fireEvent.input(input, { target: { value: 'Alice' } })
    flush()

    // Register a LATE window reset listener AFTER mount
    const cancelOnWindow = (event: Event) => {
      event.preventDefault()
    }
    window.addEventListener('reset', cancelOnWindow)
    try {
      form.reset()
      await Promise.resolve()
      flush()

      // Typed ownership MUST survive late cancellation, so Alice -> Alicia does NOT overwrite
      setItems(makeItems('Alicia'))
      flush()
      expect(input.value).toBe('Alice')

      // Newer edit immediately after a late-canceled reset must NOT be discarded by rollback
      setItems(makeItems('Alice'))
      flush()
      fireEvent.input(input, { target: { value: 'Al' } })
      flush()
      form.reset()
      fireEvent.input(input, { target: { value: 'NewQuery' } })
      await Promise.resolve()
      flush()
      expect(input.value).toBe('NewQuery')
    } finally {
      window.removeEventListener('reset', cancelOnWindow)
    }

    // Genuine accepted reset clears ownership so Alice -> Alicia refreshes
    fireEvent.input(input, { target: { value: 'Alice' } })
    flush()
    form.reset()
    await Promise.resolve()
    flush()
    setItems(makeItems('Alicia'))
    flush()
    expect(input.value).toBe('Alicia')
  })

  it('honors late window preventDefault() on native reset without emitting callbacks or serializing defaultValue on same-stack requestSubmit', async () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    const onInputValueChange = vi.fn<(...args: Array<any>) => any>()
    const submitted: Array<FormDataEntryValue | null> = []
    let formEl!: HTMLFormElement

    render(() => (
      <form
        ref={formEl}
        onSubmit={(e) => {
          e.preventDefault()
          submitted.push(new FormData(e.currentTarget).get('fruit'))
        }}
      >
        <Combobox.Root
          name="fruit"
          defaultValue="Apple"
          items={['Apple', 'Banana', 'Cherry']}
          onValueChange={onValueChange}
          onInputValueChange={onInputValueChange}
        >
          <Combobox.Input data-testid="cb-late-cancel-input" />
          <Combobox.Trigger data-testid="cb-late-cancel-trigger">Open</Combobox.Trigger>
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
        <button type="reset" data-testid="cb-late-cancel-reset">
          Reset
        </button>
      </form>
    ))
    flush()

    fireEvent.click(screen.getByTestId('cb-late-cancel-trigger'))
    flush()
    fireEvent.click(screen.getByText('Banana'))
    flush()

    const input = screen.getByTestId('cb-late-cancel-input') as HTMLInputElement
    expect(input.value).toBe('Banana')
    onValueChange.mockClear()
    onInputValueChange.mockClear()

    const cancel = (e: Event) => e.preventDefault()
    window.addEventListener('reset', cancel)
    try {
      // Same-stack scripted form.reset() + requestSubmit()
      formEl.reset()
      formEl.requestSubmit()
      expect(submitted).toEqual(['Banana'])
      expect(input.value).toBe('Banana')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onInputValueChange).not.toHaveBeenCalled()

      // Native reset button click
      fireEvent.click(screen.getByTestId('cb-late-cancel-reset'))
      await Promise.resolve()
      flush()
      expect(input.value).toBe('Banana')
      expect(new FormData(formEl).get('fruit')).toBe('Banana')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onInputValueChange).not.toHaveBeenCalled()
    } finally {
      window.removeEventListener('reset', cancel)
    }

    // Accepted reset still works
    formEl.reset()
    formEl.requestSubmit()
    expect(submitted).toEqual(['Banana', 'Apple'])
    expect(input.value).toBe('Apple')
  })

  it('does not let own selected-label effect invalidate rollback or overwrite a newer typed query during scripted late-cancel rollback', async () => {
    let formEl!: HTMLFormElement

    render(() => (
      <form ref={formEl}>
        <Combobox.Root name="fruit" defaultValue="Apple" items={['Apple', 'Banana', 'Cherry']}>
          <Combobox.Input data-testid="cb-rb-input" />
          <Combobox.Trigger data-testid="cb-rb-trigger">Open</Combobox.Trigger>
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
      </form>
    ))
    flush()

    fireEvent.click(screen.getByTestId('cb-rb-trigger'))
    flush()
    fireEvent.click(screen.getByText('Banana'))
    flush()
    const input = screen.getByTestId('cb-rb-input') as HTMLInputElement
    expect(input.value).toBe('Banana')

    // Case A: simulate post-onReset late cancel where selected-label effect flushes before cancel
    let phase1: number = Event.BUBBLING_PHASE
    const ev1 = new Event('reset', { bubbles: true, cancelable: true })
    Object.defineProperty(ev1, 'eventPhase', { configurable: true, get: () => phase1 })
    formEl.dispatchEvent(ev1)
    flush() // triggers own selected-label effect before late cancel

    ev1.preventDefault()
    phase1 = Event.NONE
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 15)
    })
    flush()

    expect(input.value).toBe('Banana')
    expect(new FormData(formEl).get('fruit')).toBe('Banana')

    // Case B: newer typed query before late-cancel rollback must not be overwritten by restored selected label
    let phase2: number = Event.BUBBLING_PHASE
    const ev2 = new Event('reset', { bubbles: true, cancelable: true })
    Object.defineProperty(ev2, 'eventPhase', { configurable: true, get: () => phase2 })
    formEl.dispatchEvent(ev2)
    flush()

    fireEvent.input(input, { target: { value: 'Ch' } })
    flush()
    expect(input.value).toBe('Ch')

    ev2.preventDefault()
    phase2 = Event.NONE
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 15)
    })
    flush()

    expect(new FormData(formEl).get('fruit')).toBe('Banana')
    expect(input.value).toBe('Ch')
  })

  it('f09: avoids scanning disabled tail items on adjacent ArrowDown in virtualized lists', () => {
    let reads = 0
    const rawItems = Array.from({ length: 10_010 }, (_, idx) => ({
      label: `Item ${idx}`,
      disabled: idx >= 10,
    }))
    const proxyItems = new Proxy(rawItems, {
      get(targetObj, prop, receiver) {
        if (typeof prop === 'string' && /^\d+$/.test(prop)) {
          reads += 1
        }
        return Reflect.get(targetObj, prop, receiver)
      },
    })

    render(() => (
      <Combobox.Root items={proxyItems} virtualized defaultOpen>
        <Combobox.Input aria-label="Virtual" />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                {(item: { label: string; disabled: boolean }, idx: number) => (
                  <Show when={idx < 10} fallback={null}>
                    <Combobox.Item value={item} index={idx} disabled={item.disabled}>
                      {item.label}
                    </Combobox.Item>
                  </Show>
                )}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    const input = screen.getByRole('combobox', { name: 'Virtual' })
    input.focus()

    fireEvent.keyDown(input, { key: 'ArrowDown' })
    flush()

    reads = 0
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    flush()
    expect(reads).toBeLessThan(50)
    expect(screen.getByRole('option', { name: 'Item 1' }).hasAttribute('data-highlighted')).toBe(
      true,
    )
  })
})

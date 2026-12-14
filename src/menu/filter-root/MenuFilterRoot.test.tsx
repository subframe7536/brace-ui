import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush, For, Show } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import type { MenuFilterProviderProps } from '../filter-provider/MenuFilterProvider'
import { Menu } from '../index'

function FilterMenu(
  props: Partial<MenuFilterProviderProps> & {
    rootProps?: Partial<Menu.Root.Props>
    items?: Array<string>
    keepMounted?: boolean
    showClear?: boolean
    showEmpty?: boolean
  },
) {
  const items = () => props.items ?? ['Apple', 'Apricot', 'Banana', 'Cherry']
  return (
    <Menu.FilterProvider
      filter={props.filter}
      value={props.value}
      defaultValue={props.defaultValue}
      onValueChange={props.onValueChange}
      autoHighlight={props.autoHighlight}
      locale={props.locale}
    >
      <Menu.Root defaultOpen {...props.rootProps}>
        <Menu.Trigger>Open</Menu.Trigger>
        <Menu.Portal keepMounted={props.keepMounted}>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Input aria-label="Search" />
              <Show when={props.showClear !== false}>
                <Menu.Clear data-testid="clear">Clear</Menu.Clear>
              </Show>
              <Show when={props.showEmpty !== false}>
                <Menu.Empty data-testid="empty">No results</Menu.Empty>
              </Show>
              <Menu.List>
                <For each={items()}>{(label) => <Menu.Item>{label}</Menu.Item>}</For>
              </Menu.List>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    </Menu.FilterProvider>
  )
}

describe('<Menu.FilterProvider /> + <Menu.Root />', () => {
  describe('filtering basics', () => {
    it('shows all items initially when query is empty', () => {
      render(() => <FilterMenu />)
      expect(screen.getAllByRole('menuitem')).toHaveLength(4)
    })

    it('filters items by substring match case-insensitively', () => {
      render(() => <FilterMenu />)
      fireEvent.input(screen.getByRole('searchbox', { name: 'Search' }), {
        target: { value: 'ap' },
      })
      expect(screen.getAllByRole('menuitem').map((el) => el.textContent)).toEqual([
        'Apple',
        'Apricot',
      ])
    })

    it('matches items in the middle of the word', () => {
      render(() => <FilterMenu />)
      fireEvent.input(screen.getByRole('searchbox', { name: 'Search' }), {
        target: { value: 'nan' },
      })
      expect(screen.getAllByRole('menuitem').map((el) => el.textContent)).toEqual(['Banana'])
    })

    it('matches items ignoring accents and diacritics', () => {
      render(() => <FilterMenu items={['Café', 'Crème', 'Tea']} />)
      fireEvent.input(screen.getByRole('searchbox', { name: 'Search' }), {
        target: { value: 'creme' },
      })
      expect(screen.getAllByRole('menuitem').map((el) => el.textContent)).toEqual(['Crème'])
    })

    it('restores all items when input is cleared manually', () => {
      render(() => <FilterMenu />)
      const input = screen.getByRole('searchbox', { name: 'Search' })
      fireEvent.input(input, { target: { value: 'cher' } })
      expect(screen.getAllByRole('menuitem')).toHaveLength(1)

      fireEvent.input(input, { target: { value: '' } })
      expect(screen.getAllByRole('menuitem')).toHaveLength(4)
    })

    it('shows Menu.Empty with role="status" when no items match', () => {
      render(() => <FilterMenu />)
      expect(screen.queryByTestId('empty')).toBeNull()

      fireEvent.input(screen.getByRole('searchbox', { name: 'Search' }), {
        target: { value: 'zzzz' },
      })
      const empty = screen.getByTestId('empty')
      expect(empty.getAttribute('role')).toBe('status')
      expect(empty.getAttribute('aria-live')).toBe('polite')
      expect(empty.getAttribute('aria-atomic')).toBe('true')
    })

    it('hides Menu.Empty again as soon as at least one item matches', () => {
      render(() => <FilterMenu />)
      const input = screen.getByRole('searchbox', { name: 'Search' })
      fireEvent.input(input, { target: { value: 'zzz' } })
      expect(screen.getByTestId('empty')).toBeTruthy()

      fireEvent.input(input, { target: { value: 'a' } })
      expect(screen.queryByTestId('empty')).toBeNull()
    })

    it('hides Menu.Clear when query is empty and shows it when query is non-empty', () => {
      render(() => <FilterMenu />)
      expect(screen.queryByTestId('clear')).toBeNull()

      fireEvent.input(screen.getByRole('searchbox', { name: 'Search' }), {
        target: { value: 'b' },
      })
      expect(screen.getByTestId('clear')).toBeTruthy()
    })

    it('clears query and restores all items when Menu.Clear is clicked', () => {
      render(() => <FilterMenu />)
      const input = screen.getByRole('searchbox', { name: 'Search' }) as HTMLInputElement
      fireEvent.input(input, { target: { value: 'ban' } })
      expect(screen.getAllByRole('menuitem')).toHaveLength(1)

      fireEvent.click(screen.getByTestId('clear'))
      expect(input.value).toBe('')
      expect(screen.getAllByRole('menuitem')).toHaveLength(4)
      expect(screen.queryByTestId('clear')).toBeNull()
    })

    it('calls onValueChange with reason="clear-press" when Menu.Clear is clicked', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <FilterMenu defaultValue="ban" onValueChange={onValueChange} />)

      fireEvent.click(screen.getByTestId('clear'))
      expect(onValueChange).toHaveBeenCalledWith(
        '',
        expect.objectContaining({ reason: 'clear-press' }),
      )
    })

    it('calls onValueChange with reason="input-change" when typing into Menu.Input', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <FilterMenu onValueChange={onValueChange} />)

      fireEvent.input(screen.getByRole('searchbox', { name: 'Search' }), {
        target: { value: 'ch' },
      })
      expect(onValueChange).toHaveBeenCalledWith(
        'ch',
        expect.objectContaining({ reason: 'input-change' }),
      )
    })

    it('calls onValueChange with reason="input-clear" when input is emptied via input event', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <FilterMenu defaultValue="ch" onValueChange={onValueChange} />)

      fireEvent.input(screen.getByRole('searchbox', { name: 'Search' }), {
        target: { value: '' },
      })
      expect(onValueChange).toHaveBeenCalledWith(
        '',
        expect.objectContaining({ reason: 'input-clear' }),
      )
    })

    it('respects cancel() inside onValueChange', () => {
      render(() => (
        <FilterMenu
          defaultValue=""
          onValueChange={(_, details) => {
            details.cancel()
          }}
        />
      ))

      fireEvent.input(screen.getByRole('searchbox', { name: 'Search' }), {
        target: { value: 'zzz' },
      })
      expect(screen.getAllByRole('menuitem')).toHaveLength(4)
    })

    it('respects defaultValue on initial open', () => {
      render(() => <FilterMenu defaultValue="ban" />)
      const input = screen.getByRole('searchbox', { name: 'Search' }) as HTMLInputElement
      expect(input.value).toBe('ban')
      expect(screen.getAllByRole('menuitem').map((el) => el.textContent)).toEqual(['Banana'])
    })

    it('supports controlled value prop updated externally', () => {
      const [val, setVal] = createSignal('')
      render(() => <FilterMenu value={val()} onValueChange={setVal} />)
      expect(screen.getAllByRole('menuitem')).toHaveLength(4)

      setVal('cher')
      flush()
      expect(screen.getAllByRole('menuitem').map((el) => el.textContent)).toEqual(['Cherry'])

      setVal('')
      flush()
      expect(screen.getAllByRole('menuitem')).toHaveLength(4)
    })

    it('resets uncontrolled query to empty string when menu closes and reopens', () => {
      render(() => <FilterMenu rootProps={{ defaultOpen: false }} />)
      const trigger = screen.getByRole('button', { name: 'Open' })
      fireEvent.click(trigger)
      fireEvent.input(screen.getByRole('searchbox', { name: 'Search' }), {
        target: { value: 'ban' },
      })
      expect(screen.getAllByRole('menuitem')).toHaveLength(1)

      fireEvent.keyDown(document, { key: 'Escape' })
      fireEvent.click(trigger)
      expect((screen.getByRole('searchbox', { name: 'Search' }) as HTMLInputElement).value).toBe('')
      expect(screen.getAllByRole('menuitem')).toHaveLength(4)
    })

    it('focuses Menu.Input automatically when filterable menu opens', () => {
      render(() => <FilterMenu rootProps={{ defaultOpen: false }} />)
      fireEvent.click(screen.getByRole('button', { name: 'Open' }))
      expect(document.activeElement).toBe(screen.getByRole('searchbox', { name: 'Search' }))
    })

    it('renders Menu.Popup with role="dialog" inside Menu.FilterProvider', () => {
      render(() => <FilterMenu />)
      expect(screen.getByRole('dialog')).toBeTruthy()
      expect(screen.getByRole('menu')).toBeTruthy()
    })

    it('sets aria-controls on Menu.Input pointing to Menu.List id', () => {
      render(() => <FilterMenu />)
      const input = screen.getByRole('searchbox', { name: 'Search' })
      const list = screen.getByRole('menu')
      expect(input.getAttribute('aria-controls')).toBe(list.id)
    })

    it('handles whitespace-only query without filtering out items', () => {
      render(() => <FilterMenu />)
      fireEvent.input(screen.getByRole('searchbox', { name: 'Search' }), {
        target: { value: '   ' },
      })
      expect(screen.getAllByRole('menuitem')).toHaveLength(4)
    })
  })

  describe('keyboard navigation and virtual focus', () => {
    it('navigates visible items with ArrowDown while keeping focus on Menu.Input', () => {
      render(() => <FilterMenu />)
      const input = screen.getByRole('searchbox', { name: 'Search' })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      expect(document.activeElement).toBe(input)
      expect(screen.getByRole('menuitem', { name: 'Apple' }).getAttribute('data-highlighted')).toBe(
        '',
      )
      expect(input.getAttribute('aria-activedescendant')).toBe(
        screen.getByRole('menuitem', { name: 'Apple' }).id,
      )
    })

    it('navigates visible items with ArrowUp from the end', () => {
      render(() => <FilterMenu />)
      const input = screen.getByRole('searchbox', { name: 'Search' })
      fireEvent.keyDown(input, { key: 'ArrowUp' })
      expect(
        screen.getByRole('menuitem', { name: 'Cherry' }).getAttribute('data-highlighted'),
      ).toBe('')
    })

    it('steps highlight back off the list to the input when pressing ArrowUp on first item and autoHighlight is false', () => {
      render(() => <FilterMenu autoHighlight={false} />)
      const input = screen.getByRole('searchbox', { name: 'Search' })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      expect(screen.getByRole('menuitem', { name: 'Apple' }).getAttribute('data-highlighted')).toBe(
        '',
      )
      fireEvent.keyDown(input, { key: 'ArrowUp' })
      expect(screen.getByRole('menuitem', { name: 'Apple' }).hasAttribute('data-highlighted')).toBe(
        false,
      )
      expect(input.hasAttribute('aria-activedescendant')).toBe(false)
    })

    it('steps highlight off the list when pressing ArrowDown past last item with loopFocus=true and autoHighlight=false', () => {
      render(() => <FilterMenu autoHighlight={false} items={['One', 'Two']} />)
      const input = screen.getByRole('searchbox', { name: 'Search' })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      expect(screen.getByRole('menuitem', { name: 'Two' }).getAttribute('data-highlighted')).toBe(
        '',
      )

      fireEvent.keyDown(input, { key: 'ArrowDown' })
      expect(screen.getByRole('menuitem', { name: 'Two' }).hasAttribute('data-highlighted')).toBe(
        false,
      )
    })

    it('navigates only matching items after filtering', () => {
      render(() => <FilterMenu items={['Apple', 'Banana', 'Apricot', 'Cherry']} />)
      const input = screen.getByRole('searchbox', { name: 'Search' })
      fireEvent.input(input, { target: { value: 'ap' } })

      fireEvent.keyDown(input, { key: 'ArrowDown' })
      expect(screen.getByRole('menuitem', { name: 'Apple' }).getAttribute('data-highlighted')).toBe(
        '',
      )
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      expect(
        screen.getByRole('menuitem', { name: 'Apricot' }).getAttribute('data-highlighted'),
      ).toBe('')
    })

    it('activates highlighted item when pressing Enter in Menu.Input', () => {
      const onClick = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Search" />
                  <Menu.List>
                    <Menu.Item onClick={onClick}>Alpha</Menu.Item>
                    <Menu.Item>Beta</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      const input = screen.getByRole('searchbox', { name: 'Search' })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.keyDown(input, { key: 'Enter' })
      expect(onClick).toHaveBeenCalledTimes(1)
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('does nothing on Enter in Menu.Input when no item is highlighted', () => {
      const onClick = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Search" />
                  <Menu.List>
                    <Menu.Item onClick={onClick}>Alpha</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      fireEvent.keyDown(screen.getByRole('searchbox', { name: 'Search' }), { key: 'Enter' })
      expect(onClick).not.toHaveBeenCalled()
      expect(screen.getByRole('dialog')).toBeTruthy()
    })

    it('jumps to first/last visible item on Home/End when query is empty', () => {
      render(() => <FilterMenu />)
      const input = screen.getByRole('searchbox', { name: 'Search' })
      fireEvent.keyDown(input, { key: 'End' })
      expect(
        screen.getByRole('menuitem', { name: 'Cherry' }).getAttribute('data-highlighted'),
      ).toBe('')
      fireEvent.keyDown(input, { key: 'Home' })
      expect(screen.getByRole('menuitem', { name: 'Apple' }).getAttribute('data-highlighted')).toBe(
        '',
      )
    })

    it('closes filterable menu on Escape and returns focus to trigger', () => {
      render(() => <FilterMenu rootProps={{ defaultOpen: false }} />)
      const trigger = screen.getByRole('button', { name: 'Open' })
      fireEvent.click(trigger)
      expect(screen.getByRole('dialog')).toBeTruthy()

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(document.activeElement).toBe(trigger)
    })

    it('clears data-highlighted on Menu.Input when keyboard navigation highlights an item', () => {
      render(() => <FilterMenu />)
      const input = screen.getByRole('searchbox', { name: 'Search' })
      expect(input.getAttribute('data-highlighted')).toBe('')

      fireEvent.keyDown(input, { key: 'ArrowDown' })
      expect(input.hasAttribute('data-highlighted')).toBe(false)
    })

    it('restores data-highlighted on Menu.Input when pointer clicks into input', () => {
      render(() => <FilterMenu />)
      const input = screen.getByRole('searchbox', { name: 'Search' })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      expect(input.hasAttribute('data-highlighted')).toBe(false)

      fireEvent.pointerDown(input)
      expect(input.getAttribute('data-highlighted')).toBe('')
    })

    it('clears data-highlighted on Menu.Input when input blurs', () => {
      render(() => <FilterMenu />)
      const input = screen.getByRole('searchbox', { name: 'Search' })
      expect(input.getAttribute('data-highlighted')).toBe('')
      fireEvent.blur(input)
      expect(input.hasAttribute('data-highlighted')).toBe(false)
    })

    it('skips disabled items during keyboard navigation in filterable menu', () => {
      render(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Search" />
                  <Menu.List>
                    <Menu.Item disabled>Disabled</Menu.Item>
                    <Menu.Item>Enabled</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      const input = screen.getByRole('searchbox', { name: 'Search' })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      expect(
        screen.getByRole('menuitem', { name: 'Disabled' }).getAttribute('data-highlighted'),
      ).toBe('')
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      expect(
        screen.getByRole('menuitem', { name: 'Enabled' }).getAttribute('data-highlighted'),
      ).toBe('')
    })

    it('does not trigger character typeahead in a filterable menu', () => {
      render(() => <FilterMenu />)
      const input = screen.getByRole('searchbox', { name: 'Search' })
      fireEvent.keyDown(input, { key: 'c' })
      expect(
        screen.getByRole('menuitem', { name: 'Cherry' }).hasAttribute('data-highlighted'),
      ).toBe(false)
    })

    it('respects loopFocus=false in a filterable menu', () => {
      render(() => <FilterMenu rootProps={{ loopFocus: false }} items={['One', 'Two']} />)
      const input = screen.getByRole('searchbox', { name: 'Search' })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      expect(screen.getByRole('menuitem', { name: 'Two' }).getAttribute('data-highlighted')).toBe(
        '',
      )
    })
  })

  describe('prop: autoHighlight', () => {
    it('does not auto-highlight while typing when autoHighlight=false', () => {
      render(() => <FilterMenu autoHighlight={false} />)
      fireEvent.input(screen.getByRole('searchbox', { name: 'Search' }), {
        target: { value: 'ap' },
      })
      expect(screen.getByRole('menuitem', { name: 'Apple' }).hasAttribute('data-highlighted')).toBe(
        false,
      )
    })

    it('auto-highlights first matching item while typing when autoHighlight=true', () => {
      render(() => <FilterMenu autoHighlight />)
      fireEvent.input(screen.getByRole('searchbox', { name: 'Search' }), {
        target: { value: 'ap' },
      })
      expect(screen.getByRole('menuitem', { name: 'Apple' }).getAttribute('data-highlighted')).toBe(
        '',
      )
    })

    it('updates auto-highlight to the next matching item when query narrows', () => {
      render(() => <FilterMenu autoHighlight />)
      const input = screen.getByRole('searchbox', { name: 'Search' })
      fireEvent.input(input, { target: { value: 'ap' } })
      expect(screen.getByRole('menuitem', { name: 'Apple' }).getAttribute('data-highlighted')).toBe(
        '',
      )

      fireEvent.input(input, { target: { value: 'apr' } })
      expect(
        screen.getByRole('menuitem', { name: 'Apricot' }).getAttribute('data-highlighted'),
      ).toBe('')
    })

    it('clears highlight when query yields zero matches with autoHighlight=true', () => {
      render(() => <FilterMenu autoHighlight />)
      const input = screen.getByRole('searchbox', { name: 'Search' })
      fireEvent.input(input, { target: { value: 'ap' } })
      expect(input.getAttribute('aria-activedescendant')).toBeTruthy()

      fireEvent.input(input, { target: { value: 'zzz' } })
      expect(input.hasAttribute('aria-activedescendant')).toBe(false)
    })

    it('auto-highlights first item on open even with empty query when autoHighlight="always"', () => {
      render(() => <FilterMenu autoHighlight="always" />)
      expect(screen.getByRole('menuitem', { name: 'Apple' }).getAttribute('data-highlighted')).toBe(
        '',
      )
    })

    it('re-highlights first item after clearing query when autoHighlight="always"', () => {
      render(() => <FilterMenu autoHighlight="always" />)
      const input = screen.getByRole('searchbox', { name: 'Search' })
      fireEvent.input(input, { target: { value: 'cher' } })
      expect(
        screen.getByRole('menuitem', { name: 'Cherry' }).getAttribute('data-highlighted'),
      ).toBe('')

      fireEvent.click(screen.getByTestId('clear'))
      expect(screen.getByRole('menuitem', { name: 'Apple' }).getAttribute('data-highlighted')).toBe(
        '',
      )
    })

    it('skips disabled matching items when autoHighlight=true', () => {
      render(() => (
        <Menu.FilterProvider autoHighlight>
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Search" />
                  <Menu.List>
                    <Menu.Item disabled>Apple</Menu.Item>
                    <Menu.Item>Apricot</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      fireEvent.input(screen.getByRole('searchbox', { name: 'Search' }), {
        target: { value: 'ap' },
      })
      expect(
        screen.getByRole('menuitem', { name: 'Apricot' }).getAttribute('data-highlighted'),
      ).toBe('')
    })

    it('allows pressing Enter immediately after typing when autoHighlight=true', () => {
      const onSelect = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Menu.FilterProvider autoHighlight>
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Search" />
                  <Menu.List>
                    <Menu.Item>Apple</Menu.Item>
                    <Menu.Item onClick={onSelect}>Cherry</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      const input = screen.getByRole('searchbox', { name: 'Search' })
      fireEvent.input(input, { target: { value: 'cher' } })
      fireEvent.keyDown(input, { key: 'Enter' })
      expect(onSelect).toHaveBeenCalledTimes(1)
    })

    it('keeps highlight looping across visible items when autoHighlight="always"', () => {
      render(() => <FilterMenu autoHighlight="always" items={['A', 'B']} />)
      const input = screen.getByRole('searchbox', { name: 'Search' })
      expect(screen.getByRole('menuitem', { name: 'A' }).getAttribute('data-highlighted')).toBe('')

      fireEvent.keyDown(input, { key: 'ArrowUp' })
      expect(screen.getByRole('menuitem', { name: 'B' }).getAttribute('data-highlighted')).toBe('')
    })
  })

  describe('prop: filter', () => {
    it('supports a custom startsWith filter function', () => {
      const startsWith = (text: string, q: string) => text.toLowerCase().startsWith(q.toLowerCase())
      render(() => <FilterMenu filter={startsWith} items={['Apple', 'Pineapple']} />)

      fireEvent.input(screen.getByRole('searchbox', { name: 'Search' }), {
        target: { value: 'app' },
      })
      expect(screen.getAllByRole('menuitem').map((el) => el.textContent)).toEqual(['Apple'])
    })

    it('disables built-in filtering when filter={null}', () => {
      render(() => <FilterMenu filter={null} items={['Apple', 'Banana']} />)
      fireEvent.input(screen.getByRole('searchbox', { name: 'Search' }), {
        target: { value: 'nomatch' },
      })
      expect(screen.getAllByRole('menuitem')).toHaveLength(2)
      expect(screen.queryByTestId('empty')).toBeNull()
    })

    it('supports external reactive filtering paired with filter={null}', () => {
      const [query, setQuery] = createSignal('')
      const all = ['Alpha', 'Beta', 'Gamma']
      const filtered = () => all.filter((x) => x.toLowerCase().includes(query().toLowerCase()))

      render(() => (
        <Menu.FilterProvider filter={null} value={query()} onValueChange={setQuery}>
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Search" />
                  <Menu.List>
                    <For each={filtered()}>{(item) => <Menu.Item>{item}</Menu.Item>}</For>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      fireEvent.input(screen.getByRole('searchbox', { name: 'Search' }), {
        target: { value: 'gam' },
      })
      expect(screen.getAllByRole('menuitem').map((el) => el.textContent)).toEqual(['Gamma'])
    })

    it('passes the trimmed or raw query string to custom filter predicate', () => {
      const spy = vi.fn<(...args: Array<any>) => any>((text: string, q: string) =>
        text.toLowerCase().includes(q.trim().toLowerCase()),
      )
      render(() => <FilterMenu filter={spy} items={['Apple']} />)
      fireEvent.input(screen.getByRole('searchbox', { name: 'Search' }), {
        target: { value: 'app' },
      })
      expect(spy).toHaveBeenCalledWith('Apple', 'app')
    })

    it('supports exact-match custom filter function', () => {
      render(() => (
        <FilterMenu
          filter={(text, q) => (q === '' ? true : text === q)}
          items={['foo', 'foobar']}
        />
      ))
      fireEvent.input(screen.getByRole('searchbox', { name: 'Search' }), {
        target: { value: 'foo' },
      })
      expect(screen.getAllByRole('menuitem').map((el) => el.textContent)).toEqual(['foo'])
    })

    it('supports custom filter that matches all items when query is empty', () => {
      render(() => (
        <FilterMenu
          filter={(text, q) => text.toLowerCase().endsWith(q.toLowerCase())}
          items={['Apple', 'Maple', 'Banana']}
        />
      ))
      expect(screen.getAllByRole('menuitem')).toHaveLength(3)
      fireEvent.input(screen.getByRole('searchbox', { name: 'Search' }), {
        target: { value: 'ple' },
      })
      expect(screen.getAllByRole('menuitem').map((el) => el.textContent)).toEqual([
        'Apple',
        'Maple',
      ])
    })

    it('shows Menu.Empty when custom filter returns false for every item', () => {
      render(() => <FilterMenu filter={() => false} items={['Apple', 'Banana']} />)
      fireEvent.input(screen.getByRole('searchbox', { name: 'Search' }), {
        target: { value: 'a' },
      })
      expect(screen.getByTestId('empty')).toBeTruthy()
    })
  })

  describe('prop: keepMounted', () => {
    it('keeps Menu.Input and Menu.List mounted in DOM when closed with portal keepMounted', () => {
      render(() => <FilterMenu keepMounted rootProps={{ defaultOpen: false }} />)
      expect(screen.getByRole('searchbox', { name: 'Search', hidden: true })).toBeTruthy()
    })

    it('resets query on close when keepMounted is true', () => {
      render(() => <FilterMenu keepMounted rootProps={{ defaultOpen: false }} />)
      const trigger = screen.getByRole('button', { name: 'Open' })
      fireEvent.click(trigger)

      const input = screen.getByRole('searchbox', { name: 'Search' }) as HTMLInputElement
      fireEvent.input(input, { target: { value: 'ban' } })
      expect(input.value).toBe('ban')

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(input.value).toBe('')
    })

    it('re-focuses kept-mounted Menu.Input on reopen', () => {
      render(() => <FilterMenu keepMounted rootProps={{ defaultOpen: false }} />)
      const trigger = screen.getByRole('button', { name: 'Open' })
      fireEvent.click(trigger)
      const input = screen.getByRole('searchbox', { name: 'Search' })
      expect(document.activeElement).toBe(input)

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(document.activeElement).toBe(trigger)

      fireEvent.click(trigger)
      expect(document.activeElement).toBe(input)
    })

    it('ignores input events fired on kept-mounted Menu.Input while menu is closed', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <FilterMenu keepMounted rootProps={{ defaultOpen: false }} onValueChange={onValueChange} />
      ))

      const input = screen.getByRole('searchbox', { name: 'Search', hidden: true })
      fireEvent.input(input, { target: { value: 'closed-input' } })
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('preserves Menu.CheckboxItem checked state across close/reopen with keepMounted in filterable menu', () => {
      render(() => (
        <Menu.FilterProvider>
          <Menu.Root modal={false}>
            <Menu.Trigger>Open</Menu.Trigger>
            <Menu.Portal keepMounted>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Search" />
                  <Menu.List>
                    <Menu.CheckboxItem>Keep me</Menu.CheckboxItem>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      const trigger = screen.getByRole('button', { name: 'Open' })
      fireEvent.click(trigger)
      const cb = screen.getByRole('menuitemcheckbox', { name: 'Keep me' })
      fireEvent.click(cb)
      expect(cb.getAttribute('aria-checked')).toBe('true')

      fireEvent.click(trigger)
      fireEvent.click(trigger)
      expect(cb.getAttribute('aria-checked')).toBe('true')
    })

    it('preserves Menu.Input DOM node identity across open/close cycles with keepMounted', () => {
      render(() => <FilterMenu keepMounted rootProps={{ defaultOpen: false }} />)
      const trigger = screen.getByRole('button', { name: 'Open' })
      const initialInput = screen.getByRole('searchbox', { name: 'Search', hidden: true })
      fireEvent.click(trigger)
      const openInput = screen.getByRole('searchbox', { name: 'Search' })
      expect(openInput).toBe(initialInput)
    })
  })

  describe('prop: onItemHighlighted', () => {
    it('fires onItemHighlighted on ArrowDown in Menu.Input with keyboard reason', () => {
      const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()
      render(() => <FilterMenu rootProps={{ onItemHighlighted }} />)

      fireEvent.keyDown(screen.getByRole('searchbox', { name: 'Search' }), { key: 'ArrowDown' })
      expect(onItemHighlighted).toHaveBeenCalledWith(
        screen.getByRole('menuitem', { name: 'Apple' }),
        expect.objectContaining({ reason: 'keyboard', label: 'Apple' }),
      )
    })

    it('fires onItemHighlighted on pointer hover with pointer reason', () => {
      const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()
      render(() => <FilterMenu rootProps={{ onItemHighlighted }} />)

      const banana = screen.getByRole('menuitem', { name: 'Banana' })
      fireEvent.pointerMove(banana, { pointerType: 'mouse' })
      expect(onItemHighlighted).toHaveBeenCalledWith(
        banana,
        expect.objectContaining({ reason: 'pointer', label: 'Banana' }),
      )
    })

    it('fires onItemHighlighted when autoHighlight highlights first match', () => {
      const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()
      render(() => <FilterMenu autoHighlight rootProps={{ onItemHighlighted }} />)

      fireEvent.input(screen.getByRole('searchbox', { name: 'Search' }), {
        target: { value: 'cher' },
      })
      expect(onItemHighlighted).toHaveBeenCalledWith(
        screen.getByRole('menuitem', { name: 'Cherry' }),
        expect.objectContaining({ label: 'Cherry' }),
      )
    })

    it('fires onItemHighlighted with undefined when stepping off list to input', () => {
      const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()
      render(() => <FilterMenu rootProps={{ onItemHighlighted }} />)

      const input = screen.getByRole('searchbox', { name: 'Search' })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.keyDown(input, { key: 'ArrowUp' })
      expect(onItemHighlighted).toHaveBeenLastCalledWith(
        undefined,
        expect.objectContaining({ reason: 'keyboard' }),
      )
    })

    it('fires onItemHighlighted with undefined when filter hides currently highlighted item', () => {
      const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()
      render(() => <FilterMenu rootProps={{ onItemHighlighted }} />)

      const input = screen.getByRole('searchbox', { name: 'Search' })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.input(input, { target: { value: 'cher' } })
      expect(onItemHighlighted).toHaveBeenLastCalledWith(undefined, expect.anything())
    })

    it('fires onItemHighlighted with undefined when filterable menu closes', () => {
      const onItemHighlighted = vi.fn<(...args: Array<any>) => any>()
      render(() => <FilterMenu autoHighlight="always" rootProps={{ onItemHighlighted }} />)

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(onItemHighlighted).toHaveBeenLastCalledWith(undefined, expect.anything())
    })
  })

  describe('filter parts and edge cases', () => {
    it('supports custom render prop on Menu.Input', () => {
      render(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input
                    aria-label="Search"
                    render={(p) => <input {...p} data-custom-input="yes" />}
                  />
                  <Menu.List>
                    <Menu.Item>One</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      expect(
        screen.getByRole('searchbox', { name: 'Search' }).getAttribute('data-custom-input'),
      ).toBe('yes')
    })

    it('supports function class and style callbacks on Menu.Input', () => {
      render(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input
                    aria-label="Search"
                    class={(s) => (s.highlighted ? 'inp-hl' : 'inp-plain')}
                    style={(s) => ({ opacity: s.highlighted ? '1' : '0.5' })}
                  />
                  <Menu.List>
                    <Menu.Item>One</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      const input = screen.getByRole('searchbox', { name: 'Search' })
      expect(input.className).toBe('inp-hl')
      expect(input.style.opacity).toBe('1')
    })

    it('disables Menu.Input when props.disabled is true', () => {
      render(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Search" disabled />
                  <Menu.List>
                    <Menu.Item>One</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      const input = screen.getByRole('searchbox', { name: 'Search' }) as HTMLInputElement
      expect(input.disabled).toBe(true)
      expect(input.hasAttribute('disabled')).toBe(true)
    })

    it('disables Menu.Clear when props.disabled is true and ignores click', () => {
      render(() => (
        <Menu.FilterProvider defaultValue="app">
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Search" />
                  <Menu.Clear disabled data-testid="clear">
                    X
                  </Menu.Clear>
                  <Menu.List>
                    <Menu.Item>Apple</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      const clear = screen.getByTestId('clear') as HTMLButtonElement
      expect(clear.disabled).toBe(true)
      expect(clear.getAttribute('data-disabled')).toBe('')
      fireEvent.click(clear)
      expect((screen.getByRole('searchbox', { name: 'Search' }) as HTMLInputElement).value).toBe(
        'app',
      )
    })

    it('supports custom render prop on Menu.Clear', () => {
      render(() => (
        <Menu.FilterProvider defaultValue="a">
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Search" />
                  <Menu.Clear
                    nativeButton={false}
                    render={(p) => <span {...p} />}
                    data-testid="clear"
                  >
                    X
                  </Menu.Clear>
                  <Menu.List>
                    <Menu.Item>Apple</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      const clear = screen.getByTestId('clear')
      expect(clear.tagName).toBe('SPAN')
      fireEvent.click(clear)
      expect((screen.getByRole('searchbox', { name: 'Search' }) as HTMLInputElement).value).toBe('')
    })

    it('supports custom render prop and class/style callbacks on Menu.Empty', () => {
      render(() => (
        <Menu.FilterProvider defaultValue="zzz">
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Search" />
                  <Menu.Empty
                    data-testid="empty"
                    render={(p) => <p {...p} />}
                    class={() => 'empty-cls'}
                    style={() => ({ padding: '8px' })}
                  >
                    Nothing
                  </Menu.Empty>
                  <Menu.List>
                    <Menu.Item>Apple</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      const empty = screen.getByTestId('empty')
      expect(empty.tagName).toBe('P')
      expect(empty.className).toBe('empty-cls')
      expect(empty.style.padding).toBe('8px')
    })

    it('supports placeholder attribute on Menu.Input', () => {
      render(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Search" placeholder="Type to filter..." />
                  <Menu.List>
                    <Menu.Item>Apple</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      expect(screen.getByPlaceholderText('Type to filter...')).toBeTruthy()
    })

    it('supports Menu.Input with readonly attribute', () => {
      render(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Search" readonly />
                  <Menu.List>
                    <Menu.Item>Apple</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      expect(screen.getByRole('searchbox', { name: 'Search' }).hasAttribute('readonly')).toBe(true)
    })

    it('supports Menu.Input with maxlength attribute', () => {
      render(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Search" maxlength={20} />
                  <Menu.List>
                    <Menu.Item>Apple</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      expect(screen.getByRole('searchbox', { name: 'Search' }).getAttribute('maxlength')).toBe('20')
    })

    it('supports filtering a list with CheckboxItems and toggling a matched CheckboxItem via Enter', () => {
      render(() => (
        <Menu.FilterProvider autoHighlight>
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Search" />
                  <Menu.List>
                    <Menu.CheckboxItem>Grid</Menu.CheckboxItem>
                    <Menu.CheckboxItem>Rulers</Menu.CheckboxItem>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      const input = screen.getByRole('searchbox', { name: 'Search' })
      fireEvent.input(input, { target: { value: 'rul' } })
      fireEvent.keyDown(input, { key: 'Enter' })
      expect(
        screen.getByRole('menuitemcheckbox', { name: 'Rulers' }).getAttribute('aria-checked'),
      ).toBe('true')
    })

    it('supports filtering a list with RadioItems and selecting a matched RadioItem via Enter', () => {
      render(() => (
        <Menu.FilterProvider autoHighlight>
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Search" />
                  <Menu.List>
                    <Menu.RadioGroup defaultValue="sm">
                      <Menu.RadioItem value="sm">Small</Menu.RadioItem>
                      <Menu.RadioItem value="lg">Large</Menu.RadioItem>
                    </Menu.RadioGroup>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      const input = screen.getByRole('searchbox', { name: 'Search' })
      fireEvent.input(input, { target: { value: 'lar' } })
      fireEvent.keyDown(input, { key: 'Enter' })
      expect(
        screen.getByRole('menuitemradio', { name: 'Large' }).getAttribute('aria-checked'),
      ).toBe('true')
    })

    it('supports filtering a list with LinkItems', () => {
      render(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Search" />
                  <Menu.List>
                    <Menu.LinkItem href="#home">Home</Menu.LinkItem>
                    <Menu.LinkItem href="#settings">Settings</Menu.LinkItem>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      fireEvent.input(screen.getByRole('searchbox', { name: 'Search' }), {
        target: { value: 'set' },
      })
      expect(screen.queryByRole('menuitem', { name: 'Home' })).toBeNull()
      expect(screen.getByRole('menuitem', { name: 'Settings' })).toBeTruthy()
    })

    it('supports Menu.Separator inside filterable Menu.List', () => {
      render(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Search" />
                  <Menu.List>
                    <Menu.Item>Cut</Menu.Item>
                    <Menu.Separator />
                    <Menu.Item>Paste</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      expect(screen.getByRole('separator')).toBeTruthy()
      fireEvent.input(screen.getByRole('searchbox', { name: 'Search' }), {
        target: { value: 'pas' },
      })
      expect(screen.getByRole('menuitem', { name: 'Paste' })).toBeTruthy()
    })

    it('supports multiple Menu.Group sections where some groups match and others hide', () => {
      render(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Search" />
                  <Menu.List>
                    <Menu.Group data-testid="g-a">
                      <Menu.GroupLabel>A</Menu.GroupLabel>
                      <Menu.Item>Apple</Menu.Item>
                    </Menu.Group>
                    <Menu.Group data-testid="g-b">
                      <Menu.GroupLabel>B</Menu.GroupLabel>
                      <Menu.Item>Banana</Menu.Item>
                    </Menu.Group>
                    <Menu.Group data-testid="g-c">
                      <Menu.GroupLabel>C</Menu.GroupLabel>
                      <Menu.Item>Apricot</Menu.Item>
                    </Menu.Group>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      fireEvent.input(screen.getByRole('searchbox', { name: 'Search' }), {
        target: { value: 'ap' },
      })
      expect(screen.getByTestId('g-a').hasAttribute('hidden')).toBe(false)
      expect(screen.getByTestId('g-b').hasAttribute('hidden')).toBe(true)
      expect(screen.getByTestId('g-c').hasAttribute('hidden')).toBe(false)
    })

    it('supports dynamic item list updates while a filter query is active', () => {
      const [items, setItems] = createSignal(['Apple', 'Banana'])
      render(() => <FilterMenu defaultValue="ap" items={items()} />)
      expect(screen.getAllByRole('menuitem').map((el) => el.textContent)).toEqual(['Apple'])

      setItems(['Apple', 'Apricot', 'Banana'])
      flush()
      expect(screen.getAllByRole('menuitem').map((el) => el.textContent)).toEqual([
        'Apple',
        'Apricot',
      ])
    })

    it('shows Menu.Empty when dynamic item list becomes empty', () => {
      const [items, setItems] = createSignal(['Apple'])
      render(() => <FilterMenu items={items()} />)
      expect(screen.queryByTestId('empty')).toBeNull()

      setItems([])
      flush()
      expect(screen.getByTestId('empty')).toBeTruthy()
    })

    it('supports detached triggers with Menu.FilterProvider and Menu.createHandle()', () => {
      const handle = Menu.createHandle<{ title: string }>()
      render(() => (
        <div>
          <Menu.Trigger handle={handle} id="ft1" payload={{ title: 'Search Actions' }}>
            Open Filter
          </Menu.Trigger>
          <Menu.FilterProvider>
            <Menu.Root handle={handle}>
              {({ payload }) => (
                <Menu.Portal>
                  <Menu.Positioner>
                    <Menu.Popup>
                      <Menu.Input aria-label={payload?.title ?? 'Search'} />
                      <Menu.List>
                        <Menu.Item>Alpha</Menu.Item>
                        <Menu.Item>Beta</Menu.Item>
                      </Menu.List>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              )}
            </Menu.Root>
          </Menu.FilterProvider>
        </div>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Open Filter' }))
      const input = screen.getByRole('searchbox', { name: 'Search Actions' })
      fireEvent.input(input, { target: { value: 'bet' } })
      expect(screen.getAllByRole('menuitem').map((el) => el.textContent)).toEqual(['Beta'])
    })

    it('handles special regex characters in query safely without throwing', () => {
      render(() => <FilterMenu items={['C++', 'C#', 'Node.js (LTS)', '[Beta]']} />)
      const input = screen.getByRole('searchbox', { name: 'Search' })

      expect(() => {
        fireEvent.input(input, { target: { value: 'c++' } })
      }).not.toThrow()
      expect(screen.getAllByRole('menuitem').map((el) => el.textContent)).toEqual(['C++'])

      expect(() => {
        fireEvent.input(input, { target: { value: '(lts)' } })
      }).not.toThrow()
      expect(screen.getAllByRole('menuitem').map((el) => el.textContent)).toEqual(['Node.js (LTS)'])

      expect(() => {
        fireEvent.input(input, { target: { value: '[beta]' } })
      }).not.toThrow()
      expect(screen.getAllByRole('menuitem').map((el) => el.textContent)).toEqual(['[Beta]'])
    })

    it('handles unicode and emoji characters in query and item labels', () => {
      render(() => <FilterMenu items={['🚀 Launch', '🔧 Settings', '📄 Docs']} />)
      fireEvent.input(screen.getByRole('searchbox', { name: 'Search' }), {
        target: { value: '🚀' },
      })
      expect(screen.getAllByRole('menuitem').map((el) => el.textContent)).toEqual(['🚀 Launch'])
    })

    it('handles numeric item labels in filtering', () => {
      render(() => <FilterMenu items={['100%', '200%', '50%']} />)
      fireEvent.input(screen.getByRole('searchbox', { name: 'Search' }), {
        target: { value: '200' },
      })
      expect(screen.getAllByRole('menuitem').map((el) => el.textContent)).toEqual(['200%'])
    })

    it('calls user onKeyDown handler on Menu.Input alongside internal navigation', () => {
      const onKeyDown = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Search" onKeyDown={onKeyDown} />
                  <Menu.List>
                    <Menu.Item>Apple</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      fireEvent.keyDown(screen.getByRole('searchbox', { name: 'Search' }), { key: 'ArrowDown' })
      expect(onKeyDown).toHaveBeenCalledTimes(1)
      expect(screen.getByRole('menuitem', { name: 'Apple' }).getAttribute('data-highlighted')).toBe(
        '',
      )
    })

    it('calls user onInput handler on Menu.Input alongside filtering', () => {
      const onInput = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Search" onInput={onInput} />
                  <Menu.List>
                    <Menu.Item>Apple</Menu.Item>
                    <Menu.Item>Banana</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      fireEvent.input(screen.getByRole('searchbox', { name: 'Search' }), {
        target: { value: 'ban' },
      })
      expect(onInput).toHaveBeenCalledTimes(1)
      expect(screen.getAllByRole('menuitem').map((el) => el.textContent)).toEqual(['Banana'])
    })

    it('closes filterable menu on outside pointerDown', () => {
      render(() => (
        <div>
          <button type="button">Outside</button>
          <FilterMenu rootProps={{ modal: false }} />
        </div>
      ))

      expect(screen.getByRole('dialog')).toBeTruthy()
      fireEvent.pointerDown(screen.getByRole('button', { name: 'Outside' }))
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('closes filterable menu on Tab key press', () => {
      render(() => <FilterMenu />)
      fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Tab' })
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('supports actionsRef.close() on a filterable menu', () => {
      let actions: Menu.Root.Actions | undefined
      render(() => (
        <FilterMenu
          rootProps={{
            actionsRef: (a) => {
              actions = a
            },
          }}
        />
      ))

      expect(screen.getByRole('dialog')).toBeTruthy()
      actions?.close()
      flush()
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('supports Menu.Input with custom id prop', () => {
      render(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input id="custom-filter-input" aria-label="Search" />
                  <Menu.List>
                    <Menu.Item>One</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      expect(screen.getByRole('searchbox', { name: 'Search' }).id).toBe('custom-filter-input')
    })

    it('forwards ref on Menu.Input to the HTMLInputElement', () => {
      let inputEl: HTMLInputElement | undefined
      render(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input
                    aria-label="Search"
                    ref={(el) => {
                      inputEl = el
                    }}
                  />
                  <Menu.List>
                    <Menu.Item>One</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      expect(inputEl).toBe(screen.getByRole('searchbox', { name: 'Search' }))
    })

    it('keeps Menu.Clear aria-hidden="true" and tabindex=-1 so keyboard users navigate list directly', () => {
      render(() => <FilterMenu defaultValue="a" />)
      const clear = screen.getByTestId('clear')
      expect(clear.getAttribute('aria-hidden')).toBe('true')
      expect(clear.getAttribute('tabindex')).toBe('-1')
    })

    it('supports clicking a filtered Menu.Item with mouse to activate and close', () => {
      const onClick = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Search" />
                  <Menu.List>
                    <Menu.Item>Apple</Menu.Item>
                    <Menu.Item onClick={onClick}>Banana</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      fireEvent.input(screen.getByRole('searchbox', { name: 'Search' }), {
        target: { value: 'ban' },
      })
      fireEvent.click(screen.getByRole('menuitem', { name: 'Banana' }))
      expect(onClick).toHaveBeenCalledTimes(1)
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('supports Menu.Item closeOnClick=false inside a filterable menu', () => {
      const onClick = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Search" />
                  <Menu.List>
                    <Menu.Item closeOnClick={false} onClick={onClick}>
                      Stay Open
                    </Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      fireEvent.click(screen.getByRole('menuitem', { name: 'Stay Open' }))
      expect(onClick).toHaveBeenCalledTimes(1)
      expect(screen.getByRole('dialog')).toBeTruthy()
    })

    it('supports highlightItemOnHover=false inside a filterable menu', () => {
      render(() => <FilterMenu rootProps={{ highlightItemOnHover: false }} />)
      const apple = screen.getByRole('menuitem', { name: 'Apple' })
      fireEvent.pointerMove(apple, { pointerType: 'mouse' })
      expect(apple.hasAttribute('data-highlighted')).toBe(false)
    })

    it('handles rapid sequential input edits cleanly', () => {
      render(() => <FilterMenu items={['Alpha', 'Alpine', 'Alps', 'Beta']} />)
      const input = screen.getByRole('searchbox', { name: 'Search' })
      for (const q of ['a', 'al', 'alp', 'alps', 'alp', 'al', '']) {
        fireEvent.input(input, { target: { value: q } })
      }
      expect(screen.getAllByRole('menuitem')).toHaveLength(4)
    })

    it('supports Menu.FilterProvider with controlled value that resets on close via onValueChange', () => {
      const [val, setVal] = createSignal('app')
      render(() => <FilterMenu value={val()} onValueChange={setVal} />)
      expect(screen.getAllByRole('menuitem')).toHaveLength(1)

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(val()).toBe('')
    })

    it('does not throw when pressing Enter on a disabled item even if highlightedIndex pointed to it', () => {
      render(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Search" />
                  <Menu.List>
                    <Menu.Item disabled>Only Disabled</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      const input = screen.getByRole('searchbox', { name: 'Search' })
      expect(() => {
        fireEvent.keyDown(input, { key: 'ArrowDown' })
        fireEvent.keyDown(input, { key: 'Enter' })
      }).not.toThrow()
    })

    it('supports filtering large lists (50+ items) quickly and accurately', () => {
      const bigList = Array.from({ length: 60 }, (_, i) => `Option ${i + 1}`)
      render(() => <FilterMenu items={bigList} />)
      expect(screen.getAllByRole('menuitem')).toHaveLength(60)

      fireEvent.input(screen.getByRole('searchbox', { name: 'Search' }), {
        target: { value: 'Option 42' },
      })
      expect(screen.getAllByRole('menuitem').map((el) => el.textContent)).toEqual(['Option 42'])
    })

    it('navigates filtered large list with ArrowDown and ArrowUp without error', () => {
      const bigList = Array.from({ length: 30 }, (_, i) => `Item ${i + 1}`)
      render(() => <FilterMenu items={bigList} />)
      const input = screen.getByRole('searchbox', { name: 'Search' })
      fireEvent.input(input, { target: { value: 'Item 2' } })

      fireEvent.keyDown(input, { key: 'ArrowDown' })
      expect(
        screen.getByRole('menuitem', { name: 'Item 2' }).getAttribute('data-highlighted'),
      ).toBe('')
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      expect(
        screen.getByRole('menuitem', { name: 'Item 20' }).getAttribute('data-highlighted'),
      ).toBe('')
    })

    it('supports Menu.Input focus event restoring inputFocusVisible state', () => {
      render(() => <FilterMenu />)
      const input = screen.getByRole('searchbox', { name: 'Search' })
      fireEvent.blur(input)
      expect(input.hasAttribute('data-highlighted')).toBe(false)
      fireEvent.focus(input)
      expect(input.getAttribute('data-highlighted')).toBe('')
    })

    it('supports Menu.Clear with custom class callback reflecting disabled state', () => {
      render(() => (
        <Menu.FilterProvider defaultValue="x">
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Search" />
                  <Menu.Clear
                    data-testid="clear"
                    disabled
                    class={(s) => (s.disabled ? 'clr-dis' : 'clr-en')}
                  >
                    X
                  </Menu.Clear>
                  <Menu.List>
                    <Menu.Item>Xray</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      expect(screen.getByTestId('clear').className).toBe('clr-dis')
    })

    it('supports Menu.FilterProvider without Menu.Clear or Menu.Empty parts', () => {
      render(() => <FilterMenu showClear={false} showEmpty={false} />)
      fireEvent.input(screen.getByRole('searchbox', { name: 'Search' }), {
        target: { value: 'zzz' },
      })
      expect(screen.queryAllByRole('menuitem')).toHaveLength(0)
    })

    it('handles Menu.Root disabled=true disabling Menu.Input and Menu.Clear inside FilterProvider', () => {
      render(() => <FilterMenu defaultValue="a" rootProps={{ disabled: true }} />)
      expect((screen.getByRole('searchbox', { name: 'Search' }) as HTMLInputElement).disabled).toBe(
        true,
      )
      expect((screen.getByTestId('clear') as HTMLButtonElement).disabled).toBe(true)
    })

    it('allows switching between pointer hover and keyboard navigation in filterable menu', () => {
      render(() => <FilterMenu />)
      const input = screen.getByRole('searchbox', { name: 'Search' })
      const banana = screen.getByRole('menuitem', { name: 'Banana' })
      fireEvent.pointerMove(banana, { pointerType: 'mouse' })
      expect(banana.getAttribute('data-highlighted')).toBe('')

      fireEvent.keyDown(input, { key: 'ArrowDown' })
      expect(
        screen.getByRole('menuitem', { name: 'Cherry' }).getAttribute('data-highlighted'),
      ).toBe('')
    })

    it('clears aria-activedescendant on Menu.Input when pointer leaves hovered item', () => {
      render(() => <FilterMenu />)
      const input = screen.getByRole('searchbox', { name: 'Search' })
      const apple = screen.getByRole('menuitem', { name: 'Apple' })
      fireEvent.pointerMove(apple, { pointerType: 'mouse' })
      expect(input.getAttribute('aria-activedescendant')).toBe(apple.id)

      fireEvent.pointerLeave(apple, { pointerType: 'mouse' })
      expect(input.hasAttribute('aria-activedescendant')).toBe(false)
    })

    it('supports horizontal orientation in a filterable menu', () => {
      render(() => <FilterMenu rootProps={{ orientation: 'horizontal' }} />)
      const list = screen.getByRole('menu')
      expect(list.getAttribute('aria-orientation')).toBe('horizontal')
    })

    it('supports Menu.Backdrop inside a filterable menu', () => {
      render(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Backdrop data-testid="bd" />
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Search" />
                  <Menu.List>
                    <Menu.Item>One</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      expect(screen.getByTestId('bd').getAttribute('data-open')).toBe('')
    })

    it('supports Menu.Arrow inside a filterable menu', () => {
      render(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Arrow data-testid="arr" />
                  <Menu.Input aria-label="Search" />
                  <Menu.List>
                    <Menu.Item>One</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      expect(screen.getByTestId('arr')).toBeTruthy()
    })

    it('supports Menu.Viewport inside a filterable menu', () => {
      render(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Viewport data-testid="vp">
                    <Menu.Input aria-label="Search" />
                    <Menu.List>
                      <Menu.Item>One</Menu.Item>
                    </Menu.List>
                  </Menu.Viewport>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      expect(screen.getByTestId('vp')).toBeTruthy()
    })

    it('preserves Menu.Input type="text" and role="searchbox"', () => {
      render(() => <FilterMenu />)
      const input = screen.getByRole('searchbox', { name: 'Search' })
      expect(input.getAttribute('type')).toBe('text')
      expect(input.getAttribute('role')).toBe('searchbox')
    })

    it('handles custom filter function returning true for everything with non-empty query', () => {
      render(() => <FilterMenu filter={() => true} items={['A', 'B', 'C']} />)
      fireEvent.input(screen.getByRole('searchbox', { name: 'Search' }), {
        target: { value: 'anything' },
      })
      expect(screen.getAllByRole('menuitem')).toHaveLength(3)
    })

    it('handles Menu.FilterProvider inside a Menu.Root opened via ArrowDown on trigger', async () => {
      render(() => <FilterMenu rootProps={{ defaultOpen: false }} />)
      const trigger = screen.getByRole('button', { name: 'Open' })
      trigger.focus()
      fireEvent.keyDown(trigger, { key: 'ArrowDown' })
      await Promise.resolve()
      flush()
      expect(screen.getByRole('dialog')).toBeTruthy()
      expect(document.activeElement).toBe(screen.getByRole('searchbox', { name: 'Search' }))
    })

    it('handles Menu.FilterProvider inside a Menu.Root opened via hover', () => {
      render(() => (
        <Menu.FilterProvider>
          <Menu.Root>
            <Menu.Trigger openOnHover delay={0}>
              Hover
            </Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Search" />
                  <Menu.List>
                    <Menu.Item>One</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      fireEvent.pointerEnter(screen.getByRole('button', { name: 'Hover' }), {
        pointerType: 'mouse',
      })
      flush()
      expect(screen.getByRole('dialog')).toBeTruthy()
    })

    it('updates Menu.Empty visibility when Menu.Clear is clicked after zero matches', () => {
      render(() => <FilterMenu />)
      fireEvent.input(screen.getByRole('searchbox', { name: 'Search' }), {
        target: { value: 'zzz' },
      })
      expect(screen.getByTestId('empty')).toBeTruthy()

      fireEvent.click(screen.getByTestId('clear'))
      expect(screen.queryByTestId('empty')).toBeNull()
      expect(screen.getAllByRole('menuitem')).toHaveLength(4)
    })

    it('supports onClick handler on Menu.Clear alongside clearing the query', () => {
      const onClick = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Menu.FilterProvider defaultValue="a">
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Search" />
                  <Menu.Clear data-testid="clear" onClick={onClick}>
                    X
                  </Menu.Clear>
                  <Menu.List>
                    <Menu.Item>Apple</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      fireEvent.click(screen.getByTestId('clear'))
      expect(onClick).toHaveBeenCalledTimes(1)
      expect((screen.getByRole('searchbox', { name: 'Search' }) as HTMLInputElement).value).toBe('')
    })

    it('supports Menu.Input with custom aria-describedby', () => {
      render(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <span id="hint">Filter hint</span>
                  <Menu.Input aria-label="Search" aria-describedby="hint" />
                  <Menu.List>
                    <Menu.Item>One</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      expect(
        screen.getByRole('searchbox', { name: 'Search' }).getAttribute('aria-describedby'),
      ).toBe('hint')
    })

    it('supports Menu.FilterProvider with locale="en-US"', () => {
      render(() => <FilterMenu locale="en-US" items={['Resume', 'Résumé']} />)
      fireEvent.input(screen.getByRole('searchbox', { name: 'Search' }), {
        target: { value: 'resume' },
      })
      expect(screen.getAllByRole('menuitem')).toHaveLength(2)
    })

    it('supports Menu.FilterProvider with locale="de-DE"', () => {
      render(() => <FilterMenu locale="de-DE" items={['Über', 'Under']} />)
      fireEvent.input(screen.getByRole('searchbox', { name: 'Search' }), {
        target: { value: 'über' },
      })
      expect(screen.getAllByRole('menuitem').map((el) => el.textContent)).toEqual(['Über'])
    })

    it('keeps highlight on visible item when query changes and that item still matches', () => {
      render(() => <FilterMenu items={['Apple', 'Apricot', 'Banana']} />)
      const input = screen.getByRole('searchbox', { name: 'Search' })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      expect(screen.getByRole('menuitem', { name: 'Apple' }).getAttribute('data-highlighted')).toBe(
        '',
      )

      fireEvent.input(input, { target: { value: 'ap' } })
      expect(screen.getByRole('menuitem', { name: 'Apple' }).getAttribute('data-highlighted')).toBe(
        '',
      )
    })

    it('supports Menu.List with custom aria-label inside a filterable menu', () => {
      render(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Search" />
                  <Menu.List aria-label="Filtered commands">
                    <Menu.Item>One</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      expect(screen.getByRole('menu', { name: 'Filtered commands' })).toBeTruthy()
    })

    it('handles filtering when items contain leading/trailing whitespace', () => {
      render(() => <FilterMenu items={['  Apple  ', '  Banana  ']} />)
      fireEvent.input(screen.getByRole('searchbox', { name: 'Search' }), {
        target: { value: 'apple' },
      })
      expect(screen.getAllByRole('menuitem')).toHaveLength(1)
    })

    it('handles Menu.Clear with custom function render prop', () => {
      render(() => (
        <Menu.FilterProvider defaultValue="a">
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Search" />
                  <Menu.Clear
                    data-testid="clear"
                    render={(p) => <button {...p} data-fn-clear="yes" />}
                  >
                    X
                  </Menu.Clear>
                  <Menu.List>
                    <Menu.Item>Apple</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      expect(screen.getByTestId('clear').getAttribute('data-fn-clear')).toBe('yes')
    })

    it('handles Menu.Empty with custom function render prop', () => {
      render(() => (
        <Menu.FilterProvider defaultValue="zzz">
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Search" />
                  <Menu.Empty
                    data-testid="empty"
                    render={(p) => <div {...p} data-fn-empty="yes" />}
                  >
                    None
                  </Menu.Empty>
                  <Menu.List>
                    <Menu.Item>Apple</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      expect(screen.getByTestId('empty').getAttribute('data-fn-empty')).toBe('yes')
    })

    it('supports Menu.Input onFocus and onBlur user handlers', () => {
      const onFocus = vi.fn<(...args: Array<any>) => any>()
      const onBlur = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Search" onFocus={onFocus} onBlur={onBlur} />
                  <Menu.List>
                    <Menu.Item>Apple</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      const input = screen.getByRole('searchbox', { name: 'Search' })
      onFocus.mockClear()
      fireEvent.blur(input)
      fireEvent.focus(input)
      expect(onBlur).toHaveBeenCalledTimes(1)
      expect(onFocus).toHaveBeenCalledTimes(1)
    })

    it('supports Menu.Input onPointerDown user handler', () => {
      const onPointerDown = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Search" onPointerDown={onPointerDown} />
                  <Menu.List>
                    <Menu.Item>Apple</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      fireEvent.pointerDown(screen.getByRole('searchbox', { name: 'Search' }))
      expect(onPointerDown).toHaveBeenCalledTimes(1)
    })

    it('handles ArrowDown when Menu.List has zero matching items without throwing', () => {
      render(() => <FilterMenu defaultValue="zzz" />)
      const input = screen.getByRole('searchbox', { name: 'Search' })
      expect(() => {
        fireEvent.keyDown(input, { key: 'ArrowDown' })
        fireEvent.keyDown(input, { key: 'ArrowUp' })
        fireEvent.keyDown(input, { key: 'Enter' })
      }).not.toThrow()
    })

    it('supports Menu.Popup finalFocus={false} with filterable menu', () => {
      render(() => (
        <div>
          <input aria-label="Editor" />
          <Menu.FilterProvider>
            <Menu.Root>
              <Menu.Trigger>Open</Menu.Trigger>
              <Menu.Portal>
                <Menu.Positioner>
                  <Menu.Popup finalFocus={false}>
                    <Menu.Input aria-label="Search" />
                    <Menu.List>
                      <Menu.Item
                        onClick={() =>
                          screen.getByRole('textbox', { name: 'Editor', hidden: true }).focus()
                        }
                      >
                        Go to editor
                      </Menu.Item>
                    </Menu.List>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
          </Menu.FilterProvider>
        </div>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Open' }))
      fireEvent.click(screen.getByRole('menuitem', { name: 'Go to editor' }))
      expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Editor' }))
    })

    it('supports multiple consecutive filter queries and item activations across reopen cycles', () => {
      const picked: Array<string> = []
      render(() => (
        <Menu.FilterProvider autoHighlight>
          <Menu.Root>
            <Menu.Trigger>Open</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Search" />
                  <Menu.List>
                    <Menu.Item onClick={() => picked.push('Apple')}>Apple</Menu.Item>
                    <Menu.Item onClick={() => picked.push('Banana')}>Banana</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      const trigger = screen.getByRole('button', { name: 'Open' })
      fireEvent.click(trigger)
      const input1 = screen.getByRole('searchbox', { name: 'Search' })
      fireEvent.input(input1, { target: { value: 'ban' } })
      fireEvent.keyDown(input1, { key: 'Enter' })

      fireEvent.click(trigger)
      const input2 = screen.getByRole('searchbox', { name: 'Search' })
      fireEvent.input(input2, { target: { value: 'app' } })
      fireEvent.keyDown(input2, { key: 'Enter' })

      expect(picked).toEqual(['Banana', 'Apple'])
    })

    it('supports filtering when items have nested child elements like spans and icons', () => {
      render(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Search" />
                  <Menu.List>
                    <Menu.Item>
                      <span>Create</span> <strong>Document</strong>
                    </Menu.Item>
                    <Menu.Item>
                      <span>Delete</span> <strong>Folder</strong>
                    </Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      fireEvent.input(screen.getByRole('searchbox', { name: 'Search' }), {
        target: { value: 'document' },
      })
      expect(screen.getAllByRole('menuitem')).toHaveLength(1)
      expect(screen.getByRole('menuitem').textContent).toContain('Document')
    })

    it('supports Menu.RadioGroup with Menu.GroupLabel inside filterable menu', () => {
      render(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Search" />
                  <Menu.List>
                    <Menu.RadioGroup defaultValue="asc">
                      <Menu.GroupLabel id="sort-lbl">Sort</Menu.GroupLabel>
                      <Menu.RadioItem value="asc">Ascending</Menu.RadioItem>
                      <Menu.RadioItem value="desc">Descending</Menu.RadioItem>
                    </Menu.RadioGroup>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))

      expect(screen.getByRole('group').getAttribute('aria-labelledby')).toBe('sort-lbl')
      fireEvent.input(screen.getByRole('searchbox', { name: 'Search' }), {
        target: { value: 'desc' },
      })
      expect(screen.getByRole('menuitemradio', { name: 'Descending' })).toBeTruthy()
      expect(screen.queryByRole('menuitemradio', { name: 'Ascending' })).toBeNull()
    })

    it('supports pressing ArrowUp on empty query with autoHighlight="always" to wrap to last item', () => {
      render(() => <FilterMenu autoHighlight="always" items={['First', 'Middle', 'Last']} />)
      const input = screen.getByRole('searchbox', { name: 'Search' })
      expect(screen.getByRole('menuitem', { name: 'First' }).getAttribute('data-highlighted')).toBe(
        '',
      )
      fireEvent.keyDown(input, { key: 'ArrowUp' })
      expect(screen.getByRole('menuitem', { name: 'Last' }).getAttribute('data-highlighted')).toBe(
        '',
      )
    })

    it('supports pressing ArrowDown on last item with autoHighlight="always" to wrap to first item', () => {
      render(() => <FilterMenu autoHighlight="always" items={['First', 'Last']} />)
      const input = screen.getByRole('searchbox', { name: 'Search' })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      expect(screen.getByRole('menuitem', { name: 'Last' }).getAttribute('data-highlighted')).toBe(
        '',
      )
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      expect(screen.getByRole('menuitem', { name: 'First' }).getAttribute('data-highlighted')).toBe(
        '',
      )
    })

    it('does not wrap at end when loopFocus=false and autoHighlight="always"', () => {
      render(() => (
        <FilterMenu
          autoHighlight="always"
          rootProps={{ loopFocus: false }}
          items={['First', 'Last']}
        />
      ))
      const input = screen.getByRole('searchbox', { name: 'Search' })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      expect(screen.getByRole('menuitem', { name: 'Last' }).getAttribute('data-highlighted')).toBe(
        '',
      )
    })

    it('preserves Menu.Input value when controlled value is not updated by onValueChange', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <FilterMenu value="fixed" onValueChange={onValueChange} />)
      const input = screen.getByRole('searchbox', { name: 'Search' }) as HTMLInputElement
      expect(input.value).toBe('fixed')

      fireEvent.input(input, { target: { value: 'changed' } })
      expect(onValueChange).toHaveBeenCalledWith('changed', expect.anything())
    })

    it('supports Menu.Clear clicking when controlled value is managed by signal', () => {
      const [val, setVal] = createSignal('app')
      render(() => <FilterMenu value={val()} onValueChange={setVal} />)
      fireEvent.click(screen.getByTestId('clear'))
      expect(val()).toBe('')
      expect(screen.getAllByRole('menuitem')).toHaveLength(4)
    })

    it('supports Menu.Input with custom style object using kebab-case keys', () => {
      render(() => (
        <Menu.FilterProvider>
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input
                    aria-label="Search"
                    style={{ 'background-color': 'rgb(240, 240, 240)' }}
                  />
                  <Menu.List>
                    <Menu.Item>Apple</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))
      const input = screen.getByRole('searchbox', { name: 'Search' })
      expect(input.style.backgroundColor).toBe('rgb(240, 240, 240)')
    })

    it('supports Menu.Empty with custom class string and children', () => {
      render(() => (
        <Menu.FilterProvider defaultValue="zzz">
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Search" />
                  <Menu.Empty class="custom-empty" data-testid="empty">
                    Nothing here
                  </Menu.Empty>
                  <Menu.List>
                    <Menu.Item>Apple</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))
      const empty = screen.getByTestId('empty')
      expect(empty.className).toContain('custom-empty')
      expect(empty.textContent).toBe('Nothing here')
    })

    it('supports Menu.Clear with custom aria-label and id props', () => {
      render(() => (
        <Menu.FilterProvider defaultValue="ap">
          <Menu.Root defaultOpen>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Search" />
                  <Menu.Clear id="clear-btn" aria-label="Reset search" data-testid="clear">
                    X
                  </Menu.Clear>
                  <Menu.List>
                    <Menu.Item>Apple</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      ))
      const clear = screen.getByTestId('clear')
      expect(clear.id).toBe('clear-btn')
      expect(clear.getAttribute('aria-label')).toBe('Reset search')
    })

    it('re-focuses Menu.Input when clicking Menu.Clear', () => {
      render(() => <FilterMenu defaultValue="ap" />)
      const input = screen.getByRole('searchbox', { name: 'Search' }) as HTMLInputElement
      const clear = screen.getByTestId('clear')
      fireEvent.click(clear)
      expect(input.value).toBe('')
      expect(document.activeElement).toBe(input)
    })

    it('keeps Menu.Input name="search" and form attribute isolated from surrounding forms', () => {
      render(() => (
        <form id="outer-form">
          <Menu.FilterProvider>
            <Menu.Root defaultOpen>
              <Menu.Portal>
                <Menu.Positioner>
                  <Menu.Popup>
                    <Menu.Input aria-label="Search" />
                    <Menu.List>
                      <Menu.Item>Apple</Menu.Item>
                    </Menu.List>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
          </Menu.FilterProvider>
        </form>
      ))
      const input = screen.getByRole('searchbox', { name: 'Search' }) as HTMLInputElement
      expect(input.getAttribute('name')).toBe('search')
      expect(input.getAttribute('form')).toBe('base-ui-filter-input-no-form')
    })

    it('handles IME compositionStart and compositionEnd without prematurely filtering mid-composition', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => <FilterMenu onValueChange={onValueChange} />)
      const input = screen.getByRole('searchbox', { name: 'Search' }) as HTMLInputElement

      fireEvent.compositionStart(input, { target: { value: '' } })
      fireEvent.input(input, { target: { value: 'ap' } })
      expect(onValueChange).not.toHaveBeenCalled()

      fireEvent.compositionEnd(input, { target: { value: 'ap' } })
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]?.[0]).toBe('ap')
    })

    it('allows ArrowLeft and ArrowRight cursor movement in Menu.Input when query is non-empty', () => {
      render(() => <FilterMenu items={['Apple', 'Apricot']} />)
      const input = screen.getByRole('searchbox', { name: 'Search' })
      fireEvent.input(input, { target: { value: 'ap' } })

      const leftEvent = new KeyboardEvent('keydown', {
        key: 'ArrowLeft',
        bubbles: true,
        cancelable: true,
      })
      input.dispatchEvent(leftEvent)
      expect(leftEvent.defaultPrevented).toBe(false)

      const rightEvent = new KeyboardEvent('keydown', {
        key: 'ArrowRight',
        bubbles: true,
        cancelable: true,
      })
      input.dispatchEvent(rightEvent)
      expect(rightEvent.defaultPrevented).toBe(false)
    })

    it('allows Home and End cursor movement in Menu.Input when query is non-empty', () => {
      render(() => <FilterMenu items={['Apple', 'Apricot']} />)
      const input = screen.getByRole('searchbox', { name: 'Search' })
      fireEvent.input(input, { target: { value: 'ap' } })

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

    it('exposes Menu.FilterProvider, Menu.Input, Menu.Clear, Menu.Empty, Menu.List on Menu namespace', () => {
      expect(Menu.FilterProvider).toBeTypeOf('function')
      expect(Menu.Input).toBeTypeOf('function')
      expect(Menu.Clear).toBeTypeOf('function')
      expect(Menu.Empty).toBeTypeOf('function')
      expect(Menu.List).toBeTypeOf('function')
    })
  })
})

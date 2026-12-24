import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush, For } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Autocomplete } from '../../autocomplete'
import { Combobox } from '../index'

describe('<Combobox.Item />', () => {
  it('selects item and closes in single mode', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <Combobox.Root items={['Apple', 'Banana']} defaultOpen onValueChange={onValueChange}>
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

    fireEvent.click(screen.getByRole('option', { name: 'Banana' }))
    flush()

    expect(onValueChange).toHaveBeenCalledWith(
      'Banana',
      expect.objectContaining({ reason: 'item-press' }),
    )
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  describe('prop: onClick', () => {
    it('calls onClick when clicked with a pointer', () => {
      const onClick = vi.fn<() => void>()
      render(() => (
        <Combobox.Root items={['Apple', 'Banana']} defaultOpen>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  <Combobox.Item value="Apple" onClick={onClick}>
                    Apple
                  </Combobox.Item>
                  <Combobox.Item value="Banana">Banana</Combobox.Item>
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Apple' }))
      flush()
      expect(onClick).toHaveBeenCalledTimes(1)
    })

    it('calls onClick when selected with Enter key via input navigation', () => {
      const onClick = vi.fn<() => void>()
      render(() => (
        <Combobox.Root items={['Apple', 'Banana']} defaultOpen>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  <Combobox.Item value="Apple" onClick={onClick}>
                    Apple
                  </Combobox.Item>
                  <Combobox.Item value="Banana">Banana</Combobox.Item>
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

      expect(onClick).toHaveBeenCalledTimes(1)
    })

    it('does not select the item when onClick calls preventBaseUIHandler', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Combobox.Root items={['Apple', 'Banana']} defaultOpen onValueChange={onValueChange}>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  <Combobox.Item
                    value="Apple"
                    onClick={(e) => {
                      e.preventBaseUIHandler()
                    }}
                  >
                    Apple
                  </Combobox.Item>
                  <Combobox.Item value="Banana">Banana</Combobox.Item>
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Apple' }))
      flush()

      expect(onValueChange).not.toHaveBeenCalled()
      expect(screen.getByRole('listbox')).toBeTruthy()
    })
  })

  it('does not select disabled item and sets aria-disabled and data-disabled', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <Combobox.Root items={['Apple', 'Banana']} defaultOpen onValueChange={onValueChange}>
        <Combobox.Input />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                <Combobox.Item value="Apple" disabled>
                  Apple
                </Combobox.Item>
                <Combobox.Item value="Banana">Banana</Combobox.Item>
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    const apple = screen.getByRole('option', { name: 'Apple' })
    expect(apple.getAttribute('aria-disabled')).toBe('true')
    expect(apple.hasAttribute('data-disabled')).toBe(true)

    fireEvent.click(apple)
    flush()
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('inherits the disabled state from the root', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <Combobox.Root items={['Apple']} disabled inline open onValueChange={onValueChange}>
        <Combobox.List>
          <Combobox.Item value="Apple">Apple</Combobox.Item>
        </Combobox.List>
      </Combobox.Root>
    ))
    flush()

    const apple = screen.getByRole('option', { name: 'Apple' })
    expect(apple.getAttribute('aria-disabled')).toBe('true')
    expect(apple.hasAttribute('data-disabled')).toBe(true)

    fireEvent.click(apple)
    flush()
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('does not select item when root is readOnly', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <Combobox.Root items={['Apple']} readOnly inline open onValueChange={onValueChange}>
        <Combobox.List>
          <Combobox.Item value="Apple">Apple</Combobox.Item>
        </Combobox.List>
      </Combobox.Root>
    ))
    flush()

    fireEvent.click(screen.getByRole('option', { name: 'Apple' }))
    flush()
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('selects highlighted item on Enter', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <Combobox.Root items={['Apple', 'Banana']} defaultOpen onValueChange={onValueChange}>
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

    const input = screen.getByRole('combobox')
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    fireEvent.keyDown(input, { key: 'Enter' })
    flush()

    expect(onValueChange).toHaveBeenCalledWith(
      'Banana',
      expect.objectContaining({ reason: 'item-press' }),
    )
  })

  it('prevents default on mousedown so pointer selection does not steal input focus', () => {
    render(() => (
      <Combobox.Root items={['Apple']} defaultOpen>
        <Combobox.Input />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                <Combobox.Item value="Apple">Apple</Combobox.Item>
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    const option = screen.getByRole('option', { name: 'Apple' })
    const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    option.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
  })

  it('multiple mode toggles selection and stays open', () => {
    render(() => (
      <Combobox.Root multiple items={['Apple', 'Banana']} defaultOpen>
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

    const apple = screen.getByRole('option', { name: 'Apple' })
    fireEvent.click(apple)
    flush()

    expect(screen.getByRole('listbox')).toBeTruthy()
    expect(apple.getAttribute('aria-selected')).toBe('true')
    expect(apple.hasAttribute('data-selected')).toBe(true)

    fireEvent.click(apple)
    flush()
    expect(apple.getAttribute('aria-selected')).toBe('false')
    expect(apple.hasAttribute('data-selected')).toBe(false)
  })

  it('reflects selected value with aria-selected when reopening', () => {
    render(() => (
      <Combobox.Root items={['Apple', 'Banana']}>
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

    const input = screen.getByRole('combobox')
    fireEvent.click(input)
    flush()
    fireEvent.click(screen.getByRole('option', { name: 'Banana' }))
    flush()

    expect(screen.queryByRole('listbox')).toBeNull()

    fireEvent.click(input)
    flush()
    expect(screen.getByRole('option', { name: 'Banana' }).getAttribute('aria-selected')).toBe(
      'true',
    )
    expect(screen.getByRole('option', { name: 'Apple' }).getAttribute('aria-selected')).toBe(
      'false',
    )
  })

  it('omits aria-selected and data-selected in no-selection (Autocomplete) mode', () => {
    render(() => (
      <Autocomplete.Root items={['Apple']} defaultValue="Apple" inline open>
        <Autocomplete.List>
          <Autocomplete.Item value="Apple">Apple</Autocomplete.Item>
        </Autocomplete.List>
      </Autocomplete.Root>
    ))
    flush()

    const option = screen.getByRole('option', { name: 'Apple' })
    expect(option.hasAttribute('aria-selected')).toBe(false)
    expect(option.hasAttribute('data-selected')).toBe(false)
  })

  it('renders role="gridcell" when placed inside Combobox.Row', () => {
    render(() => (
      <Combobox.Root items={['A', 'B']} grid inline open>
        <Combobox.List>
          <Combobox.Row>
            <Combobox.Item value="A">A</Combobox.Item>
            <Combobox.Item value="B">B</Combobox.Item>
          </Combobox.Row>
        </Combobox.List>
      </Combobox.Root>
    ))
    flush()

    expect(screen.getAllByRole('gridcell')).toHaveLength(2)
  })

  it('highlights on mouseMove when highlightItemOnHover is true', () => {
    render(() => (
      <Combobox.Root items={['Apple', 'Banana']} defaultOpen>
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

    const banana = screen.getByRole('option', { name: 'Banana' })
    expect(banana.hasAttribute('data-highlighted')).toBe(false)

    fireEvent.mouseMove(banana)
    flush()

    expect(banana.hasAttribute('data-highlighted')).toBe(true)
    expect(banana.getAttribute('tabindex')).toBe('0')
  })

  it('does not highlight on mouseMove when highlightItemOnHover is false', () => {
    render(() => (
      <Combobox.Root items={['Apple', 'Banana']} defaultOpen highlightItemOnHover={false}>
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

    const banana = screen.getByRole('option', { name: 'Banana' })
    fireEvent.mouseMove(banana)
    flush()

    expect(banana.hasAttribute('data-highlighted')).toBe(false)
  })

  it('does not highlight disabled item on mouseMove', () => {
    render(() => (
      <Combobox.Root items={['Apple', 'Banana']} defaultOpen>
        <Combobox.Input />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                <Combobox.Item value="Apple" disabled>
                  Apple
                </Combobox.Item>
                <Combobox.Item value="Banana">Banana</Combobox.Item>
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    const apple = screen.getByRole('option', { name: 'Apple' })
    fireEvent.mouseMove(apple)
    flush()
    expect(apple.hasAttribute('data-highlighted')).toBe(false)
  })

  it('selects the highlighted filtered item with keyboard after filtering', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <Combobox.Root
        items={['Apple', 'Apricot', 'Banana']}
        defaultOpen
        onValueChange={onValueChange}
      >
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

    const input = screen.getByRole('combobox')
    fireEvent.input(input, { target: { value: 'Ban' } })
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    fireEvent.keyDown(input, { key: 'Enter' })
    flush()

    expect(onValueChange).toHaveBeenCalledWith('Banana', expect.any(Object))
  })

  it('selects the clicked filtered item after filtering', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <Combobox.Root
        items={['Apple', 'Apricot', 'Banana']}
        defaultOpen
        onValueChange={onValueChange}
      >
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

    const input = screen.getByRole('combobox')
    fireEvent.input(input, { target: { value: 'Apr' } })
    flush()

    fireEvent.click(screen.getByRole('option', { name: 'Apricot' }))
    flush()

    expect(onValueChange).toHaveBeenCalledWith('Apricot', expect.any(Object))
  })

  it('defaults undefined value prop to null', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <Combobox.Root defaultOpen defaultValue="Apple" onValueChange={onValueChange}>
        <Combobox.Input />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                <Combobox.Item>None</Combobox.Item>
                <Combobox.Item value="Apple">Apple</Combobox.Item>
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    fireEvent.click(screen.getByRole('option', { name: 'None' }))
    flush()
    expect(onValueChange).toHaveBeenCalledWith(null, expect.any(Object))
  })

  it('supports custom render function, class function, and style function', () => {
    render(() => (
      <Combobox.Root items={['Apple']} defaultValue="Apple" inline open>
        <Combobox.List>
          <Combobox.Item
            value="Apple"
            class={(s) => (s.selected ? 'item-selected' : 'item-unselected')}
            style={(s) => ({ 'font-weight': s.selected ? '700' : '400' })}
            render={(props, s) => <li {...props} data-sel-state={String(s.selected)} />}
          >
            Apple
          </Combobox.Item>
        </Combobox.List>
      </Combobox.Root>
    ))
    flush()

    const item = screen.getByRole('option', { name: 'Apple' })
    expect(item.tagName).toBe('LI')
    expect(item.className).toBe('item-selected')
    expect(item.style.fontWeight).toBe('700')
    expect(item.getAttribute('data-sel-state')).toBe('true')
  })

  describe('prop: index', () => {
    it('updates highlight on hover when explicit index is provided', () => {
      render(() => (
        <Combobox.Root items={['Apple', 'Banana']} defaultOpen>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: string, index: number) => (
                    <Combobox.Item value={item} index={index}>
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

      const banana = screen.getByRole('option', { name: 'Banana' })
      fireEvent.mouseMove(banana)
      flush()
      expect(banana.hasAttribute('data-highlighted')).toBe(true)
    })

    it('orders items by explicit index for keyboard navigation', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Combobox.Root defaultOpen onValueChange={onValueChange}>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  <Combobox.Item value="Second" index={1}>
                    Second
                  </Combobox.Item>
                  <Combobox.Item value="First" index={0}>
                    First
                  </Combobox.Item>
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

      expect(onValueChange).toHaveBeenCalledWith('First', expect.any(Object))
    })

    it('updates registration when item value changes reactively', () => {
      const [itemVal, setItemVal] = createSignal('Apple')
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Combobox.Root defaultOpen onValueChange={onValueChange}>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  <Combobox.Item value={itemVal()} index={0}>
                    {itemVal()}
                  </Combobox.Item>
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ))
      flush()

      setItemVal('Mango')
      flush()

      fireEvent.click(screen.getByRole('option', { name: 'Mango' }))
      flush()
      expect(onValueChange).toHaveBeenCalledWith('Mango', expect.any(Object))
    })
  })
})

describe('audit D10 & D12: nativeButton and onPointerMove', () => {
  it('defaults nativeButton items to type="button" and prevents unintended form submit', () => {
    const onSubmit = vi.fn<(e: SubmitEvent) => void>((e) => e.preventDefault())
    const { getByText } = render(() => (
      <form onSubmit={onSubmit}>
        <Combobox.Root items={['apple', 'banana']} inline>
          <Combobox.Input />
          <Combobox.List>
            <Combobox.Item value="apple" nativeButton render={(p) => <button {...p} />}>
              apple
            </Combobox.Item>
            <Combobox.Item value="banana">banana</Combobox.Item>
          </Combobox.List>
        </Combobox.Root>
      </form>
    ))
    flush()

    const nativeItem = getByText('apple')
    const divItem = getByText('banana')
    expect(nativeItem.tagName).toBe('BUTTON')
    expect(nativeItem.getAttribute('type')).toBe('button')
    expect(nativeItem.getAttribute('role')).toBe('option')
    expect(divItem.getAttribute('type')).toBeNull()

    fireEvent.click(nativeItem)
    flush()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('forwards native onPointerMove handler without dropping it', () => {
    const onPointerMove = vi.fn<() => void>()
    render(() => (
      <Combobox.Root items={['apple']} defaultOpen>
        <Combobox.Input />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                <Combobox.Item value="apple" onPointerMove={onPointerMove}>
                  apple
                </Combobox.Item>
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    fireEvent.pointerMove(screen.getByText('apple'))
    expect(onPointerMove).toHaveBeenCalledTimes(1)
  })
})

describe('anchor items (F08 link parity)', () => {
  it('does not select or close when clicking or pressing Enter on an anchor with a normal href', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <Combobox.Root items={['Docs', 'Blog']} defaultOpen onValueChange={onValueChange}>
        <Combobox.Input />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                <Combobox.Item
                  value="Docs"
                  render={(props) => (
                    <a
                      {...props}
                      href="https://example.com/docs"
                      onClick={(e) => {
                        e.preventDefault()
                        if (typeof props.onClick === 'function') {
                          props.onClick(e)
                        }
                      }}
                    />
                  )}
                >
                  Docs
                </Combobox.Item>
                <Combobox.Item value="Blog">Blog</Combobox.Item>
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    fireEvent.click(screen.getByRole('option', { name: 'Docs' }))
    flush()
    expect(onValueChange).not.toHaveBeenCalled()
    expect(screen.getByRole('listbox')).toBeTruthy()

    const input = screen.getByRole('combobox')
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    fireEvent.keyDown(input, { key: 'Enter' })
    flush()
    expect(onValueChange).not.toHaveBeenCalled()
    expect(screen.getByRole('listbox')).toBeTruthy()
  })

  it('closes without selecting when clicking or pressing Enter on an anchor with a hash href', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <Combobox.Root items={['Section', 'Other']} defaultOpen onValueChange={onValueChange}>
        <Combobox.Input />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                <Combobox.Item
                  value="Section"
                  render={(props) => (
                    <a
                      {...props}
                      href="#section"
                      onClick={(e) => {
                        e.preventDefault()
                        if (typeof props.onClick === 'function') {
                          props.onClick(e)
                        }
                      }}
                    />
                  )}
                >
                  Section
                </Combobox.Item>
                <Combobox.Item value="Other">Other</Combobox.Item>
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    fireEvent.click(screen.getByRole('option', { name: 'Section' }))
    flush()
    expect(onValueChange).not.toHaveBeenCalled()
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('selects and closes when an anchor item has no href attribute', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <Combobox.Root items={['Plain']} defaultOpen onValueChange={onValueChange}>
        <Combobox.Input />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                <Combobox.Item value="Plain" render={(props) => <a {...props} />}>
                  Plain
                </Combobox.Item>
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    fireEvent.click(screen.getByRole('option', { name: 'Plain' }))
    flush()
    expect(onValueChange).toHaveBeenCalledWith('Plain', expect.anything())
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('handles hash and normal href anchors in Autocomplete.Item', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <Autocomplete.Root items={['External', 'Hash']} defaultOpen onValueChange={onValueChange}>
        <Autocomplete.Input />
        <Autocomplete.Portal>
          <Autocomplete.Positioner>
            <Autocomplete.Popup>
              <Autocomplete.List>
                <Autocomplete.Item
                  value="External"
                  render={(props) => (
                    <a
                      {...props}
                      href="https://example.com"
                      onClick={(e) => {
                        e.preventDefault()
                        if (typeof props.onClick === 'function') {
                          props.onClick(e)
                        }
                      }}
                    />
                  )}
                >
                  External
                </Autocomplete.Item>
                <Autocomplete.Item
                  value="Hash"
                  render={(props) => (
                    <a
                      {...props}
                      href="#jump"
                      onClick={(e) => {
                        e.preventDefault()
                        if (typeof props.onClick === 'function') {
                          props.onClick(e)
                        }
                      }}
                    />
                  )}
                >
                  Hash
                </Autocomplete.Item>
              </Autocomplete.List>
            </Autocomplete.Popup>
          </Autocomplete.Positioner>
        </Autocomplete.Portal>
      </Autocomplete.Root>
    ))
    flush()

    fireEvent.click(screen.getByRole('option', { name: 'External' }))
    flush()
    expect(onValueChange).not.toHaveBeenCalled()
    expect(screen.getByRole('listbox')).toBeTruthy()

    fireEvent.click(screen.getByRole('option', { name: 'Hash' }))
    flush()
    expect(onValueChange).not.toHaveBeenCalled()
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('f08: preserves original keydown event for onValueChange, onInputValueChange, and onOpenChange on Enter in Combobox and Autocomplete', () => {
    const comboEvents: Array<{ cb: string; type: string }> = []
    const { unmount } = render(() => (
      <Combobox.Root
        items={['Apple', 'Banana']}
        defaultOpen
        onValueChange={(_v, details) => comboEvents.push({ cb: 'value', type: details.event.type })}
        onInputValueChange={(_v, details) =>
          comboEvents.push({ cb: 'input', type: details.event.type })
        }
        onOpenChange={(open, details) => {
          if (!open) {
            comboEvents.push({ cb: 'open', type: details.event.type })
          }
        }}
      >
        <Combobox.Input aria-label="Fruit" />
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

    const comboInput = screen.getByRole('combobox', { name: 'Fruit' })
    comboInput.focus()
    fireEvent.keyDown(comboInput, { key: 'ArrowDown' })
    flush()
    fireEvent.keyDown(comboInput, { key: 'Enter' })
    flush()

    expect(comboEvents).toEqual([
      { cb: 'value', type: 'keydown' },
      { cb: 'input', type: 'keydown' },
      { cb: 'open', type: 'keydown' },
    ])
    unmount()

    const acEvents: Array<{ cb: string; type: string }> = []
    render(() => (
      <Autocomplete.Root
        items={['Apple', 'Banana']}
        defaultOpen
        onValueChange={(_v, details) => acEvents.push({ cb: 'value', type: details.event.type })}
        onOpenChange={(open, details) => {
          if (!open) {
            acEvents.push({ cb: 'open', type: details.event.type })
          }
        }}
      >
        <Autocomplete.Input aria-label="Search" />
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

    const acInput = screen.getByRole('combobox', { name: 'Search' })
    acInput.focus()
    fireEvent.keyDown(acInput, { key: 'ArrowDown' })
    flush()
    fireEvent.keyDown(acInput, { key: 'Enter' })
    flush()

    expect(acEvents).toEqual([
      { cb: 'value', type: 'keydown' },
      { cb: 'open', type: 'keydown' },
    ])
  })
})

describe('<Combobox.Item /> virtualized registration', () => {
  it('does not register a virtualized item missing from the filtered values', () => {
    render(() => (
      <Combobox.Root virtualized items={['one']} defaultOpen>
        <Combobox.Input data-testid="input" />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                <Combobox.Item>missing value</Combobox.Item>
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    const input = screen.getByTestId('input')
    const item = screen.getByRole('option', { name: 'missing value' })
    fireEvent.mouseMove(item)
    flush()
    expect(input.hasAttribute('aria-activedescendant')).toBe(false)
    expect(item.hasAttribute('data-highlighted')).toBe(false)
    expect(item.hasAttribute('id')).toBe(false)
  })

  it('registers a rendered virtualized window at its filtered indexes', () => {
    function Windowed() {
      const items = Combobox.useFilteredItems<string>()
      return (
        <>
          <For each={items.slice(2, 4)}>
            {(item) => <Combobox.Item value={item()}>{item()}</Combobox.Item>}
          </For>
        </>
      )
    }
    render(() => (
      <Combobox.Root virtualized items={['one', 'two', 'three', 'four', 'five']} defaultOpen>
        <Combobox.Input data-testid="input" />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.List>
                <Windowed />
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    const input = screen.getByTestId('input')
    input.focus()
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    flush()
    const [three, four] = screen.getAllByRole('option')
    expect(input.getAttribute('aria-activedescendant')).toBe(three!.id)
    expect(three!.hasAttribute('data-highlighted')).toBe(true)
    expect(four!.hasAttribute('data-highlighted')).toBe(false)
  })
})

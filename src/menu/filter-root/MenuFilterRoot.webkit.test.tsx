import { fireEvent, render, screen } from '@solidjs/testing-library'
import { describe, expect, it, vi } from 'vitest'

import { Menu } from '../index'

describe('<Menu.FilterProvider /> webkit / IME & input attributes', () => {
  it('sets WebKit-safe search attributes on Menu.Input (autocomplete, autocorrect, autocapitalize, inputmode, form)', () => {
    render(() => (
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
    ))

    const input = screen.getByRole('searchbox', { name: 'Search' })
    expect(input.getAttribute('autocomplete')).toBe('off')
    expect(input.getAttribute('autocorrect')).toBe('off')
    expect(input.getAttribute('autocapitalize')).toBe('none')
    expect(input.getAttribute('inputmode')).toBe('search')
    expect(input.getAttribute('form')).toBe('base-ui-filter-input-no-form')
  })

  it('defers query commit during IME composition until compositionEnd', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <Menu.FilterProvider onValueChange={onValueChange}>
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Search" />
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

    const input = screen.getByRole('searchbox', { name: 'Search' }) as HTMLInputElement
    fireEvent.compositionStart(input, { target: { value: '' } })
    fireEvent.input(input, { target: { value: 'ap' } })
    expect(onValueChange).not.toHaveBeenCalled()
    expect(screen.getByRole('menuitem', { name: 'Banana' })).toBeTruthy()

    input.value = 'app'
    fireEvent.compositionEnd(input, { target: { value: 'app' } })
    expect(onValueChange).toHaveBeenCalledWith(
      'app',
      expect.objectContaining({ reason: 'input-change' }),
    )
    expect(screen.queryByRole('menuitem', { name: 'Banana' })).toBeNull()
  })

  it('ignores stray compositionEnd when compositionStart did not occur', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <Menu.FilterProvider onValueChange={onValueChange}>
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
    ))

    const input = screen.getByRole('searchbox', { name: 'Search' })
    fireEvent.compositionEnd(input, { target: { value: 'a' } })
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('keeps DOM focus on Menu.Input while navigating items with ArrowDown/ArrowUp', () => {
    render(() => (
      <Menu.FilterProvider>
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Search" />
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

    const input = screen.getByRole('searchbox', { name: 'Search' })
    const apple = screen.getByRole('menuitem', { name: 'Apple' })
    const banana = screen.getByRole('menuitem', { name: 'Banana' })
    expect(document.activeElement).toBe(input)

    fireEvent.keyDown(input, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(input)
    expect(input.getAttribute('aria-activedescendant')).toBe(apple.id)

    fireEvent.keyDown(input, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(input)
    expect(input.getAttribute('aria-activedescendant')).toBe(banana.id)

    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(document.activeElement).toBe(input)
    expect(input.getAttribute('aria-activedescendant')).toBe(apple.id)
  })

  it('keeps DOM focus on Menu.Input while hovering items with mouse', () => {
    render(() => (
      <Menu.FilterProvider>
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Search" />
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

    const input = screen.getByRole('searchbox', { name: 'Search' })
    const banana = screen.getByRole('menuitem', { name: 'Banana' })
    fireEvent.pointerMove(banana, { pointerType: 'mouse' })
    expect(document.activeElement).toBe(input)
    expect(banana.getAttribute('data-highlighted')).toBe('')
  })

  it('prevents mousedown default on Menu.Clear so input retains focus', () => {
    render(() => (
      <Menu.FilterProvider defaultValue="app">
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Search" />
                <Menu.Clear data-testid="clear">X</Menu.Clear>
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
    const ev = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    clear.dispatchEvent(ev)
    expect(ev.defaultPrevented).toBe(true)
  })

  it('restores focus to Menu.Input after clicking Menu.Clear', () => {
    render(() => (
      <Menu.FilterProvider defaultValue="app">
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Search" />
                <Menu.Clear data-testid="clear">X</Menu.Clear>
                <Menu.List>
                  <Menu.Item>Apple</Menu.Item>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ))

    const input = screen.getByRole('searchbox', { name: 'Search' }) as HTMLInputElement
    fireEvent.click(screen.getByTestId('clear'))
    expect(input.value).toBe('')
    expect(document.activeElement).toBe(input)
  })

  it('allows ArrowLeft/ArrowRight caret movement in Menu.Input when query is non-empty', () => {
    render(() => (
      <Menu.FilterProvider defaultValue="app">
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
    ))

    const input = screen.getByRole('searchbox', { name: 'Search' })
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

  it('allows Home/End caret movement in Menu.Input when query is non-empty', () => {
    render(() => (
      <Menu.FilterProvider defaultValue="app">
        <Menu.Root defaultOpen>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Search" />
                <Menu.List>
                  <Menu.Item>Apple</Menu.Item>
                  <Menu.Item>Apricot</Menu.Item>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ))

    const input = screen.getByRole('searchbox', { name: 'Search' })
    const homeEvent = new KeyboardEvent('keydown', { key: 'Home', bubbles: true, cancelable: true })
    input.dispatchEvent(homeEvent)
    expect(homeEvent.defaultPrevented).toBe(false)

    const endEvent = new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true })
    input.dispatchEvent(endEvent)
    expect(endEvent.defaultPrevented).toBe(false)
  })

  it('prevents Enter default and detaches Menu.Input from an enclosing form via form attribute (jsdom event/attribute check)', () => {
    const onSubmit = vi.fn<(...args: Array<any>) => any>((e: Event) => e.preventDefault())
    const onItemClick = vi.fn<(...args: Array<any>) => any>()
    const portalHost = document.createElement('div')

    // Note: jsdom does not synthesize native WebKit Enter-to-submit; this verifies
    // actual DOM containment inside <form>, the detached `form` attribute, and prevented Enter keydown.
    render(() => (
      <form
        data-testid="enclosing-form"
        onSubmit={onSubmit}
        ref={(el) => {
          el.append(portalHost)
        }}
      >
        <Menu.FilterProvider autoHighlight="always">
          <Menu.Root defaultOpen>
            <Menu.Portal container={portalHost}>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Input aria-label="Search" />
                  <Menu.List>
                    <Menu.Item onClick={onItemClick}>Apple</Menu.Item>
                  </Menu.List>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menu.FilterProvider>
      </form>
    ))

    const form = screen.getByTestId('enclosing-form')
    const input = screen.getByRole('searchbox', { name: 'Search' }) as HTMLInputElement
    expect(form.contains(input)).toBe(true)
    expect(input.getAttribute('form')).toBe('base-ui-filter-input-no-form')
    expect(input.form).toBeNull()

    const enterEvent = new KeyboardEvent('keydown', {
      key: 'Enter',
      bubbles: true,
      cancelable: true,
    })
    input.dispatchEvent(enterEvent)
    expect(enterEvent.defaultPrevented).toBe(true)
    expect(onItemClick).toHaveBeenCalledTimes(1)
    expect(onSubmit).not.toHaveBeenCalled()
  })
})

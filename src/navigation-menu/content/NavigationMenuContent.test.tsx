import { fireEvent, render, screen } from '@solidjs/testing-library'
import { flush } from 'solid-js'
import { describe, expect, it } from 'vitest'

import { DirectionProvider } from '../../direction-provider'
import { NavigationMenu } from '../index'

describe('<NavigationMenu.Content />', () => {
  it('keeps the content mounted (hidden) when keepMounted is true', () => {
    render(() => (
      <NavigationMenu.Root>
        <NavigationMenu.List>
          <NavigationMenu.Item>
            <NavigationMenu.Trigger>Item 1</NavigationMenu.Trigger>
            <NavigationMenu.Content keepMounted data-testid="content-1">
              <NavigationMenu.Link href="#link-1">Link 1</NavigationMenu.Link>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
        </NavigationMenu.List>
        <NavigationMenu.Portal>
          <NavigationMenu.Positioner>
            <NavigationMenu.Popup>
              <NavigationMenu.Viewport />
            </NavigationMenu.Popup>
          </NavigationMenu.Positioner>
        </NavigationMenu.Portal>
      </NavigationMenu.Root>
    ))

    const contents = screen.queryAllByTestId('content-1')
    expect(contents.length).toBe(1)
    expect(contents[0]?.hasAttribute('hidden')).toBe(true)
    expect(contents[0]?.hasAttribute('data-closed')).toBe(true)
  })

  it('does not keep the content mounted when keepMounted is false', () => {
    render(() => (
      <NavigationMenu.Root>
        <NavigationMenu.List>
          <NavigationMenu.Item>
            <NavigationMenu.Trigger>Item 1</NavigationMenu.Trigger>
            <NavigationMenu.Content data-testid="content-1">
              <NavigationMenu.Link href="#link-1">Link 1</NavigationMenu.Link>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
        </NavigationMenu.List>
        <NavigationMenu.Portal>
          <NavigationMenu.Positioner>
            <NavigationMenu.Popup>
              <NavigationMenu.Viewport />
            </NavigationMenu.Popup>
          </NavigationMenu.Positioner>
        </NavigationMenu.Portal>
      </NavigationMenu.Root>
    ))

    expect(screen.queryAllByTestId('content-1').length).toBe(0)
  })

  it('moves content into the popup and keeps it there when switching triggers', () => {
    render(() => (
      <NavigationMenu.Root>
        <NavigationMenu.List data-testid="list">
          <NavigationMenu.Item value="item-1">
            <NavigationMenu.Trigger>Item 1</NavigationMenu.Trigger>
            <NavigationMenu.Content keepMounted data-testid="content-1">
              <NavigationMenu.Link href="#link-1">Link 1</NavigationMenu.Link>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
          <NavigationMenu.Item value="item-2">
            <NavigationMenu.Trigger>Item 2</NavigationMenu.Trigger>
            <NavigationMenu.Content keepMounted data-testid="content-2">
              <NavigationMenu.Link href="#link-2">Link 2</NavigationMenu.Link>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
        </NavigationMenu.List>
        <NavigationMenu.Portal>
          <NavigationMenu.Positioner>
            <NavigationMenu.Popup>
              <NavigationMenu.Viewport data-testid="viewport" />
            </NavigationMenu.Popup>
          </NavigationMenu.Positioner>
        </NavigationMenu.Portal>
      </NavigationMenu.Root>
    ))

    const list = screen.getByTestId('list')

    fireEvent.click(screen.getByRole('button', { name: 'Item 1' }))
    const viewport = screen.getByTestId('viewport')
    const content1 = screen.getByTestId('content-1')
    expect(viewport.contains(content1)).toBe(true)
    expect(list.contains(content1)).toBe(false)

    fireEvent.click(screen.getByRole('button', { name: 'Item 2' }))
    const content1After = screen.getByTestId('content-1')
    const content2 = screen.getByTestId('content-2')
    expect(viewport.contains(content1After)).toBe(true)
    expect(viewport.contains(content2)).toBe(true)
  })

  it('keeps content mounted inside the popup when closed if the portal is kept mounted', () => {
    render(() => (
      <NavigationMenu.Root>
        <NavigationMenu.List>
          <NavigationMenu.Item value="item-1">
            <NavigationMenu.Trigger>Item 1</NavigationMenu.Trigger>
            <NavigationMenu.Content keepMounted data-testid="content-1">
              <NavigationMenu.Link href="#link-1">Link 1</NavigationMenu.Link>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
        </NavigationMenu.List>
        <NavigationMenu.Portal keepMounted>
          <NavigationMenu.Positioner>
            <NavigationMenu.Popup>
              <NavigationMenu.Viewport data-testid="viewport" />
            </NavigationMenu.Popup>
          </NavigationMenu.Positioner>
        </NavigationMenu.Portal>
      </NavigationMenu.Root>
    ))

    fireEvent.click(screen.getByRole('button', { name: 'Item 1' }))
    const viewport = screen.getByTestId('viewport')
    expect(viewport.contains(screen.getByTestId('content-1'))).toBe(true)

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.getByTestId('content-1').hasAttribute('hidden')).toBe(true)
    expect(viewport.contains(screen.getByTestId('content-1'))).toBe(true)
  })

  it('sets data-open when active and removes hidden attribute', () => {
    render(() => (
      <NavigationMenu.Root>
        <NavigationMenu.List>
          <NavigationMenu.Item value="item-1">
            <NavigationMenu.Trigger>Item 1</NavigationMenu.Trigger>
            <NavigationMenu.Content data-testid="content-1">
              <NavigationMenu.Link href="#link-1">Link 1</NavigationMenu.Link>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
        </NavigationMenu.List>
        <NavigationMenu.Portal>
          <NavigationMenu.Positioner>
            <NavigationMenu.Popup>
              <NavigationMenu.Viewport />
            </NavigationMenu.Popup>
          </NavigationMenu.Positioner>
        </NavigationMenu.Portal>
      </NavigationMenu.Root>
    ))

    fireEvent.click(screen.getByRole('button', { name: 'Item 1' }))
    flush()
    const content = screen.getByTestId('content-1')
    expect(content.tagName).toBe('DIV')
    expect(content.hasAttribute('data-open')).toBe(true)
    expect(content.hasAttribute('data-closed')).toBe(false)
    expect(content.hasAttribute('hidden')).toBe(false)
  })

  it('supports class and style callbacks receiving NavigationMenuContentState', () => {
    render(() => (
      <NavigationMenu.Root defaultValue="item-1">
        <NavigationMenu.List>
          <NavigationMenu.Item value="item-1">
            <NavigationMenu.Trigger>Item 1</NavigationMenu.Trigger>
            <NavigationMenu.Content
              data-testid="content-1"
              class={(state) => (state.open ? 'content-open' : 'content-closed')}
              style={(state) => ({ 'z-index': state.open ? '10' : '0' })}
            >
              Body
            </NavigationMenu.Content>
          </NavigationMenu.Item>
        </NavigationMenu.List>
        <NavigationMenu.Portal>
          <NavigationMenu.Positioner>
            <NavigationMenu.Popup>
              <NavigationMenu.Viewport />
            </NavigationMenu.Popup>
          </NavigationMenu.Positioner>
        </NavigationMenu.Portal>
      </NavigationMenu.Root>
    ))

    const content = screen.getByTestId('content-1')
    expect(content.classList.contains('content-open')).toBe(true)
    expect(content.style.zIndex).toBe('10')
  })

  it('supports custom render prop and forwards ref', () => {
    let contentEl: HTMLDivElement | undefined
    render(() => (
      <NavigationMenu.Root defaultValue="item-1">
        <NavigationMenu.List>
          <NavigationMenu.Item value="item-1">
            <NavigationMenu.Trigger>Item 1</NavigationMenu.Trigger>
            <NavigationMenu.Content
              render={(p) => <section {...p} />}
              data-testid="content-1"
              ref={(el) => {
                contentEl = el
              }}
            >
              Section content
            </NavigationMenu.Content>
          </NavigationMenu.Item>
        </NavigationMenu.List>
        <NavigationMenu.Portal>
          <NavigationMenu.Positioner>
            <NavigationMenu.Popup>
              <NavigationMenu.Viewport />
            </NavigationMenu.Popup>
          </NavigationMenu.Positioner>
        </NavigationMenu.Portal>
      </NavigationMenu.Root>
    ))

    const content = screen.getByTestId('content-1')
    expect(content.tagName).toBe('SECTION')
    expect(contentEl).toBe(content)
  })

  it('navigates between links inside content with arrow keys', () => {
    render(() => (
      <NavigationMenu.Root defaultValue="item-1">
        <NavigationMenu.List>
          <NavigationMenu.Item value="item-1">
            <NavigationMenu.Trigger>Item 1</NavigationMenu.Trigger>
            <NavigationMenu.Content data-testid="content-1">
              <NavigationMenu.Link href="#1">Link 1</NavigationMenu.Link>
              <NavigationMenu.Link href="#2">Link 2</NavigationMenu.Link>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
        </NavigationMenu.List>
        <NavigationMenu.Portal>
          <NavigationMenu.Positioner>
            <NavigationMenu.Popup>
              <NavigationMenu.Viewport />
            </NavigationMenu.Popup>
          </NavigationMenu.Positioner>
        </NavigationMenu.Portal>
      </NavigationMenu.Root>
    ))

    const link1 = screen.getByRole('link', { name: 'Link 1' })
    const link2 = screen.getByRole('link', { name: 'Link 2' })
    link1.focus()
    fireEvent.keyDown(link1, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(link2)

    fireEvent.keyDown(link2, { key: 'ArrowUp' })
    expect(document.activeElement).toBe(link1)
  })

  describe('text input caret preservation (F11)', () => {
    it('does not steal focus on arrow keys when caret can move or text is selected, and moves at boundaries', () => {
      render(() => (
        <NavigationMenu.Root defaultValue="item-1">
          <NavigationMenu.List>
            <NavigationMenu.Item value="item-1">
              <NavigationMenu.Trigger>Item 1</NavigationMenu.Trigger>
              <NavigationMenu.Content>
                <NavigationMenu.Link href="#before">Before Link</NavigationMenu.Link>
                <input type="text" defaultValue="abc" aria-label="Search" />
                <NavigationMenu.Link href="#after">After Link</NavigationMenu.Link>
              </NavigationMenu.Content>
            </NavigationMenu.Item>
          </NavigationMenu.List>
          <NavigationMenu.Portal>
            <NavigationMenu.Positioner>
              <NavigationMenu.Popup>
                <NavigationMenu.Viewport />
              </NavigationMenu.Popup>
            </NavigationMenu.Positioner>
          </NavigationMenu.Portal>
        </NavigationMenu.Root>
      ))
      flush()

      const input = screen.getByRole('textbox', { name: 'Search' }) as HTMLInputElement
      const beforeLink = screen.getByRole('link', { name: 'Before Link' })
      const afterLink = screen.getByRole('link', { name: 'After Link' })

      // Caret in middle: neither ArrowLeft nor ArrowRight steals focus
      input.focus()
      input.setSelectionRange(1, 1)
      fireEvent.keyDown(input, { key: 'ArrowRight' })
      expect(document.activeElement).toBe(input)
      fireEvent.keyDown(input, { key: 'ArrowLeft' })
      expect(document.activeElement).toBe(input)

      // Active text selection: arrow keys do not steal focus
      input.setSelectionRange(0, 3)
      fireEvent.keyDown(input, { key: 'ArrowRight' })
      expect(document.activeElement).toBe(input)
      fireEvent.keyDown(input, { key: 'ArrowLeft' })
      expect(document.activeElement).toBe(input)

      // Caret at end: ArrowRight leaves input to composite link, ArrowLeft stays in input
      input.setSelectionRange(3, 3)
      fireEvent.keyDown(input, { key: 'ArrowLeft' })
      expect(document.activeElement).toBe(input)
      fireEvent.keyDown(input, { key: 'ArrowRight' })
      expect(document.activeElement).toBe(beforeLink)

      // Caret at start: ArrowLeft leaves input to previous composite link, ArrowRight stays in input
      afterLink.focus()
      input.focus()
      input.setSelectionRange(0, 0)
      fireEvent.keyDown(input, { key: 'ArrowRight' })
      expect(document.activeElement).toBe(input)
      fireEvent.keyDown(input, { key: 'ArrowLeft' })
      expect(document.activeElement).toBe(beforeLink)
    })

    it('preserves caret movement in textarea and respects RTL direction boundaries', () => {
      render(() => (
        <DirectionProvider direction="rtl">
          <NavigationMenu.Root defaultValue="item-1">
            <NavigationMenu.List>
              <NavigationMenu.Item value="item-1">
                <NavigationMenu.Trigger>Item 1</NavigationMenu.Trigger>
                <NavigationMenu.Content>
                  <NavigationMenu.Link href="#first">First Link</NavigationMenu.Link>
                  <textarea defaultValue="hello" aria-label="Notes" />
                </NavigationMenu.Content>
              </NavigationMenu.Item>
            </NavigationMenu.List>
            <NavigationMenu.Portal>
              <NavigationMenu.Positioner>
                <NavigationMenu.Popup>
                  <NavigationMenu.Viewport />
                </NavigationMenu.Popup>
              </NavigationMenu.Positioner>
            </NavigationMenu.Portal>
          </NavigationMenu.Root>
        </DirectionProvider>
      ))
      flush()

      const textarea = screen.getByRole('textbox', { name: 'Notes' }) as HTMLTextAreaElement
      const firstLink = screen.getByRole('link', { name: 'First Link' })

      // In RTL, ArrowLeft is forward and ArrowRight is backward
      textarea.focus()
      textarea.setSelectionRange(0, 0)
      fireEvent.keyDown(textarea, { key: 'ArrowLeft' })
      expect(document.activeElement).toBe(textarea)
      fireEvent.keyDown(textarea, { key: 'ArrowDown' })
      expect(document.activeElement).toBe(textarea)

      // At end of text in RTL, ArrowLeft (forward) can leave to composite link
      textarea.setSelectionRange(5, 5)
      fireEvent.keyDown(textarea, { key: 'ArrowRight' })
      expect(document.activeElement).toBe(textarea)
      fireEvent.keyDown(textarea, { key: 'ArrowLeft' })
      expect(document.activeElement).toBe(firstLink)
    })
  })
})

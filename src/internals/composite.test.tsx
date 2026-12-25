import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createEffect, createRoot, createSignal, flush } from 'solid-js'
import { describe, expect, it } from 'vitest'

import {
  createCompositeNavigation,
  createDomCollection,
  resolveCompositeNavigationKey,
} from './composite'

describe('composite navigation', () => {
  it('mirrors horizontal arrow keys in RTL direction', () => {
    expect(
      resolveCompositeNavigationKey('ArrowRight', { orientation: 'horizontal', direction: 'ltr' }),
    ).toEqual({ type: 'delta', delta: 1 })
    expect(
      resolveCompositeNavigationKey('ArrowRight', { orientation: 'horizontal', direction: 'rtl' }),
    ).toEqual({ type: 'delta', delta: -1 })
    expect(
      resolveCompositeNavigationKey('ArrowLeft', { orientation: 'horizontal', direction: 'rtl' }),
    ).toEqual({ type: 'delta', delta: 1 })
    expect(
      resolveCompositeNavigationKey('ArrowDown', { orientation: 'horizontal', direction: 'ltr' }),
    ).toBeNull()
    expect(resolveCompositeNavigationKey('ArrowDown', { orientation: 'both', cols: 3 })).toEqual({
      type: 'delta',
      delta: 3,
    })
  })

  it('registers items in DOM order and navigates with roving tabindex skipping disabled items', () => {
    function TestToolbar() {
      const nav = createCompositeNavigation({
        orientation: () => 'horizontal',
        loop: () => true,
      })

      function Item(props: { label: string; disabled?: boolean }) {
        const [el, setEl] = createSignal<HTMLElement>()
        const item = {
          element: el,
          disabled: () => Boolean(props.disabled),
        }

        createEffect(
          () => el(),
          (node) => {
            if (!node) {
              return
            }
            return nav.registerItem(item)
          },
        )

        return (
          <button
            ref={setEl}
            type="button"
            disabled={props.disabled}
            tabindex={nav.getItemTabIndex(item)}
          >
            {props.label}
          </button>
        )
      }

      return (
        <div role="toolbar" onKeyDown={(e) => nav.handleKeyDown(e)}>
          <Item label="One" />
          <Item label="Two" disabled />
          <Item label="Three" />
        </div>
      )
    }

    render(() => <TestToolbar />)
    flush()

    const one = screen.getByRole('button', { name: 'One' })
    const two = screen.getByRole('button', { name: 'Two' })
    const three = screen.getByRole('button', { name: 'Three' })

    expect(one.getAttribute('tabindex')).toBe('0')
    expect(two.getAttribute('tabindex')).toBe('-1')
    expect(three.getAttribute('tabindex')).toBe('-1')

    one.focus()
    fireEvent.keyDown(one, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(three)
    expect(three.getAttribute('tabindex')).toBe('0')
    expect(one.getAttribute('tabindex')).toBe('-1')

    fireEvent.keyDown(three, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(one)

    fireEvent.keyDown(one, { key: 'End' })
    expect(document.activeElement).toBe(three)

    fireEvent.keyDown(three, { key: 'Home' })
    expect(document.activeElement).toBe(one)
  })

  it('prefers the actual focused item in roving-focus mode when activeIndex is stale-but-valid', () => {
    function TestToolbar() {
      const nav = createCompositeNavigation({
        orientation: () => 'horizontal',
        loop: () => true,
      })

      function Item(props: { label: string }) {
        const [el, setEl] = createSignal<HTMLElement>()
        const item = { element: el }

        createEffect(
          () => el(),
          (node) => {
            if (!node) {
              return
            }
            return nav.registerItem(item)
          },
        )

        return (
          <button ref={setEl} type="button" tabindex={nav.getItemTabIndex(item)}>
            {props.label}
          </button>
        )
      }

      return (
        <div role="toolbar" onKeyDown={(e) => nav.handleKeyDown(e)}>
          <Item label="One" />
          <Item label="Two" />
          <Item label="Three" />
          <Item label="Four" />
        </div>
      )
    }

    render(() => <TestToolbar />)
    flush()

    const three = screen.getByRole('button', { name: 'Three' })
    const four = screen.getByRole('button', { name: 'Four' })

    // activeIndex is still 0 (valid), but focus moves directly to item 2 without updating activeIndex.
    three.focus()
    fireEvent.keyDown(three, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(four)
  })

  it('retains logical activeIndex in activedescendant mode (manageFocus: false)', () => {
    let activeIdx: () => number = () => -1

    function TestListbox() {
      const nav = createCompositeNavigation({
        orientation: () => 'vertical',
        loop: () => true,
        manageFocus: () => false,
      })
      activeIdx = nav.activeIndex

      function Option(props: { label: string }) {
        const [el, setEl] = createSignal<HTMLElement>()
        const item = { element: el }
        createEffect(
          () => el(),
          (node) => {
            if (!node) {
              return
            }
            return nav.registerItem(item)
          },
        )
        return (
          <div ref={setEl} role="option">
            {props.label}
          </div>
        )
      }

      return (
        <div onKeyDown={(e) => nav.handleKeyDown(e)}>
          <input aria-label="Search" />
          <div role="listbox">
            <Option label="Alpha" />
            <Option label="Beta" />
            <Option label="Gamma" />
          </div>
        </div>
      )
    }

    render(() => <TestListbox />)
    flush()

    const input = screen.getByLabelText('Search')
    input.focus()
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    flush()
    expect(activeIdx()).toBe(0)
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    flush()
    expect(activeIdx()).toBe(1)
    expect(document.activeElement).toBe(input)

    // Even if an event originates from a different option element, activedescendant mode
    // continues from the logical activeIndex (1 -> 2), not the DOM event target (0).
    const firstOption = screen.getByRole('option', { name: 'Alpha' })
    fireEvent.keyDown(firstOption, { key: 'ArrowDown' })
    flush()
    expect(activeIdx()).toBe(2)
    expect(document.activeElement).toBe(input)
  })

  it('maintains DOM order, deduplicates registrations, and re-sorts on sortItems()', () => {
    const container = document.createElement('div')
    const elA = document.createElement('button')
    const elB = document.createElement('button')
    const elC = document.createElement('button')
    container.append(elA, elB, elC)
    document.body.append(container)

    const itemA = { element: () => elA }
    const itemB = { element: () => elB }
    const itemC = { element: () => elC }
    const observed: Array<number> = []

    let col!: ReturnType<typeof createDomCollection<typeof itemA>>
    let dispose!: () => void
    createRoot((d) => {
      dispose = d
      col = createDomCollection<typeof itemA>({
        onItemsChange(next) {
          observed.push(next.length)
        },
      })
    })

    const unsubC = col.registerItem(itemC)
    const unsubA = col.registerItem(itemA)
    const unsubADup = col.registerItem(itemA)
    const unsubB = col.registerItem(itemB)
    flush()

    expect(col.items()).toEqual([itemA, itemB, itemC])
    expect(observed).toEqual([1, 2, 3])

    // Move elC before elA in the DOM and trigger sortItems()
    container.insertBefore(elC, elA)
    col.sortItems()
    flush()
    expect(col.items()).toEqual([itemC, itemA, itemB])

    unsubADup()
    unsubA()
    unsubB()
    unsubC()
    flush()
    expect(col.items()).toEqual([])

    dispose()
    container.remove()
  })
})

describe('ShadowRoot and same-origin iframe parity (F10)', () => {
  it('navigates composite items inside a ShadowRoot', () => {
    const host = document.createElement('div')
    document.body.append(host)
    const shadow = host.attachShadow({ mode: 'open' })
    const mount = document.createElement('div')
    shadow.append(mount)

    function ShadowToolbar() {
      const nav = createCompositeNavigation({
        orientation: () => 'horizontal',
        loop: () => true,
      })

      function Item(props: { label: string }) {
        const [el, setEl] = createSignal<HTMLElement>()
        const item = { element: el }

        createEffect(
          () => el(),
          (node) => {
            if (!node) {
              return
            }
            return nav.registerItem(item)
          },
        )

        return (
          <button ref={setEl} type="button" tabindex={nav.getItemTabIndex(item)}>
            {props.label}
          </button>
        )
      }

      return (
        <div role="toolbar" onKeyDown={(e) => nav.handleKeyDown(e)}>
          <Item label="One" />
          <Item label="Two" />
        </div>
      )
    }

    const { unmount } = render(() => <ShadowToolbar />, { container: mount })
    flush()

    const buttons = shadow.querySelectorAll('button')
    expect(buttons).toHaveLength(2)
    buttons[0]!.focus()
    expect(shadow.activeElement).toBe(buttons[0])

    fireEvent.keyDown(buttons[0]!, { key: 'ArrowRight' })
    flush()
    expect(shadow.activeElement).toBe(buttons[1])

    unmount()
    host.remove()
  })

  it('navigates composite items inside a same-origin iframe using its ownerDocument', () => {
    const iframe = document.createElement('iframe')
    document.body.append(iframe)
    const iframeDoc = iframe.contentDocument!
    const toolbar = iframeDoc.createElement('div')
    const btn1 = iframeDoc.createElement('button')
    btn1.textContent = 'First'
    const btn2 = iframeDoc.createElement('button')
    btn2.textContent = 'Second'
    toolbar.append(btn1)
    toolbar.append(btn2)
    iframeDoc.body.append(toolbar)

    let navRef: ReturnType<typeof createCompositeNavigation> | undefined
    const { unmount } = render(() => {
      navRef = createCompositeNavigation({
        orientation: () => 'horizontal',
        loop: () => true,
      })
      return <div />
    })
    flush()

    const unregister1 = navRef!.registerItem({ element: () => btn1 })
    const unregister2 = navRef!.registerItem({ element: () => btn2 })
    flush()

    btn1.focus()
    expect(iframeDoc.activeElement).toBe(btn1)

    const onKeyDown = (e: Event) => {
      navRef!.handleKeyDown(e as unknown as KeyboardEvent)
    }
    toolbar.addEventListener('keydown', onKeyDown)
    const keyEvt = new (iframe.contentWindow as unknown as typeof globalThis).KeyboardEvent(
      'keydown',
      {
        key: 'ArrowRight',
        bubbles: true,
        cancelable: true,
      },
    )
    btn1.dispatchEvent(keyEvt)
    flush()

    expect(iframeDoc.activeElement).toBe(btn2)
    toolbar.removeEventListener('keydown', onKeyDown)

    unregister1()
    unregister2()
    unmount()
    iframe.remove()
  })
})

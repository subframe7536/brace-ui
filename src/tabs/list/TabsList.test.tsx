import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush, Show } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { DirectionProvider } from '../../direction-provider'
import { Tabs, TabsListDataAttributes } from '../index'

describe('<Tabs.List />', () => {
  it('scrolls a static list to the selected tab without including the list offset', () => {
    const scrollTo = vi.fn<(options: ScrollToOptions) => void>()
    render(() => (
      <Tabs.Root defaultValue="b">
        <Tabs.List
          ref={(el) => {
            Object.defineProperties(el, {
              scrollTo: { value: scrollTo },
              offsetLeft: { value: 300 },
              clientWidth: { value: 100 },
              scrollWidth: { value: 240 },
            })
          }}
        >
          <Tabs.Tab value="a">A</Tabs.Tab>
          <Tabs.Tab
            value="b"
            ref={(el) => {
              Object.defineProperties(el, {
                offsetLeft: { value: 440 },
                offsetWidth: { value: 60 },
              })
            }}
          >
            B
          </Tabs.Tab>
        </Tabs.List>
      </Tabs.Root>
    ))
    expect(scrollTo).toHaveBeenCalledWith({ left: 100, top: 0, behavior: 'auto' })
  })
  it('throws when rendered outside <Tabs.Root>', () => {
    expect(() => render(() => <Tabs.List />)).toThrow(/TabsRoot/)
  })

  it('renders role="tablist" with aria-orientation only when vertical', () => {
    render(() => (
      <div>
        <Tabs.Root orientation="horizontal">
          <Tabs.List aria-label="Horizontal">
            <Tabs.Tab value="a">A</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
        <Tabs.Root orientation="vertical">
          <Tabs.List aria-label="Vertical">
            <Tabs.Tab value="a">A</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      </div>
    ))

    const horizontal = screen.getByRole('tablist', { name: 'Horizontal' })
    const vertical = screen.getByRole('tablist', { name: 'Vertical' })

    expect(horizontal.hasAttribute('aria-orientation')).toBe(false)
    expect(horizontal.getAttribute(TabsListDataAttributes.orientation)).toBe('horizontal')
    expect(vertical.getAttribute('aria-orientation')).toBe('vertical')
    expect(vertical.getAttribute(TabsListDataAttributes.orientation)).toBe('vertical')
  })

  it('navigates horizontally with ArrowLeft/ArrowRight/Home/End and visits disabled tabs', () => {
    render(() => (
      <Tabs.Root defaultValue="a">
        <Tabs.List>
          <Tabs.Tab value="a">A</Tabs.Tab>
          <Tabs.Tab value="b" disabled>
            B
          </Tabs.Tab>
          <Tabs.Tab value="c">C</Tabs.Tab>
        </Tabs.List>
      </Tabs.Root>
    ))

    const [tabA, tabB, tabC] = screen.getAllByRole('tab')
    tabA!.focus()
    flush()

    fireEvent.keyDown(tabA!, { key: 'ArrowRight' })
    flush()
    expect(document.activeElement).toBe(tabB)
    expect(tabA?.getAttribute('aria-selected')).toBe('true')
    expect(tabB?.getAttribute('aria-selected')).toBe('false')

    fireEvent.keyDown(tabB!, { key: 'ArrowRight' })
    flush()
    expect(document.activeElement).toBe(tabC)

    fireEvent.keyDown(tabC!, { key: 'ArrowLeft' })
    flush()
    expect(document.activeElement).toBe(tabB)

    fireEvent.keyDown(tabA!, { key: 'End' })
    flush()
    expect(document.activeElement).toBe(tabC)

    fireEvent.keyDown(tabC!, { key: 'Home' })
    flush()
    expect(document.activeElement).toBe(tabA)
  })

  it('activates tabs automatically on arrow navigation when activateOnFocus is true', () => {
    render(() => (
      <Tabs.Root defaultValue="a">
        <Tabs.List activateOnFocus>
          <Tabs.Tab value="a">A</Tabs.Tab>
          <Tabs.Tab value="b">B</Tabs.Tab>
        </Tabs.List>
      </Tabs.Root>
    ))

    const [tabA, tabB] = screen.getAllByRole('tab')
    tabA!.focus()
    flush()

    fireEvent.keyDown(tabA!, { key: 'ArrowRight' })
    flush()
    expect(document.activeElement).toBe(tabB)
    expect(tabB?.getAttribute('aria-selected')).toBe('true')
    expect(tabA?.getAttribute('aria-selected')).toBe('false')
  })

  it('mirrors horizontal arrow keys in RTL via DirectionProvider', () => {
    render(() => (
      <DirectionProvider direction="rtl">
        <Tabs.Root defaultValue="a">
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
            <Tabs.Tab value="c">C</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      </DirectionProvider>
    ))

    const [tabA, tabB, tabC] = screen.getAllByRole('tab')
    tabA!.focus()
    flush()

    fireEvent.keyDown(tabA!, { key: 'ArrowLeft' })
    flush()
    expect(document.activeElement).toBe(tabB)

    fireEvent.keyDown(tabB!, { key: 'ArrowRight' })
    flush()
    expect(document.activeElement).toBe(tabA)

    fireEvent.keyDown(tabA!, { key: 'ArrowRight' })
    flush()
    expect(document.activeElement).toBe(tabC)
  })

  it('ignores horizontal arrows in vertical orientation and vertical arrows in horizontal orientation', () => {
    render(() => (
      <div>
        <Tabs.Root defaultValue="a" orientation="horizontal">
          <Tabs.List aria-label="H">
            <Tabs.Tab value="a">H-A</Tabs.Tab>
            <Tabs.Tab value="b">H-B</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
        <Tabs.Root defaultValue="a" orientation="vertical">
          <Tabs.List aria-label="V">
            <Tabs.Tab value="a">V-A</Tabs.Tab>
            <Tabs.Tab value="b">V-B</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      </div>
    ))

    const hA = screen.getByRole('tab', { name: 'H-A' })
    const vA = screen.getByRole('tab', { name: 'V-A' })

    hA.focus()
    fireEvent.keyDown(hA, { key: 'ArrowDown' })
    flush()
    expect(document.activeElement).toBe(hA)

    vA.focus()
    fireEvent.keyDown(vA, { key: 'ArrowRight' })
    flush()
    expect(document.activeElement).toBe(vA)
  })

  it('composes user onKeyDown and skips composite navigation when event.defaultPrevented is true', () => {
    const onKeyDown = vi.fn<(e: KeyboardEvent) => void>((e) => {
      e.preventDefault()
    })

    render(() => (
      <Tabs.Root defaultValue="a">
        <Tabs.List onKeyDown={onKeyDown}>
          <Tabs.Tab value="a">A</Tabs.Tab>
          <Tabs.Tab value="b">B</Tabs.Tab>
        </Tabs.List>
      </Tabs.Root>
    ))

    const [tabA] = screen.getAllByRole('tab')
    tabA!.focus()
    fireEvent.keyDown(tabA!, { key: 'ArrowRight' })
    flush()

    expect(onKeyDown).toHaveBeenCalledTimes(1)
    expect(document.activeElement).toBe(tabA)
  })

  it('supports render prop (string and function), ref forwarding, and reactive class/style functions', () => {
    const [orientation, setOrientation] = createSignal<'horizontal' | 'vertical'>('horizontal')
    let capturedRef: HTMLElement | undefined

    render(() => (
      <Tabs.Root defaultValue="a" orientation={orientation()}>
        <Tabs.List
          ref={(el) => {
            capturedRef = el
          }}
          class={(state) => `list-${state.orientation}`}
          style={(state) => ({
            'flex-direction': state.orientation === 'vertical' ? 'column' : 'row',
          })}
          render={(props, state) => (
            <nav {...props} data-testid="custom-list" data-state-orient={state.orientation} />
          )}
        >
          <Tabs.Tab value="a">A</Tabs.Tab>
        </Tabs.List>
      </Tabs.Root>
    ))

    const list = screen.getByTestId('custom-list')
    expect(list.tagName).toBe('NAV')
    expect(capturedRef).toBe(list)
    expect(list.className).toBe('list-horizontal')
    expect(list.style.flexDirection).toBe('row')
    expect(list.getAttribute('data-state-orient')).toBe('horizontal')

    setOrientation('vertical')
    flush()
    expect(list.className).toBe('list-vertical')
    expect(list.style.flexDirection).toBe('column')
    expect(list.getAttribute('data-state-orient')).toBe('vertical')
  })

  describe('prop: loopFocus', () => {
    it('loops focus between first and last tabs by default in horizontal orientation', () => {
      render(() => (
        <Tabs.Root defaultValue="a">
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
            <Tabs.Tab value="c">C</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      const [tabA, , tabC] = screen.getAllByRole('tab')
      tabC!.focus()
      flush()

      fireEvent.keyDown(tabC!, { key: 'ArrowRight' })
      flush()
      expect(document.activeElement).toBe(tabA)

      fireEvent.keyDown(tabA!, { key: 'ArrowLeft' })
      flush()
      expect(document.activeElement).toBe(tabC)
    })

    it('loops focus between first and last tabs by default in vertical orientation', () => {
      render(() => (
        <Tabs.Root defaultValue="a" orientation="vertical">
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      const [tabA, tabB] = screen.getAllByRole('tab')
      tabB!.focus()
      flush()

      fireEvent.keyDown(tabB!, { key: 'ArrowDown' })
      flush()
      expect(document.activeElement).toBe(tabA)

      fireEvent.keyDown(tabA!, { key: 'ArrowUp' })
      flush()
      expect(document.activeElement).toBe(tabB)
    })

    it('does not loop focus past first or last tab when loopFocus={false} in horizontal orientation', () => {
      render(() => (
        <Tabs.Root defaultValue="a">
          <Tabs.List loopFocus={false}>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      const [tabA, tabB] = screen.getAllByRole('tab')
      tabA!.focus()
      flush()

      fireEvent.keyDown(tabA!, { key: 'ArrowLeft' })
      flush()
      expect(document.activeElement).toBe(tabA)

      fireEvent.keyDown(tabA!, { key: 'ArrowRight' })
      flush()
      expect(document.activeElement).toBe(tabB)

      fireEvent.keyDown(tabB!, { key: 'ArrowRight' })
      flush()
      expect(document.activeElement).toBe(tabB)
    })

    it('does not loop focus past first or last tab when loopFocus={false} in vertical orientation', () => {
      render(() => (
        <Tabs.Root defaultValue="a" orientation="vertical">
          <Tabs.List loopFocus={false}>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      const [tabA, tabB] = screen.getAllByRole('tab')
      tabA!.focus()
      flush()

      fireEvent.keyDown(tabA!, { key: 'ArrowUp' })
      flush()
      expect(document.activeElement).toBe(tabA)

      fireEvent.keyDown(tabA!, { key: 'ArrowDown' })
      flush()
      expect(document.activeElement).toBe(tabB)

      fireEvent.keyDown(tabB!, { key: 'ArrowDown' })
      flush()
      expect(document.activeElement).toBe(tabB)
    })

    it('visits disabled edge tabs and stops at boundary when loopFocus={false}', () => {
      render(() => (
        <Tabs.Root defaultValue="b">
          <Tabs.List loopFocus={false}>
            <Tabs.Tab value="a" disabled>
              A
            </Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
            <Tabs.Tab value="c">C</Tabs.Tab>
            <Tabs.Tab value="d" disabled>
              D
            </Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      const [tabA, tabB, tabC, tabD] = screen.getAllByRole('tab')
      tabB!.focus()
      flush()

      fireEvent.keyDown(tabB!, { key: 'ArrowLeft' })
      flush()
      expect(document.activeElement).toBe(tabA)

      fireEvent.keyDown(tabA!, { key: 'ArrowLeft' })
      flush()
      expect(document.activeElement).toBe(tabA)

      fireEvent.keyDown(tabA!, { key: 'ArrowRight' })
      flush()
      expect(document.activeElement).toBe(tabB)

      fireEvent.keyDown(tabB!, { key: 'ArrowRight' })
      flush()
      expect(document.activeElement).toBe(tabC)

      fireEvent.keyDown(tabC!, { key: 'ArrowRight' })
      flush()
      expect(document.activeElement).toBe(tabD)

      fireEvent.keyDown(tabD!, { key: 'ArrowRight' })
      flush()
      expect(document.activeElement).toBe(tabD)
    })
  })
})

describe('audit regression B3: skip genuinely unavailable targets and removal fallback', () => {
  it('skips hidden and native-disabled tabs on ArrowRight/Home/End while focusing aria-disabled tabs', () => {
    render(() => (
      <Tabs.Root defaultValue="a">
        <Tabs.List>
          <Tabs.Tab value="a">A</Tabs.Tab>
          <Tabs.Tab value="b" hidden>
            B
          </Tabs.Tab>
          <Tabs.Tab value="c" render={(p) => <button {...p} disabled />}>
            C
          </Tabs.Tab>
          <Tabs.Tab value="d" disabled>
            D
          </Tabs.Tab>
          <Tabs.Tab value="e">E</Tabs.Tab>
        </Tabs.List>
      </Tabs.Root>
    ))

    const a = screen.getByRole('tab', { name: 'A' })
    const d = screen.getByRole('tab', { name: 'D' })
    const e = screen.getByRole('tab', { name: 'E' })

    a.focus()
    // Skips hidden B and native-disabled C, lands on aria-disabled focusable D
    fireEvent.keyDown(a, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(d)
    fireEvent.keyDown(d, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(e)
    fireEvent.keyDown(e, { key: 'Home' })
    expect(document.activeElement).toBe(a)
    fireEvent.keyDown(a, { key: 'End' })
    expect(document.activeElement).toBe(e)
  })

  it('restores valid roving tab stop when highlighted tab is removed next to a hidden tab', () => {
    const [showB, setShowB] = createSignal(true)
    render(() => (
      <Tabs.Root defaultValue="a">
        <Tabs.List>
          <Tabs.Tab value="a">A</Tabs.Tab>
          <Show when={showB()}>
            <Tabs.Tab value="b">B</Tabs.Tab>
          </Show>
          <Tabs.Tab value="c" hidden data-testid="tab-c">
            C
          </Tabs.Tab>
          <Tabs.Tab value="d">D</Tabs.Tab>
        </Tabs.List>
      </Tabs.Root>
    ))

    const a = screen.getByRole('tab', { name: 'A' })
    const b = screen.getByRole('tab', { name: 'B' })
    const c = screen.getByTestId('tab-c')
    const d = screen.getByRole('tab', { name: 'D' })

    a.focus()
    fireEvent.keyDown(a, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(b)

    setShowB(false)
    flush()
    expect([a, c, d].map((el) => el.getAttribute('tabindex'))).toEqual(['0', '-1', '-1'])
  })

  it('skips tabs under a display:none ancestor for both tabIndex=0 and arrow navigation', () => {
    render(() => (
      <Tabs.Root defaultValue="hidden">
        <Tabs.List>
          <div style={{ display: 'none' }}>
            <Tabs.Tab value="hidden" data-testid="tab-hidden">
              Hidden
            </Tabs.Tab>
          </div>
          <Tabs.Tab value="visible-1" data-testid="tab-v1">
            Visible 1
          </Tabs.Tab>
          <Tabs.Tab value="visible-2" data-testid="tab-v2">
            Visible 2
          </Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="hidden">Hidden Panel</Tabs.Panel>
        <Tabs.Panel value="visible-1">Visible 1 Panel</Tabs.Panel>
        <Tabs.Panel value="visible-2">Visible 2 Panel</Tabs.Panel>
      </Tabs.Root>
    ))
    flush()

    const hiddenTab = screen.getByTestId('tab-hidden')
    const v1 = screen.getByTestId('tab-v1')
    const v2 = screen.getByTestId('tab-v2')

    expect(hiddenTab.getAttribute('tabindex')).toBe('-1')
    expect(v1.getAttribute('tabindex')).toBe('0')
    expect(v2.getAttribute('tabindex')).toBe('-1')

    v1.focus()
    fireEvent.keyDown(v1, { key: 'ArrowRight' })
    flush()
    expect(document.activeElement).toBe(v2)

    fireEvent.keyDown(v2, { key: 'ArrowRight' })
    flush()
    expect(document.activeElement).toBe(v1)
  })

  it('moves tabIndex=0 to the next visible tab when the active tab or its ancestor becomes hidden dynamically', async () => {
    const [hideFirst, setHideFirst] = createSignal(false)

    render(() => (
      <Tabs.Root defaultValue="a">
        <Tabs.List>
          <div style={{ display: hideFirst() ? 'none' : undefined }}>
            <Tabs.Tab value="a" data-testid="dyn-tab-a">
              Tab A
            </Tabs.Tab>
          </div>
          <Tabs.Tab value="b" data-testid="dyn-tab-b">
            Tab B
          </Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="a">Panel A</Tabs.Panel>
        <Tabs.Panel value="b">Panel B</Tabs.Panel>
      </Tabs.Root>
    ))
    flush()

    const tabA = screen.getByTestId('dyn-tab-a')
    const tabB = screen.getByTestId('dyn-tab-b')
    expect(tabA.getAttribute('tabindex')).toBe('0')
    expect(tabB.getAttribute('tabindex')).toBe('-1')

    setHideFirst(true)
    flush()
    await Promise.resolve()
    flush()

    expect(tabA.getAttribute('tabindex')).toBe('-1')
    expect(tabB.getAttribute('tabindex')).toBe('0')

    setHideFirst(false)
    flush()
    await Promise.resolve()
    flush()

    expect(tabA.getAttribute('tabindex')).toBe('0')
    expect(tabB.getAttribute('tabindex')).toBe('-1')
  })

  it('skips disabled tabs on arrow keys, Home, and End when skipDisabled is true', () => {
    render(() => (
      <Tabs.Root defaultValue="b">
        <Tabs.List skipDisabled>
          <Tabs.Tab value="a" disabled>
            A
          </Tabs.Tab>
          <Tabs.Tab value="b">B</Tabs.Tab>
          <Tabs.Tab value="c" disabled>
            C
          </Tabs.Tab>
          <Tabs.Tab value="d">D</Tabs.Tab>
          <Tabs.Tab value="e" disabled>
            E
          </Tabs.Tab>
        </Tabs.List>
      </Tabs.Root>
    ))

    const [, tabB, , tabD] = screen.getAllByRole('tab')
    tabB!.focus()
    flush()

    fireEvent.keyDown(tabB!, { key: 'ArrowRight' })
    flush()
    expect(document.activeElement).toBe(tabD)

    fireEvent.keyDown(tabD!, { key: 'ArrowLeft' })
    flush()
    expect(document.activeElement).toBe(tabB)

    fireEvent.keyDown(tabB!, { key: 'End' })
    flush()
    expect(document.activeElement).toBe(tabD)

    fireEvent.keyDown(tabD!, { key: 'Home' })
    flush()
    expect(document.activeElement).toBe(tabB)
  })
})

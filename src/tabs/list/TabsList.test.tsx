import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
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

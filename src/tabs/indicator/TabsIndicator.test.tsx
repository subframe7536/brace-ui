import { fireEvent, render, screen } from '@solidjs/testing-library'
import { Errored, Show, createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { CSPProvider } from '../../csp-provider'
import { Tabs, TabsIndicatorCssVars, TabsIndicatorDataAttributes } from '../index'
import type { TabsIndicatorState } from '../index'

interface MockBox {
  left: number
  top: number
  width: number
  height: number
  scrollWidth?: number
  scrollHeight?: number
  scrollLeft?: number
  scrollTop?: number
  clientLeft?: number
  clientTop?: number
  rectLeft?: number
  rectTop?: number
  rectWidth?: number
  rectHeight?: number
  offsetParent?: HTMLElement | null
}

function mockElementBox(el: HTMLElement, box: MockBox): void {
  Object.defineProperty(el, 'offsetLeft', { configurable: true, value: box.left })
  Object.defineProperty(el, 'offsetTop', { configurable: true, value: box.top })
  Object.defineProperty(el, 'offsetWidth', { configurable: true, value: box.width })
  Object.defineProperty(el, 'offsetHeight', { configurable: true, value: box.height })
  Object.defineProperty(el, 'scrollWidth', {
    configurable: true,
    value: box.scrollWidth ?? box.width,
  })
  Object.defineProperty(el, 'scrollHeight', {
    configurable: true,
    value: box.scrollHeight ?? box.height,
  })
  if (box.scrollLeft !== undefined) {
    Object.defineProperty(el, 'scrollLeft', { configurable: true, value: box.scrollLeft })
  }
  if (box.scrollTop !== undefined) {
    Object.defineProperty(el, 'scrollTop', { configurable: true, value: box.scrollTop })
  }
  if (box.clientLeft !== undefined) {
    Object.defineProperty(el, 'clientLeft', { configurable: true, value: box.clientLeft })
  }
  if (box.clientTop !== undefined) {
    Object.defineProperty(el, 'clientTop', { configurable: true, value: box.clientTop })
  }
  if (box.offsetParent !== undefined) {
    Object.defineProperty(el, 'offsetParent', { configurable: true, value: box.offsetParent })
  }
  const rectLeft = box.rectLeft ?? box.left
  const rectTop = box.rectTop ?? box.top
  const rectWidth = box.rectWidth ?? box.width
  const rectHeight = box.rectHeight ?? box.height
  vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
    x: rectLeft,
    y: rectTop,
    left: rectLeft,
    top: rectTop,
    right: rectLeft + rectWidth,
    bottom: rectTop + rectHeight,
    width: rectWidth,
    height: rectHeight,
    toJSON() {
      return this
    },
  })
}

function installMockResizeObserver(): { trigger: () => void } {
  let resizeCallback: ResizeObserverCallback | undefined

  /* oxlint-disable class-methods-use-this */
  class MockResizeObserver implements ResizeObserver {
    constructor(cb: ResizeObserverCallback) {
      resizeCallback = cb
    }
    observe = (): void => {}
    unobserve = (): void => {}
    disconnect = (): void => {}
  }
  /* oxlint-enable class-methods-use-this */

  globalThis.ResizeObserver = MockResizeObserver
  return {
    trigger() {
      resizeCallback?.([], {} as ResizeObserver)
      flush()
    },
  }
}

describe('<Tabs.Indicator />', () => {
  const OriginalResizeObserver = globalThis.ResizeObserver

  afterEach(() => {
    globalThis.ResizeObserver = OriginalResizeObserver
    vi.restoreAllMocks()
  })

  it('throws when rendered outside <Tabs.Root>', () => {
    expect(() => render(() => <Tabs.Indicator />)).toThrow(/TabsRoot/)
  })

  it('throws when rendered outside <Tabs.List>', () => {
    let caughtError: unknown
    render(() => (
      <Errored
        fallback={(err) => {
          caughtError = err()
          return null
        }}
      >
        <Tabs.Root>
          <Tabs.Indicator />
        </Tabs.Root>
      </Errored>
    ))
    expect(caughtError).toBeInstanceOf(Error)
    expect((caughtError as Error).message).toMatch(/TabsList/)
  })

  it('renders a span with role="presentation" and default data attributes', () => {
    render(() => (
      <Tabs.Root defaultValue="one">
        <Tabs.List>
          <Tabs.Tab value="one">One</Tabs.Tab>
          <Tabs.Indicator data-testid="indicator" />
        </Tabs.List>
      </Tabs.Root>
    ))

    const indicator = screen.getByTestId('indicator')
    expect(indicator.tagName).toBe('SPAN')
    expect(indicator.getAttribute('role')).toBe('presentation')
    expect(indicator.getAttribute(TabsIndicatorDataAttributes.orientation)).toBe('horizontal')
    expect(indicator.getAttribute(TabsIndicatorDataAttributes.activationDirection)).toBe('none')
  })

  it('forwards ref to the rendered element', () => {
    let capturedRef: HTMLSpanElement | undefined

    render(() => (
      <Tabs.Root defaultValue="one">
        <Tabs.List>
          <Tabs.Tab value="one">One</Tabs.Tab>
          <Tabs.Indicator
            data-testid="indicator"
            ref={(el) => {
              capturedRef = el
            }}
          />
        </Tabs.List>
      </Tabs.Root>
    ))

    expect(capturedRef).toBe(screen.getByTestId('indicator'))
  })

  it('is hidden when the active tab has zero dimensions', () => {
    render(() => (
      <Tabs.Root defaultValue="one">
        <Tabs.List>
          <Tabs.Tab value="one">One</Tabs.Tab>
          <Tabs.Indicator data-testid="indicator" />
        </Tabs.List>
      </Tabs.Root>
    ))

    const indicator = screen.getByTestId('indicator')
    expect(indicator.hidden).toBe(true)
  })

  it('is hidden when active tab has positive width but zero height', () => {
    const ro = installMockResizeObserver()

    render(() => (
      <Tabs.Root defaultValue="one">
        <Tabs.List data-testid="list">
          <Tabs.Tab value="one">One</Tabs.Tab>
          <Tabs.Indicator data-testid="indicator" />
        </Tabs.List>
      </Tabs.Root>
    ))

    mockElementBox(screen.getByTestId('list'), { left: 0, top: 0, width: 200, height: 40 })
    mockElementBox(screen.getByRole('tab'), { left: 0, top: 0, width: 100, height: 0 })
    ro.trigger()

    expect(screen.getByTestId('indicator').hidden).toBe(true)
  })

  it('is hidden when active tab has zero width but positive height', () => {
    const ro = installMockResizeObserver()

    render(() => (
      <Tabs.Root defaultValue="one">
        <Tabs.List data-testid="list">
          <Tabs.Tab value="one">One</Tabs.Tab>
          <Tabs.Indicator data-testid="indicator" />
        </Tabs.List>
      </Tabs.Root>
    ))

    mockElementBox(screen.getByTestId('list'), { left: 0, top: 0, width: 200, height: 40 })
    mockElementBox(screen.getByRole('tab'), { left: 0, top: 0, width: 0, height: 40 })
    ro.trigger()

    expect(screen.getByTestId('indicator').hidden).toBe(true)
  })

  it('computes all six CSS custom properties from active tab layout and becomes visible', () => {
    const ro = installMockResizeObserver()

    render(() => (
      <Tabs.Root defaultValue="one">
        <Tabs.List data-testid="list">
          <Tabs.Tab value="one">One</Tabs.Tab>
          <Tabs.Tab value="two">Two</Tabs.Tab>
          <Tabs.Indicator data-testid="indicator" />
        </Tabs.List>
      </Tabs.Root>
    ))

    const list = screen.getByTestId('list')
    const [tab1] = screen.getAllByRole('tab')
    const indicator = screen.getByTestId('indicator')

    mockElementBox(list, { left: 0, top: 0, width: 300, height: 40 })
    mockElementBox(tab1!, { left: 10, top: 4, width: 80, height: 32 })
    ro.trigger()

    expect(indicator.hidden).toBe(false)
    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabLeft)).toBe('10px')
    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabRight)).toBe('210px')
    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabTop)).toBe('4px')
    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabBottom)).toBe('4px')
    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabWidth)).toBe('80px')
    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabHeight)).toBe('32px')
  })

  it('updates CSS custom properties and activation direction when switching tabs by click', () => {
    const ro = installMockResizeObserver()

    render(() => (
      <Tabs.Root defaultValue="one">
        <Tabs.List data-testid="list">
          <Tabs.Tab value="one">One</Tabs.Tab>
          <Tabs.Tab value="two">Two</Tabs.Tab>
          <Tabs.Indicator data-testid="indicator" />
        </Tabs.List>
      </Tabs.Root>
    ))

    const list = screen.getByTestId('list')
    const [tab1, tab2] = screen.getAllByRole('tab')
    const indicator = screen.getByTestId('indicator')

    mockElementBox(list, { left: 0, top: 0, width: 300, height: 40 })
    mockElementBox(tab1!, { left: 10, top: 0, width: 80, height: 40 })
    mockElementBox(tab2!, { left: 110, top: 0, width: 120, height: 40 })
    ro.trigger()

    fireEvent.click(tab2!)
    flush()

    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabLeft)).toBe('110px')
    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabRight)).toBe('70px')
    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabWidth)).toBe('120px')
    expect(indicator.getAttribute(TabsIndicatorDataAttributes.activationDirection)).toBe('right')

    fireEvent.click(tab1!)
    flush()

    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabLeft)).toBe('10px')
    expect(indicator.getAttribute(TabsIndicatorDataAttributes.activationDirection)).toBe('left')
  })

  it('updates CSS custom properties when controlled value changes', () => {
    const ro = installMockResizeObserver()
    const [value, setValue] = createSignal('one')

    render(() => (
      <Tabs.Root value={value()}>
        <Tabs.List data-testid="list">
          <Tabs.Tab value="one">One</Tabs.Tab>
          <Tabs.Tab value="two">Two</Tabs.Tab>
          <Tabs.Indicator data-testid="indicator" />
        </Tabs.List>
      </Tabs.Root>
    ))

    const list = screen.getByTestId('list')
    const [tab1, tab2] = screen.getAllByRole('tab')
    const indicator = screen.getByTestId('indicator')

    mockElementBox(list, { left: 0, top: 0, width: 200, height: 40 })
    mockElementBox(tab1!, { left: 0, top: 0, width: 90, height: 40 })
    mockElementBox(tab2!, { left: 90, top: 0, width: 110, height: 40 })
    ro.trigger()

    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabWidth)).toBe('90px')

    setValue('two')
    flush()

    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabLeft)).toBe('90px')
    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabWidth)).toBe('110px')
  })

  it('updates CSS custom properties in vertical orientation', () => {
    const ro = installMockResizeObserver()

    render(() => (
      <Tabs.Root defaultValue="one" orientation="vertical">
        <Tabs.List data-testid="list">
          <Tabs.Tab value="one">One</Tabs.Tab>
          <Tabs.Tab value="two">Two</Tabs.Tab>
          <Tabs.Indicator data-testid="indicator" />
        </Tabs.List>
      </Tabs.Root>
    ))

    const list = screen.getByTestId('list')
    const [tab1, tab2] = screen.getAllByRole('tab')
    const indicator = screen.getByTestId('indicator')

    mockElementBox(list, { left: 0, top: 0, width: 120, height: 100 })
    mockElementBox(tab1!, { left: 0, top: 0, width: 120, height: 40 })
    mockElementBox(tab2!, { left: 0, top: 50, width: 120, height: 50 })
    ro.trigger()

    expect(indicator.getAttribute(TabsIndicatorDataAttributes.orientation)).toBe('vertical')
    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabTop)).toBe('0px')
    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabBottom)).toBe('60px')

    fireEvent.click(tab2!)
    flush()

    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabTop)).toBe('50px')
    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabBottom)).toBe('0px')
    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabHeight)).toBe('50px')
    expect(indicator.getAttribute(TabsIndicatorDataAttributes.activationDirection)).toBe('down')
  })

  it('re-measures when orientation prop changes dynamically', () => {
    const ro = installMockResizeObserver()
    const [orientation, setOrientation] = createSignal<'horizontal' | 'vertical'>('horizontal')

    render(() => (
      <Tabs.Root defaultValue="one" orientation={orientation()}>
        <Tabs.List data-testid="list">
          <Tabs.Tab value="one">One</Tabs.Tab>
          <Tabs.Indicator data-testid="indicator" />
        </Tabs.List>
      </Tabs.Root>
    ))

    const list = screen.getByTestId('list')
    const tab1 = screen.getByRole('tab')
    const indicator = screen.getByTestId('indicator')

    mockElementBox(list, { left: 0, top: 0, width: 200, height: 40 })
    mockElementBox(tab1, { left: 0, top: 0, width: 100, height: 40 })
    ro.trigger()

    expect(indicator.getAttribute(TabsIndicatorDataAttributes.orientation)).toBe('horizontal')

    mockElementBox(list, { left: 0, top: 0, width: 100, height: 200 })
    mockElementBox(tab1, { left: 0, top: 20, width: 100, height: 50 })
    setOrientation('vertical')
    flush()

    expect(indicator.getAttribute(TabsIndicatorDataAttributes.orientation)).toBe('vertical')
    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabTop)).toBe('20px')
    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabHeight)).toBe('50px')
  })

  it('does not render when Tabs.Root value is null and renders when value becomes non-null', () => {
    const [value, setValue] = createSignal<string | null>(null)

    render(() => (
      <Tabs.Root value={value()}>
        <Tabs.List>
          <Tabs.Tab value="one">One</Tabs.Tab>
          <Tabs.Indicator data-testid="indicator" />
        </Tabs.List>
      </Tabs.Root>
    ))

    expect(screen.queryByTestId('indicator')).toBeNull()

    setValue('one')
    flush()
    expect(screen.getByTestId('indicator')).toBeTruthy()

    setValue(null)
    flush()
    expect(screen.queryByTestId('indicator')).toBeNull()
  })

  it('hides indicator when controlled value does not match any mounted tab', () => {
    const ro = installMockResizeObserver()
    const [value, setValue] = createSignal('one')

    render(() => (
      <Tabs.Root value={value()}>
        <Tabs.List data-testid="list">
          <Tabs.Tab value="one">One</Tabs.Tab>
          <Tabs.Indicator data-testid="indicator" />
        </Tabs.List>
      </Tabs.Root>
    ))

    mockElementBox(screen.getByTestId('list'), { left: 0, top: 0, width: 200, height: 40 })
    mockElementBox(screen.getByRole('tab'), { left: 0, top: 0, width: 80, height: 40 })
    ro.trigger()
    expect(screen.getByTestId('indicator').hidden).toBe(false)

    setValue('non-existent')
    flush()
    expect(screen.getByTestId('indicator').hidden).toBe(true)
  })

  it('re-measures when active tab size changes and ResizeObserver notifies', () => {
    const ro = installMockResizeObserver()

    render(() => (
      <Tabs.Root defaultValue="one">
        <Tabs.List data-testid="list">
          <Tabs.Tab value="one">One</Tabs.Tab>
          <Tabs.Indicator data-testid="indicator" />
        </Tabs.List>
      </Tabs.Root>
    ))

    const list = screen.getByTestId('list')
    const tab1 = screen.getByRole('tab')
    const indicator = screen.getByTestId('indicator')

    mockElementBox(list, { left: 0, top: 0, width: 300, height: 40 })
    mockElementBox(tab1, { left: 0, top: 0, width: 80, height: 40 })
    ro.trigger()
    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabWidth)).toBe('80px')

    mockElementBox(tab1, { left: 0, top: 0, width: 150, height: 40 })
    ro.trigger()
    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabWidth)).toBe('150px')
    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabRight)).toBe('150px')
  })

  it('accounts for tabsList scrollLeft, scrollTop, scrollWidth, and scrollHeight', () => {
    const ro = installMockResizeObserver()

    render(() => (
      <Tabs.Root defaultValue="one">
        <Tabs.List data-testid="list">
          <Tabs.Tab value="one">One</Tabs.Tab>
          <Tabs.Indicator data-testid="indicator" />
        </Tabs.List>
      </Tabs.Root>
    ))

    const list = screen.getByTestId('list')
    const tab1 = screen.getByRole('tab')
    const indicator = screen.getByTestId('indicator')

    mockElementBox(list, {
      left: 0,
      top: 0,
      width: 200,
      height: 40,
      scrollWidth: 500,
      scrollHeight: 80,
      scrollLeft: 50,
      scrollTop: 10,
    })
    mockElementBox(tab1, {
      left: 100,
      top: 20,
      width: 80,
      height: 30,
      rectLeft: 50,
      rectTop: 10,
    })
    ro.trigger()

    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabLeft)).toBe('100px')
    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabRight)).toBe('320px')
    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabTop)).toBe('20px')
    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabBottom)).toBe('30px')
  })

  it('accounts for tabsList clientLeft and clientTop border widths', () => {
    const ro = installMockResizeObserver()

    render(() => (
      <Tabs.Root defaultValue="one">
        <Tabs.List data-testid="list">
          <Tabs.Tab value="one">One</Tabs.Tab>
          <Tabs.Indicator data-testid="indicator" />
        </Tabs.List>
      </Tabs.Root>
    ))

    const list = screen.getByTestId('list')
    const tab1 = screen.getByRole('tab')
    const indicator = screen.getByTestId('indicator')

    mockElementBox(list, {
      left: 0,
      top: 0,
      width: 200,
      height: 40,
      clientLeft: 2,
      clientTop: 3,
      scrollWidth: 196,
      scrollHeight: 34,
    })
    mockElementBox(tab1, {
      left: 12,
      top: 8,
      width: 60,
      height: 20,
      rectLeft: 12,
      rectTop: 8,
    })
    ro.trigger()

    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabLeft)).toBe('10px')
    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabTop)).toBe('5px')
  })

  it('accounts for scaled tabsList via CSS transform scale', () => {
    const ro = installMockResizeObserver()

    render(() => (
      <Tabs.Root defaultValue="one">
        <Tabs.List data-testid="list">
          <Tabs.Tab value="one">One</Tabs.Tab>
          <Tabs.Indicator data-testid="indicator" />
        </Tabs.List>
      </Tabs.Root>
    ))

    const list = screen.getByTestId('list')
    const tab1 = screen.getByRole('tab')
    const indicator = screen.getByTestId('indicator')

    // List has CSS width 200, height 40, but is scaled 2x so rect is 400x80
    mockElementBox(list, {
      left: 0,
      top: 0,
      width: 200,
      height: 40,
      rectWidth: 400,
      rectHeight: 80,
    })
    // Tab is at layout left 50, top 5, so scaled rect is at left 100, top 10
    mockElementBox(tab1, {
      left: 50,
      top: 5,
      width: 60,
      height: 30,
      rectLeft: 100,
      rectTop: 10,
      rectWidth: 120,
      rectHeight: 60,
    })
    ro.trigger()

    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabLeft)).toBe('50px')
    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabTop)).toBe('5px')
    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabWidth)).toBe('60px')
    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabHeight)).toBe('30px')
  })

  it('handles active tab with 2D matrix transform translation', () => {
    const ro = installMockResizeObserver()

    render(() => (
      <Tabs.Root defaultValue="one">
        <Tabs.List data-testid="list">
          <Tabs.Tab value="one">One</Tabs.Tab>
          <Tabs.Indicator data-testid="indicator" />
        </Tabs.List>
      </Tabs.Root>
    ))

    const list = screen.getByTestId('list')
    const tab1 = screen.getByRole('tab')
    const indicator = screen.getByTestId('indicator')

    mockElementBox(list, { left: 0, top: 0, width: 300, height: 40 })
    mockElementBox(tab1, {
      left: 20,
      top: 0,
      width: 80,
      height: 40,
      rectLeft: 30,
      rectTop: 5,
    })

    const origGetComputedStyle = window.getComputedStyle
    vi.spyOn(window, 'getComputedStyle').mockImplementation((el) => {
      const style = origGetComputedStyle(el)
      if (el === tab1) {
        return Object.create(style, {
          width: { value: '80px' },
          height: { value: '40px' },
          transform: { value: 'matrix(1, 0, 0, 1, 10, 5)' },
          translate: { value: 'none' },
        }) as CSSStyleDeclaration
      }
      return style
    })

    ro.trigger()

    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabLeft)).toBe('30px')
    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabTop)).toBe('5px')
  })

  it('handles active tab with matrix3d transform translation', () => {
    const ro = installMockResizeObserver()

    render(() => (
      <Tabs.Root defaultValue="one">
        <Tabs.List data-testid="list">
          <Tabs.Tab value="one">One</Tabs.Tab>
          <Tabs.Indicator data-testid="indicator" />
        </Tabs.List>
      </Tabs.Root>
    ))

    const list = screen.getByTestId('list')
    const tab1 = screen.getByRole('tab')
    const indicator = screen.getByTestId('indicator')

    mockElementBox(list, { left: 0, top: 0, width: 300, height: 40 })
    mockElementBox(tab1, {
      left: 20,
      top: 0,
      width: 80,
      height: 40,
      rectLeft: 35,
      rectTop: 4,
    })

    const origGetComputedStyle = window.getComputedStyle
    vi.spyOn(window, 'getComputedStyle').mockImplementation((el) => {
      const style = origGetComputedStyle(el)
      if (el === tab1) {
        return Object.create(style, {
          width: { value: '80px' },
          height: { value: '40px' },
          transform: { value: 'matrix3d(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 15, 4, 0, 1)' },
          translate: { value: 'none' },
        }) as CSSStyleDeclaration
      }
      return style
    })

    ro.trigger()

    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabLeft)).toBe('35px')
    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabTop)).toBe('4px')
  })

  it('handles active tab with CSS translate property in px and percentages', () => {
    const ro = installMockResizeObserver()

    render(() => (
      <Tabs.Root defaultValue="one">
        <Tabs.List data-testid="list">
          <Tabs.Tab value="one">One</Tabs.Tab>
          <Tabs.Indicator data-testid="indicator" />
        </Tabs.List>
      </Tabs.Root>
    ))

    const list = screen.getByTestId('list')
    const tab1 = screen.getByRole('tab')
    const indicator = screen.getByTestId('indicator')

    mockElementBox(list, { left: 0, top: 0, width: 300, height: 40 })
    // 10% of width 100 = 10px, 50% of height 40 = 20px
    mockElementBox(tab1, {
      left: 20,
      top: 0,
      width: 100,
      height: 40,
      rectLeft: 30,
      rectTop: 20,
    })

    const origGetComputedStyle = window.getComputedStyle
    vi.spyOn(window, 'getComputedStyle').mockImplementation((el) => {
      const style = origGetComputedStyle(el)
      if (el === tab1) {
        return Object.create(style, {
          width: { value: '100px' },
          height: { value: '40px' },
          transform: { value: 'none' },
          translate: { value: '10% 50%' },
        }) as CSSStyleDeclaration
      }
      return style
    })

    ro.trigger()

    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabLeft)).toBe('30px')
    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabTop)).toBe('20px')
  })

  it('preserves subpixel computed CSS dimensions when they round to offsetWidth/offsetHeight', () => {
    const ro = installMockResizeObserver()

    render(() => (
      <Tabs.Root defaultValue="one">
        <Tabs.List data-testid="list">
          <Tabs.Tab value="one">One</Tabs.Tab>
          <Tabs.Indicator data-testid="indicator" />
        </Tabs.List>
      </Tabs.Root>
    ))

    const list = screen.getByTestId('list')
    const tab1 = screen.getByRole('tab')
    const indicator = screen.getByTestId('indicator')

    mockElementBox(list, { left: 0, top: 0, width: 200, height: 40 })
    mockElementBox(tab1, { left: 0, top: 0, width: 80, height: 40 })

    const origGetComputedStyle = window.getComputedStyle
    vi.spyOn(window, 'getComputedStyle').mockImplementation((el) => {
      const style = origGetComputedStyle(el)
      if (el === tab1) {
        return Object.create(style, {
          width: { value: '80.4px' },
          height: { value: '39.6px' },
          transform: { value: 'none' },
          translate: { value: 'none' },
        }) as CSSStyleDeclaration
      }
      return style
    })

    ro.trigger()

    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabWidth)).toBe('80.4px')
    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabHeight)).toBe('39.6px')
  })

  it('falls back to offsetWidth/offsetHeight when computed CSS dimensions do not match', () => {
    const ro = installMockResizeObserver()

    render(() => (
      <Tabs.Root defaultValue="one">
        <Tabs.List data-testid="list">
          <Tabs.Tab value="one">One</Tabs.Tab>
          <Tabs.Indicator data-testid="indicator" />
        </Tabs.List>
      </Tabs.Root>
    ))

    const list = screen.getByTestId('list')
    const tab1 = screen.getByRole('tab')
    const indicator = screen.getByTestId('indicator')

    mockElementBox(list, { left: 0, top: 0, width: 200, height: 40 })
    mockElementBox(tab1, { left: 0, top: 0, width: 80, height: 40 })

    const origGetComputedStyle = window.getComputedStyle
    vi.spyOn(window, 'getComputedStyle').mockImplementation((el) => {
      const style = origGetComputedStyle(el)
      if (el === tab1) {
        return Object.create(style, {
          width: { value: '50px' },
          height: { value: '20px' },
          transform: { value: 'none' },
          translate: { value: 'none' },
        }) as CSSStyleDeclaration
      }
      return style
    })

    ro.trigger()

    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabWidth)).toBe('80px')
    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabHeight)).toBe('40px')
  })

  it('falls back to layoutOffset when rect delta exceeds MAX_LAYOUT_ROUNDING_ERROR', () => {
    const ro = installMockResizeObserver()

    render(() => (
      <Tabs.Root defaultValue="one">
        <Tabs.List data-testid="list">
          <Tabs.Tab value="one">One</Tabs.Tab>
          <Tabs.Indicator data-testid="indicator" />
        </Tabs.List>
      </Tabs.Root>
    ))

    const list = screen.getByTestId('list')
    const tab1 = screen.getByRole('tab')
    const indicator = screen.getByTestId('indicator')

    mockElementBox(list, { left: 0, top: 0, width: 300, height: 40 })
    // rectLeft differs from layoutOffset left by 20px (> MAX_LAYOUT_ROUNDING_ERROR of 2)
    mockElementBox(tab1, {
      left: 25,
      top: 0,
      width: 80,
      height: 40,
      rectLeft: 45,
      rectTop: 0,
    })
    ro.trigger()

    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabLeft)).toBe('25px')
  })

  it('accounts for intermediate scrolled wrapper inside Tabs.List', () => {
    const ro = installMockResizeObserver()

    render(() => (
      <Tabs.Root defaultValue="one">
        <Tabs.List data-testid="list">
          <div data-testid="wrapper">
            <Tabs.Tab value="one">One</Tabs.Tab>
          </div>
          <Tabs.Indicator data-testid="indicator" />
        </Tabs.List>
      </Tabs.Root>
    ))

    const list = screen.getByTestId('list')
    const wrapper = screen.getByTestId('wrapper')
    const tab1 = screen.getByRole('tab')
    const indicator = screen.getByTestId('indicator')

    mockElementBox(list, { left: 0, top: 0, width: 300, height: 40 })
    mockElementBox(wrapper, {
      left: 0,
      top: 0,
      width: 300,
      height: 40,
      scrollLeft: 15,
      scrollTop: 0,
      offsetParent: list,
    })
    mockElementBox(tab1, {
      left: 40,
      top: 0,
      width: 80,
      height: 40,
      rectLeft: 25,
      rectTop: 0,
      offsetParent: wrapper,
    })
    ro.trigger()

    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabLeft)).toBe('25px')
  })

  it('merges object style prop with indicator CSS custom properties', () => {
    const ro = installMockResizeObserver()

    render(() => (
      <Tabs.Root defaultValue="one">
        <Tabs.List data-testid="list">
          <Tabs.Tab value="one">One</Tabs.Tab>
          <Tabs.Indicator data-testid="indicator" style={{ opacity: '0.75', 'z-index': '2' }} />
        </Tabs.List>
      </Tabs.Root>
    ))

    mockElementBox(screen.getByTestId('list'), { left: 0, top: 0, width: 200, height: 40 })
    mockElementBox(screen.getByRole('tab'), { left: 10, top: 0, width: 60, height: 40 })
    ro.trigger()

    const indicator = screen.getByTestId('indicator')
    expect(indicator.style.opacity).toBe('0.75')
    expect(indicator.style.zIndex).toBe('2')
    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabWidth)).toBe('60px')
  })

  it('merges string style prop with indicator CSS custom properties', () => {
    const ro = installMockResizeObserver()

    render(() => (
      <Tabs.Root defaultValue="one">
        <Tabs.List data-testid="list">
          <Tabs.Tab value="one">One</Tabs.Tab>
          <Tabs.Indicator data-testid="indicator" style="opacity: 0.5; pointer-events: none" />
        </Tabs.List>
      </Tabs.Root>
    ))

    mockElementBox(screen.getByTestId('list'), { left: 0, top: 0, width: 200, height: 40 })
    mockElementBox(screen.getByRole('tab'), { left: 5, top: 0, width: 70, height: 40 })
    ro.trigger()

    const indicator = screen.getByTestId('indicator')
    expect(indicator.style.opacity).toBe('0.5')
    expect(indicator.style.pointerEvents).toBe('none')
    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabWidth)).toBe('70px')
  })

  it('supports function style and class props receiving activeTabPosition and activeTabSize in state', () => {
    const ro = installMockResizeObserver()
    let latestState: TabsIndicatorState | undefined

    render(() => (
      <Tabs.Root defaultValue="one">
        <Tabs.List data-testid="list">
          <Tabs.Tab value="one">One</Tabs.Tab>
          <Tabs.Indicator
            data-testid="indicator"
            class={(state) => {
              latestState = state
              return state.activeTabSize ? `w-${state.activeTabSize.width}` : 'unmeasured'
            }}
            style={(state) => ({
              opacity: state.activeTabPosition ? '1' : '0',
            })}
          />
        </Tabs.List>
      </Tabs.Root>
    ))

    const indicator = screen.getByTestId('indicator')
    mockElementBox(screen.getByTestId('list'), { left: 0, top: 0, width: 200, height: 40 })
    mockElementBox(screen.getByRole('tab'), { left: 10, top: 0, width: 90, height: 40 })
    ro.trigger()

    expect(indicator.className).toBe('w-90')
    expect(indicator.style.opacity).toBe('1')
    expect(latestState?.activeTabPosition).toEqual({ left: 10, right: 100, top: 0, bottom: 0 })
    expect(latestState?.activeTabSize).toEqual({ width: 90, height: 40 })
  })

  it('supports function render prop', () => {
    render(() => (
      <Tabs.Root defaultValue="one" orientation="vertical">
        <Tabs.List>
          <Tabs.Tab value="one">One</Tabs.Tab>
          <Tabs.Indicator
            render={(props, state) => (
              <div {...props} data-testid="fn-indicator" data-state-orient={state.orientation} />
            )}
          />
        </Tabs.List>
      </Tabs.Root>
    ))

    const fnIndicator = screen.getByTestId('fn-indicator')
    expect(fnIndicator.tagName).toBe('DIV')
    expect(fnIndicator.getAttribute('data-state-orient')).toBe('vertical')
  })

  it('does not render prehydration script when renderBeforeHydration is omitted or false', () => {
    const { container } = render(() => (
      <Tabs.Root defaultValue="one">
        <Tabs.List>
          <Tabs.Tab value="one">One</Tabs.Tab>
          <Tabs.Indicator />
        </Tabs.List>
      </Tabs.Root>
    ))

    expect(container.querySelector('script')).toBeNull()
  })

  it('renders prehydration script with CSP nonce when renderBeforeHydration is true', () => {
    const { container } = render(() => (
      <CSPProvider nonce="test-nonce-123">
        <Tabs.Root defaultValue="one">
          <Tabs.List>
            <Tabs.Tab value="one">One</Tabs.Tab>
            <Tabs.Indicator renderBeforeHydration />
          </Tabs.List>
        </Tabs.Root>
      </CSPProvider>
    ))

    const script = container.querySelector('script')
    expect(script).toBeTruthy()
    expect(script?.getAttribute('nonce')).toBe('test-nonce-123')
    expect(script?.innerHTML).toContain('--active-tab-')
  })

  it('does not render prehydration script when root value is null', () => {
    const { container } = render(() => (
      <Tabs.Root value={null}>
        <Tabs.List>
          <Tabs.Tab value="one">One</Tabs.Tab>
          <Tabs.Indicator renderBeforeHydration />
        </Tabs.List>
      </Tabs.Root>
    ))

    expect(container.querySelector('script')).toBeNull()
  })

  it('re-measures when tabs are dynamically added or removed', () => {
    const ro = installMockResizeObserver()
    const [showExtra, setShowExtra] = createSignal(false)

    render(() => (
      <Tabs.Root defaultValue="two">
        <Tabs.List data-testid="list">
          <Show when={showExtra()}>
            <Tabs.Tab value="one">One</Tabs.Tab>
          </Show>
          <Tabs.Tab value="two">Two</Tabs.Tab>
          <Tabs.Indicator data-testid="indicator" />
        </Tabs.List>
      </Tabs.Root>
    ))

    const list = screen.getByTestId('list')
    const tabTwo = screen.getByRole('tab', { name: 'Two' })
    const indicator = screen.getByTestId('indicator')

    mockElementBox(list, { left: 0, top: 0, width: 300, height: 40 })
    mockElementBox(tabTwo, { left: 0, top: 0, width: 100, height: 40 })
    ro.trigger()
    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabLeft)).toBe('0px')

    mockElementBox(tabTwo, { left: 100, top: 0, width: 100, height: 40 })
    setShowExtra(true)
    flush()
    expect(indicator.style.getPropertyValue(TabsIndicatorCssVars.activeTabLeft)).toBe('100px')
  })
})

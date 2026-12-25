import { fireEvent, render } from '@solidjs/testing-library'
import type { JSX } from '@solidjs/web'
import { createSignal, flush, Show } from 'solid-js'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { DirectionProvider } from '../../direction-provider'
import { Resizable } from '../index'
import type {
  ResizableLayout,
  ResizablePanelActions,
  ResizableRootChangeEventDetails,
} from '../index'

function createRect(input: { top: number; right: number; bottom: number; left: number }): DOMRect {
  const { top, right, bottom, left } = input
  return {
    x: left,
    y: top,
    width: right - left,
    height: bottom - top,
    top,
    right,
    bottom,
    left,
    toJSON: () => ({}),
  }
}

function setRect(element: Element, rect: DOMRect): void {
  Object.defineProperty(element, 'getBoundingClientRect', {
    configurable: true,
    value: () => rect,
  })
}

const defaultRect = createRect({ top: 0, right: 1000, bottom: 600, left: 0 })
const originalGetBoundingClientRect = HTMLElement.prototype.getBoundingClientRect

beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'getBoundingClientRect', {
    configurable: true,
    value() {
      return defaultRect
    },
  })
})

afterAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'getBoundingClientRect', {
    configurable: true,
    value: originalGetBoundingClientRect,
  })
})

function panelBasis(panel: HTMLElement | null | undefined): number {
  return Number.parseFloat(panel?.style.flexBasis ?? '0')
}

function setPanelSizes(panels: Array<HTMLElement>, sizePx: number): void {
  const rect = createRect({ top: 0, right: sizePx, bottom: sizePx, left: 0 })
  for (const panel of panels) {
    flush(() => setRect(panel, rect))
  }
}

function dragHandle(
  handle: HTMLElement,
  from: { x: number; y: number },
  to: { x: number; y: number },
  options: { altKey?: boolean; pointerId?: number } = {},
): void {
  const pointerId = options.pointerId ?? 1
  const altKey = options.altKey ?? false
  fireEvent.pointerDown(handle, { clientX: from.x, clientY: from.y, pointerId, altKey })
  fireEvent.pointerMove(window, { clientX: to.x, clientY: to.y, pointerId, altKey })
  fireEvent.pointerUp(window, { clientX: to.x, clientY: to.y, pointerId, altKey })
}

describe('<Resizable.Root />', () => {
  it('renders panels with defaultValue and splits evenly when omitted', () => {
    const { container } = render(() => (
      <Resizable.Root defaultValue={{ a: 30, b: 70 }}>
        <Resizable.Panel id="a">A</Resizable.Panel>
        <Resizable.Handle />
        <Resizable.Panel id="b">B</Resizable.Panel>
      </Resizable.Root>
    ))

    const panelA = container.querySelector<HTMLElement>('#a')
    const panelB = container.querySelector<HTMLElement>('#b')
    expect(panelBasis(panelA)).toBeCloseTo(30, 3)
    expect(panelBasis(panelB)).toBeCloseTo(70, 3)

    const { container: evenContainer } = render(() => (
      <Resizable.Root>
        <Resizable.Panel id="x">X</Resizable.Panel>
        <Resizable.Handle />
        <Resizable.Panel id="y">Y</Resizable.Panel>
      </Resizable.Root>
    ))
    expect(panelBasis(evenContainer.querySelector<HTMLElement>('#x'))).toBeCloseTo(50, 3)
    expect(panelBasis(evenContainer.querySelector<HTMLElement>('#y'))).toBeCloseTo(50, 3)
  })

  it('sets proper ARIA attributes and data-orientation on root, panel, and handle', () => {
    const { container, getByRole } = render(() => (
      <Resizable.Root defaultValue={{ a: 40, b: 60 }} orientation="horizontal">
        <Resizable.Panel id="a" min={15} max={80}>
          A
        </Resizable.Panel>
        <Resizable.Handle />
        <Resizable.Panel id="b">B</Resizable.Panel>
      </Resizable.Root>
    ))

    const root = container.firstElementChild as HTMLElement
    const handle = getByRole('separator')
    const panelA = container.querySelector<HTMLElement>('#a')!

    expect(root.getAttribute('data-orientation')).toBe('horizontal')
    expect(panelA.getAttribute('data-orientation')).toBe('horizontal')
    expect(handle.getAttribute('data-orientation')).toBe('horizontal')
    expect(handle.getAttribute('aria-orientation')).toBe('vertical')
    expect(handle.getAttribute('aria-controls')).toBe('a')
    expect(handle.getAttribute('aria-valuenow')).toBe('40')
    expect(handle.getAttribute('aria-valuemin')).toBe('15')
    expect(handle.getAttribute('aria-valuemax')).toBe('80')
    expect(handle.getAttribute('tabindex')).toBe('0')
  })

  it('resizes panels via pointer drag and emits onValueChange and onValueCommitted', () => {
    const onValueChange =
      vi.fn<(layout: ResizableLayout, details: ResizableRootChangeEventDetails) => void>()
    const onValueCommitted =
      vi.fn<(layout: ResizableLayout, details: ResizableRootChangeEventDetails) => void>()

    const { container, getByRole } = render(() => (
      <Resizable.Root
        defaultValue={{ a: 50, b: 50 }}
        onValueChange={onValueChange}
        onValueCommitted={onValueCommitted}
      >
        <Resizable.Panel id="a">A</Resizable.Panel>
        <Resizable.Handle />
        <Resizable.Panel id="b">B</Resizable.Panel>
      </Resizable.Root>
    ))

    const panelA = container.querySelector<HTMLElement>('#a')!
    const panelB = container.querySelector<HTMLElement>('#b')!
    setPanelSizes([panelA, panelB], 500)

    const handle = getByRole('separator')
    dragHandle(handle, { x: 500, y: 10 }, { x: 600, y: 10 })

    expect(panelBasis(panelA)).toBeCloseTo(60, 3)
    expect(panelBasis(panelB)).toBeCloseTo(40, 3)
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0]?.[0]).toEqual({ a: 60, b: 40 })
    expect(onValueChange.mock.calls[0]?.[1]?.reason).toBe('pointer')
    expect(onValueCommitted).toHaveBeenCalledTimes(1)
    expect(onValueCommitted.mock.calls[0]?.[0]).toEqual({ a: 60, b: 40 })
    expect(onValueCommitted.mock.calls[0]?.[1]?.reason).toBe('pointer')
  })

  it('supports keyboard Arrow, Shift+Arrow, Home, End, and RTL direction', () => {
    const { container, getByRole } = render(() => (
      <Resizable.Root defaultValue={{ a: 50, b: 50 }} step={10}>
        <Resizable.Panel id="a" min={20} max={80}>
          A
        </Resizable.Panel>
        <Resizable.Handle />
        <Resizable.Panel id="b">B</Resizable.Panel>
      </Resizable.Root>
    ))

    const panelA = container.querySelector<HTMLElement>('#a')!
    const handle = getByRole('separator')

    fireEvent.keyDown(handle, { key: 'ArrowRight' })
    expect(panelBasis(panelA)).toBeCloseTo(60, 3)

    fireEvent.keyDown(handle, { key: 'ArrowLeft' })
    expect(panelBasis(panelA)).toBeCloseTo(50, 3)

    fireEvent.keyDown(handle, { key: 'Home' })
    expect(panelBasis(panelA)).toBeCloseTo(20, 3)

    fireEvent.keyDown(handle, { key: 'End' })
    expect(panelBasis(panelA)).toBeCloseTo(80, 3)

    const { container: rtlContainer, getByRole: getByRoleRtl } = render(() => (
      <DirectionProvider direction="rtl">
        <Resizable.Root defaultValue={{ a: 50, b: 50 }} step={10}>
          <Resizable.Panel id="a">A</Resizable.Panel>
          <Resizable.Handle />
          <Resizable.Panel id="b">B</Resizable.Panel>
        </Resizable.Root>
      </DirectionProvider>
    ))

    const rtlPanelA = rtlContainer.querySelector<HTMLElement>('#a')!
    const rtlHandle = getByRoleRtl('separator')
    fireEvent.keyDown(rtlHandle, { key: 'ArrowLeft' })
    expect(panelBasis(rtlPanelA)).toBeCloseTo(60, 3)
  })

  it('prevents default at min/max boundaries so the page does not scroll', () => {
    const { container, getByRole } = render(() => (
      <Resizable.Root defaultValue={{ a: 50, b: 50 }} step={10}>
        <Resizable.Panel id="a" min={20} max={80}>
          A
        </Resizable.Panel>
        <Resizable.Handle />
        <Resizable.Panel id="b">B</Resizable.Panel>
      </Resizable.Root>
    ))

    const panelA = container.querySelector<HTMLElement>('#a')!
    const handle = getByRole('separator')

    expect(fireEvent.keyDown(handle, { key: 'End' })).toBe(false)
    expect(panelBasis(panelA)).toBeCloseTo(80, 3)
    expect(fireEvent.keyDown(handle, { key: 'ArrowRight' })).toBe(false)
    expect(fireEvent.keyDown(handle, { key: 'End' })).toBe(false)
    expect(panelBasis(panelA)).toBeCloseTo(80, 3)

    expect(fireEvent.keyDown(handle, { key: 'Home' })).toBe(false)
    expect(fireEvent.keyDown(handle, { key: 'ArrowLeft' })).toBe(false)
    expect(panelBasis(panelA)).toBeCloseTo(20, 3)

    expect(fireEvent.keyDown(handle, { key: 'a' })).toBe(true)
  })

  it('does not prevent default for disabled handles', () => {
    const { getByRole } = render(() => (
      <Resizable.Root defaultValue={{ a: 50, b: 50 }}>
        <Resizable.Panel id="a">A</Resizable.Panel>
        <Resizable.Handle disabled />
        <Resizable.Panel id="b">B</Resizable.Panel>
      </Resizable.Root>
    ))

    expect(fireEvent.keyDown(getByRole('separator'), { key: 'ArrowRight' })).toBe(true)
  })

  it('ignores keys with Ctrl or Meta held but keeps Alt and Shift semantics', () => {
    const { container, getByRole } = render(() => (
      <Resizable.Root defaultValue={{ a: 50, b: 50 }} step={10}>
        <Resizable.Panel id="a">A</Resizable.Panel>
        <Resizable.Handle />
        <Resizable.Panel id="b">B</Resizable.Panel>
      </Resizable.Root>
    ))

    const panelA = container.querySelector<HTMLElement>('#a')!
    const handle = getByRole('separator')

    for (const modifier of ['ctrlKey', 'metaKey'] as const) {
      for (const key of ['ArrowRight', 'ArrowLeft', 'Home', 'End', 'Enter']) {
        expect(fireEvent.keyDown(handle, { key, [modifier]: true })).toBe(true)
      }
    }
    expect(panelBasis(panelA)).toBeCloseTo(50, 3)

    expect(fireEvent.keyDown(handle, { key: 'ArrowRight', shiftKey: true })).toBe(false)
    expect(panelBasis(panelA)).toBeGreaterThan(50)
  })

  it('forwards aria-label and aria-labelledby to the separator', () => {
    const { getByRole } = render(() => (
      <>
        <span id="lbl">Sidebar width</span>
        <Resizable.Root>
          <Resizable.Panel id="a">A</Resizable.Panel>
          <Resizable.Handle aria-label="Resize sidebar" />
          <Resizable.Panel id="b">B</Resizable.Panel>
          <Resizable.Handle aria-labelledby="lbl" />
          <Resizable.Panel id="c">C</Resizable.Panel>
        </Resizable.Root>
      </>
    ))
    const [first, second] = [...document.querySelectorAll('[role="separator"]')]
    expect(first!.getAttribute('aria-label')).toBe('Resize sidebar')
    expect(second!.getAttribute('aria-labelledby')).toBe('lbl')
    expect(getByRole('separator', { name: 'Resize sidebar' })).toBe(first)
  })

  it('supports vertical orientation with ArrowUp and ArrowDown', () => {
    const { container, getByRole } = render(() => (
      <Resizable.Root defaultValue={{ top: 40, bottom: 60 }} orientation="vertical" step={10}>
        <Resizable.Panel id="top">Top</Resizable.Panel>
        <Resizable.Handle />
        <Resizable.Panel id="bottom">Bottom</Resizable.Panel>
      </Resizable.Root>
    ))

    const handle = getByRole('separator')
    expect(handle.getAttribute('aria-orientation')).toBe('horizontal')

    fireEvent.keyDown(handle, { key: 'ArrowDown' })
    expect(panelBasis(container.querySelector<HTMLElement>('#top'))).toBeCloseTo(50, 3)

    fireEvent.keyDown(handle, { key: 'ArrowUp' })
    expect(panelBasis(container.querySelector<HTMLElement>('#top'))).toBeCloseTo(40, 3)
  })

  it('supports collapsible panels via Enter key, usePanel(), and actionsRef', () => {
    const onCollapse = vi.fn<() => void>()
    const onExpand = vi.fn<() => void>()
    let panelActions: ResizablePanelActions | undefined

    function PanelControls(): JSX.Element {
      const panel = Resizable.usePanel()
      return (
        <div>
          <span data-testid="size">{panel.size()}</span>
          <span data-testid="collapsed">{String(panel.collapsed())}</span>
          <button type="button" onClick={() => panel.collapse()}>
            Collapse
          </button>
          <button type="button" onClick={() => panel.expand()}>
            Expand
          </button>
          <button type="button" onClick={() => panel.resize(45)}>
            Resize 45
          </button>
        </div>
      )
    }

    const { container, getByRole, getByText, getByTestId } = render(() => (
      <Resizable.Root defaultValue={{ nav: 30, main: 70 }}>
        <Resizable.Panel
          id="nav"
          min={20}
          collapsible
          collapsedSize={5}
          onCollapse={onCollapse}
          onExpand={onExpand}
          actionsRef={(actions) => {
            panelActions = actions
          }}
        >
          <PanelControls />
        </Resizable.Panel>
        <Resizable.Handle />
        <Resizable.Panel id="main">Main</Resizable.Panel>
      </Resizable.Root>
    ))

    const nav = container.querySelector<HTMLElement>('#nav')!
    const handle = getByRole('separator')

    expect(nav.hasAttribute('data-expanded')).toBe(true)
    expect(nav.hasAttribute('data-collapsed')).toBe(false)

    // Toggle via Enter on handle
    fireEvent.keyDown(handle, { key: 'Enter' })
    expect(panelBasis(nav)).toBeCloseTo(5, 3)
    expect(nav.hasAttribute('data-collapsed')).toBe(true)
    expect(handle.hasAttribute('data-collapsed')).toBe(true)
    expect(getByTestId('collapsed').textContent).toBe('true')
    expect(onCollapse).toHaveBeenCalledTimes(1)

    fireEvent.keyDown(handle, { key: 'Enter' })
    expect(panelBasis(nav)).toBeCloseTo(30, 3)
    expect(nav.hasAttribute('data-expanded')).toBe(true)
    expect(onExpand).toHaveBeenCalledTimes(1)

    // Imperative via usePanel()
    fireEvent.click(getByText('Collapse'))
    expect(panelBasis(nav)).toBeCloseTo(5, 3)
    fireEvent.click(getByText('Expand'))
    expect(panelBasis(nav)).toBeCloseTo(30, 3)
    fireEvent.click(getByText('Resize 45'))
    expect(panelBasis(nav)).toBeCloseTo(45, 3)
    expect(getByTestId('size').textContent).toBe('45')

    // Imperative via actionsRef
    expect(panelActions).toBeDefined()
    panelActions?.collapse()
    flush()
    expect(panelActions?.isCollapsed()).toBe(true)
    expect(panelActions?.getSize()).toBeCloseTo(5, 3)
  })

  it('respects controlled value and cancelable eventDetails', () => {
    const [layout, setLayout] = createSignal<ResizableLayout>({ a: 40, b: 60 })
    const onValueChange = vi.fn<
      (next: ResizableLayout, details: ResizableRootChangeEventDetails) => void
    >((next, details) => {
      if ((next.a ?? 0) > 50) {
        details.cancel()
        return
      }
      setLayout(next)
    })

    const { container, getByRole } = render(() => (
      <Resizable.Root value={layout()} onValueChange={onValueChange} step={10}>
        <Resizable.Panel id="a">A</Resizable.Panel>
        <Resizable.Handle />
        <Resizable.Panel id="b">B</Resizable.Panel>
      </Resizable.Root>
    ))

    const panelA = container.querySelector<HTMLElement>('#a')!
    const handle = getByRole('separator')

    fireEvent.keyDown(handle, { key: 'ArrowRight' })
    expect(panelBasis(panelA)).toBeCloseTo(50, 3)

    fireEvent.keyDown(handle, { key: 'ArrowRight' })
    expect(panelBasis(panelA)).toBeCloseTo(50, 3)
  })

  it('respects event.preventBaseUIHandler() on handle events', () => {
    const { container, getByRole } = render(() => (
      <Resizable.Root defaultValue={{ a: 50, b: 50 }}>
        <Resizable.Panel id="a">A</Resizable.Panel>
        <Resizable.Handle
          onKeyDown={(event) => {
            event.preventBaseUIHandler()
          }}
        />
        <Resizable.Panel id="b">B</Resizable.Panel>
      </Resizable.Root>
    ))

    const handle = getByRole('separator')
    fireEvent.keyDown(handle, { key: 'ArrowRight' })
    expect(panelBasis(container.querySelector<HTMLElement>('#a'))).toBeCloseTo(50, 3)
  })

  it('disables handles when root is disabled or adjacent panel is not resizable', () => {
    const { getAllByRole } = render(() => (
      <Resizable.Root defaultValue={{ a: 30, b: 40, c: 30 }}>
        <Resizable.Panel id="a" resizable={false}>
          A
        </Resizable.Panel>
        <Resizable.Handle />
        <Resizable.Panel id="b">B</Resizable.Panel>
        <Resizable.Handle />
        <Resizable.Panel id="c">C</Resizable.Panel>
      </Resizable.Root>
    ))

    const [first, second] = getAllByRole('separator')
    expect(first?.getAttribute('aria-disabled')).toBe('true')
    expect(first?.hasAttribute('data-disabled')).toBe(true)
    expect(first?.getAttribute('tabindex')).toBe('-1')
    expect(second?.getAttribute('aria-disabled')).toBeNull()
    expect(second?.getAttribute('tabindex')).toBe('0')
  })

  it('supports functional class/style, render prop, ref composition, and dynamic panels', () => {
    const [showExtra, setShowExtra] = createSignal(false)
    let rootRef: HTMLElement | undefined

    const { container, getByRole } = render(() => (
      <Resizable.Root
        defaultValue={{ a: 50, b: 50 }}
        ref={(el) => {
          rootRef = el
        }}
        class={(state) => `root-${state.orientation}`}
        render={(props, state) => <section {...props} data-custom-root={state.orientation} />}
      >
        <Resizable.Panel
          id="a"
          class={(state) => ['panel-base', state.collapsed && 'panel-collapsed']}
        >
          A
        </Resizable.Panel>
        <Resizable.Handle class={(state) => (state.active ? 'handle-active' : 'handle-idle')} />
        <Resizable.Panel id="b">B</Resizable.Panel>
        <Show when={showExtra()}>
          <Resizable.Handle />
          <Resizable.Panel id="c">C</Resizable.Panel>
        </Show>
      </Resizable.Root>
    ))

    expect(rootRef?.tagName).toBe('SECTION')
    expect(rootRef?.getAttribute('data-custom-root')).toBe('horizontal')
    expect(rootRef?.className).toContain('root-horizontal')

    const handle = getByRole('separator')
    expect(handle.className).toContain('handle-idle')
    fireEvent.focus(handle)
    expect(handle.className).toContain('handle-active')
    expect(handle.hasAttribute('data-active')).toBe(true)

    setShowExtra(true)
    flush()
    expect(container.querySelector('#c')).not.toBeNull()
  })

  it('applies mobile touch-action and flex min-size base styles on handle and panels', () => {
    const { container, getByRole } = render(() => (
      <Resizable.Root defaultValue={{ a: 50, b: 50 }}>
        <Resizable.Panel id="a">A</Resizable.Panel>
        <Resizable.Handle />
        <Resizable.Panel id="b">B</Resizable.Panel>
      </Resizable.Root>
    ))

    const panelA = container.querySelector<HTMLElement>('#a')!
    const handle = getByRole('separator')

    expect(handle.style.touchAction).toBe('none')
    expect(handle.style.position).toBe('relative')
    expect(handle.style.flexShrink).toBe('0')
    expect(panelA.style.minWidth).toBe('0px')
    expect(panelA.style.minHeight).toBe('0px')
  })

  it('tracks active pointerId, ignores secondary pointers, and cleans up on lostpointercapture', () => {
    const onValueCommitted =
      vi.fn<(layout: ResizableLayout, details: ResizableRootChangeEventDetails) => void>()

    const { container, getByRole } = render(() => (
      <Resizable.Root defaultValue={{ a: 50, b: 50 }} onValueCommitted={onValueCommitted}>
        <Resizable.Panel id="a">A</Resizable.Panel>
        <Resizable.Handle />
        <Resizable.Panel id="b">B</Resizable.Panel>
      </Resizable.Root>
    ))

    const panelA = container.querySelector<HTMLElement>('#a')!
    const panelB = container.querySelector<HTMLElement>('#b')!
    setPanelSizes([panelA, panelB], 500)

    const handle = getByRole('separator')
    let capturedPointerId: number | null = null
    const setPointerCapture = vi.fn<(pointerId: number) => void>((pointerId) => {
      capturedPointerId = pointerId
    })
    const hasPointerCapture = vi.fn<(pointerId: number) => boolean>(
      (pointerId) => capturedPointerId === pointerId,
    )
    const releasePointerCapture = vi.fn<(pointerId: number) => void>((pointerId) => {
      if (capturedPointerId === pointerId) {
        capturedPointerId = null
      }
    })
    Object.defineProperty(handle, 'setPointerCapture', {
      configurable: true,
      value: setPointerCapture,
    })
    Object.defineProperty(handle, 'hasPointerCapture', {
      configurable: true,
      value: hasPointerCapture,
    })
    Object.defineProperty(handle, 'releasePointerCapture', {
      configurable: true,
      value: releasePointerCapture,
    })

    // Right-click should be ignored
    fireEvent.pointerDown(handle, {
      clientX: 500,
      clientY: 10,
      pointerId: 1,
      pointerType: 'mouse',
      button: 2,
    })
    fireEvent.pointerMove(window, { clientX: 600, clientY: 10, pointerId: 1 })
    expect(panelBasis(panelA)).toBeCloseTo(50, 3)

    // Secondary touch finger should be ignored
    fireEvent.pointerDown(handle, {
      clientX: 500,
      clientY: 10,
      pointerId: 2,
      pointerType: 'touch',
      isPrimary: false,
    })
    fireEvent.pointerMove(window, { clientX: 600, clientY: 10, pointerId: 2 })
    expect(panelBasis(panelA)).toBeCloseTo(50, 3)

    // Primary touch drag starts
    fireEvent.pointerDown(handle, {
      clientX: 500,
      clientY: 10,
      pointerId: 10,
      pointerType: 'touch',
      isPrimary: true,
    })
    expect(setPointerCapture).toHaveBeenCalledWith(10)
    expect(handle.hasAttribute('data-dragging')).toBe(true)

    // Non-matching pointerId move/up must not affect or end active drag
    fireEvent.pointerMove(window, { clientX: 900, clientY: 10, pointerId: 99 })
    fireEvent.pointerUp(window, { clientX: 900, clientY: 10, pointerId: 99 })
    expect(panelBasis(panelA)).toBeCloseTo(50, 3)
    expect(handle.hasAttribute('data-dragging')).toBe(true)

    // Matching pointer moves handle
    fireEvent.pointerMove(window, { clientX: 600, clientY: 10, pointerId: 10 })
    expect(panelBasis(panelA)).toBeCloseTo(60, 3)

    // lostpointercapture fires after the browser has already released capture, so cleanup ends drag and commits without calling releasePointerCapture
    capturedPointerId = null
    fireEvent(handle, new PointerEvent('lostpointercapture', { pointerId: 10, bubbles: true }))
    expect(handle.hasAttribute('data-dragging')).toBe(false)
    expect(releasePointerCapture).not.toHaveBeenCalled()
    expect(onValueCommitted).toHaveBeenCalledTimes(1)
    expect(onValueCommitted.mock.calls[0]?.[0]).toEqual({ a: 60, b: 40 })
  })

  it('supports nested horizontal and vertical layouts with simultaneous intersection dragging', () => {
    const { container, getAllByRole } = render(() => (
      <Resizable.Root defaultValue={{ left: 40, right: 60 }} orientation="horizontal">
        <Resizable.Panel id="left" min={10}>
          Left
        </Resizable.Panel>
        <Resizable.Handle intersection />
        <Resizable.Panel id="right" min={10}>
          <Resizable.Root defaultValue={{ top: 50, bottom: 50 }} orientation="vertical">
            <Resizable.Panel id="top" min={10}>
              Top
            </Resizable.Panel>
            <Resizable.Handle intersection />
            <Resizable.Panel id="bottom" min={10}>
              Bottom
            </Resizable.Panel>
          </Resizable.Root>
        </Resizable.Panel>
      </Resizable.Root>
    ))

    const left = container.querySelector<HTMLElement>('#left')!
    const right = container.querySelector<HTMLElement>('#right')!
    const top = container.querySelector<HTMLElement>('#top')!
    const bottom = container.querySelector<HTMLElement>('#bottom')!
    const [outerHandle, innerHandle] = getAllByRole('separator')

    // Outer group: 1000px wide (left 400px, handle 400..406, right 406..1006 -> 600px)
    setRect(left, createRect({ top: 0, bottom: 500, left: 0, right: 400 }))
    setRect(outerHandle!, createRect({ top: 0, bottom: 500, left: 400, right: 406 }))
    setRect(right, createRect({ top: 0, bottom: 500, left: 406, right: 1006 }))

    // Inner group: 500px tall (top 250px, handle 250..256 touching outerHandle.right=406, bottom 250px)
    setRect(top, createRect({ top: 0, bottom: 250, left: 406, right: 1006 }))
    setRect(innerHandle!, createRect({ top: 250, bottom: 256, left: 406, right: 1006 }))
    setRect(bottom, createRect({ top: 256, bottom: 506, left: 406, right: 1006 }))

    // Drag from the inner handle's start edge (x=408, within 10px of innerHandle.left=406)
    // Moves +100px horizontally (outer +10%) and +50px vertically (inner +10%)
    dragHandle(innerHandle!, { x: 408, y: 253 }, { x: 508, y: 303 })

    expect(panelBasis(left)).toBeCloseTo(50, 3)
    expect(panelBasis(right)).toBeCloseTo(50, 3)
    expect(panelBasis(top)).toBeCloseTo(60, 3)
    expect(panelBasis(bottom)).toBeCloseTo(40, 3)

    const startTarget = innerHandle!.querySelector<HTMLElement>('[data-resizable-start-target]')
    expect(startTarget).not.toBeNull()
    expect(startTarget?.style.position).toBe('absolute')
    expect(startTarget?.style.touchAction).toBe('none')
  })

  it('supports mid-span T-junction intersection dragging from a vertical handle', () => {
    const { container, getAllByRole } = render(() => (
      <Resizable.Root defaultValue={{ left: 40, right: 60 }} orientation="horizontal">
        <Resizable.Panel id="left" min={10}>
          Left
        </Resizable.Panel>
        <Resizable.Handle intersection />
        <Resizable.Panel id="right" min={10}>
          <Resizable.Root defaultValue={{ top: 50, bottom: 50 }} orientation="vertical">
            <Resizable.Panel id="top" min={10}>
              Top
            </Resizable.Panel>
            <Resizable.Handle intersection />
            <Resizable.Panel id="bottom" min={10}>
              Bottom
            </Resizable.Panel>
          </Resizable.Root>
        </Resizable.Panel>
      </Resizable.Root>
    ))

    const left = container.querySelector<HTMLElement>('#left')!
    const right = container.querySelector<HTMLElement>('#right')!
    const top = container.querySelector<HTMLElement>('#top')!
    const bottom = container.querySelector<HTMLElement>('#bottom')!
    const [outerHandle, innerHandle] = getAllByRole('separator')

    setRect(left, createRect({ top: 0, bottom: 500, left: 0, right: 400 }))
    setRect(outerHandle!, createRect({ top: 0, bottom: 500, left: 400, right: 406 }))
    setRect(right, createRect({ top: 0, bottom: 500, left: 406, right: 1006 }))

    setRect(top, createRect({ top: 0, bottom: 250, left: 406, right: 1006 }))
    setRect(innerHandle!, createRect({ top: 250, bottom: 256, left: 406, right: 1006 }))
    setRect(bottom, createRect({ top: 256, bottom: 506, left: 406, right: 1006 }))

    // Drag directly from the outer vertical handle at the mid-span T-junction (y=253)
    dragHandle(outerHandle!, { x: 403, y: 253 }, { x: 503, y: 303 })

    expect(panelBasis(left)).toBeCloseTo(50, 3)
    expect(panelBasis(right)).toBeCloseTo(50, 3)
    expect(panelBasis(top)).toBeCloseTo(60, 3)
    expect(panelBasis(bottom)).toBeCloseTo(40, 3)
  })

  it('coalesces rapid pointermove events within a frame and flushes pending delta on pointerup', () => {
    const queuedFrames: Array<FrameRequestCallback> = []
    const originalRaf = window.requestAnimationFrame
    const originalCancelRaf = window.cancelAnimationFrame
    let nextRafId = 1

    window.requestAnimationFrame = vi.fn<(cb: FrameRequestCallback) => number>((cb) => {
      queuedFrames.push(cb)
      return nextRafId++
    })
    window.cancelAnimationFrame = vi.fn<(handle: number) => void>()

    try {
      const onValueChange =
        vi.fn<(layout: ResizableLayout, details: ResizableRootChangeEventDetails) => void>()

      const { container, getByRole } = render(() => (
        <Resizable.Root defaultValue={{ a: 50, b: 50 }} onValueChange={onValueChange}>
          <Resizable.Panel id="a">A</Resizable.Panel>
          <Resizable.Handle />
          <Resizable.Panel id="b">B</Resizable.Panel>
        </Resizable.Root>
      ))

      const panelA = container.querySelector<HTMLElement>('#a')!
      const panelB = container.querySelector<HTMLElement>('#b')!
      setPanelSizes([panelA, panelB], 500)

      const handle = getByRole('separator')
      fireEvent.pointerDown(handle, { clientX: 500, clientY: 10, pointerId: 1 })

      // Leading move applies immediately and schedules a frame
      fireEvent.pointerMove(window, { clientX: 520, clientY: 10, pointerId: 1 })
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(panelBasis(panelA)).toBeCloseTo(52, 3)

      // Subsequent moves before the next frame are coalesced
      fireEvent.pointerMove(window, { clientX: 550, clientY: 10, pointerId: 1 })
      fireEvent.pointerMove(window, { clientX: 580, clientY: 10, pointerId: 1 })
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(panelBasis(panelA)).toBeCloseTo(52, 3)

      // Flushing the animation frame applies the combined +60px delta in a single update
      const frame = queuedFrames.shift()
      frame?.(16)
      flush()
      expect(onValueChange).toHaveBeenCalledTimes(2)
      expect(panelBasis(panelA)).toBeCloseTo(58, 3)

      // Move after frame schedules a new frame, then pointerup flushes it losslessly
      fireEvent.pointerMove(window, { clientX: 600, clientY: 10, pointerId: 1 })
      fireEvent.pointerMove(window, { clientX: 620, clientY: 10, pointerId: 1 })
      fireEvent.pointerUp(window, { clientX: 620, clientY: 10, pointerId: 1 })
      expect(panelBasis(panelA)).toBeCloseTo(62, 3)
      expect(panelBasis(panelB)).toBeCloseTo(38, 3)
    } finally {
      window.requestAnimationFrame = originalRaf
      window.cancelAnimationFrame = originalCancelRaf
    }
  })

  it('clears data-transitioning on the next animation frame when no flex-basis transition runs', () => {
    const queuedFrames = new Map<number, FrameRequestCallback>()
    const originalRaf = window.requestAnimationFrame
    const originalCancelRaf = window.cancelAnimationFrame
    let nextRafId = 1

    window.requestAnimationFrame = vi.fn<(cb: FrameRequestCallback) => number>((cb) => {
      const id = nextRafId++
      queuedFrames.set(id, cb)
      return id
    })
    window.cancelAnimationFrame = vi.fn<(handle: number) => void>((handle) => {
      queuedFrames.delete(handle)
    })

    try {
      let actions: ResizablePanelActions | undefined
      const { container } = render(() => (
        <Resizable.Root defaultValue={{ a: 40, b: 60 }}>
          <Resizable.Panel
            id="a"
            collapsible
            min={20}
            actionsRef={(api) => {
              actions = api
            }}
          >
            A
          </Resizable.Panel>
          <Resizable.Handle />
          <Resizable.Panel id="b">B</Resizable.Panel>
        </Resizable.Root>
      ))

      const panelA = container.querySelector<HTMLElement>('#a')!
      Object.defineProperty(panelA, 'getAnimations', {
        configurable: true,
        value: () => [],
      })

      actions!.collapse()
      flush()
      expect(panelA.hasAttribute('data-transitioning')).toBe(true)

      const pending = Array.from(queuedFrames.values())
      queuedFrames.clear()
      for (const cb of pending) {
        cb(16)
      }
      flush()
      expect(panelA.hasAttribute('data-transitioning')).toBe(false)
    } finally {
      window.requestAnimationFrame = originalRaf
      window.cancelAnimationFrame = originalCancelRaf
    }
  })

  it('settles active flex-basis transitions and ignores stale cancellations from interrupted toggles', async () => {
    const queuedFrames = new Map<number, FrameRequestCallback>()
    const originalRaf = window.requestAnimationFrame
    const originalCancelRaf = window.cancelAnimationFrame
    let nextRafId = 1

    window.requestAnimationFrame = vi.fn<(cb: FrameRequestCallback) => number>((cb) => {
      const id = nextRafId++
      queuedFrames.set(id, cb)
      return id
    })
    window.cancelAnimationFrame = vi.fn<(handle: number) => void>((handle) => {
      queuedFrames.delete(handle)
    })

    try {
      let actions: ResizablePanelActions | undefined
      const { container } = render(() => (
        <Resizable.Root defaultValue={{ a: 40, b: 60 }}>
          <Resizable.Panel
            id="a"
            collapsible
            min={20}
            actionsRef={(api) => {
              actions = api
            }}
          >
            A
          </Resizable.Panel>
          <Resizable.Handle />
          <Resizable.Panel id="b">B</Resizable.Panel>
        </Resizable.Root>
      ))

      const panelA = container.querySelector<HTMLElement>('#a')!

      let rejectFirst!: (reason?: unknown) => void
      const firstFinished = new Promise<void>((_, reject) => {
        rejectFirst = reject
      })
      const firstAnimation = {
        transitionProperty: 'flex-basis',
        playState: 'running',
        finished: firstFinished,
      }

      let resolveSecond!: () => void
      const secondFinished = new Promise<void>((resolve) => {
        resolveSecond = resolve
      })
      const secondAnimation = {
        transitionProperty: 'flex-basis',
        playState: 'running',
        finished: secondFinished,
      }

      let activeAnimations: Array<unknown> = [firstAnimation]
      Object.defineProperty(panelA, 'getAnimations', {
        configurable: true,
        value: () => activeAnimations,
      })

      // First toggle starts a running flex-basis transition
      actions!.collapse()
      flush()
      expect(panelA.hasAttribute('data-transitioning')).toBe(true)

      const pending = Array.from(queuedFrames.values())
      queuedFrames.clear()
      for (const cb of pending) {
        cb(16)
      }
      flush()
      expect(panelA.hasAttribute('data-transitioning')).toBe(true)

      // Interrupt mid-flight with a second toggle; old transition cancels while new one runs
      activeAnimations = [secondAnimation]
      actions!.expand()
      flush()

      rejectFirst(new DOMException('aborted', 'AbortError'))
      const staleCancel = new Event('transitioncancel', { bubbles: true })
      Object.defineProperty(staleCancel, 'propertyName', { value: 'flex-basis' })
      panelA.dispatchEvent(staleCancel)

      const nextFrames = Array.from(queuedFrames.values())
      queuedFrames.clear()
      for (const cb of nextFrames) {
        cb(32)
      }
      await Promise.resolve()
      await Promise.resolve()
      flush()

      // Newer toggle must still be marked transitioning
      expect(panelA.hasAttribute('data-transitioning')).toBe(true)

      // Once the newer transition finishes, data-transitioning clears
      secondAnimation.playState = 'finished'
      activeAnimations = []
      resolveSecond()
      await Promise.resolve()
      await Promise.resolve()
      flush()

      expect(panelA.hasAttribute('data-transitioning')).toBe(false)
    } finally {
      window.requestAnimationFrame = originalRaf
      window.cancelAnimationFrame = originalCancelRaf
    }
  })

  it('applies collapsible snap thresholds on keyboard resize', () => {
    const { container, getByRole } = render(() => (
      <Resizable.Root defaultValue={{ nav: 20, main: 80 }} step={10}>
        <Resizable.Panel id="nav" min={20} collapsible collapsedSize={5}>
          Nav
        </Resizable.Panel>
        <Resizable.Handle />
        <Resizable.Panel id="main">Main</Resizable.Panel>
      </Resizable.Root>
    ))

    const nav = container.querySelector<HTMLElement>('#nav')!
    const handle = getByRole('separator')

    fireEvent.keyDown(handle, { key: 'ArrowLeft' })
    expect(panelBasis(nav)).toBeCloseTo(5, 3)
    expect(nav.hasAttribute('data-collapsed')).toBe(true)

    fireEvent.keyDown(handle, { key: 'ArrowRight' })
    expect(panelBasis(nav)).toBeCloseTo(20, 3)
    expect(nav.hasAttribute('data-expanded')).toBe(true)
  })
})

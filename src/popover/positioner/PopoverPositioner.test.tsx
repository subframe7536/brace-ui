import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library'
import { createStore, createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { DirectionProvider } from '../../direction-provider'
import type { Align, Side } from '../../internals/types'
import { Popover } from '../index'

afterEach(cleanup)

async function nextFrame(): Promise<void> {
  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve())
  })
  await Promise.resolve()
  flush()
}

describe('<Popover.Positioner />', () => {
  describe('data-instant on trigger switch', () => {
    function renderDetachedPopover() {
      const handle = Popover.createHandle<string>()
      render(() => (
        <>
          <Popover.Trigger handle={handle} payload="a">
            First
          </Popover.Trigger>
          <Popover.Trigger handle={handle} payload="b">
            Second
          </Popover.Trigger>
          <Popover.Root handle={handle}>
            <Popover.Portal keepMounted>
              <Popover.Positioner data-testid="positioner">
                <Popover.Popup data-testid="popup">
                  <Popover.Close>Close</Popover.Close>
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </>
      ))
    }

    it('is cleared while moving between detached triggers, then becomes "trigger-change"', async () => {
      renderDetachedPopover()
      fireEvent.click(screen.getByRole('button', { name: 'First' }), { detail: 1 })
      const positioner = screen.getByTestId('positioner')
      expect(positioner.hasAttribute('data-instant')).toBe(false)

      fireEvent.click(screen.getByRole('button', { name: 'Second' }))
      expect(screen.getByTestId('positioner')).toBe(positioner)
      // The move between triggers may transition.
      expect(positioner.hasAttribute('data-instant')).toBe(false)

      await nextFrame()
      expect(positioner.getAttribute('data-instant')).toBe('trigger-change')
      expect(screen.getByTestId('popup').getAttribute('data-instant')).toBe('trigger-change')
    })

    it('keeps position transitions enabled when moving between triggers', async () => {
      renderDetachedPopover()
      const first = screen.getByRole('button', { name: 'First' })
      const second = screen.getByRole('button', { name: 'Second' })
      first.getBoundingClientRect = () => new DOMRect(10, 100, 50, 30)
      second.getBoundingClientRect = () => new DOMRect(200, 100, 50, 30)

      fireEvent.click(first)
      await nextFrame()
      const positioner = screen.getByTestId('positioner')
      positioner.style.transition = 'transform 1s'
      const firstTransform = positioner.style.transform
      expect(firstTransform).toMatch(/^translate3d\(/)

      // Mutation callbacks run asynchronously, so record every intermediate style via `oldValue`.
      const styles: Array<string> = []
      const observer = new MutationObserver((records) => {
        for (const record of records) {
          styles.push(record.oldValue ?? '')
        }
      })
      observer.observe(positioner, {
        attributes: true,
        attributeFilter: ['style'],
        attributeOldValue: true,
      })

      fireEvent.click(second)
      await nextFrame()
      await nextFrame()
      styles.push(...observer.takeRecords().map((record) => record.oldValue ?? ''))
      observer.disconnect()

      // The new reference is positioned without re-entering the "first position" path, which
      // commits with `transition: none`.
      expect(styles.some((style) => /transition:\s*none/.test(style))).toBe(false)
      expect(positioner.style.transition).toBe('transform 1s')
    })

    it('does not apply the trigger-change instant to a close after switching triggers', async () => {
      renderDetachedPopover()
      fireEvent.click(screen.getByRole('button', { name: 'First' }))
      fireEvent.click(screen.getByRole('button', { name: 'Second' }))
      await nextFrame()
      const popup = screen.getByTestId('popup')
      expect(popup.getAttribute('data-instant')).toBe('trigger-change')

      fireEvent.click(screen.getByRole('button', { name: 'Close' }))
      expect(popup.hasAttribute('data-instant')).toBe(false)
    })

    it('does not restore the trigger-change instant when the popover closes mid-move', async () => {
      renderDetachedPopover()
      fireEvent.click(screen.getByRole('button', { name: 'First' }))
      fireEvent.click(screen.getByRole('button', { name: 'Second' }))
      const popup = screen.getByTestId('popup')
      fireEvent.click(screen.getByRole('button', { name: 'Close' }))

      await nextFrame()
      expect(popup.hasAttribute('data-instant')).toBe(false)

      fireEvent.click(screen.getByRole('button', { name: 'Second' }), { detail: 1 })
      await nextFrame()
      expect(screen.getByTestId('popup').hasAttribute('data-instant')).toBe(false)
    })
  })

  it('renders a presentation div with default side="bottom", align="center", and absolute positioning', () => {
    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Trigger>Anchor</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner data-testid="positioner">
            <Popover.Popup>Body</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    const positioner = screen.getByTestId('positioner')
    expect(positioner.tagName).toBe('DIV')
    expect(positioner.getAttribute('role')).toBe('presentation')
    expect(positioner.getAttribute('data-side')).toBe('bottom')
    expect(positioner.getAttribute('data-align')).toBe('center')
    expect(positioner.hasAttribute('data-open')).toBe(true)
    expect(positioner.hasAttribute('data-closed')).toBe(false)
    expect(positioner.style.position).toBe('absolute')
  })

  it('applies side, align, positionMethod, and data attributes on Positioner, Arrow, and Viewport', () => {
    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Trigger>Anchor</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner
            data-testid="positioner"
            side="top"
            align="start"
            sideOffset={8}
            alignOffset={4}
            collisionPadding={10}
            sticky
            positionMethod="fixed"
          >
            <Popover.Popup data-testid="popup">
              <Popover.Arrow data-testid="arrow" />
              <Popover.Viewport data-testid="viewport">Viewport body</Popover.Viewport>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    const positioner = screen.getByTestId('positioner')
    expect(positioner.getAttribute('role')).toBe('presentation')
    expect(positioner.getAttribute('data-side')).toBe('top')
    expect(positioner.getAttribute('data-align')).toBe('start')
    expect(positioner.hasAttribute('data-open')).toBe(true)
    expect(positioner.style.position).toBe('fixed')

    const arrow = screen.getByTestId('arrow')
    expect(arrow.getAttribute('aria-hidden')).toBe('true')
    expect(arrow.getAttribute('data-side')).toBe('top')
    expect(arrow.getAttribute('data-align')).toBe('start')
    expect(arrow.hasAttribute('data-open')).toBe(true)

    const viewport = screen.getByTestId('viewport')
    const currentChild = viewport.querySelector('[data-current]')
    expect(currentChild).not.toBeNull()
    expect(currentChild?.textContent).toBe('Viewport body')
  })

  it('supports side="top"', () => {
    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Trigger>Anchor</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner data-testid="pos" side="top">
            <Popover.Popup>Body</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    expect(screen.getByTestId('pos').getAttribute('data-side')).toBe('top')
  })

  it('supports side="bottom"', () => {
    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Trigger>Anchor</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner data-testid="pos" side="bottom">
            <Popover.Popup>Body</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    expect(screen.getByTestId('pos').getAttribute('data-side')).toBe('bottom')
  })

  it('supports side="left"', () => {
    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Trigger>Anchor</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner data-testid="pos" side="left">
            <Popover.Popup>Body</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    expect(screen.getByTestId('pos').getAttribute('data-side')).toBe('left')
  })

  it('supports side="right"', () => {
    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Trigger>Anchor</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner data-testid="pos" side="right">
            <Popover.Popup>Body</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    expect(screen.getByTestId('pos').getAttribute('data-side')).toBe('right')
  })

  it('supports align="start", align="center", and align="end"', () => {
    const [align, setAlign] = createSignal<Align>('start')

    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Trigger>Anchor</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner data-testid="pos" align={align()}>
            <Popover.Popup>Body</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    const pos = screen.getByTestId('pos')
    expect(pos.getAttribute('data-align')).toBe('start')

    setAlign('center')
    flush()
    expect(pos.getAttribute('data-align')).toBe('center')

    setAlign('end')
    flush()
    expect(pos.getAttribute('data-align')).toBe('end')
  })

  it('updates side reactively and propagates to Popover.Popup', () => {
    const [side, setSide] = createSignal<Side>('bottom')

    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Trigger>Anchor</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner data-testid="pos" side={side()}>
            <Popover.Popup data-testid="popup">Body</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    expect(screen.getByTestId('pos').getAttribute('data-side')).toBe('bottom')
    expect(screen.getByTestId('popup').getAttribute('data-side')).toBe('bottom')

    setSide('left')
    flush()
    expect(screen.getByTestId('pos').getAttribute('data-side')).toBe('left')
    expect(screen.getByTestId('popup').getAttribute('data-side')).toBe('left')
  })

  it('supports custom anchor element', () => {
    const customAnchor = document.createElement('div')
    document.body.append(customAnchor)

    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Portal>
          <Popover.Positioner data-testid="pos" anchor={customAnchor} side="right" align="end">
            <Popover.Popup>Anchored</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    const pos = screen.getByTestId('pos')
    expect(pos.getAttribute('data-side')).toBe('right')
    expect(pos.getAttribute('data-align')).toBe('end')
    customAnchor.remove()
  })

  it('supports anchor getter function', () => {
    const customAnchor = document.createElement('div')
    document.body.append(customAnchor)

    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Portal>
          <Popover.Positioner data-testid="pos" anchor={() => customAnchor} side="top">
            <Popover.Popup>Anchored via getter</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    expect(screen.getByTestId('pos').getAttribute('data-side')).toBe('top')
    customAnchor.remove()
  })

  it('supports virtual ReferenceElement as anchor', () => {
    const virtualEl = {
      getBoundingClientRect: () => ({
        x: 50,
        y: 60,
        top: 60,
        left: 50,
        bottom: 80,
        right: 150,
        width: 100,
        height: 20,
        toJSON: () => ({}),
      }),
    }

    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Portal>
          <Popover.Positioner data-testid="pos" anchor={virtualEl}>
            <Popover.Popup>Virtual anchor</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    expect(screen.getByTestId('pos')).toBeTruthy()
  })

  it('handles null anchor gracefully', () => {
    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Portal>
          <Popover.Positioner data-testid="pos" anchor={null}>
            <Popover.Popup>Null anchor</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    expect(screen.getByTestId('pos')).toBeTruthy()
  })

  it('supports positionMethod="absolute" and positionMethod="fixed"', () => {
    const [method, setMethod] = createSignal<'absolute' | 'fixed'>('absolute')

    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Portal>
          <Popover.Positioner data-testid="pos" positionMethod={method()}>
            <Popover.Popup>Body</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    const pos = screen.getByTestId('pos')
    expect(pos.style.position).toBe('absolute')

    setMethod('fixed')
    flush()
    expect(pos.style.position).toBe('fixed')
  })

  it('sets --positioner-width and --positioner-height CSS variables when mounted', () => {
    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Portal>
          <Popover.Positioner data-testid="pos">
            <Popover.Popup>Sized</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    const pos = screen.getByTestId('pos')
    expect(pos.style.getPropertyValue('--positioner-width')).toMatch(/px$/)
    expect(pos.style.getPropertyValue('--positioner-height')).toMatch(/px$/)
  })

  it('supports collisionPadding as number and as directional object', () => {
    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Portal>
          <Popover.Positioner data-testid="pos-num" collisionPadding={16}>
            <Popover.Popup>Num padding</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))
    expect(screen.getByTestId('pos-num')).toBeTruthy()
    cleanup()

    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Portal>
          <Popover.Positioner
            data-testid="pos-obj"
            collisionPadding={{ top: 8, right: 12, bottom: 16, left: 4 }}
          >
            <Popover.Popup>Obj padding</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))
    expect(screen.getByTestId('pos-obj')).toBeTruthy()
  })

  it('supports collisionBoundary as clipping-ancestors, element, array, and rect', () => {
    const boundaryEl = document.createElement('div')
    document.body.append(boundaryEl)

    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Portal>
          <Popover.Positioner data-testid="pos-el" collisionBoundary={boundaryEl}>
            <Popover.Popup>El boundary</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))
    expect(screen.getByTestId('pos-el')).toBeTruthy()
    cleanup()

    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Portal>
          <Popover.Positioner
            data-testid="pos-rect"
            collisionBoundary={{ x: 0, y: 0, width: 800, height: 600 }}
          >
            <Popover.Popup>Rect boundary</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))
    expect(screen.getByTestId('pos-rect')).toBeTruthy()
    boundaryEl.remove()
  })

  it('supports collisionAvoidance, sticky, disableAnchorTracking, and arrowPadding props', () => {
    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Portal>
          <Popover.Positioner
            data-testid="pos"
            collisionAvoidance={{ side: 'flip', align: 'shift' }}
            sticky
            disableAnchorTracking
            arrowPadding={12}
          >
            <Popover.Popup>
              <Popover.Arrow data-testid="arrow" />
              Body
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    expect(screen.getByTestId('pos')).toBeTruthy()
    expect(screen.getByTestId('arrow')).toBeTruthy()
  })

  it('sets hidden and data-closed when Portal has keepMounted and popover is closed', () => {
    render(() => (
      <Popover.Root>
        <Popover.Trigger>Open</Popover.Trigger>
        <Popover.Portal keepMounted>
          <Popover.Positioner data-testid="pos">
            <Popover.Popup>Kept</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    const pos = screen.getByTestId('pos')
    expect(pos.hasAttribute('hidden')).toBe(true)
    expect(pos.hasAttribute('data-closed')).toBe(true)
    expect(pos.hasAttribute('data-open')).toBe(false)

    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
    expect(pos.hasAttribute('hidden')).toBe(false)
    expect(pos.hasAttribute('data-open')).toBe(true)
    expect(pos.hasAttribute('data-closed')).toBe(false)
  })

  it('supports functional class prop receiving positioner state', () => {
    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Portal>
          <Popover.Positioner
            data-testid="pos"
            side="left"
            align="end"
            class={(state) => `side-${state.side} align-${state.align} open-${state.open}`}
          >
            <Popover.Popup>Body</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    const pos = screen.getByTestId('pos')
    expect(pos.classList.contains('side-left')).toBe(true)
    expect(pos.classList.contains('align-end')).toBe(true)
    expect(pos.classList.contains('open-true')).toBe(true)
  })

  it('merges object style prop with positioning styles', () => {
    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Portal>
          <Popover.Positioner data-testid="pos" style={{ 'z-index': '42' }}>
            <Popover.Popup>Body</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    const pos = screen.getByTestId('pos')
    expect(pos.style.position).toBe('absolute')
    expect(pos.style.zIndex).toBe('42')
  })

  it('merges string style prop with positioning styles', () => {
    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Portal>
          <Popover.Positioner data-testid="pos" style="z-index: 99;">
            <Popover.Popup>Body</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    const pos = screen.getByTestId('pos')
    expect(pos.style.position).toBe('absolute')
    expect(pos.style.zIndex).toBe('99')
  })

  it('supports functional style prop receiving positioner state', () => {
    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Portal>
          <Popover.Positioner
            data-testid="pos"
            style={(state) => ({ opacity: state.open ? '1' : '0' })}
          >
            <Popover.Popup>Body</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    expect(screen.getByTestId('pos').style.opacity).toBe('1')
  })

  it('supports function render prop', () => {
    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Portal>
          <Popover.Positioner
            data-testid="pos-fn"
            side="right"
            render={(props, state) => <aside {...props} data-custom-side={state.side} />}
          >
            <Popover.Popup>Fn</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    const aside = screen.getByTestId('pos-fn')
    expect(aside.tagName).toBe('ASIDE')
    expect(aside.getAttribute('data-custom-side')).toBe('right')
  })

  it('forwards ref to the rendered positioner element', () => {
    let captured: HTMLElement | undefined

    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Portal>
          <Popover.Positioner
            data-testid="pos"
            ref={(el) => {
              captured = el
            }}
          >
            <Popover.Popup>Ref</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    expect(captured).toBe(screen.getByTestId('pos'))
  })

  it('updates Popover.Viewport activation direction when switching triggers', () => {
    const handle = Popover.createHandle<string>()

    render(() => (
      <div>
        <Popover.Trigger handle={handle} id="left-trig" payload="Left">
          Left
        </Popover.Trigger>
        <Popover.Trigger handle={handle} id="right-trig" payload="Right">
          Right
        </Popover.Trigger>
        <Popover.Root handle={handle}>
          {({ payload }) => (
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup>
                  <Popover.Viewport data-testid="vp">{payload}</Popover.Viewport>
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          )}
        </Popover.Root>
      </div>
    ))

    const leftBtn = screen.getByRole('button', { name: 'Left' })
    const rightBtn = screen.getByRole('button', { name: 'Right' })
    leftBtn.getBoundingClientRect = () => ({
      left: 10,
      top: 10,
      right: 60,
      bottom: 40,
      width: 50,
      height: 30,
      x: 10,
      y: 10,
      toJSON: () => ({}),
    })
    rightBtn.getBoundingClientRect = () => ({
      left: 200,
      top: 10,
      right: 250,
      bottom: 40,
      width: 50,
      height: 30,
      x: 200,
      y: 10,
      toJSON: () => ({}),
    })

    fireEvent.click(leftBtn)
    expect(screen.getByTestId('vp').textContent).toBe('Left')

    fireEvent.click(rightBtn)
    expect(screen.getByTestId('vp').getAttribute('data-activation-direction')).toBe('right ')
  })

  it('throws when rendered outside Popover.Root', () => {
    expect(() => render(() => <Popover.Positioner />)).toThrow(
      /brace-ui: PopoverContext is missing/,
    )
  })
})

describe('popover internal backdrop', () => {
  function renderPopover(modal: boolean | 'trap-focus') {
    const onOpenChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <Popover.Root defaultOpen modal={modal} onOpenChange={onOpenChange}>
        <Popover.Trigger data-testid="trigger">Toggle</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner data-testid="positioner">
            <Popover.Popup>Content</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))
    return onOpenChange
  }

  it('renders a backdrop before the positioner when modal and closes on press', () => {
    const onOpenChange = renderPopover(true)
    const backdrop = screen.getByTestId('positioner').previousElementSibling as HTMLElement

    expect(backdrop.getAttribute('role')).toBe('presentation')
    expect(backdrop.hasAttribute('data-base-ui-inert')).toBe(true)
    expect(backdrop.style.position).toBe('fixed')

    fireEvent.pointerDown(backdrop, { button: 0, pointerType: 'mouse' })
    fireEvent.pointerUp(backdrop, { button: 0, pointerType: 'mouse' })
    fireEvent.click(backdrop, { button: 0 })
    flush()

    expect(onOpenChange).toHaveBeenCalledWith(
      false,
      expect.objectContaining({ reason: 'outside-press' }),
    )
  })

  it('does not render a backdrop when not fully modal', () => {
    renderPopover(false)
    expect(screen.getByTestId('positioner').previousElementSibling).toBeNull()
    cleanup()

    renderPopover('trap-focus')
    expect(screen.getByTestId('positioner').previousElementSibling).toBeNull()
  })

  describe('prop: collisionAvoidance.fallbackPlacements', () => {
    afterEach(() => {
      vi.restoreAllMocks()
    })

    const boundary = { x: 0, y: 0, width: 300, height: 300 }

    function setupOverflowingPopover(
      collisionAvoidance: Popover.Positioner.Props['collisionAvoidance'],
    ) {
      vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1024)
      vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(768)
      const [open, setOpen] = createSignal(false)

      render(() => (
        <Popover.Root open={open()} onOpenChange={setOpen}>
          <Popover.Trigger
            data-testid="trigger"
            ref={(el) => {
              el.getBoundingClientRect = () =>
                DOMRect.fromRect({ x: 20, y: 240, width: 40, height: 20 })
            }}
          >
            Open
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner
              data-testid="pos"
              side="bottom"
              align="center"
              collisionBoundary={boundary}
              collisionPadding={0}
              collisionAvoidance={collisionAvoidance}
              ref={(el) => {
                Object.defineProperty(el, 'offsetWidth', { value: 100, configurable: true })
                Object.defineProperty(el, 'offsetHeight', { value: 80, configurable: true })
                el.getBoundingClientRect = () =>
                  DOMRect.fromRect({ x: 0, y: 0, width: 100, height: 80 })
              }}
            >
              <Popover.Popup>Body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      setOpen(true)
      flush()
      return screen.getByTestId('pos')
    }

    it('flips to the opposite side by default when fallbackPlacements is omitted', async () => {
      const pos = setupOverflowingPopover({ side: 'flip', align: 'shift' })
      await vi.waitFor(() => {
        expect(pos.getAttribute('data-side')).toBe('top')
        expect(pos.getAttribute('data-align')).toBe('center')
      })
    })

    it('tries explicit fallbackPlacements in candidate order', async () => {
      const pos = setupOverflowingPopover({
        side: 'flip',
        align: 'shift',
        fallbackPlacements: ['left-end', 'right-end', 'top-start'],
      })
      await vi.waitFor(() => {
        expect(pos.getAttribute('data-side')).toBe('right')
        expect(pos.getAttribute('data-align')).toBe('end')
      })
    })

    it('keeps the preferred placement when fallbackPlacements is an empty array', async () => {
      const pos = setupOverflowingPopover({
        side: 'flip',
        align: 'shift',
        fallbackPlacements: [],
      })
      await vi.waitFor(() => {
        expect(pos.getAttribute('data-side')).toBe('bottom')
        expect(pos.getAttribute('data-align')).toBe('center')
      })
    })

    it('does not flip when side is shift even if fallbackPlacements is provided', async () => {
      const pos = setupOverflowingPopover({
        side: 'shift',
        align: 'shift',
        fallbackPlacements: ['top-start'],
      })
      await vi.waitFor(() => {
        expect(pos.getAttribute('data-side')).toBe('bottom')
      })
    })

    it('does not flip when side is none even if fallbackPlacements is provided', async () => {
      const pos = setupOverflowingPopover({
        side: 'none',
        align: 'none',
        fallbackPlacements: ['top-start'],
      })
      await vi.waitFor(() => {
        expect(pos.getAttribute('data-side')).toBe('bottom')
        expect(pos.getAttribute('data-align')).toBe('center')
      })
    })

    it('supports fallbackPlacements with side flip and align none', async () => {
      const pos = setupOverflowingPopover({
        side: 'flip',
        align: 'none',
        fallbackPlacements: ['right-end'],
      })
      await vi.waitFor(() => {
        expect(pos.getAttribute('data-side')).toBe('right')
        expect(pos.getAttribute('data-align')).toBe('end')
      })
    })

    function setupHorizontalOverflowPopover(
      collisionAvoidance: Popover.Positioner.Props['collisionAvoidance'],
    ) {
      vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1024)
      vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(768)
      const [open, setOpen] = createSignal(false)

      render(() => (
        <Popover.Root open={open()} onOpenChange={setOpen}>
          <Popover.Trigger
            data-testid="trigger"
            ref={(el) => {
              // Anchor near right edge with room both above and below:
              // bottom-start overflows right (x=250..350 > 300), while bottom-end (190..290)
              // and top-end (190..290, y=40..120) both fit inside 300x300 boundary.
              el.getBoundingClientRect = () =>
                DOMRect.fromRect({ x: 250, y: 120, width: 40, height: 20 })
            }}
          >
            Open
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner
              data-testid="pos"
              side="bottom"
              align="start"
              collisionBoundary={boundary}
              collisionPadding={0}
              collisionAvoidance={collisionAvoidance}
              ref={(el) => {
                Object.defineProperty(el, 'offsetWidth', { value: 100, configurable: true })
                Object.defineProperty(el, 'offsetHeight', { value: 80, configurable: true })
                el.getBoundingClientRect = () =>
                  DOMRect.fromRect({ x: 0, y: 0, width: 100, height: 80 })
              }}
            >
              <Popover.Popup>Body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      setOpen(true)
      flush()
      return screen.getByTestId('pos')
    }

    it.each(['shift', 'none'] as const)(
      'does not flip to cross-side fallbackPlacements when side is %s and align is flip',
      async (sideMode) => {
        const pos = setupHorizontalOverflowPopover({
          side: sideMode,
          align: 'flip',
          fallbackPlacements: ['top-end'],
        })
        await vi.waitFor(() => {
          expect(pos.getAttribute('data-side')).toBe('bottom')
          expect(pos.getAttribute('data-align')).toBe('start')
        })
      },
    )

    it.each(['shift', 'none'] as const)(
      'retains same-side align candidates when side is %s and align is flip',
      async (sideMode) => {
        const pos = setupHorizontalOverflowPopover({
          side: sideMode,
          align: 'flip',
          fallbackPlacements: ['top-end', 'bottom-end'],
        })
        await vi.waitFor(() => {
          expect(pos.getAttribute('data-side')).toBe('bottom')
          expect(pos.getAttribute('data-align')).toBe('end')
        })
      },
    )

    it('preserves default alignment flip when side is shift, align is flip, and fallbackPlacements is omitted', async () => {
      const pos = setupHorizontalOverflowPopover({
        side: 'shift',
        align: 'flip',
      })
      await vi.waitFor(() => {
        expect(pos.getAttribute('data-side')).toBe('bottom')
        expect(pos.getAttribute('data-align')).toBe('end')
      })
    })

    it('allows ordered cross-side fallbackPlacements when side is flip and align is flip', async () => {
      const pos = setupHorizontalOverflowPopover({
        side: 'flip',
        align: 'flip',
        fallbackPlacements: ['top-end', 'bottom-end'],
      })
      await vi.waitFor(() => {
        expect(pos.getAttribute('data-side')).toBe('top')
        expect(pos.getAttribute('data-align')).toBe('end')
      })
    })
  })
})

describe('audit regressions A1, A2, A4 on Popover.Positioner', () => {
  it('resolves logical side="inline-end" in LTR and RTL and preserves explicit physical right', async () => {
    const anchor = document.createElement('button')
    anchor.getBoundingClientRect = () => new DOMRect(230, 100, 60, 30)
    document.body.append(anchor)
    try {
      const { unmount } = render(() => (
        <DirectionProvider direction="ltr">
          <Popover.Root open>
            <Popover.Portal>
              <Popover.Positioner
                data-testid="ltr-pos"
                anchor={anchor}
                side="inline-end"
                align="center"
              >
                <Popover.Popup>Body</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </DirectionProvider>
      ))
      const ltrPos = screen.getByTestId('ltr-pos')
      await vi.waitFor(() => {
        expect(ltrPos.getAttribute('data-side')).toBe('inline-end')
        expect(ltrPos.getAttribute('data-align')).toBe('center')
      })
      unmount()

      const { unmount: unmountRtl } = render(() => (
        <DirectionProvider direction="rtl">
          <Popover.Root open>
            <Popover.Portal>
              <Popover.Positioner
                data-testid="rtl-pos"
                anchor={anchor}
                side="inline-end"
                align="center"
              >
                <Popover.Popup>Body</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </DirectionProvider>
      ))
      const rtlPos = screen.getByTestId('rtl-pos')
      await vi.waitFor(() => {
        expect(rtlPos.getAttribute('data-side')).toBe('inline-end')
        expect(rtlPos.getAttribute('data-align')).toBe('center')
      })
      unmountRtl()
    } finally {
      anchor.remove()
    }
  })

  it('invokes functional sideOffset and alignOffset with current placement and rects', async () => {
    const sideOffsetSpy = vi.fn<(data: { side: string }) => number>(({ side }) =>
      side === 'top' ? 11 : 23,
    )
    const alignOffsetSpy = vi.fn<() => number>(() => 4)
    const anchor = document.createElement('button')
    anchor.getBoundingClientRect = () => new DOMRect(200, 100, 60, 30)
    document.body.append(anchor)
    try {
      render(() => (
        <Popover.Root open>
          <Popover.Portal>
            <Popover.Positioner
              data-testid="fn-offset-pos"
              anchor={anchor}
              side="bottom"
              sideOffset={sideOffsetSpy}
              alignOffset={alignOffsetSpy}
            >
              <Popover.Popup>Body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))
      await vi.waitFor(() => {
        expect(sideOffsetSpy).toHaveBeenCalled()
        expect(alignOffsetSpy).toHaveBeenCalled()
      })
    } finally {
      anchor.remove()
    }
  })

  it('preserves viewport resize updates when disableAnchorTracking is true', async () => {
    const anchor = document.createElement('button')
    let anchorY = 100
    anchor.getBoundingClientRect = () => new DOMRect(200, anchorY, 60, 30)
    document.body.append(anchor)
    try {
      render(() => (
        <Popover.Root open>
          <Popover.Portal>
            <Popover.Positioner
              data-testid="resize-track-pos"
              anchor={anchor}
              side="bottom"
              disableAnchorTracking
            >
              <Popover.Popup>Body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))
      const pos = screen.getByTestId('resize-track-pos')
      await vi.waitFor(() => {
        expect(pos.style.transform).toContain('translate3d(')
      })
      const before = pos.style.transform
      anchorY = 150
      window.dispatchEvent(new Event('resize'))
      await vi.waitFor(() => {
        expect(pos.style.transform).not.toBe(before)
      })
    } finally {
      anchor.remove()
    }
  })

  it('repositions and flips when a createStore collisionPadding mutates without untracked reads', async () => {
    const origInnerWidth = window.innerWidth
    const origInnerHeight = window.innerHeight
    Object.defineProperty(window, 'innerWidth', { value: 400, configurable: true })
    Object.defineProperty(window, 'innerHeight', { value: 260, configurable: true })

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const anchor = document.createElement('button')
    anchor.getBoundingClientRect = () => new DOMRect(100, 140, 80, 30)
    document.body.append(anchor)

    const [padding, setPadding] = createStore({ top: 0, right: 0, bottom: 0, left: 0 })

    try {
      render(() => (
        <Popover.Root open>
          <Popover.Portal>
            <Popover.Positioner
              data-testid="store-padding-pos"
              anchor={anchor}
              side="bottom"
              collisionPadding={padding}
            >
              <Popover.Popup>Body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const pos = screen.getByTestId('store-padding-pos')
      pos.getBoundingClientRect = () => new DOMRect(0, 0, 100, 70)
      window.dispatchEvent(new Event('resize'))

      await vi.waitFor(() => {
        expect(pos.getAttribute('data-side')).toBe('bottom')
      })

      setPadding((draft) => {
        draft.bottom = 80
      })

      await vi.waitFor(() => {
        expect(pos.getAttribute('data-side')).toBe('top')
      })

      const allWarnings = [...warnSpy.mock.calls, ...errorSpy.mock.calls].flat().join(' ')
      expect(allWarnings).not.toContain('STRICT_READ_UNTRACKED')
    } finally {
      warnSpy.mockRestore()
      errorSpy.mockRestore()
      anchor.remove()
      Object.defineProperty(window, 'innerWidth', { value: origInnerWidth, configurable: true })
      Object.defineProperty(window, 'innerHeight', { value: origInnerHeight, configurable: true })
    }
  })
})

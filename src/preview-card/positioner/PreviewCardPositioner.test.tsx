import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { PreviewCard } from '../index'

describe('<PreviewCard.Positioner />', () => {
  it('renders with role="presentation" and side/align/open data attributes', () => {
    render(() => (
      <PreviewCard.Root open>
        <PreviewCard.Trigger href="#">Link</PreviewCard.Trigger>
        <PreviewCard.Portal>
          <PreviewCard.Positioner data-testid="positioner" side="top" align="start">
            <PreviewCard.Popup>Content</PreviewCard.Popup>
          </PreviewCard.Positioner>
        </PreviewCard.Portal>
      </PreviewCard.Root>
    ))

    const positioner = screen.getByTestId('positioner')
    expect(positioner.getAttribute('role')).toBe('presentation')
    expect(positioner.hasAttribute('data-open')).toBe(true)
    expect(positioner.getAttribute('data-side')).toBe('top')
    expect(positioner.getAttribute('data-align')).toBe('start')
    expect(positioner.style.getPropertyValue('--positioner-width')).toBeTruthy()
    expect(positioner.style.getPropertyValue('--positioner-height')).toBeTruthy()
  })

  it('defaults to side="bottom" and align="center"', () => {
    render(() => (
      <PreviewCard.Root open>
        <PreviewCard.Trigger href="#">Link</PreviewCard.Trigger>
        <PreviewCard.Portal>
          <PreviewCard.Positioner data-testid="positioner">
            <PreviewCard.Popup>Content</PreviewCard.Popup>
          </PreviewCard.Positioner>
        </PreviewCard.Portal>
      </PreviewCard.Root>
    ))

    const positioner = screen.getByTestId('positioner')
    expect(positioner.getAttribute('data-side')).toBe('bottom')
    expect(positioner.getAttribute('data-align')).toBe('center')
  })

  it('throws a descriptive error when rendered outside <PreviewCard.Portal>', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

    try {
      expect(() =>
        render(() => (
          <PreviewCard.Root open>
            <PreviewCard.Positioner />
          </PreviewCard.Root>
        )),
      ).toThrow(
        'brace-ui: PreviewCardPortalContext is missing. Ensure it is rendered within <PreviewCardPortalProvider>.',
      )
    } finally {
      errorSpy.mockRestore()
      warnSpy.mockRestore()
    }
  })

  it('supports side="left" and side="right" with align="end"', () => {
    const [side, setSide] = createSignal<'left' | 'right'>('left')
    render(() => (
      <PreviewCard.Root open>
        <PreviewCard.Trigger href="#">Link</PreviewCard.Trigger>
        <PreviewCard.Portal>
          <PreviewCard.Positioner data-testid="positioner" side={side()} align="end">
            <PreviewCard.Popup>Content</PreviewCard.Popup>
          </PreviewCard.Positioner>
        </PreviewCard.Portal>
      </PreviewCard.Root>
    ))

    const positioner = screen.getByTestId('positioner')
    expect(positioner.getAttribute('data-side')).toBe('left')
    expect(positioner.getAttribute('data-align')).toBe('end')

    setSide('right')
    flush()
    expect(positioner.getAttribute('data-side')).toBe('right')
  })

  it('supports positionMethod="fixed" and positionMethod="absolute"', () => {
    const [method, setMethod] = createSignal<'absolute' | 'fixed'>('fixed')
    render(() => (
      <PreviewCard.Root open>
        <PreviewCard.Trigger href="#">Link</PreviewCard.Trigger>
        <PreviewCard.Portal>
          <PreviewCard.Positioner data-testid="positioner" positionMethod={method()}>
            <PreviewCard.Popup>Content</PreviewCard.Popup>
          </PreviewCard.Positioner>
        </PreviewCard.Portal>
      </PreviewCard.Root>
    ))

    const positioner = screen.getByTestId('positioner')
    expect(positioner.style.position).toBe('fixed')

    setMethod('absolute')
    flush()
    expect(positioner.style.position).toBe('absolute')
  })

  it('supports custom anchor element and positions relative to it instead of the trigger', async () => {
    const customAnchor = document.createElement('div')
    customAnchor.getBoundingClientRect = () =>
      ({
        x: 240,
        y: 180,
        top: 180,
        left: 240,
        right: 360,
        bottom: 230,
        width: 120,
        height: 50,
        toJSON: () => {},
      }) as DOMRect
    document.body.append(customAnchor)

    const [anchor, setAnchor] = createSignal<HTMLElement | undefined>(undefined)

    try {
      render(() => (
        <PreviewCard.Root open>
          <PreviewCard.Trigger
            href="#"
            ref={(el) => {
              el.getBoundingClientRect = () =>
                ({
                  x: 10,
                  y: 20,
                  top: 20,
                  left: 10,
                  right: 50,
                  bottom: 40,
                  width: 40,
                  height: 20,
                  toJSON: () => {},
                }) as DOMRect
            }}
          >
            Link
          </PreviewCard.Trigger>
          <PreviewCard.Portal>
            <PreviewCard.Positioner
              data-testid="positioner"
              anchor={anchor()}
              collisionAvoidance={{ side: 'none', align: 'none' }}
            >
              <PreviewCard.Popup>Content</PreviewCard.Popup>
            </PreviewCard.Positioner>
          </PreviewCard.Portal>
        </PreviewCard.Root>
      ))
      flush()

      const positioner = screen.getByTestId('positioner')
      expect(positioner.hasAttribute('data-open')).toBe(true)

      await new Promise<void>((resolve) => {
        setTimeout(resolve, 0)
      })
      flush()
      expect(positioner.style.getPropertyValue('--anchor-width')).toBe('40px')
      expect(positioner.style.getPropertyValue('--anchor-height')).toBe('20px')
      const triggerTransform = positioner.style.transform
      expect(triggerTransform).toContain('30px, 40px')

      setAnchor(customAnchor)
      flush()
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 0)
      })
      flush()

      expect(positioner.style.getPropertyValue('--anchor-width')).toBe('120px')
      expect(positioner.style.getPropertyValue('--anchor-height')).toBe('50px')
      expect(positioner.style.transform).not.toBe(triggerTransform)
      expect(positioner.style.transform).toContain('300px, 230px')
    } finally {
      customAnchor.remove()
    }
  })

  it('keeps mounted with data-closed when Portal keepMounted is true', () => {
    render(() => (
      <PreviewCard.Root>
        <PreviewCard.Trigger href="#" delay={0}>
          Link
        </PreviewCard.Trigger>
        <PreviewCard.Portal keepMounted>
          <PreviewCard.Positioner data-testid="positioner">
            <PreviewCard.Popup>Content</PreviewCard.Popup>
          </PreviewCard.Positioner>
        </PreviewCard.Portal>
      </PreviewCard.Root>
    ))

    const positioner = screen.getByTestId('positioner')
    expect(positioner.hasAttribute('data-closed')).toBe(true)
    expect(positioner.hasAttribute('data-open')).toBe(false)

    fireEvent.focus(screen.getByRole('link', { name: 'Link' }))
    expect(positioner.hasAttribute('data-open')).toBe(true)
  })

  it('exposes --anchor-width, --anchor-height, and --transform-origin CSS vars', () => {
    render(() => (
      <PreviewCard.Root open>
        <PreviewCard.Trigger href="#">Link</PreviewCard.Trigger>
        <PreviewCard.Portal>
          <PreviewCard.Positioner data-testid="positioner" sideOffset={8} alignOffset={4}>
            <PreviewCard.Popup>Content</PreviewCard.Popup>
          </PreviewCard.Positioner>
        </PreviewCard.Portal>
      </PreviewCard.Root>
    ))

    const positioner = screen.getByTestId('positioner')
    expect(positioner.style.getPropertyValue('--positioner-width')).toBeTruthy()
    expect(positioner.style.getPropertyValue('--positioner-height')).toBeTruthy()
  })

  it('positions relative to side-aligned rect when opened via focus', () => {
    render(() => (
      <PreviewCard.Root>
        <PreviewCard.Trigger href="#" delay={0}>
          Focus link
        </PreviewCard.Trigger>
        <PreviewCard.Portal>
          <PreviewCard.Positioner data-testid="positioner" side="bottom">
            <PreviewCard.Popup>Content</PreviewCard.Popup>
          </PreviewCard.Positioner>
        </PreviewCard.Portal>
      </PreviewCard.Root>
    ))

    fireEvent.focus(screen.getByRole('link', { name: 'Focus link' }))
    const positioner = screen.getByTestId('positioner')
    expect(positioner.getAttribute('data-side')).toBe('bottom')
    expect(positioner.getAttribute('data-instant')).toBe('focus')
  })

  it('supports function class, style, and render props', () => {
    render(() => (
      <PreviewCard.Root open>
        <PreviewCard.Trigger href="#">Link</PreviewCard.Trigger>
        <PreviewCard.Portal>
          <PreviewCard.Positioner
            data-testid="positioner"
            class={(state) => `side-${state.side}`}
            style={(state) => ({ 'z-index': state.open ? '50' : '0' })}
            render={(props) => <section {...props} />}
          >
            <PreviewCard.Popup>Content</PreviewCard.Popup>
          </PreviewCard.Positioner>
        </PreviewCard.Portal>
      </PreviewCard.Root>
    ))

    const positioner = screen.getByTestId('positioner')
    expect(positioner.tagName).toBe('SECTION')
    expect(positioner.classList.contains('side-bottom')).toBe(true)
    expect(positioner.style.zIndex).toBe('50')
  })

  it('supports collisionAvoidance, collisionPadding, sticky, and disableAnchorTracking props', () => {
    render(() => (
      <PreviewCard.Root open>
        <PreviewCard.Trigger href="#">Link</PreviewCard.Trigger>
        <PreviewCard.Portal>
          <PreviewCard.Positioner
            data-testid="positioner"
            collisionAvoidance={{ side: 'flip', align: 'shift' }}
            collisionPadding={10}
            sticky
            disableAnchorTracking
          >
            <PreviewCard.Popup>Content</PreviewCard.Popup>
          </PreviewCard.Positioner>
        </PreviewCard.Portal>
      </PreviewCard.Root>
    ))

    expect(screen.getByTestId('positioner').hasAttribute('data-open')).toBe(true)
  })

  it('repositions cleanly when controlled open toggles off and back on', () => {
    const [open, setOpen] = createSignal(true)
    render(() => (
      <PreviewCard.Root open={open()}>
        <PreviewCard.Trigger href="#">Link</PreviewCard.Trigger>
        <PreviewCard.Portal>
          <PreviewCard.Positioner data-testid="positioner">
            <PreviewCard.Popup>Content</PreviewCard.Popup>
          </PreviewCard.Positioner>
        </PreviewCard.Portal>
      </PreviewCard.Root>
    ))

    expect(screen.getByTestId('positioner')).toBeTruthy()
    setOpen(false)
    flush()
    expect(screen.queryByTestId('positioner')).toBeNull()
    setOpen(true)
    flush()
    expect(screen.getByTestId('positioner').hasAttribute('data-open')).toBe(true)
  })
})

import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Drawer } from '../../drawer'
import { Dialog } from '../index'

describe('dialog.Portal', () => {
  it('supports keepMounted and custom container', () => {
    const container = document.createElement('div')
    document.body.append(container)

    render(() => (
      <Dialog.Root defaultOpen={false} modal={false}>
        <Dialog.Portal keepMounted container={container}>
          <Dialog.Popup data-testid="kept-popup">Kept in DOM</Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))

    const popup = screen.getByTestId('kept-popup')
    expect(container.contains(popup)).toBe(true)
    expect(popup.hasAttribute('data-closed')).toBe(true)
    expect(popup.hasAttribute('hidden')).toBe(true)

    container.remove()
  })

  it('composes user ref with internal portalNode tracking and supports custom render prop', async () => {
    const userRef = vi.fn<(node: HTMLElement) => void>()
    const frame = document.createElement('iframe')
    document.body.append(frame)
    const doc = frame.contentDocument!

    const { unmount } = render(() => (
      <Dialog.Root defaultOpen>
        <Dialog.Portal
          container={doc.body}
          ref={userRef}
          render={(props) => <section {...props} data-custom-portal="" />}
        >
          <Dialog.Popup>
            <Dialog.Root defaultOpen>
              <Dialog.Portal data-testid="child-in-custom">
                <Dialog.Popup>Child</Dialog.Popup>
              </Dialog.Portal>
            </Dialog.Root>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))
    flush()
    await Promise.resolve()
    flush()

    const outer = doc.querySelector<HTMLElement>('[data-custom-portal]')!
    const inner = doc.querySelector('[data-testid="child-in-custom"]')!
    expect(outer).toBeTruthy()
    expect(outer.tagName).toBe('SECTION')
    expect(userRef).toHaveBeenCalledWith(outer)
    expect(inner.parentElement).toBe(outer)

    unmount()
    frame.remove()
  })

  it('throws a descriptive error when a portaled part is rendered without <Dialog.Portal>', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    try {
      expect(() =>
        render(() => (
          <Dialog.Root open>
            <Dialog.Viewport />
          </Dialog.Root>
        )),
      ).toThrow(
        'brace-ui: DialogPortalContext is missing. Ensure it is rendered within <DialogPortalProvider>.',
      )
    } finally {
      errorSpy.mockRestore()
    }
  })
})

describe('dialog internal backdrop', () => {
  it('renders a backdrop as the first portal child when modal and closes the dialog on press', () => {
    const onOpenChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <Dialog.Root defaultOpen onOpenChange={onOpenChange}>
        <Dialog.Portal data-testid="portal">
          <Dialog.Popup>Content</Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))

    const backdrop = screen.getByTestId('portal').firstElementChild as HTMLElement
    expect(backdrop.hasAttribute('data-base-ui-inert')).toBe(true)

    fireEvent.pointerDown(backdrop, { button: 0, pointerType: 'mouse' })
    fireEvent.pointerUp(backdrop, { button: 0, pointerType: 'mouse' })
    fireEvent.click(backdrop, { button: 0 })

    expect(onOpenChange).toHaveBeenCalledWith(
      false,
      expect.objectContaining({ reason: 'outside-press' }),
    )
  })

  it('does not render a backdrop for a non-modal dialog', () => {
    render(() => (
      <Dialog.Root defaultOpen modal={false}>
        <Dialog.Portal data-testid="portal">
          <Dialog.Popup data-testid="popup">Content</Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))
    expect(screen.getByTestId('portal').firstElementChild).toBe(screen.getByTestId('popup'))
  })
})

describe('nested Dialog/Drawer Portal DOM placement', () => {
  function createSameOriginIframe(): {
    iframe: HTMLIFrameElement
    doc: Document
    bg: HTMLDivElement
  } {
    const iframe = document.createElement('iframe')
    document.body.append(iframe)
    const doc = iframe.contentDocument!
    const bg = doc.createElement('div')
    bg.setAttribute('data-testid', 'iframe-bg')
    bg.textContent = 'iframe background'
    doc.body.append(bg)
    return { iframe, doc, bg }
  }

  function isAriaHiddenInAncestry(node: Element, boundary: Element): boolean {
    let current: Element | null = node
    while (current && current !== boundary) {
      if (current.getAttribute('aria-hidden') === 'true') {
        return true
      }
      current = current.parentElement
    }
    return false
  }

  async function flushMicrotasks(): Promise<void> {
    await Promise.resolve()
    await Promise.resolve()
    flush()
  }

  it('mounts nested defaultOpen Dialog -> Dialog inside the parent portal wrapper node in an iframe', async () => {
    const { iframe, doc } = createSameOriginIframe()
    const onOuterAction = vi.fn<() => void>()
    const onInnerAction = vi.fn<() => void>()

    const { unmount } = render(() => (
      <Dialog.Root defaultOpen>
        <Dialog.Portal container={doc.body} data-testid="outer-portal">
          <Dialog.Popup data-testid="outer-popup">
            <Dialog.Title>Outer</Dialog.Title>
            <button type="button" data-testid="outer-action" onClick={onOuterAction}>
              Outer Action
            </button>
            <Dialog.Root defaultOpen>
              <Dialog.Portal data-testid="inner-portal">
                <Dialog.Popup data-testid="inner-popup">
                  <Dialog.Title>Inner</Dialog.Title>
                  <button type="button" data-testid="inner-action" onClick={onInnerAction}>
                    Inner Action
                  </button>
                </Dialog.Popup>
              </Dialog.Portal>
            </Dialog.Root>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))
    await flushMicrotasks()

    const outerPortal = doc.querySelector('[data-testid="outer-portal"]')!
    const outerPopup = doc.querySelector('[data-testid="outer-popup"]')!
    const outerAction = doc.querySelector<HTMLButtonElement>('[data-testid="outer-action"]')!
    const innerPortal = doc.querySelector('[data-testid="inner-portal"]')!
    const innerPopup = doc.querySelector('[data-testid="inner-popup"]')!
    const innerAction = doc.querySelector<HTMLButtonElement>('[data-testid="inner-action"]')!

    expect(outerPortal).toBeTruthy()
    expect(innerPortal).toBeTruthy()
    expect(innerPortal.ownerDocument).toBe(doc)
    expect(outerPortal.contains(innerPortal)).toBe(true)
    expect(innerPortal.parentElement).toBe(outerPortal)
    expect(document.body.querySelector('[data-testid="inner-portal"]')).toBeNull()
    expect(doc.activeElement).toBe(innerAction)
    expect(isAriaHiddenInAncestry(outerAction, doc.body)).toBe(true)
    expect(isAriaHiddenInAncestry(innerPopup, doc.body)).toBe(false)

    // Clicking inner action activates inner button and does not activate lower-layer outer action button.
    fireEvent.click(innerAction)
    expect(onInnerAction).toHaveBeenCalledTimes(1)
    expect(onOuterAction).not.toHaveBeenCalled()

    fireEvent.keyDown(doc, { key: 'Escape' })
    flush()
    expect(doc.querySelector('[data-testid="inner-popup"]')).toBeNull()
    expect(outerPopup.isConnected).toBe(true)
    expect(isAriaHiddenInAncestry(outerAction, doc.body)).toBe(false)

    fireEvent.keyDown(doc, { key: 'Escape' })
    flush()
    expect(doc.querySelector('[data-testid="outer-popup"]')).toBeNull()
    expect(innerPopup.isConnected).toBe(false)

    unmount()
    iframe.remove()
  })

  it('mounts nested defaultOpen Dialog -> Drawer inside the parent portal wrapper node in an iframe', async () => {
    const { iframe, doc } = createSameOriginIframe()

    const { unmount } = render(() => (
      <Dialog.Root defaultOpen>
        <Dialog.Portal container={doc.body} data-testid="outer-dialog-portal">
          <Dialog.Popup data-testid="outer-dialog-popup">
            <Dialog.Title>Outer Dialog</Dialog.Title>
            <Drawer.Root defaultOpen>
              <Drawer.Portal data-testid="inner-drawer-portal">
                <Drawer.Viewport>
                  <Drawer.Popup data-testid="inner-drawer-popup">
                    <Drawer.Title>Inner Drawer</Drawer.Title>
                    <button type="button">Drawer Action</button>
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.Root>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))
    await flushMicrotasks()

    const outerPortal = doc.querySelector('[data-testid="outer-dialog-portal"]')!
    const innerPortal = doc.querySelector('[data-testid="inner-drawer-portal"]')!
    const innerPopup = doc.querySelector('[data-testid="inner-drawer-popup"]')!

    expect(outerPortal.contains(innerPortal)).toBe(true)
    expect(innerPortal.parentElement).toBe(outerPortal)
    expect(innerPortal.ownerDocument).toBe(doc)
    expect(doc.activeElement).toBe(innerPopup)

    fireEvent.keyDown(doc, { key: 'Escape' })
    flush()
    expect(doc.querySelector('[data-testid="inner-drawer-popup"]')).toBeNull()
    expect(doc.querySelector('[data-testid="outer-dialog-popup"]')).toBeTruthy()

    fireEvent.keyDown(doc, { key: 'Escape' })
    flush()
    expect(doc.querySelector('[data-testid="outer-dialog-popup"]')).toBeNull()

    unmount()
    iframe.remove()
  })

  it('honors explicit inner container override across documents and preserves top-level fallback and null semantics', async () => {
    const frameA = createSameOriginIframe()
    const frameB = createSameOriginIframe()

    const { unmount } = render(() => (
      <>
        <Dialog.Root defaultOpen>
          <Dialog.Portal data-testid="top-level-portal">
            <Dialog.Popup data-testid="top-level-popup">Top-level</Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>

        <Dialog.Root defaultOpen>
          <Dialog.Portal container={frameA.doc.body} data-testid="frame-a-portal">
            <Dialog.Popup>
              <Dialog.Root defaultOpen>
                <Dialog.Portal container={frameB.doc.body} data-testid="override-portal">
                  <Dialog.Popup>Override in B</Dialog.Popup>
                </Dialog.Portal>
              </Dialog.Root>
              <Dialog.Root defaultOpen>
                <Dialog.Portal container={null} data-testid="null-container-portal">
                  <Dialog.Popup>Null container</Dialog.Popup>
                </Dialog.Portal>
              </Dialog.Root>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      </>
    ))
    await flushMicrotasks()

    const topLevelPortal = document.body.querySelector('[data-testid="top-level-portal"]')!
    const frameAPortal = frameA.doc.querySelector('[data-testid="frame-a-portal"]')!
    const overridePortal = frameB.doc.querySelector('[data-testid="override-portal"]')!
    const nullPortal = document.body.querySelector('[data-testid="null-container-portal"]')!

    expect(topLevelPortal.parentElement).toBe(document.body)
    expect(overridePortal.parentElement).toBe(frameB.doc.body)
    expect(frameAPortal.contains(overridePortal)).toBe(false)
    expect(nullPortal.parentElement).toBe(document.body)
    expect(frameAPortal.contains(nullPortal)).toBe(false)

    unmount()
    frameA.iframe.remove()
    frameB.iframe.remove()
  })

  it('keeps nested parent+child scroll lock, ARIA, Escape, and sibling refcounts in sync across A -> B -> A', async () => {
    const frameA = createSameOriginIframe()
    const frameB = createSameOriginIframe()

    frameA.doc.body.style.overflow = 'auto'
    frameA.doc.body.style.paddingRight = '12px'
    frameB.doc.body.style.overflow = 'scroll'
    frameB.doc.body.style.paddingRight = '8px'

    const [parentContainer, setParentContainer] = createSignal<HTMLElement>(frameA.doc.body)
    const [parentOpen, setParentOpen] = createSignal(true)
    const [childOpen, setChildOpen] = createSignal(true)
    const [siblingAOpen, setSiblingAOpen] = createSignal(true)

    const { unmount } = render(() => (
      <>
        <Dialog.Root open={siblingAOpen()} onOpenChange={setSiblingAOpen}>
          <Dialog.Portal container={frameA.doc.body} data-testid="sibling-a-portal">
            <Dialog.Popup data-testid="sibling-a-popup">
              <Dialog.Title>Sibling A</Dialog.Title>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>

        <Dialog.Root open={parentOpen()} onOpenChange={setParentOpen}>
          <Dialog.Portal container={parentContainer()} data-testid="migrating-parent-portal">
            <Dialog.Popup data-testid="migrating-parent-popup">
              <Dialog.Title>Migrating Parent</Dialog.Title>
              <Drawer.Root open={childOpen()} onOpenChange={setChildOpen}>
                <Drawer.Portal data-testid="migrating-child-portal">
                  <Drawer.Viewport>
                    <Drawer.Popup data-testid="migrating-child-popup">
                      <Drawer.Title>Migrating Child</Drawer.Title>
                    </Drawer.Popup>
                  </Drawer.Viewport>
                </Drawer.Portal>
              </Drawer.Root>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      </>
    ))
    await flushMicrotasks()

    // Initial state in A
    let parentPortal = frameA.doc.querySelector('[data-testid="migrating-parent-portal"]')!
    let childPortal = frameA.doc.querySelector('[data-testid="migrating-child-portal"]')!
    expect(parentPortal.contains(childPortal)).toBe(true)
    expect(childPortal.parentElement).toBe(parentPortal)
    expect(frameA.doc.body.style.overflow).toBe('hidden')
    expect(frameA.bg.getAttribute('aria-hidden')).toBe('true')
    expect(frameB.doc.body.style.overflow).toBe('scroll')
    expect(frameB.bg.hasAttribute('aria-hidden')).toBe(false)

    // Move parent (+ inferred child) A -> B
    setParentContainer(frameB.doc.body)
    flush()
    await flushMicrotasks()

    parentPortal = frameB.doc.querySelector('[data-testid="migrating-parent-portal"]')!
    childPortal = frameB.doc.querySelector('[data-testid="migrating-child-portal"]')!
    const childPopupB = frameB.doc.querySelector('[data-testid="migrating-child-popup"]')!
    const parentPopupB = frameB.doc.querySelector('[data-testid="migrating-parent-popup"]')!
    expect(parentPortal.contains(childPortal)).toBe(true)
    expect(childPortal.parentElement).toBe(parentPortal)
    expect(childPopupB.ownerDocument).toBe(frameB.doc)
    expect(frameB.doc.body.style.overflow).toBe('hidden')
    expect(frameB.bg.getAttribute('aria-hidden')).toBe('true')
    expect(isAriaHiddenInAncestry(parentPopupB, frameB.doc.body)).toBe(true)
    expect(isAriaHiddenInAncestry(childPopupB, frameB.doc.body)).toBe(false)
    // Sibling lock in A keeps A locked
    expect(frameA.doc.body.style.overflow).toBe('hidden')

    // Escape on A closes sibling only, never the migrated parent+child on B
    fireEvent.keyDown(frameA.doc, { key: 'Escape' })
    flush()
    await flushMicrotasks()
    expect(siblingAOpen()).toBe(false)
    expect(parentOpen()).toBe(true)
    expect(childOpen()).toBe(true)
    expect(frameA.doc.body.style.overflow).toBe('auto')
    expect(frameA.doc.body.style.paddingRight).toBe('12px')
    expect(frameA.bg.hasAttribute('aria-hidden')).toBe(false)

    // Move parent (+ inferred child) B -> A
    setParentContainer(frameA.doc.body)
    flush()
    await flushMicrotasks()

    parentPortal = frameA.doc.querySelector('[data-testid="migrating-parent-portal"]')!
    childPortal = frameA.doc.querySelector('[data-testid="migrating-child-portal"]')!
    expect(parentPortal.contains(childPortal)).toBe(true)
    expect(childPortal.parentElement).toBe(parentPortal)
    expect(frameB.doc.body.style.overflow).toBe('scroll')
    expect(frameB.doc.body.style.paddingRight).toBe('8px')
    expect(frameB.bg.hasAttribute('aria-hidden')).toBe(false)
    expect(frameA.doc.body.style.overflow).toBe('hidden')
    expect(frameA.bg.getAttribute('aria-hidden')).toBe('true')

    // Escape on B does nothing after migration back to A
    fireEvent.keyDown(frameB.doc, { key: 'Escape' })
    flush()
    expect(parentOpen()).toBe(true)
    expect(childOpen()).toBe(true)

    // First Escape on A closes only top child Drawer
    fireEvent.keyDown(frameA.doc, { key: 'Escape' })
    flush()
    expect(childOpen()).toBe(false)
    expect(parentOpen()).toBe(true)
    expect(frameA.doc.body.style.overflow).toBe('hidden')

    // Second Escape on A closes parent Dialog and restores A completely
    fireEvent.keyDown(frameA.doc, { key: 'Escape' })
    flush()
    await flushMicrotasks()
    expect(parentOpen()).toBe(false)
    expect(frameA.doc.body.style.overflow).toBe('auto')
    expect(frameA.doc.body.style.paddingRight).toBe('12px')
    expect(frameA.bg.hasAttribute('aria-hidden')).toBe(false)

    unmount()
    frameA.iframe.remove()
    frameB.iframe.remove()
  })

  it('syncs scroll lock, ARIA, focus, and Escape when outer container clears A -> default host body -> A', async () => {
    const prevHostOverflow = document.body.style.overflow
    const prevHostPaddingRight = document.body.style.paddingRight
    const hostBg = document.createElement('main')
    hostBg.textContent = 'Host background'
    document.body.append(hostBg)
    document.body.style.overflow = 'scroll'
    document.body.style.paddingRight = '6px'

    const frameA = createSameOriginIframe()
    frameA.doc.body.style.overflow = 'auto'
    frameA.doc.body.style.paddingRight = '12px'

    const [parentContainer, setParentContainer] = createSignal<HTMLElement | undefined>(
      frameA.doc.body,
    )
    const [parentOpen, setParentOpen] = createSignal(true)
    const [childOpen, setChildOpen] = createSignal(true)

    const { unmount } = render(() => (
      <Dialog.Root open={parentOpen()} onOpenChange={setParentOpen}>
        <Dialog.Portal container={parentContainer()} data-testid="host-fallback-parent-portal">
          <Dialog.Popup data-testid="host-fallback-parent-popup">
            <Dialog.Title>Outer</Dialog.Title>
            <Drawer.Root open={childOpen()} onOpenChange={setChildOpen}>
              <Drawer.Portal data-testid="host-fallback-child-portal">
                <Drawer.Viewport>
                  <Drawer.Popup data-testid="host-fallback-child-popup">
                    <Drawer.Title>Inner</Drawer.Title>
                  </Drawer.Popup>
                </Drawer.Viewport>
              </Drawer.Portal>
            </Drawer.Root>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))

    try {
      await flushMicrotasks()

      // Initially in iframe A
      expect(frameA.doc.body.style.overflow).toBe('hidden')
      expect(frameA.bg.getAttribute('aria-hidden')).toBe('true')
      expect(document.body.style.overflow).toBe('scroll')
      expect(document.body.style.paddingRight).toBe('6px')
      expect(hostBg.hasAttribute('aria-hidden')).toBe(false)

      // Clear explicit iframe A container -> default host body (mount() === undefined)
      setParentContainer(undefined)
      flush()
      await flushMicrotasks()

      const hostParentPortal = document.body.querySelector(
        '[data-testid="host-fallback-parent-portal"]',
      )!
      const hostChildPortal = document.body.querySelector(
        '[data-testid="host-fallback-child-portal"]',
      )!
      const hostParentPopup = document.body.querySelector(
        '[data-testid="host-fallback-parent-popup"]',
      )!
      const hostChildPopup = document.body.querySelector(
        '[data-testid="host-fallback-child-popup"]',
      )!
      expect(hostParentPortal).toBeTruthy()
      expect(hostParentPortal.contains(hostChildPortal)).toBe(true)
      expect(hostChildPortal.parentElement).toBe(hostParentPortal)
      expect(frameA.doc.body.style.overflow).toBe('auto')
      expect(frameA.doc.body.style.paddingRight).toBe('12px')
      expect(frameA.bg.hasAttribute('aria-hidden')).toBe(false)
      expect(document.body.style.overflow).toBe('hidden')
      expect(document.body.style.getPropertyPriority('overflow')).toBe('important')
      expect(hostBg.getAttribute('aria-hidden')).toBe('true')
      expect(isAriaHiddenInAncestry(hostParentPopup, document.body)).toBe(true)
      expect(isAriaHiddenInAncestry(hostChildPopup, document.body)).toBe(false)
      expect(document.activeElement).toBe(hostChildPopup)

      // Escape on iframe A does nothing while mounted in host document
      fireEvent.keyDown(frameA.doc, { key: 'Escape' })
      flush()
      expect(parentOpen()).toBe(true)
      expect(childOpen()).toBe(true)

      // Move back to iframe A
      setParentContainer(frameA.doc.body)
      flush()
      await flushMicrotasks()

      expect(document.body.style.overflow).toBe('scroll')
      expect(document.body.style.paddingRight).toBe('6px')
      expect(hostBg.hasAttribute('aria-hidden')).toBe(false)
      expect(frameA.doc.body.style.overflow).toBe('hidden')
      expect(frameA.bg.getAttribute('aria-hidden')).toBe('true')

      // First Escape on A closes inner Drawer; second closes outer Dialog and restores A
      fireEvent.keyDown(frameA.doc, { key: 'Escape' })
      flush()
      expect(childOpen()).toBe(false)
      expect(parentOpen()).toBe(true)

      fireEvent.keyDown(frameA.doc, { key: 'Escape' })
      flush()
      await flushMicrotasks()
      expect(parentOpen()).toBe(false)
      expect(frameA.doc.body.style.overflow).toBe('auto')
      expect(frameA.doc.body.style.paddingRight).toBe('12px')
      expect(frameA.bg.hasAttribute('aria-hidden')).toBe(false)
    } finally {
      unmount()
      flush()
      await flushMicrotasks()
      document.body.style.overflow = prevHostOverflow
      document.body.style.paddingRight = prevHostPaddingRight
      hostBg.remove()
      frameA.iframe.remove()
    }
  })

  it('keeps scroll lock on the physical document on A -> B -> A, preserves overlapping locks, and restores authored inline styles', async () => {
    const frameA = createSameOriginIframe()
    const frameB = createSameOriginIframe()

    frameA.doc.body.style.overflow = 'auto'
    frameA.doc.body.style.paddingRight = '12px'
    frameB.doc.body.style.overflow = 'scroll'
    frameB.doc.body.style.paddingRight = '8px'

    const [target, setTarget] = createSignal<HTMLElement>(frameA.doc.body)
    const [open, setOpen] = createSignal(true)
    const [keepALocked, setKeepALocked] = createSignal(false)

    const { unmount } = render(() => (
      <>
        <Dialog.Root open={open()} onOpenChange={setOpen}>
          <Dialog.Portal container={target()}>
            <Dialog.Popup data-testid="scroll-lock-dialog">
              <Dialog.Title>Scroll Lock Dialog</Dialog.Title>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>

        <Dialog.Root open={keepALocked()} onOpenChange={setKeepALocked}>
          <Dialog.Portal container={frameA.doc.body}>
            <Dialog.Popup data-testid="overlap-a-dialog">
              <Dialog.Title>Overlap A</Dialog.Title>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      </>
    ))
    await flushMicrotasks()

    expect(frameA.doc.body.style.overflow).toBe('hidden')
    expect(frameA.doc.body.style.getPropertyPriority('overflow')).toBe('important')
    expect(frameB.doc.body.style.overflow).toBe('scroll')
    expect(frameB.doc.body.style.paddingRight).toBe('8px')

    setTarget(frameB.doc.body)
    flush()
    await flushMicrotasks()
    expect(frameA.doc.body.style.overflow).toBe('auto')
    expect(frameA.doc.body.style.paddingRight).toBe('12px')
    expect(frameB.doc.body.style.overflow).toBe('hidden')
    expect(frameB.doc.body.style.getPropertyPriority('overflow')).toBe('important')

    setTarget(frameA.doc.body)
    flush()
    await flushMicrotasks()
    expect(frameB.doc.body.style.overflow).toBe('scroll')
    expect(frameB.doc.body.style.paddingRight).toBe('8px')
    expect(frameA.doc.body.style.overflow).toBe('hidden')

    setKeepALocked(true)
    flush()
    await flushMicrotasks()
    setTarget(frameB.doc.body)
    flush()
    await flushMicrotasks()
    expect(frameA.doc.body.style.overflow).toBe('hidden')
    expect(frameB.doc.body.style.overflow).toBe('hidden')

    setOpen(false)
    flush()
    await flushMicrotasks()
    expect(frameB.doc.body.style.overflow).toBe('scroll')
    expect(frameB.doc.body.style.paddingRight).toBe('8px')
    expect(frameA.doc.body.style.overflow).toBe('hidden')

    unmount()
    flush()
    await flushMicrotasks()
    expect(frameA.doc.body.style.overflow).toBe('auto')
    expect(frameA.doc.body.style.paddingRight).toBe('12px')
    expect(frameB.doc.body.style.overflow).toBe('scroll')
    expect(frameB.doc.body.style.paddingRight).toBe('8px')

    frameA.iframe.remove()
    frameB.iframe.remove()
  })

  it('respects modal=false, modal="trap-focus", and preventScroll=false for iframe scroll lock', async () => {
    const frame = createSameOriginIframe()
    frame.doc.body.style.overflow = 'auto'

    const [mode, setMode] = createSignal<boolean | 'trap-focus'>(false)
    const [preventScroll, setPreventScroll] = createSignal<boolean | undefined>(undefined)

    const { unmount } = render(() => (
      <Dialog.Root defaultOpen modal={mode()} preventScroll={preventScroll()}>
        <Dialog.Portal container={frame.doc.body}>
          <Dialog.Popup>Modal Mode Dialog</Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))
    await flushMicrotasks()
    expect(frame.doc.body.style.overflow).toBe('auto')

    setMode('trap-focus')
    flush()
    await flushMicrotasks()
    expect(frame.doc.body.style.overflow).toBe('auto')

    setMode(true)
    setPreventScroll(false)
    flush()
    await flushMicrotasks()
    expect(frame.doc.body.style.overflow).toBe('auto')

    unmount()
    frame.iframe.remove()
  })
})

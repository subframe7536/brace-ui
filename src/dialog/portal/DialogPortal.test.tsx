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
  function createSameOriginIframe(): { iframe: HTMLIFrameElement; doc: Document } {
    const iframe = document.createElement('iframe')
    document.body.append(iframe)
    return { iframe, doc: iframe.contentDocument! }
  }

  async function flushMicrotasks(): Promise<void> {
    await Promise.resolve()
    await Promise.resolve()
    flush()
  }

  it('mounts nested defaultOpen Dialog -> Dialog inside the parent portal wrapper node in an iframe', async () => {
    const { iframe, doc } = createSameOriginIframe()
    const onOuterClick = vi.fn()

    const { unmount } = render(() => (
      <Dialog.Root defaultOpen>
        <Dialog.Portal container={doc.body} data-testid="outer-portal">
          <Dialog.Popup data-testid="outer-popup" onClick={onOuterClick}>
            <Dialog.Title>Outer</Dialog.Title>
            <Dialog.Root defaultOpen>
              <Dialog.Portal data-testid="inner-portal">
                <Dialog.Popup data-testid="inner-popup">
                  <Dialog.Title>Inner</Dialog.Title>
                  <button type="button" data-testid="inner-action">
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

    fireEvent.click(innerAction)
    expect(onOuterClick).not.toHaveBeenCalled()

    fireEvent.keyDown(doc, { key: 'Escape' })
    flush()
    expect(doc.querySelector('[data-testid="inner-popup"]')).toBeNull()
    expect(doc.querySelector('[data-testid="outer-popup"]')).toBeTruthy()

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

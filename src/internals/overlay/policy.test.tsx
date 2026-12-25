import { createRoot, createSignal, flush } from 'solid-js'
import { describe, expect, it } from 'vitest'

import { createOverlayModalEffects, resolveOverlayPolicy } from './policy'
import type { OverlayModalMode } from './policy'

describe('resolveOverlayPolicy & createOverlayModalEffects', () => {
  it('derives backward-compatible defaults from modal mode', () => {
    const [modal, setModal] = createSignal<OverlayModalMode>(false)

    const policy = resolveOverlayPolicy({ modal })

    expect(policy.isFullModal()).toBe(false)
    expect(policy.shouldTrapFocus()).toBe(false)
    expect(policy.shouldLockScroll()).toBe(false)
    expect(policy.shouldAriaHide()).toBe(false)

    setModal('trap-focus')
    flush()
    expect(policy.isFullModal()).toBe(false)
    expect(policy.shouldTrapFocus()).toBe(true)
    expect(policy.shouldLockScroll()).toBe(false)
    expect(policy.shouldAriaHide()).toBe(false)

    setModal(true)
    flush()
    expect(policy.isFullModal()).toBe(true)
    expect(policy.shouldTrapFocus()).toBe(true)
    expect(policy.shouldLockScroll()).toBe(true)
    expect(policy.shouldAriaHide()).toBe(true)
  })

  it('supports independent preventScroll, ariaHideOutside, trapFocus, and suspendModal overrides', () => {
    const modal = (): OverlayModalMode => true
    const [preventScroll, setPreventScroll] = createSignal<boolean | undefined>(false)
    const [ariaHideOutside, setAriaHideOutside] = createSignal<boolean | undefined>(true)
    const [trapFocus, setTrapFocus] = createSignal<boolean | undefined>(false)
    const [suspendModal, setSuspendModal] = createSignal(false)

    const policy = resolveOverlayPolicy({
      modal,
      preventScroll,
      ariaHideOutside,
      trapFocus,
      suspendModal,
    })

    expect(policy.shouldLockScroll()).toBe(false)
    expect(policy.shouldAriaHide()).toBe(true)
    expect(policy.shouldTrapFocus()).toBe(false)

    setPreventScroll(true)
    setAriaHideOutside(false)
    setTrapFocus(true)
    flush()
    expect(policy.shouldLockScroll()).toBe(true)
    expect(policy.shouldAriaHide()).toBe(false)
    expect(policy.shouldTrapFocus()).toBe(true)

    setSuspendModal(true)
    flush()
    expect(policy.shouldLockScroll()).toBe(false)
    expect(policy.shouldAriaHide()).toBe(false)
    expect(policy.shouldTrapFocus()).toBe(false)
  })

  it('applies body scroll lock and aria-hide independently and cleans up on toggle', () => {
    const sibling = document.createElement('div')
    const popup = document.createElement('div')
    document.body.append(sibling, popup)

    const [active, setActive] = createSignal(true)
    const [preventScroll, setPreventScroll] = createSignal(false)
    const [ariaHide, setAriaHide] = createSignal(true)

    let dispose!: () => void
    createRoot((d) => {
      dispose = d
      createOverlayModalEffects({
        active,
        popupElement: () => popup,
        shouldLockScroll: preventScroll,
        shouldAriaHide: ariaHide,
      })
    })
    flush()

    // aria-hide active without scroll lock
    expect(sibling.getAttribute('aria-hidden')).toBe('true')
    expect(document.body.style.overflow).not.toBe('hidden')

    // enable scroll lock, disable aria-hide
    setPreventScroll(true)
    setAriaHide(false)
    flush()
    expect(sibling.getAttribute('aria-hidden')).toBeNull()
    expect(document.body.style.overflow).toBe('hidden')

    // close overlay -> releases scroll lock
    setActive(false)
    flush()
    expect(document.body.style.overflow).not.toBe('hidden')

    dispose()
    sibling.remove()
    popup.remove()
  })

  it('rebinds scroll lock on document adoption while keeping exempt viewport unlocked', async () => {
    const iframeA = document.createElement('iframe')
    const iframeB = document.createElement('iframe')
    document.body.append(iframeA, iframeB)
    const docA = iframeA.contentDocument!
    const docB = iframeB.contentDocument!

    docA.body.style.overflow = 'auto'
    docB.body.style.overflow = 'scroll'

    const viewport = docA.createElement('div')
    viewport.style.overflow = 'auto'
    const popup = docA.createElement('div')
    viewport.append(popup)
    docA.body.append(viewport)

    const [ownerDoc, setOwnerDoc] = createSignal<Document>(docA)

    let dispose!: () => void
    createRoot((d) => {
      dispose = d
      createOverlayModalEffects({
        active: () => true,
        popupElement: () => popup,
        shouldLockScroll: () => true,
        shouldAriaHide: () => false,
        ownerDocument: ownerDoc,
        exemptScrollElement: () => viewport,
      })
    })
    flush()

    expect(docA.body.style.overflow).toBe('hidden')
    expect(viewport.style.overflow).toBe('auto')
    expect(docB.body.style.overflow).toBe('scroll')

    // Adopt the exact same popup node into iframe B
    docB.body.append(popup)
    setOwnerDoc(docB)
    flush()
    await Promise.resolve()
    flush()

    expect(docA.body.style.overflow).toBe('auto')
    expect(docB.body.style.overflow).toBe('hidden')

    // Adopt back into iframe A
    viewport.append(popup)
    setOwnerDoc(docA)
    flush()
    await Promise.resolve()
    flush()

    expect(docB.body.style.overflow).toBe('scroll')
    expect(docA.body.style.overflow).toBe('hidden')
    expect(viewport.style.overflow).toBe('auto')

    dispose()
    iframeA.remove()
    iframeB.remove()
  })

  it('keeps scroll locked through scrollLockActive while releasing aria-hide when active becomes false', () => {
    const sibling = document.createElement('div')
    const popup = document.createElement('div')
    document.body.append(sibling, popup)

    const [open, setOpen] = createSignal(true)
    const [mounted, setMounted] = createSignal(true)

    let dispose!: () => void
    createRoot((d) => {
      dispose = d
      createOverlayModalEffects({
        active: open,
        scrollLockActive: () => open() || mounted(),
        popupElement: () => popup,
        shouldLockScroll: () => true,
        shouldAriaHide: () => true,
      })
    })
    flush()

    expect(sibling.getAttribute('aria-hidden')).toBe('true')
    expect(document.body.style.overflow).toBe('hidden')

    // Start exit transition: open -> false, mounted still true
    setOpen(false)
    flush()
    expect(sibling.getAttribute('aria-hidden')).toBeNull()
    expect(document.body.style.overflow).toBe('hidden')

    // Finish exit transition: mounted -> false
    setMounted(false)
    flush()
    expect(document.body.style.overflow).not.toBe('hidden')

    dispose()
    sibling.remove()
    popup.remove()
  })
})

import { createRoot, createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it } from 'vitest'

import { acquireAriaHideOutside } from './aria-hide'
import { pushOverlayLayer } from './overlay-stack'
import type { OverlayStackEntry } from './overlay-stack'
import { createOverlayModalEffects } from './policy'

function createSameOriginIframe(): HTMLIFrameElement {
  const iframe = document.createElement('iframe')
  document.body.append(iframe)
  return iframe
}

describe('acquireAriaHideOutside & overlay stack isolation', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('preserves user pre-existing aria-hidden values (true, false, empty string) and restores cleanly', () => {
    const plain = document.createElement('div')
    const alreadyTrue = document.createElement('div')
    alreadyTrue.setAttribute('aria-hidden', 'true')
    const explicitFalse = document.createElement('div')
    explicitFalse.setAttribute('aria-hidden', 'false')
    const emptyAttr = document.createElement('div')
    emptyAttr.setAttribute('aria-hidden', '')
    const script = document.createElement('script')
    const popup = document.createElement('div')

    document.body.append(plain, alreadyTrue, explicitFalse, emptyAttr, script, popup)

    const release = acquireAriaHideOutside(popup)

    expect(plain.getAttribute('aria-hidden')).toBe('true')
    expect(alreadyTrue.getAttribute('aria-hidden')).toBe('true')
    expect(explicitFalse.getAttribute('aria-hidden')).toBe('true')
    expect(emptyAttr.getAttribute('aria-hidden')).toBe('true')
    expect(script.hasAttribute('aria-hidden')).toBe(false)
    expect(popup.hasAttribute('aria-hidden')).toBe(false)

    release()

    expect(plain.hasAttribute('aria-hidden')).toBe(false)
    expect(alreadyTrue.getAttribute('aria-hidden')).toBe('true')
    expect(explicitFalse.getAttribute('aria-hidden')).toBe('false')
    expect(emptyAttr.getAttribute('aria-hidden')).toBe('')
    expect(script.hasAttribute('aria-hidden')).toBe(false)
  })

  it('keeps live regions and top-layer elements exposed while hiding aria-live="off"', () => {
    const bg = document.createElement('div')
    const politeHost = document.createElement('div')
    const politeLive = document.createElement('div')
    politeLive.setAttribute('aria-live', 'polite')
    const politeSibling = document.createElement('div')
    politeHost.append(politeLive, politeSibling)

    const announcer = document.createElement('div')
    announcer.setAttribute('data-live-announcer', 'true')

    const topLayer = document.createElement('div')
    topLayer.setAttribute('data-react-aria-top-layer', 'true')

    const liveOffLower = document.createElement('div')
    liveOffLower.setAttribute('aria-live', 'off')
    const liveOffUpper = document.createElement('div')
    liveOffUpper.setAttribute('aria-live', 'OFF')

    const popup = document.createElement('div')
    document.body.append(bg, politeHost, announcer, topLayer, liveOffLower, liveOffUpper, popup)

    const release = acquireAriaHideOutside(popup)

    expect(bg.getAttribute('aria-hidden')).toBe('true')
    expect(politeHost.hasAttribute('aria-hidden')).toBe(false)
    expect(politeLive.hasAttribute('aria-hidden')).toBe(false)
    expect(politeSibling.getAttribute('aria-hidden')).toBe('true')
    expect(announcer.hasAttribute('aria-hidden')).toBe(false)
    expect(topLayer.hasAttribute('aria-hidden')).toBe(false)
    expect(liveOffLower.getAttribute('aria-hidden')).toBe('true')
    expect(liveOffUpper.getAttribute('aria-hidden')).toBe('true')

    release()

    expect(bg.hasAttribute('aria-hidden')).toBe(false)
    expect(politeSibling.hasAttribute('aria-hidden')).toBe(false)
    expect(liveOffLower.hasAttribute('aria-hidden')).toBe(false)
    expect(liveOffUpper.hasAttribute('aria-hidden')).toBe(false)
  })

  it('recomputes exposed set accurately for modal -> non-modal -> modal stack transitions', () => {
    const bg = document.createElement('div')
    const outerWrapper = document.createElement('div')
    const outerPopup = document.createElement('div')
    outerWrapper.append(outerPopup)

    const middleWrapper = document.createElement('div')
    const middlePopup = document.createElement('div')
    middleWrapper.append(middlePopup)

    const topWrapper = document.createElement('div')
    const topPopup = document.createElement('div')
    topWrapper.append(topPopup)

    document.body.append(bg, outerWrapper, middleWrapper, topWrapper)

    const outerEntry: OverlayStackEntry = {
      contentElement: () => outerPopup,
      triggerElement: () => undefined,
    }
    const middleEntry: OverlayStackEntry = {
      contentElement: () => middlePopup,
      triggerElement: () => undefined,
    }
    const topEntry: OverlayStackEntry = {
      contentElement: () => topPopup,
      triggerElement: () => undefined,
    }

    const popOuter = pushOverlayLayer(outerEntry)
    const releaseOuter = acquireAriaHideOutside(outerPopup)

    const popMiddle = pushOverlayLayer(middleEntry)
    expect(bg.getAttribute('aria-hidden')).toBe('true')
    expect(outerWrapper.hasAttribute('aria-hidden')).toBe(false)
    expect(middleWrapper.hasAttribute('aria-hidden')).toBe(false)

    const popTop = pushOverlayLayer(topEntry)
    const releaseTop = acquireAriaHideOutside(topPopup)
    expect(bg.getAttribute('aria-hidden')).toBe('true')
    expect(outerWrapper.getAttribute('aria-hidden')).toBe('true')
    expect(middleWrapper.getAttribute('aria-hidden')).toBe('true')
    expect(topWrapper.hasAttribute('aria-hidden')).toBe(false)

    // Close top modal -> outer modal + middle non-modal above it must both be exposed
    releaseTop()
    popTop()
    expect(bg.getAttribute('aria-hidden')).toBe('true')
    expect(outerWrapper.hasAttribute('aria-hidden')).toBe(false)
    expect(middleWrapper.hasAttribute('aria-hidden')).toBe(false)
    expect(topWrapper.getAttribute('aria-hidden')).toBe('true')

    // Close middle non-modal
    popMiddle()
    expect(bg.getAttribute('aria-hidden')).toBe('true')
    expect(outerWrapper.hasAttribute('aria-hidden')).toBe(false)
    expect(middleWrapper.getAttribute('aria-hidden')).toBe('true')

    // Close outer modal -> everything restored
    releaseOuter()
    popOuter()
    expect(bg.hasAttribute('aria-hidden')).toBe(false)
    expect(outerWrapper.hasAttribute('aria-hidden')).toBe(false)
    expect(middleWrapper.hasAttribute('aria-hidden')).toBe(false)
    expect(topWrapper.hasAttribute('aria-hidden')).toBe(false)
  })

  it('handles parallel modals closing out of order without leaking aria-hidden', () => {
    const bg = document.createElement('div')
    const modalA = document.createElement('div')
    const modalB = document.createElement('div')
    document.body.append(bg, modalA, modalB)

    const entryA: OverlayStackEntry = {
      contentElement: () => modalA,
      triggerElement: () => undefined,
    }
    const entryB: OverlayStackEntry = {
      contentElement: () => modalB,
      triggerElement: () => undefined,
    }

    const popA = pushOverlayLayer(entryA)
    const releaseA = acquireAriaHideOutside(modalA)
    expect(bg.getAttribute('aria-hidden')).toBe('true')
    expect(modalA.hasAttribute('aria-hidden')).toBe(false)
    expect(modalB.getAttribute('aria-hidden')).toBe('true')

    const popB = pushOverlayLayer(entryB)
    const releaseB = acquireAriaHideOutside(modalB)
    expect(bg.getAttribute('aria-hidden')).toBe('true')
    expect(modalA.getAttribute('aria-hidden')).toBe('true')
    expect(modalB.hasAttribute('aria-hidden')).toBe(false)

    // Close modal A while modal B is still open on top
    releaseA()
    popA()
    expect(bg.getAttribute('aria-hidden')).toBe('true')
    expect(modalA.getAttribute('aria-hidden')).toBe('true')
    expect(modalB.hasAttribute('aria-hidden')).toBe(false)

    // Close modal B -> everything restored
    releaseB()
    popB()
    expect(bg.hasAttribute('aria-hidden')).toBe(false)
    expect(modalA.hasAttribute('aria-hidden')).toBe(false)
    expect(modalB.hasAttribute('aria-hidden')).toBe(false)
  })

  it('migrates aria-hide across documents when createOverlayModalEffects ownerDocument changes A -> B -> A', () => {
    const iframeA = createSameOriginIframe()
    const iframeB = createSameOriginIframe()
    const docA = iframeA.contentDocument!
    const docB = iframeB.contentDocument!

    const bgA = docA.createElement('div')
    const bgB = docB.createElement('div')
    docA.body.append(bgA)
    docB.body.append(bgB)

    const popup = docA.createElement('div')
    docA.body.append(popup)

    const [active, setActive] = createSignal(true)
    const [ownerDoc, setOwnerDoc] = createSignal<Document | undefined>(docA)

    let dispose!: () => void
    createRoot((d) => {
      dispose = d
      createOverlayModalEffects({
        active,
        popupElement: () => popup,
        shouldLockScroll: () => false,
        shouldAriaHide: () => true,
        ownerDocument: ownerDoc,
      })
    })
    flush()

    expect(bgA.getAttribute('aria-hidden')).toBe('true')
    expect(bgB.hasAttribute('aria-hidden')).toBe(false)

    // Migrate same popup identity A -> B
    docB.body.append(popup)
    setOwnerDoc(docB)
    flush()

    expect(bgA.hasAttribute('aria-hidden')).toBe(false)
    expect(bgB.getAttribute('aria-hidden')).toBe('true')

    // Migrate back B -> A
    docA.body.append(popup)
    setOwnerDoc(docA)
    flush()

    expect(bgA.getAttribute('aria-hidden')).toBe('true')
    expect(bgB.hasAttribute('aria-hidden')).toBe(false)

    // Close releases A cleanly
    setActive(false)
    flush()

    expect(bgA.hasAttribute('aria-hidden')).toBe(false)
    expect(bgB.hasAttribute('aria-hidden')).toBe(false)

    dispose()
  })
})

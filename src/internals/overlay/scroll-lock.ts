const SCROLLABLE_OVERFLOW = /(auto|scroll|overlay)/
const SCROLL_LOCK_PROPERTIES = [
  'overflow',
  'overflow-x',
  'overflow-y',
  'scrollbar-gutter',
  'padding-right',
]

const scrollLocks = new WeakMap<HTMLElement, { count: number; restore: () => void }>()

function hasScrollableOverflow(element: HTMLElement): boolean {
  const style = element.ownerDocument.defaultView?.getComputedStyle(element)
  return SCROLLABLE_OVERFLOW.test(
    `${style?.overflow ?? ''} ${style?.overflowX ?? ''} ${style?.overflowY ?? ''}`,
  )
}

function saveInlineStyles(element: HTMLElement, properties: Array<string>): () => void {
  const saved = properties.map((property) => ({
    property,
    value: element.style.getPropertyValue(property),
    priority: element.style.getPropertyPriority(property),
  }))
  return () => {
    for (const { property } of saved) {
      element.style.removeProperty(property)
    }
    for (const { property, value, priority } of saved) {
      if (value) {
        element.style.setProperty(property, value, priority)
      }
    }
  }
}

function isWebKitEngine(win: Window): boolean {
  // Blink only ships the unprefixed `backdrop-filter`, WebKit (Safari, all iOS browsers) also
  // supports the prefixed name. The UA check covers environments without `CSS.supports`.
  const css = (win as Window & { CSS?: { supports?: (declaration: string) => boolean } }).CSS
  if (typeof css?.supports === 'function' && css.supports('-webkit-backdrop-filter:none')) {
    return true
  }
  const ua = win.navigator?.userAgent ?? ''
  return /AppleWebKit/i.test(ua) && !/Chrome|Chromium|Edg|Android/i.test(ua)
}

// The viewport's overflow comes from <html> when it establishes its own scroll container and
// propagates from <body> otherwise.
function getViewportScroller(html: HTMLElement, body: HTMLElement): HTMLElement {
  return hasScrollableOverflow(html) || /hidden/.test(getOverflow(html)) ? html : body
}

function getOverflow(element: HTMLElement): string {
  const style = element.ownerDocument.defaultView?.getComputedStyle(element)
  return `${style?.overflow ?? ''} ${style?.overflowX ?? ''} ${style?.overflowY ?? ''}`
}

function isPageScrollLocked(html: HTMLElement, body: HTMLElement): boolean {
  const style = html.ownerDocument.defaultView?.getComputedStyle(getViewportScroller(html, body))
  return /hidden|clip/.test(style?.overflowY ?? '')
}

function isIOSDevice(win: Window): boolean {
  const navigator = win.navigator
  const platform = (navigator?.platform ?? '').toLowerCase()
  return (
    /^i(os$|p)/.test(platform) || (platform === 'macintel' && (navigator?.maxTouchPoints ?? 0) > 1)
  )
}

function lockScroller(element: HTMLElement, isPage: boolean): () => void {
  const ownerDocument = element.ownerDocument
  const win = ownerDocument.defaultView
  const html = ownerDocument.documentElement
  const body = ownerDocument.body

  // The page is already locked by the site author or by an overlay that has not cleaned up yet.
  // Snapshotting that state would restore it after our own lock is released, so wait for it to
  // clear and take over then.
  if (isPage && win && isPageScrollLocked(html, body)) {
    let release: (() => void) | undefined
    const observer = new win.MutationObserver(() => {
      if (isPageScrollLocked(html, body)) {
        return
      }
      observer.disconnect()
      // The external lock may have moved the scroll container (e.g. html overflow auto -> hidden
      // -> auto), so identify it again instead of reusing the node chosen before waiting.
      release = lockScroller(getViewportScroller(html, body), isPage)
    })
    // Locks can be applied through inline styles, classes, or attributes paired with a stylesheet.
    observer.observe(html, { attributes: true })
    observer.observe(body, { attributes: true })
    return () => {
      observer.disconnect()
      release?.()
    }
  }

  // Pinch-zoom in Safari shifts the layout when overflow changes. Skip the page lock then.
  if (isPage && win && isWebKitEngine(win) && (win.visualViewport?.scale ?? 1) !== 1) {
    return () => undefined
  }

  // Overflow changes can reset the scroll offset in some engines, so restore it on release.
  const scrollTop = element.scrollTop
  const scrollLeft = element.scrollLeft
  const measured = isPage ? ownerDocument.documentElement : element
  const padded = isPage ? ownerDocument.body : element
  const restores = [...new Set([element, measured, padded])].map((target) =>
    saveInlineStyles(target, SCROLL_LOCK_PROPERTIES),
  )
  const measure = () => (isPage ? measured.offsetWidth : measured.clientWidth)
  // iOS uses overlay scrollbars, so there is no scrollbar width to compensate for.
  const hasOverlayScrollbars = !!win && isIOSDevice(win)

  const lock = () => {
    const width = measure()
    element.style.setProperty('overflow', 'hidden', 'important')
    if (!hasOverlayScrollbars && measure() > width) {
      measured.style.setProperty('scrollbar-gutter', 'stable')
      const shift = measure() - width
      if (shift > 0) {
        const padding = Number.parseFloat(win?.getComputedStyle(padded).paddingRight ?? '0')
        padded.style.paddingRight = `${(Number.isNaN(padding) ? 0 : padding) + shift}px`
      }
    }
  }
  const unlock = () => {
    for (const restore of restores) {
      restore()
    }
  }

  lock()

  // Locking can reset the offset in some engines. Put it back and remember what the locked
  // state reports, so scrolling done while locked can be told apart on release.
  if (element.scrollTop !== scrollTop) {
    element.scrollTop = scrollTop
  }
  if (element.scrollLeft !== scrollLeft) {
    element.scrollLeft = scrollLeft
  }
  const lockedTop = element.scrollTop
  const lockedLeft = element.scrollLeft

  // The scrollbar width changes with zoom or devtools, which resizes the window width. Height-only
  // resizes (mobile URL bar collapsing) cannot change it, so they must not unlock and relock.
  let lastWidth = win?.innerWidth
  const onResize = () => {
    if (win?.innerWidth === lastWidth) {
      return
    }
    lastWidth = win?.innerWidth
    unlock()
    lock()
  }
  if (isPage && !hasOverlayScrollbars) {
    win?.addEventListener('resize', onResize)
  }

  return () => {
    win?.removeEventListener?.('resize', onResize)
    // Keep the offset when it was changed while locked (programmatic scrolling).
    const nextTop = element.scrollTop !== lockedTop ? element.scrollTop : scrollTop
    const nextLeft = element.scrollLeft !== lockedLeft ? element.scrollLeft : scrollLeft
    unlock()
    if (element.scrollTop !== nextTop) {
      element.scrollTop = nextTop
    }
    if (element.scrollLeft !== nextLeft) {
      element.scrollLeft = nextLeft
    }
  }
}

export interface AcquireBodyScrollLockOptions {
  /**
   * An ancestor element belonging to the overlay itself (e.g. Dialog.Viewport or Drawer.Viewport)
   * that should remain scrollable while the page and external scroll ancestors are locked.
   */
  exemptElement?: HTMLElement | null
}

export function acquireBodyScrollLock(
  referenceElement?: HTMLElement,
  options?: AcquireBodyScrollLockOptions,
): () => void {
  const ownerDocument = referenceElement?.ownerDocument
  const body = ownerDocument?.body
  if (!ownerDocument || !body) {
    return () => undefined
  }

  const root = ownerDocument.documentElement
  const exemptElement = options?.exemptElement ?? null
  const pageScroller = scrollLocks.has(root) || hasScrollableOverflow(root) ? root : body
  const elements = [pageScroller]
  for (
    let element = referenceElement.parentElement;
    element && element !== body;
    element = element.parentElement
  ) {
    if (
      element !== pageScroller &&
      element !== exemptElement &&
      (scrollLocks.has(element) || hasScrollableOverflow(element))
    ) {
      elements.push(element)
    }
  }

  for (const element of elements) {
    const existing = scrollLocks.get(element)
    if (existing) {
      existing.count += 1
    } else {
      scrollLocks.set(element, {
        count: 1,
        restore: lockScroller(element, element === pageScroller),
      })
    }
  }

  let released = false

  return () => {
    if (released) {
      return
    }

    released = true
    for (const element of elements) {
      const state = scrollLocks.get(element)
      if (!state) {
        continue
      }
      state.count -= 1
      if (state.count === 0) {
        state.restore()
        scrollLocks.delete(element)
      }
    }
  }
}

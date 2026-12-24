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
  const ua = win.navigator?.userAgent ?? ''
  return /AppleWebKit/i.test(ua) && !/Chrome|Chromium|Edg|Android/i.test(ua)
}

function lockScroller(element: HTMLElement, isPage: boolean): () => void {
  const ownerDocument = element.ownerDocument
  const win = ownerDocument.defaultView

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

  const lock = () => {
    const width = measure()
    element.style.setProperty('overflow', 'hidden', 'important')
    if (measure() > width) {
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

  // Scrollbar width can change with the window (zoom, rotation, devtools), so measure again.
  const onResize = () => {
    unlock()
    lock()
  }
  if (isPage) {
    win?.addEventListener('resize', onResize)
  }

  return () => {
    win?.removeEventListener?.('resize', onResize)
    unlock()
    if (element.scrollTop !== scrollTop) {
      element.scrollTop = scrollTop
    }
    if (element.scrollLeft !== scrollLeft) {
      element.scrollLeft = scrollLeft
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

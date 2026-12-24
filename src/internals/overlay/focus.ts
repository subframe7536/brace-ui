import { REASONS } from '../reasons'

import {
  containsComposed,
  getActiveElement,
  getComposedElementAncestors,
  getComposedElementDescendants,
  getComposedParent,
  isHTMLElement,
  isNode,
} from './dom'

export type InteractionType = 'mouse' | 'touch' | 'pen' | 'keyboard' | ''

export type OverlayFocusTarget =
  | boolean
  | HTMLElement
  | null
  | ((interactionType: InteractionType) => boolean | HTMLElement | null | undefined | void)
  | undefined

export type ResolvedFocusAction =
  | { type: 'none' }
  | { type: 'default' }
  | { type: 'element'; element: HTMLElement }

interface DocumentInteractionState {
  type: InteractionType
  lastNonMousePointerTime: number
  count: number
  cleanup: () => void
}

const documentInteractionStates = new WeakMap<Document, DocumentInteractionState>()

/**
 * Ref-counted capture listener tracking the latest native user interaction type per document.
 */
export function acquireInteractionTypeTracker(doc: Document | null | undefined): () => void {
  if (!doc) {
    return () => {}
  }
  const existing = documentInteractionStates.get(doc)
  if (existing) {
    existing.count += 1
    let released = false
    return () => {
      if (released) {
        return
      }
      released = true
      existing.count -= 1
      if (existing.count <= 0) {
        existing.cleanup()
        documentInteractionStates.delete(doc)
      }
    }
  }

  const state: DocumentInteractionState = {
    type: '',
    lastNonMousePointerTime: 0,
    count: 1,
    cleanup: () => {},
  }

  const onPointerDown = (event: PointerEvent): void => {
    const pt = event.pointerType
    if (pt === 'touch' || pt === 'pen') {
      state.type = pt
      state.lastNonMousePointerTime = Date.now()
    } else if (pt === 'mouse') {
      state.type = 'mouse'
    }
  }
  const onTouchStart = (): void => {
    state.type = 'touch'
    state.lastNonMousePointerTime = Date.now()
  }
  const onMouseDown = (): void => {
    if (
      (state.type === 'touch' || state.type === 'pen') &&
      Date.now() - state.lastNonMousePointerTime < 500
    ) {
      return
    }
    state.type = 'mouse'
  }
  const onKeyDown = (): void => {
    state.type = 'keyboard'
  }

  doc.addEventListener('pointerdown', onPointerDown, true)
  doc.addEventListener('touchstart', onTouchStart, true)
  doc.addEventListener('mousedown', onMouseDown, true)
  doc.addEventListener('keydown', onKeyDown, true)

  state.cleanup = () => {
    doc.removeEventListener('pointerdown', onPointerDown, true)
    doc.removeEventListener('touchstart', onTouchStart, true)
    doc.removeEventListener('mousedown', onMouseDown, true)
    doc.removeEventListener('keydown', onKeyDown, true)
  }

  documentInteractionStates.set(doc, state)

  let released = false
  return () => {
    if (released) {
      return
    }
    released = true
    state.count -= 1
    if (state.count <= 0) {
      state.cleanup()
      documentInteractionStates.delete(doc)
    }
  }
}

export function getLastInteractionType(
  doc: Document | null | undefined,
  reason?: string | null,
  event?: Event,
): InteractionType {
  if (reason === REASONS.escapeKey || reason === REASONS.listNavigation) {
    return 'keyboard'
  }
  if (reason === REASONS.imperativeAction || reason === REASONS.none || reason === null) {
    return ''
  }
  if (reason === REASONS.triggerHover) {
    return 'mouse'
  }
  if (event) {
    if (event.type === 'keydown' || event.type === 'keyup' || event.type === 'keypress') {
      return 'keyboard'
    }
    if (event.type === 'click') {
      const tracked = doc ? documentInteractionStates.get(doc)?.type : undefined
      if (tracked) {
        return tracked
      }
      if ('detail' in event && (event as MouseEvent).detail === 0) {
        return 'keyboard'
      }
    }
    if ('pointerType' in event) {
      const pt = (event as PointerEvent).pointerType
      if (pt === 'touch' || pt === 'pen' || pt === 'mouse') {
        return pt
      }
    }
    if (event.type.startsWith('touch')) {
      return 'touch'
    }
    if (event.type === 'mousedown' || event.type === 'mouseup') {
      const tracked = doc ? documentInteractionStates.get(doc)?.type : undefined
      return tracked || 'mouse'
    }
    if (event.type === 'click' && 'detail' in event && (event as MouseEvent).detail > 0) {
      return 'mouse'
    }
  }
  if (!doc) {
    return ''
  }
  return documentInteractionStates.get(doc)?.type ?? ''
}

export function resolveOverlayFocusTarget(
  target: OverlayFocusTarget,
  interactionType: InteractionType,
): ResolvedFocusAction {
  if (target === false) {
    return { type: 'none' }
  }
  if (target === true || target === undefined || target === null) {
    return { type: 'default' }
  }
  if (typeof target === 'function') {
    const isZeroArgGetter = target.length === 0
    const result = target(interactionType)
    if (result === false) {
      return { type: 'none' }
    }
    if (result === undefined) {
      return isZeroArgGetter ? { type: 'default' } : { type: 'none' }
    }
    if (result === true || result === null) {
      return { type: 'default' }
    }
    if (isHTMLElement(result)) {
      return { type: 'element', element: result }
    }
    return { type: 'none' }
  }
  if (isHTMLElement(target)) {
    return { type: 'element', element: target }
  }
  return { type: 'default' }
}

const FOCUSABLE_SELECTOR_PARTS = [
  'a[href]',
  'area[href]',
  'button',
  'input:not([type="hidden"])',
  'select',
  'textarea',
  'iframe',
  'object',
  'embed',
  'audio[controls]',
  'video[controls]',
  'summary',
  'details',
  '[contenteditable]:not([contenteditable="false"])',
  '[tabindex]',
] as const

const FOCUSABLE_SELECTOR = /* @__PURE__ */ FOCUSABLE_SELECTOR_PARTS.join(',')

function getDetailsSummary(details: Element): Element | undefined {
  return Array.from(details.children).find((child) => child.localName === 'summary')
}

/**
 * Browsers report `tabIndex === -1` for these elements when no `tabindex` attribute is set even
 * though they take part in sequential focus navigation, so treat them as `0` (matches upstream
 * `getTabIndex`). An explicit `tabindex` attribute (such as `tabindex="-1"`) still takes
 * precedence.
 */
function getTabIndex(element: HTMLElement): number {
  const attr = element.getAttribute('tabindex')
  if (attr !== null) {
    const parsed = Number.parseInt(attr, 10)
    if (!Number.isNaN(parsed)) {
      return parsed
    }
  }
  const tabIndex = element.tabIndex
  if (tabIndex < 0) {
    const name = element.localName
    if (name === 'details' || name === 'audio' || name === 'video' || element.isContentEditable) {
      return 0
    }
  }
  return tabIndex
}

/**
 * Only the first `<summary>` child of a `<details>` is focusable, and a `<details>` is only
 * focusable itself when it has no `<summary>`.
 */
function isFocusableCandidate(element: HTMLElement): boolean {
  const name = element.localName
  if (name === 'summary') {
    const parent = element.parentElement
    return parent?.localName === 'details' && getDetailsSummary(parent) === element
  }
  if (name === 'details') {
    return getDetailsSummary(element) === undefined
  }
  return true
}

function tabRank(element: HTMLElement): number {
  const tabIndex = getTabIndex(element)
  return tabIndex > 0 ? tabIndex : Number.POSITIVE_INFINITY
}

export function getFocusableElements(container: HTMLElement): Array<HTMLElement> {
  const candidates = getComposedElementDescendants(container).filter(
    (element): element is HTMLElement =>
      isHTMLElement(element) &&
      element.matches(FOCUSABLE_SELECTOR) &&
      isFocusableCandidate(element) &&
      isSequentiallyFocusable(element),
  )
  const radioGroups = new Map<string, Map<HTMLFormElement | null, Array<HTMLInputElement>>>()

  for (const candidate of candidates) {
    if (isRadioInput(candidate) && candidate.name) {
      const forms =
        radioGroups.get(candidate.name) ??
        new Map<HTMLFormElement | null, Array<HTMLInputElement>>()
      const group = forms.get(candidate.form) ?? []
      group.push(candidate)
      forms.set(candidate.form, group)
      radioGroups.set(candidate.name, forms)
    }
  }

  const tabbable = candidates.filter((candidate) => {
    if (!isRadioInput(candidate) || !candidate.name) {
      return true
    }

    const group = radioGroups.get(candidate.name)?.get(candidate.form) ?? []
    return (group.find((radio) => radio.checked) ?? group[0]) === candidate
  })

  // Positive `tabindex` values come first in ascending order, then DOM order (stable sort).
  if (tabbable.some((element) => getTabIndex(element) > 0)) {
    return tabbable
      .map((element, index) => ({ element, index }))
      .sort((a, b) => {
        const ra = tabRank(a.element)
        const rb = tabRank(b.element)
        return ra === rb ? a.index - b.index : ra < rb ? -1 : 1
      })
      .map(({ element }) => element)
  }
  return tabbable
}

function isRadioInput(element: HTMLElement): element is HTMLInputElement {
  return element.localName === 'input' && (element as HTMLInputElement).type === 'radio'
}

function isElementVisibleAndEnabled(element: HTMLElement): boolean {
  if (element.matches(':disabled')) {
    return false
  }

  for (const ancestor of getComposedElementAncestors(element)) {
    if (
      ancestor.getAttribute('aria-hidden') === 'true' ||
      ancestor.hasAttribute('hidden') ||
      ancestor.hasAttribute('inert') ||
      (ancestor as HTMLElement & { inert?: boolean }).inert === true
    ) {
      return false
    }

    const style = ancestor.ownerDocument.defaultView?.getComputedStyle(ancestor)
    if (style?.display === 'none') {
      return false
    }
    // `visibility` is inherited, so only the element itself decides (a descendant can
    // override a hidden ancestor with `visibility: visible`).
    if (
      ancestor === element &&
      (style?.visibility === 'hidden' || style?.visibility === 'collapse')
    ) {
      return false
    }
    // A `display: contents` element generates no box, so it cannot be focused itself, while
    // its descendants remain focusable.
    if (ancestor === element && style?.display === 'contents') {
      return typeof element.checkVisibility === 'function' ? element.checkVisibility() : false
    }

    if (
      ancestor !== element &&
      ancestor.localName === 'details' &&
      !ancestor.hasAttribute('open')
    ) {
      const summary = Array.from(ancestor.children).find((child) => child.localName === 'summary')
      if (summary === undefined || (element !== summary && !summary.contains(element))) {
        return false
      }
    }
  }

  return true
}

function isSequentiallyFocusable(element: HTMLElement): boolean {
  return getTabIndex(element) >= 0 && isElementVisibleAndEnabled(element)
}

/**
 * Walks up the composed DOM tree (crossing ShadowRoot and slot boundaries) from `target`
 * and returns the nearest pointer-focusable element (including `tabindex="-1"`, `<summary>`,
 * media controls, etc.), or `null` if none is focusable/enabled.
 */
export function getClosestFocusableElement(target: EventTarget | null): HTMLElement | null {
  if (!isNode(target)) {
    return null
  }
  const visited = new Set<Node>()
  let current: Node | null = target
  while (current && !visited.has(current)) {
    visited.add(current)
    if (
      isHTMLElement(current) &&
      current.matches(FOCUSABLE_SELECTOR) &&
      isFocusableCandidate(current) &&
      isElementVisibleAndEnabled(current)
    ) {
      return current
    }
    current = getComposedParent(current)
  }
  return null
}

export function focusWithoutScrolling(element: HTMLElement | undefined): void {
  if (!element || getActiveElement(element.ownerDocument) === element) {
    return
  }

  try {
    element.focus({ preventScroll: true })
  } catch {
    element.focus()
  }
}

export function resolveFocusTarget(
  target: HTMLElement | (() => HTMLElement | undefined) | false | undefined,
): HTMLElement | undefined {
  if (typeof target === 'function') {
    return target()
  }
  return target === false ? undefined : target
}

export function focusContent(container: HTMLElement | undefined): void {
  if (!container) {
    return
  }

  const autofocusTarget = container.querySelector<HTMLElement>('[data-autofocus],[autofocus]')
  if (autofocusTarget) {
    focusWithoutScrolling(autofocusTarget)
    if (getActiveElement(container.ownerDocument) === autofocusTarget) {
      return
    }
  }

  const focusableElements = getFocusableElements(container)
  for (const focusable of focusableElements) {
    focusWithoutScrolling(focusable)
    if (getActiveElement(container.ownerDocument) === focusable) {
      return
    }
  }

  focusWithoutScrolling(container)
}

export function focusTrigger(triggerElement: HTMLElement | undefined): boolean {
  if (!triggerElement) {
    return false
  }

  const [firstFocusable] = getFocusableElements(triggerElement)
  const target = firstFocusable ?? triggerElement
  if (
    !target.isConnected ||
    target.tabIndex < 0 ||
    target.hasAttribute('disabled') ||
    target.getAttribute('aria-disabled') === 'true' ||
    target.getAttribute('aria-hidden') === 'true' ||
    (target as HTMLElement & { inert?: boolean }).inert === true
  ) {
    return false
  }

  focusWithoutScrolling(target)
  return getActiveElement(target.ownerDocument) === target
}

export function containFocusInContainer(
  event: KeyboardEvent,
  container: HTMLElement | undefined,
): void {
  if (event.key !== 'Tab' || !container) {
    return
  }

  const focusableElements = getFocusableElements(container)

  if (focusableElements.length === 0) {
    event.preventDefault()
    container.focus()
    return
  }

  const firstFocusable = focusableElements[0]
  const lastFocusable = focusableElements.at(-1)

  if (!firstFocusable || !lastFocusable) {
    event.preventDefault()
    container.focus()
    return
  }

  const activeElement = getActiveElement(container.ownerDocument)

  if (event.shiftKey) {
    if (
      activeElement === container ||
      activeElement === firstFocusable ||
      !activeElement ||
      !containsComposed(container, activeElement)
    ) {
      event.preventDefault()
      lastFocusable.focus()
    }

    return
  }

  if (
    activeElement === container ||
    activeElement === lastFocusable ||
    !activeElement ||
    !containsComposed(container, activeElement)
  ) {
    event.preventDefault()
    firstFocusable.focus()
  }
}

/**
 * Returns focus to the popup when the focused element inside it is removed or hidden, so focus is
 * not lost to the body. Mirrors the `restoreFocus="popup"` mode of Base UI's focus manager.
 * Browsers fire `focusout` for the removed element, and focus is checked after a microtask once
 * the removal has completed.
 */
export function attachPopupFocusRestoration(
  popup: HTMLElement,
  isActive: () => boolean,
): () => void {
  let frame: number | undefined

  const handleFocusOut = (event: FocusEvent): void => {
    const target = isNode(event.target) ? event.target : null
    const doc = popup.ownerDocument
    queueMicrotask(() => {
      if (!isActive() || !popup.isConnected) {
        return
      }
      const targetIsVisible =
        target !== null &&
        isHTMLElement(target) &&
        target.isConnected &&
        (doc.defaultView ?? window).getComputedStyle(target).display !== 'none'
      if (targetIsVisible || getActiveElement(doc) !== doc.body) {
        return
      }
      popup.focus()
      // Removing the element on pointerdown makes the browser move focus right after the call
      // above, so re-focus on the next frame while focus is still lost.
      const win = doc.defaultView ?? window
      if (frame !== undefined) {
        win.cancelAnimationFrame(frame)
      }
      frame = win.requestAnimationFrame(() => {
        frame = undefined
        const active = getActiveElement(doc)
        if (isActive() && popup.isConnected && (!active || active === doc.body)) {
          popup.focus()
        }
      })
    })
  }

  popup.addEventListener('focusout', handleFocusOut)
  return () => {
    popup.removeEventListener('focusout', handleFocusOut)
    if (frame !== undefined) {
      ;(popup.ownerDocument.defaultView ?? window).cancelAnimationFrame(frame)
      frame = undefined
    }
  }
}

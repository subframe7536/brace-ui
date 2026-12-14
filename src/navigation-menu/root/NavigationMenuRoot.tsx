import type { JSX } from '@solidjs/web'
import { createEffect, createMemo, createSignal, omit, onCleanup, untrack } from 'solid-js'
import type { Accessor } from 'solid-js'

import { createControllableValue } from '../../internals/controllable-value'
import { createChangeEventDetails } from '../../internals/event-details'
import type { BaseUIChangeEventDetails } from '../../internals/event-details'
import { containsComposed, getActiveElement, isHTMLElement } from '../../internals/overlay/dom'
import { createHoverController } from '../../internals/overlay/hover'
import { pushOverlayLayer } from '../../internals/overlay/overlay-stack'
import type { OverlayStackEntry } from '../../internals/overlay/overlay-stack'
import type { Point } from '../../internals/overlay/safe-polygon'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import { createTransitionStatus } from '../../internals/transition-status'
import type {
  TransitionStatus,
  TransitionStatusController,
} from '../../internals/transition-status'
import type { BaseUIComponentProps, Side } from '../../internals/types'
import * as NavigationMenuPositionerCssVars from '../positioner/NavigationMenuPositionerCssVars'
import { CLOSE_DELAY, OPEN_DELAY } from '../utils/constants'
import { setSharedFixedSize } from '../utils/setSharedFixedSize'

import {
  NavigationMenuRootProvider,
  useOptionalNavigationMenuRootContext,
} from './NavigationMenuRootContext'
import type {
  NavigationMenuActivationDirection,
  NavigationMenuChildNode,
  NavigationMenuRootContextValue,
} from './NavigationMenuRootContext'

const blockedReturnFocusReasons = new Set<string>([
  REASONS.triggerHover,
  REASONS.outsidePress,
  REASONS.focusOut,
])

export interface NavigationMenuRootState extends Record<string, unknown> {
  /**
   * If `true`, the popup is open.
   */
  open: boolean
  /**
   * Whether the navigation menu is nested.
   */
  nested: boolean
}

export interface NavigationMenuRootActions {
  unmount: () => void
  close: () => void
}

export type NavigationMenuRootChangeEventReason =
  | typeof REASONS.triggerPress
  | typeof REASONS.triggerHover
  | typeof REASONS.outsidePress
  | typeof REASONS.listNavigation
  | typeof REASONS.focusOut
  | typeof REASONS.escapeKey
  | typeof REASONS.linkPress
  | typeof REASONS.imperativeAction
  | typeof REASONS.none

export type NavigationMenuRootChangeEventDetails =
  BaseUIChangeEventDetails<NavigationMenuRootChangeEventReason> & {
    /** Prevents the popup from unmounting until the `unmount` action is called. */
    preventUnmountOnClose: () => void
  }

export interface NavigationMenuRootProps<Value = any> extends BaseUIComponentProps<
  'nav',
  NavigationMenuRootState
> {
  /**
   * A ref to imperative actions.
   * - `unmount`: Ends the closing phase of the navigation menu popup after an externally controlled closing animation finishes.
   * Call `preventUnmountOnClose()` in `onValueChange` first, otherwise the navigation menu popup completes closing on its own.
   * Whether it leaves the DOM is decided by `keepMounted` on the portal.
   * - `close`: Closes the navigation menu imperatively when called.
   */
  actionsRef?: ((actions: NavigationMenuRootActions) => void) | undefined
  /**
   * Event handler called after any animations complete when the navigation menu is closed.
   */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /**
   * The controlled value of the navigation menu item that should be currently open.
   * When non-nullish, the menu will be open. When nullish, the menu will be closed.
   *
   * To render an uncontrolled navigation menu, use the `defaultValue` prop instead.
   * @default null
   */
  value?: Value | null | undefined
  /**
   * The uncontrolled value of the item that should be initially selected.
   *
   * To render a controlled navigation menu, use the `value` prop instead.
   * @default null
   */
  defaultValue?: Value | null | undefined
  /**
   * Callback fired when the value changes.
   */
  onValueChange?:
    | ((value: Value | null, eventDetails: NavigationMenuRootChangeEventDetails) => void)
    | undefined
  /**
   * How long to wait before opening the navigation popup. Specified in milliseconds.
   * @default 50
   */
  delay?: number | undefined
  /**
   * How long to wait before closing the navigation popup. Specified in milliseconds.
   * @default 50
   */
  closeDelay?: number | undefined
  /**
   * The orientation of the navigation menu.
   * @default 'horizontal'
   */
  orientation?: 'horizontal' | 'vertical' | undefined
}

/**
 * Groups all parts of the navigation menu.
 * Renders a `<nav>` element at the root, or `<div>` element when nested.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export function NavigationMenuRoot<Value = any>(
  props: NavigationMenuRootProps<Value>,
): JSX.Element {
  const parentRootContext = useOptionalNavigationMenuRootContext()
  const nested = () => parentRootContext !== undefined && parentRootContext !== null

  const delay = () => props.delay ?? OPEN_DELAY
  const closeDelay = () => props.closeDelay ?? CLOSE_DELAY
  const orientation = () => props.orientation ?? 'horizontal'

  const [value, setValueControllable] = createControllableValue<
    Value | null,
    NavigationMenuRootChangeEventDetails
  >({
    value: () => props.value,
    defaultValue: () => (props.defaultValue !== undefined ? props.defaultValue : null),
    onChange(nextValue, eventDetails) {
      props.onValueChange?.(nextValue, eventDetails)
    },
  })

  // Derive open state from value being non-nullish
  const open = () => value() !== undefined && value() !== null

  const [rootElement, setRootElement] = createSignal<HTMLElement>()
  const [positionerElement, setPositionerElement] = createSignal<HTMLElement>()
  const [popupElement, setPopupElement] = createSignal<HTMLElement>()
  const [viewportElement, setViewportElement] = createSignal<HTMLElement>()
  const [viewportTargetElement, setViewportTargetElement] = createSignal<HTMLElement>()
  const [activationDirection, setActivationDirection] =
    createSignal<NavigationMenuActivationDirection>(null)
  const [inertForValue, setInertForValue] = createSignal<{ v: Value | null } | null>(null)
  const [openReason, setOpenReason] = createSignal<NavigationMenuRootChangeEventReason>()

  const viewportInert = (): boolean => {
    const entry = inertForValue()
    return entry !== null && entry.v === value()
  }
  const setViewportInert = (inert: boolean): void => {
    setInertForValue(inert ? { v: untrack(value) } : null)
  }

  let sideGetter: Accessor<Side> | undefined
  const side = (): Side => (sideGetter ? sideGetter() : 'bottom')
  const setSideGetter = (getter: Accessor<Side> | undefined): void => {
    sideGetter = getter
  }

  // Trigger & content registries so `activeTriggerElement` and `currentContentElement`
  // derive synchronously from `value()` via `createMemo` without effect relay tears.
  const triggerEntries = new Set<{ getValue: Accessor<any>; element: HTMLElement }>()
  const [triggerVersion, setTriggerVersion] = createSignal(0)
  const registerTrigger = (getValue: Accessor<any>, element: HTMLElement): (() => void) => {
    const entry = { getValue, element }
    triggerEntries.add(entry)
    setTriggerVersion((v) => v + 1)
    return () => {
      triggerEntries.delete(entry)
      setTriggerVersion((v) => v + 1)
    }
  }

  const activeTriggerElement = createMemo<HTMLElement | undefined>(() => {
    triggerVersion()
    const current = value()
    if (current === undefined || current === null) {
      return undefined
    }
    for (const entry of triggerEntries) {
      if (entry.getValue() === current) {
        return entry.element
      }
    }
    return undefined
  })

  const contentEntries = new Set<{ getValue: Accessor<any>; element: HTMLDivElement }>()
  const [contentVersion, setContentVersion] = createSignal(0)
  const registerContent = (getValue: Accessor<any>, element: HTMLDivElement): (() => void) => {
    const entry = { getValue, element }
    contentEntries.add(entry)
    setContentVersion((v) => v + 1)
    return () => {
      contentEntries.delete(entry)
      setContentVersion((v) => v + 1)
    }
  }

  const currentContentElement = createMemo<HTMLDivElement | null>(() => {
    contentVersion()
    const current = value()
    if (current === undefined || current === null) {
      return null
    }
    for (const entry of contentEntries) {
      if (entry.getValue() === current) {
        return entry.element
      }
    }
    return null
  })

  let closeReason: NavigationMenuRootChangeEventReason | undefined
  let prevTriggerEl: Element | null | undefined = null
  let lastPopupEl: HTMLElement | undefined

  createEffect(activeTriggerElement, (el) => {
    if (el) {
      prevTriggerEl = el
    }
  })

  createEffect(popupElement, (el) => {
    if (el) {
      lastPopupEl = el
    }
  })

  let beforeInsideEl: HTMLSpanElement | null = null
  let afterInsideEl: HTMLSpanElement | null = null
  let beforeOutsideEl: HTMLSpanElement | null = null
  let afterOutsideEl: HTMLSpanElement | null = null
  let beforeValueSwitchListener: (() => void) | undefined
  const registerBeforeValueSwitch = (listener: (() => void) | undefined): (() => void) => {
    beforeValueSwitchListener = listener
    return () => {
      if (beforeValueSwitchListener === listener) {
        beforeValueSwitchListener = undefined
      }
    }
  }

  const openSession = createMemo<number>((prev) => {
    const isOpen = open()
    if (prev === undefined) {
      return 0
    }
    return isOpen ? prev + 1 : prev
  })
  const [preventUnmountSession, setPreventUnmountSession] = createSignal(-1)
  const [forceUnmountSession, setForceUnmountSession] = createSignal(-1)

  const preventUnmountOnClose = (): boolean => !open() && preventUnmountSession() === openSession()
  const forceUnmounted = (): boolean => !open() && forceUnmountSession() === openSession()

  const baseTransition = createTransitionStatus({
    open,
    element: viewportTargetElement,
  })

  const mounted = (): boolean => {
    if (forceUnmounted() && !open()) {
      return false
    }
    if (!open() && preventUnmountOnClose()) {
      return true
    }
    return baseTransition.mounted()
  }

  const transitionStatus = (): TransitionStatus => {
    if (!open() && preventUnmountOnClose() && !forceUnmounted()) {
      return 'ending'
    }
    return baseTransition.transitionStatus()
  }

  const transition: TransitionStatusController = {
    mounted,
    transitionStatus,
    dataAttrs: {
      get 'data-open'() {
        return open()
      },
      get 'data-closed'() {
        return !open()
      },
      get 'data-starting-style'() {
        return transitionStatus() === 'starting'
      },
      get 'data-ending-style'() {
        return transitionStatus() === 'ending'
      },
    },
    createElementRef: baseTransition.createElementRef,
  }

  const runUnmountCleanup = (): void => {
    const rootEl = untrack(rootElement)
    const popupEl = untrack(popupElement) ?? lastPopupEl
    const doc = rootEl?.ownerDocument ?? popupEl?.ownerDocument ?? document
    const activeEl = getActiveElement(doc)

    const isReturnFocusBlocked = closeReason ? blockedReturnFocusReasons.has(closeReason) : false

    if (
      !isReturnFocusBlocked &&
      isHTMLElement(prevTriggerEl) &&
      popupEl !== undefined &&
      popupEl !== null &&
      (activeEl === (popupEl.ownerDocument ?? doc).body ||
        (activeEl !== undefined && activeEl !== null && containsComposed(popupEl, activeEl)))
    ) {
      try {
        prevTriggerEl.focus({ preventScroll: true })
      } catch {
        prevTriggerEl.focus()
      }
      prevTriggerEl = undefined
    }

    props.onOpenChangeComplete?.(false)
    closeReason = undefined
    lastPopupEl = undefined
  }

  let prevMounted = untrack(mounted)
  createEffect(mounted, (isMounted) => {
    if (prevMounted && !isMounted) {
      runUnmountCleanup()
    }
    prevMounted = isMounted
  })

  // Preserve last fixed positioner size when closing so exit transitions animate from a stable size
  createEffect(
    () => ({ isOpen: open(), popup: popupElement(), positioner: positionerElement() }),
    ({ isOpen, popup, positioner }) => {
      if (isOpen || !popup || !positioner) {
        return
      }
      const width = Number.parseFloat(
        positioner.style.getPropertyValue(NavigationMenuPositionerCssVars.positionerWidth),
      )
      const height = Number.parseFloat(
        positioner.style.getPropertyValue(NavigationMenuPositionerCssVars.positionerHeight),
      )
      if (width > 0 && height > 0) {
        setSharedFixedSize(popup, positioner, width, height)
      }
    },
  )

  // Overlay stack registration for Escape and outside-press layering
  const layerEntry: OverlayStackEntry = {
    contentElement: () => untrack(() => popupElement() ?? viewportElement()),
    triggerElement: () => untrack(() => activeTriggerElement() ?? rootElement()),
  }

  createEffect(open, (isOpen) => {
    if (!isOpen) {
      return
    }
    return pushOverlayLayer(layerEntry)
  })

  // Nested child roots tracking
  const childRoots = new Set<NavigationMenuChildNode>()

  const registerChildRoot = (child: NavigationMenuChildNode): (() => void) => {
    childRoots.add(child)
    return () => {
      childRoots.delete(child)
    }
  }

  const descendantContains = (target: Node | null): boolean => {
    if (!target) {
      return false
    }
    for (const child of childRoots) {
      if (child.contains(target)) {
        return true
      }
    }
    return false
  }

  const hasOpenChild = (): boolean => {
    for (const child of childRoots) {
      if (child.isOpen()) {
        return true
      }
    }
    return false
  }

  if (parentRootContext) {
    const selfNode: NavigationMenuChildNode = {
      contains(target: Node) {
        const rootEl = untrack(rootElement)
        const popupEl = untrack(popupElement)
        const viewportEl = untrack(viewportElement)
        return Boolean(
          (rootEl && containsComposed(rootEl, target)) ||
          (popupEl && containsComposed(popupEl, target)) ||
          (viewportEl && containsComposed(viewportEl, target)) ||
          descendantContains(target),
        )
      },
      isOpen: () => untrack(open),
    }
    const unregister = parentRootContext.registerChildRoot(selfNode)
    onCleanup(unregister)
  }

  // Hover open/close & safe-polygon pointer-events management
  const hover = createHoverController()

  const restoreOutsidePointerEvents = (): void => {
    hover.restoreOutsidePointerEvents()
  }

  const blockOutsidePointerEvents = (
    scopeElement: HTMLElement,
    triggerEl: HTMLElement,
    floatingEl: HTMLElement,
    safeSide: Side = 'bottom',
    originPointer?: Point,
  ): void => {
    hover.blockOutsidePointerEvents({
      scopeElement,
      triggerElement: triggerEl,
      floatingElement: floatingEl,
      safeSide,
      originPointer,
    })
  }

  createEffect(open, (isOpen) => {
    if (!isOpen) {
      hover.clearAll()
    }
  })

  const setValue = (
    nextValue: Value | null,
    eventDetails: Omit<NavigationMenuRootChangeEventDetails, 'preventUnmountOnClose'>,
  ): void => {
    if (nextValue === undefined || nextValue === null) {
      closeReason = eventDetails.reason
    }

    let unmountPrevented = false
    const changeEventDetails = Object.assign(eventDetails, {
      preventUnmountOnClose() {
        unmountPrevented = true
      },
    }) as unknown as NavigationMenuRootChangeEventDetails

    const currentValue = untrack(value)
    if (nextValue !== currentValue) {
      if (
        currentValue !== undefined &&
        currentValue !== null &&
        nextValue !== undefined &&
        nextValue !== null
      ) {
        beforeValueSwitchListener?.()
      }
      const committed = setValueControllable(nextValue, changeEventDetails)
      if (!committed && changeEventDetails.isCanceled) {
        return
      }
    }

    if (nextValue === undefined || nextValue === null) {
      if (currentValue !== undefined && currentValue !== null) {
        setPreventUnmountSession(unmountPrevented ? untrack(openSession) : -1)
      }
      setActivationDirection(null)
    } else {
      setOpenReason(eventDetails.reason)
    }

    if (
      nested() &&
      (nextValue === undefined || nextValue === null) &&
      eventDetails.reason === REASONS.linkPress &&
      parentRootContext
    ) {
      parentRootContext.setValue(null, eventDetails)
    }
  }

  const cancelHoverOpen = (): void => {
    hover.cancelOpen()
  }

  const cancelHoverClose = (): void => {
    hover.cancelClose()
    parentRootContext?.onChildHoverEnter()
  }

  const scheduleHoverOpen = (
    itemValue: Value,
    delayMs: number,
    event: MouseEvent,
    triggerEl?: Element,
  ): void => {
    parentRootContext?.onChildHoverEnter()
    hover.scheduleOpen(delayMs, () => {
      setValue(itemValue, createChangeEventDetails(REASONS.triggerHover, event, triggerEl))
    })
  }

  const scheduleHoverClose = (delayMs: number, event: MouseEvent, triggerEl?: Element): void => {
    hover.scheduleClose(delayMs, () => {
      if (hasOpenChild()) {
        return
      }
      setValue(null, createChangeEventDetails(REASONS.triggerHover, event, triggerEl))
      parentRootContext?.onChildHoverLeave(event)
    })
  }

  const startHoverSafePolygon = (
    triggerEl: HTMLElement,
    floatingEl: HTMLElement,
    side: Side,
    leaveEvent: MouseEvent,
    closeDelayMs: number,
  ): void => {
    hover.startSafePolygon({
      origin: [leaveEvent.clientX, leaveEvent.clientY],
      initialEvent: leaveEvent,
      restCloseMs: 40,
      isActive: () => untrack(open) && untrack(activeTriggerElement) === triggerEl,
      getAnchor: () => triggerEl,
      getFloating: () => untrack(positionerElement) ?? untrack(viewportElement) ?? floatingEl,
      getSide: () => side,
      isInsideTarget(target, anchor, floating) {
        if (!target) {
          return false
        }
        return (
          containsComposed(anchor, target) ||
          containsComposed(floating, target) ||
          descendantContains(target)
        )
      },
      onEnterInside() {
        hover.cancelClose()
        hover.restoreOutsidePointerEvents()
      },
      onExitSafeArea(exitEvent) {
        hover.restoreOutsidePointerEvents()
        if (untrack(open) && untrack(activeTriggerElement) === triggerEl) {
          scheduleHoverClose(closeDelayMs, exitEvent, triggerEl)
        }
      },
    })
  }

  const onChildHoverEnter = (): void => {
    hover.cancelClose()
    parentRootContext?.onChildHoverEnter()
  }

  const onChildHoverLeave = (event: MouseEvent): void => {
    if (!untrack(open)) {
      return
    }
    const related = event.relatedTarget as Node | null
    const rootEl = untrack(rootElement)
    const popupEl = untrack(popupElement)
    if (
      related &&
      ((rootEl && containsComposed(rootEl, related)) ||
        (popupEl && containsComposed(popupEl, related)) ||
        descendantContains(related))
    ) {
      return
    }
    scheduleHoverClose(untrack(closeDelay), event)
  }

  const handleUnmount = (): void => {
    if (untrack(open)) {
      return
    }
    setPreventUnmountSession(-1)
    setForceUnmountSession(untrack(openSession))
  }

  const actions: NavigationMenuRootActions = {
    unmount: handleUnmount,
    close: () => setValue(null, createChangeEventDetails(REASONS.imperativeAction)),
  }

  createEffect(
    () => props.actionsRef,
    (refProp) => {
      refProp?.(actions)
    },
  )

  const contextActivationDirection = (): NavigationMenuActivationDirection =>
    open() ? activationDirection() : null

  const contextValue: NavigationMenuRootContextValue<Value> = {
    open,
    value,
    setValue,
    mounted,
    transitionStatus,
    transition,
    rootElement,
    setRootElement,
    positionerElement,
    setPositionerElement,
    popupElement,
    setPopupElement,
    viewportElement,
    setViewportElement,
    viewportTargetElement,
    setViewportTargetElement,
    activeTriggerElement,
    registerTrigger,
    prevTriggerElement: () => prevTriggerEl,
    setPrevTriggerElement: (el) => {
      prevTriggerEl = el
    },
    currentContentElement,
    registerContent,
    activationDirection: contextActivationDirection,
    setActivationDirection,
    nested,
    delay,
    closeDelay,
    orientation,
    viewportInert,
    setViewportInert,
    side,
    setSideGetter,
    openReason,
    setOpenReason,
    getBeforeInsideElement: () => beforeInsideEl,
    setBeforeInsideElement: (el) => {
      beforeInsideEl = el
    },
    getAfterInsideElement: () => afterInsideEl,
    setAfterInsideElement: (el) => {
      afterInsideEl = el
    },
    getBeforeOutsideElement: () => beforeOutsideEl,
    setBeforeOutsideElement: (el) => {
      beforeOutsideEl = el
    },
    getAfterOutsideElement: () => afterOutsideEl,
    setAfterOutsideElement: (el) => {
      afterOutsideEl = el
    },
    registerBeforeValueSwitch,
    layerEntry,
    scheduleHoverOpen,
    cancelHoverOpen,
    scheduleHoverClose,
    cancelHoverClose,
    startHoverSafePolygon,
    blockOutsidePointerEvents,
    restoreOutsidePointerEvents,
    registerChildRoot,
    descendantContains,
    hasOpenChild,
    onChildHoverEnter,
    onChildHoverLeave,
  }

  const state: NavigationMenuRootState = {
    get open() {
      return open()
    },
    get nested() {
      return nested()
    },
  }

  const rest = omit(
    props,
    'defaultValue',
    'value',
    'onValueChange',
    'actionsRef',
    'delay',
    'closeDelay',
    'orientation',
    'onOpenChangeComplete',
    'ref',
  )

  return (
    <NavigationMenuRootProvider value={contextValue}>
      <Render
        defaultTag={nested() ? 'div' : 'nav'}
        state={state}
        data-open={open()}
        {...rest}
        ref={[props.ref, (el: HTMLElement) => setRootElement(el)]}
      />
    </NavigationMenuRootProvider>
  )
}

export namespace NavigationMenuRoot {
  export type State = NavigationMenuRootState
  export type Props<TValue = any> = NavigationMenuRootProps<TValue>
  export type Value<TValue = any> = TValue | null
  export type Actions = NavigationMenuRootActions
  export type ChangeEventReason = NavigationMenuRootChangeEventReason
  export type ChangeEventDetails = NavigationMenuRootChangeEventDetails
}

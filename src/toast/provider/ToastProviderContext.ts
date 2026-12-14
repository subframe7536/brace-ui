import { createEffect, createMemo, createSignal, createStore, onSettled, untrack } from 'solid-js'
import type { Accessor } from 'solid-js'

import { createContextProvider } from '../../internals/create-context-provider'
import { containsComposed, getActiveElement } from '../../internals/overlay/dom'
import { createToastIdGenerator } from '../createToastManager'
import type {
  ToastManagerAddOptions,
  ToastManagerPromiseOptions,
  ToastManagerUpdateOptions,
  ToastObject,
} from '../useToastManager'
import { createToastTimerPool } from '../utils/createToastTimerPool'
import { isFocusVisible } from '../utils/focusVisible'
import { resolvePromiseOptions } from '../utils/resolvePromiseOptions'

export type ToastInternalUpdateOptions<Data extends object> = Partial<
  Omit<ToastObject<Data>, 'id' | 'updateKey'>
>

/**
 * A toast once it lives in the provider state. `addToast` is the only way in and it always
 * assigns `updateKey`, so unlike the public `ToastObject` it is never missing.
 */
export type StoredToast<Data extends object = any> = ToastObject<Data> & { updateKey: number }

export interface ToastMetadata {
  value: StoredToast
  domIndex: number
  visibleIndex: number
  offsetY: number
}

function createToastMetadata(toasts: ReadonlyArray<StoredToast>): Map<string, ToastMetadata> {
  const metadata = new Map<string, ToastMetadata>()
  let visibleIndex = 0
  let offsetY = 0

  toasts.forEach((toast, toastIndex) => {
    const isEnding = toast.transitionStatus === 'ending'
    metadata.set(toast.id, {
      value: toast,
      domIndex: toastIndex,
      visibleIndex: isEnding ? -1 : visibleIndex,
      offsetY,
    })

    offsetY += toast.height || 0

    if (!isEnding) {
      visibleIndex += 1
    }
  })

  return metadata
}

function applyLimitedInPlace(toasts: Array<StoredToast>, limit: number): void {
  let activeIndex = 0
  for (const toast of toasts) {
    if (toast.transitionStatus === 'ending') {
      continue
    }
    const limited = activeIndex >= limit
    activeIndex += 1
    if (toast.limited !== limited) {
      toast.limited = limited
    }
  }
}

export interface ToastProviderContextValue {
  readonly toasts: Accessor<Array<StoredToast>>
  readonly isEmpty: Accessor<boolean>
  readonly hovering: Accessor<boolean>
  readonly setHovering: (value: boolean) => void
  readonly focused: Accessor<boolean>
  readonly setFocused: (value: boolean) => void
  readonly setIsWindowFocused: (value: boolean) => void
  readonly setIsDocumentVisible: (value: boolean) => void
  readonly expanded: Accessor<boolean>
  readonly isExpandedOrOutOfFocusNow: () => boolean
  readonly viewport: Accessor<HTMLElement | null>
  readonly setViewport: (el: HTMLElement | null) => void
  readonly prevFocusElement: Accessor<HTMLElement | null>
  readonly setPrevFocusElement: (el: HTMLElement | null) => void
  setToastElement: (id: string, el: HTMLElement | null) => void
  getToastElement: (id: string) => HTMLElement | null
  getToastIndex: (id: string) => number
  getToastVisibleIndex: (id: string) => number
  getToastOffsetY: (id: string) => number
  addToast: <Data extends object>(toast: ToastManagerAddOptions<Data>) => string
  updateToast: <Data extends object>(
    id: string,
    updates:
      | ToastManagerUpdateOptions<Data>
      | ((prevToast: ToastObject<Data>) => ToastManagerUpdateOptions<Data>),
  ) => void
  updateToastInternal: <Data extends object>(
    id: string,
    updates: ToastInternalUpdateOptions<Data>,
    resetTimer?: boolean,
    markUpdated?: boolean,
  ) => void
  closeToast: (toastId?: string) => void
  removeToast: (toastId: string, skipOnRemove?: boolean) => void
  registerPendingMeasurement: (id: string, element: HTMLElement) => void
  flushMeasurements: () => void
  scheduleMeasureHeight: (id: string, element: HTMLElement) => void
  scheduleExitCheck: (id: string, element: HTMLElement) => () => void
  promiseToast: <Value, Data extends object>(
    promiseValue: Promise<Value>,
    options: ToastManagerPromiseOptions<Value, Data>,
  ) => Promise<Value>
  pauseTimers: () => void
  resumeTimers: () => void
  restoreFocusToPrevElement: () => boolean
  recordPointerFocusOrigin: () => void
  handleDocumentPointerDown: (event: PointerEvent) => void
  disposeTimers: () => void
}

function returnFocusTo(element: HTMLElement | null) {
  if (!element) {
    return
  }
  const doc = element.ownerDocument
  if (element === doc.body) {
    ;(getActiveElement(doc) as HTMLElement | null)?.blur()
  } else {
    element.focus({ preventScroll: true })
  }
}

export function createToastProviderState(
  timeout: Accessor<number>,
  limit: Accessor<number>,
): ToastProviderContextValue {
  const generateToastId = createToastIdGenerator()
  const [store, setStore] = createStore<{ toasts: Array<StoredToast> }>({ toasts: [] })
  const toasts: Accessor<Array<StoredToast>> = () => store.toasts

  const [hovering, setHoveringSignal] = createSignal(false)
  const [focused, setFocusedSignal] = createSignal(false)
  const [viewport, setViewport] = createSignal<HTMLElement | null>(null)
  const [prevFocusElement, setPrevFocusElement] = createSignal<HTMLElement | null>(null)

  // Synchronous mirrors for immediate timer pause/resume checks before Solid 2 flushes signals.
  let hoveringNow = false
  let focusedNow = false
  let windowFocusedNow = true
  let documentVisibleNow = true

  onSettled(() => {
    if (typeof document !== 'undefined') {
      documentVisibleNow = document.visibilityState !== 'hidden'
    }
  })

  function setHovering(value: boolean) {
    hoveringNow = value
    setHoveringSignal(value)
  }

  function setFocused(value: boolean) {
    focusedNow = value
    setFocusedSignal(value)
  }

  function setIsWindowFocused(value: boolean) {
    windowFocusedNow = value
  }

  function setIsDocumentVisible(value: boolean) {
    documentVisibleNow = value
  }

  function isExpandedOrOutOfFocusNow(): boolean {
    return hoveringNow || focusedNow || !windowFocusedNow || !documentVisibleNow
  }

  const toastElements = new Map<string, HTMLElement | null>()
  const pendingMeasurements = new Map<string, HTMLElement>()
  let measureScheduled = false
  const pendingExitChecks = new Map<string, HTMLElement>()
  let exitCheckRafId: number | undefined
  let exitCheckMicrotaskScheduled = false
  const activeExitAnimationCancels = new Map<string, () => void>()

  const toastMetadata = createMemo(() => createToastMetadata(store.toasts))
  const isEmpty = createMemo(() => store.toasts.length === 0)
  const expanded = createMemo(() => hovering() || focused())

  const endingIds = new Set<string>()
  const {
    hasTimer,
    scheduleTimer,
    pauseTimers,
    resumeTimers,
    clearTimer,
    clearTimers,
    dispose: disposeTimers,
  } = createToastTimerPool({ isExpandedOrOutOfFocusNow })

  function setToastElement(id: string, el: HTMLElement | null) {
    if (el) {
      toastElements.set(id, el)
    } else {
      toastElements.delete(id)
    }
  }

  function getToastElement(id: string): HTMLElement | null {
    return toastElements.get(id) ?? null
  }

  function getToastIndex(id: string): number {
    return toastMetadata().get(id)?.domIndex ?? -1
  }

  function getToastVisibleIndex(id: string): number {
    return toastMetadata().get(id)?.visibleIndex ?? -1
  }

  function getToastOffsetY(id: string): number {
    return toastMetadata().get(id)?.offsetY ?? 0
  }

  createEffect(
    limit,
    (nextLimit) => {
      untrack(() => {
        if (store.toasts.length > 0) {
          setStore((draft) => {
            applyLimitedInPlace(draft.toasts, nextLimit)
          })
        }
      })
    },
    { defer: true },
  )

  function removeToastsBatch(toastIds: ReadonlySet<string>, skipOnRemove: boolean = false) {
    if (toastIds.size === 0) {
      return
    }
    untrack(() => {
      const onRemoves: Array<() => void> = []
      for (const toast of store.toasts) {
        if (toastIds.has(toast.id)) {
          if (!skipOnRemove && toast.onRemove) {
            onRemoves.push(toast.onRemove)
          }
          toastElements.delete(toast.id)
          endingIds.delete(toast.id)
          pendingMeasurements.delete(toast.id)
          pendingExitChecks.delete(toast.id)
          const cancelAnim = activeExitAnimationCancels.get(toast.id)
          if (cancelAnim) {
            cancelAnim()
            activeExitAnimationCancels.delete(toast.id)
          }
        }
      }

      for (const fn of onRemoves) {
        fn()
      }

      let remainingCount = 0
      setStore((draft) => {
        for (let i = draft.toasts.length - 1; i >= 0; i -= 1) {
          if (toastIds.has(draft.toasts[i]!.id)) {
            draft.toasts.splice(i, 1)
          }
        }
        remainingCount = draft.toasts.length
      })

      if (remainingCount === 0) {
        setHovering(false)
        setFocused(false)
      }
    })
  }

  function removeToast(toastId: string, skipOnRemove: boolean = false) {
    untrack(() => {
      const index = store.toasts.findIndex((t) => t.id === toastId)
      if (index === -1) {
        return
      }

      const onRemove = store.toasts[index]?.onRemove
      if (!skipOnRemove) {
        onRemove?.()
      }

      toastElements.delete(toastId)
      endingIds.delete(toastId)
      pendingMeasurements.delete(toastId)
      pendingExitChecks.delete(toastId)
      const cancelAnim = activeExitAnimationCancels.get(toastId)
      if (cancelAnim) {
        cancelAnim()
        activeExitAnimationCancels.delete(toastId)
      }

      let remainingCount = 0
      setStore((draft) => {
        const idx = draft.toasts.findIndex((t) => t.id === toastId)
        if (idx !== -1) {
          draft.toasts.splice(idx, 1)
        }
        remainingCount = draft.toasts.length
      })

      if (remainingCount === 0) {
        setHovering(false)
        setFocused(false)
      }
    })
  }

  function flushMeasurements() {
    measureScheduled = false
    if (pendingMeasurements.size === 0) {
      return
    }
    const entries = Array.from(pendingMeasurements.entries())
    pendingMeasurements.clear()

    // Phase 1: set inline height='auto' (even when inline height is empty) so CSS-constrained
    // heights such as `var(--toast-height)` do not mask natural content height.
    const restoredHeights: Array<[HTMLElement, string]> = []
    for (const [, element] of entries) {
      const prevHeight = element.style.height
      if (prevHeight !== 'auto') {
        restoredHeights.push([element, prevHeight])
        element.style.height = 'auto'
      }
    }

    // Phase 2: batch all layout reads in a single pass.
    const measured = new Map<string, number>()
    for (const [id, element] of entries) {
      measured.set(id, element.offsetHeight)
    }

    // Phase 3: restore any modified inline heights.
    for (const [element, prevHeight] of restoredHeights) {
      element.style.height = prevHeight
    }

    // Phase 4: single batched store update for all measured toasts.
    untrack(() => {
      let hasChanges = false
      for (const toast of store.toasts) {
        const nextHeight = measured.get(toast.id)
        if (nextHeight === undefined || toast.transitionStatus === 'ending') {
          continue
        }
        if (toast.height !== nextHeight || toast.transitionStatus === 'starting') {
          hasChanges = true
          break
        }
      }
      if (!hasChanges) {
        return
      }
      setStore((draft) => {
        for (const target of draft.toasts) {
          const nextHeight = measured.get(target.id)
          if (nextHeight === undefined || target.transitionStatus === 'ending') {
            continue
          }
          target.height = nextHeight
          target.transitionStatus = undefined
        }
      })
    })
  }

  function registerPendingMeasurement(id: string, element: HTMLElement) {
    pendingMeasurements.set(id, element)
  }

  function scheduleMeasureHeight(id: string, element: HTMLElement) {
    pendingMeasurements.set(id, element)
    if (!measureScheduled) {
      measureScheduled = true
      queueMicrotask(flushMeasurements)
    }
  }

  function flushExitChecks() {
    exitCheckRafId = undefined
    exitCheckMicrotaskScheduled = false
    if (pendingExitChecks.size === 0) {
      return
    }
    const entries = Array.from(pendingExitChecks.entries())
    pendingExitChecks.clear()

    const immediateRemoveIds = new Set<string>()
    for (const [id, node] of entries) {
      const animations =
        typeof node.getAnimations === 'function'
          ? node.getAnimations().filter((animation) => {
              const timing = animation.effect?.getComputedTiming()
              return timing ? Number.isFinite(timing.duration) : true
            })
          : []
      if (animations.length === 0) {
        immediateRemoveIds.add(id)
      } else {
        let canceled = false
        const cancel = () => {
          canceled = true
        }
        activeExitAnimationCancels.get(id)?.()
        activeExitAnimationCancels.set(id, cancel)
        void Promise.allSettled(animations.map((a) => a.finished)).then(() => {
          if (activeExitAnimationCancels.get(id) === cancel) {
            activeExitAnimationCancels.delete(id)
          }
          if (!canceled) {
            removeToast(id)
          }
        })
      }
    }

    if (immediateRemoveIds.size > 0) {
      removeToastsBatch(immediateRemoveIds)
    }
  }

  function scheduleExitCheck(id: string, element: HTMLElement): () => void {
    pendingExitChecks.set(id, element)
    if (typeof requestAnimationFrame === 'function') {
      if (exitCheckRafId === undefined) {
        exitCheckRafId = requestAnimationFrame(flushExitChecks)
      }
    } else if (!exitCheckMicrotaskScheduled) {
      exitCheckMicrotaskScheduled = true
      queueMicrotask(flushExitChecks)
    }

    return () => {
      pendingExitChecks.delete(id)
      const cancelAnim = activeExitAnimationCancels.get(id)
      if (cancelAnim) {
        cancelAnim()
        activeExitAnimationCancels.delete(id)
      }
      if (
        pendingExitChecks.size === 0 &&
        exitCheckRafId !== undefined &&
        typeof cancelAnimationFrame === 'function'
      ) {
        cancelAnimationFrame(exitCheckRafId)
        exitCheckRafId = undefined
      }
    }
  }

  function updateToastInternal<Data extends object>(
    id: string,
    updates: ToastInternalUpdateOptions<Data>,
    resetTimer: boolean = false,
    markUpdated: boolean = false,
  ) {
    untrack(() => {
      const prevToast = store.toasts.find((t) => t.id === id)
      if (!prevToast) {
        return
      }

      // Ignore updates for toasts that are already closing.
      if (prevToast.transitionStatus === 'ending') {
        return
      }

      const prevTimeoutVal = prevToast.timeout ?? untrack(timeout)
      const wasLoading = prevToast.type === 'loading'

      let nextTimeoutVal = prevTimeoutVal
      let nextType = prevToast.type
      let nextStatus: StoredToast['transitionStatus'] = prevToast.transitionStatus

      setStore((draft) => {
        const target = draft.toasts.find((t) => t.id === id)
        if (!target || target.transitionStatus === 'ending') {
          return
        }
        Object.assign(target, updates)
        if (markUpdated) {
          target.updateKey += 1
        }
        nextTimeoutVal = target.timeout ?? untrack(timeout)
        nextType = target.type
        nextStatus = target.transitionStatus
      })

      const timeoutUpdated = Object.hasOwn(updates, 'timeout')
      const shouldHaveTimer =
        (nextStatus as StoredToast['transitionStatus']) !== 'ending' &&
        nextType !== 'loading' &&
        nextTimeoutVal > 0

      const timerPresent = hasTimer(id)
      const timeoutChanged = prevTimeoutVal !== nextTimeoutVal

      if (!shouldHaveTimer && timerPresent) {
        clearTimer(id)
        return
      }

      if (
        shouldHaveTimer &&
        (!timerPresent || timeoutChanged || timeoutUpdated || wasLoading || resetTimer)
      ) {
        clearTimer(id)
        scheduleTimer(id, nextTimeoutVal, () => closeToast(id))
        if (isExpandedOrOutOfFocusNow()) {
          pauseTimers()
        }
      }
    })
  }

  function addToast<Data extends object>(toast: ToastManagerAddOptions<Data>): string {
    return untrack(() => {
      const id = toast.id || generateToastId()

      if (toast.id) {
        const existingToast = store.toasts.find((t) => t.id === toast.id)

        if (existingToast) {
          if (existingToast.transitionStatus === 'ending') {
            removeToast(toast.id, true)
          } else {
            const { id: _ignoredId, transitionStatus: _ignoredStatus, ...updates } = toast
            updateToastInternal(toast.id, updates, true, true)
            return toast.id
          }
        }
      }

      const toastToAdd: StoredToast<Data> = {
        ...toast,
        id,
        updateKey: 0,
        transitionStatus: 'starting',
      }

      setStore((draft) => {
        draft.toasts.unshift(toastToAdd)
        applyLimitedInPlace(draft.toasts, untrack(limit))
      })

      const duration = toastToAdd.timeout ?? untrack(timeout)
      if (toastToAdd.type !== 'loading' && duration > 0) {
        scheduleTimer(id, duration, () => closeToast(id))
      }

      if (isExpandedOrOutOfFocusNow()) {
        pauseTimers()
      }

      return id
    })
  }

  function updateToast<Data extends object>(
    id: string,
    updates:
      | ToastManagerUpdateOptions<Data>
      | ((prevToast: ToastObject<Data>) => ToastManagerUpdateOptions<Data>),
  ) {
    untrack(() => {
      const prevToast = store.toasts.find((t) => t.id === id)
      if (!prevToast || prevToast.transitionStatus === 'ending') {
        return
      }

      const resolvedUpdates =
        typeof updates === 'function' ? updates({ ...(prevToast as ToastObject<Data>) }) : updates

      updateToastInternal(id, resolvedUpdates, false, true)
    })
  }

  // Pointer entry must not mount the focus guards reserved for F6.
  let pointerFocusOrigin: HTMLElement | null = null
  function recordPointerFocusOrigin() {
    const vp = untrack(viewport)
    if (!vp) {
      return
    }
    const active = getActiveElement(vp.ownerDocument) as HTMLElement | null
    if (!active || !containsComposed(vp, active)) {
      pointerFocusOrigin = active
    } else if (isFocusVisible(active)) {
      pointerFocusOrigin = null
    }
  }

  function restoreFocusToPrevElement(): boolean {
    return untrack(() => {
      const prevEl = prevFocusElement()
      const vp = viewport()
      const doc = prevEl?.ownerDocument ?? vp?.ownerDocument ?? document
      returnFocusTo(prevEl)
      const activeEl = getActiveElement(doc)
      const restored = !vp || !activeEl || !containsComposed(vp, activeEl)
      if (restored) {
        setPrevFocusElement(null)
      }
      return restored
    })
  }

  function handleFocusManagement(toastId: string | undefined) {
    untrack(() => {
      const vp = viewport()
      const doc = vp?.ownerDocument ?? document
      const activeEl = getActiveElement(doc)
      if (!vp || !activeEl || !containsComposed(vp, activeEl)) {
        return
      }

      if (!isFocusVisible(activeEl)) {
        const closing = toastId === undefined ? vp : getToastElement(toastId)
        if (closing && containsComposed(closing, activeEl)) {
          const origin = pointerFocusOrigin
          pointerFocusOrigin = null
          if (origin) {
            returnFocusTo(origin)
          } else {
            restoreFocusToPrevElement()
          }
        }
        return
      }

      if (toastId === undefined) {
        restoreFocusToPrevElement()
        return
      }

      const currentIndex = store.toasts.findIndex((t) => t.id === toastId)

      const scan = (from: number, step: number) => {
        for (let index = from; index >= 0 && index < store.toasts.length; index += step) {
          const item = store.toasts[index]
          const element = item ? getToastElement(item.id) : null
          if (item && item.transitionStatus !== 'ending' && element && !element.inert) {
            return element
          }
        }
        return null
      }

      const nextElement = scan(currentIndex + 1, 1) ?? scan(currentIndex - 1, -1)

      if (nextElement) {
        nextElement.focus()
      } else {
        restoreFocusToPrevElement()
      }
    })
  }

  function closeToast(toastId?: string) {
    untrack(() => {
      const closeAll = toastId === undefined
      let toastsToClose: Array<{ onClose?: (() => void) | undefined; wasEnding: boolean }>

      if (closeAll) {
        toastsToClose = store.toasts.map((t) => {
          const wasEnding = t.transitionStatus === 'ending' || endingIds.has(t.id)
          endingIds.add(t.id)
          return {
            onClose: t.onClose,
            wasEnding,
          }
        })
        clearTimers()
      } else {
        const toast = store.toasts.find((t) => t.id === toastId)
        if (!toast) {
          return
        }
        const wasEnding = toast.transitionStatus === 'ending' || endingIds.has(toastId)
        endingIds.add(toastId)
        toastsToClose = [{ onClose: toast.onClose, wasEnding }]
        clearTimer(toastId)
      }

      let hasActiveToasts = false
      setStore((draft) => {
        for (const item of draft.toasts) {
          if (closeAll || item.id === toastId) {
            item.transitionStatus = 'ending'
            item.height = 0
          }
        }
        applyLimitedInPlace(draft.toasts, untrack(limit))
        hasActiveToasts = draft.toasts.some((t) => t.transitionStatus !== 'ending')
      })

      if (!hasActiveToasts) {
        setHovering(false)
        setFocused(false)
      }

      toastsToClose.forEach((toast) => {
        if (!toast.wasEnding) {
          toast.onClose?.()
        }
      })

      handleFocusManagement(toastId)
    })
  }

  function promiseToast<Value, Data extends object>(
    promiseValue: Promise<Value>,
    options: ToastManagerPromiseOptions<Value, Data>,
  ): Promise<Value> {
    const loadingOptions = resolvePromiseOptions(options.loading)
    const id = addToast({
      ...loadingOptions,
      type: 'loading',
    })

    const handledPromise = promiseValue
      .then((result: Value) => {
        const successOptions = resolvePromiseOptions(options.success, result)
        updateToast(id, {
          ...successOptions,
          type: 'success',
          timeout: successOptions.timeout,
        })

        return result
      })
      .catch((error: unknown) => {
        const errorOptions = resolvePromiseOptions(options.error, error)
        updateToast(id, {
          ...errorOptions,
          type: 'error',
          timeout: errorOptions.timeout,
        })

        throw error
      })

    if (Object.hasOwn(options, 'setPromise')) {
      ;(options as unknown as { setPromise: (p: Promise<Value>) => void }).setPromise(
        handledPromise,
      )
    }

    return handledPromise
  }

  function handleDocumentPointerDown(event: PointerEvent) {
    if (event.pointerType !== 'touch') {
      return
    }

    const vp = untrack(viewport)
    const path = event.composedPath()
    const target = (path[0] ?? event.target) as Node | null
    if (vp && target && containsComposed(vp, target)) {
      return
    }

    resumeTimers()
    setHovering(false)
    setFocused(false)
  }

  return {
    toasts,
    isEmpty,
    hovering,
    setHovering,
    focused,
    setFocused,
    setIsWindowFocused,
    setIsDocumentVisible,
    expanded,
    isExpandedOrOutOfFocusNow,
    viewport,
    setViewport,
    prevFocusElement,
    setPrevFocusElement,
    setToastElement,
    getToastElement,
    getToastIndex,
    getToastVisibleIndex,
    getToastOffsetY,
    addToast,
    updateToast,
    updateToastInternal,
    closeToast,
    removeToast,
    registerPendingMeasurement,
    flushMeasurements,
    scheduleMeasureHeight,
    scheduleExitCheck,
    promiseToast,
    pauseTimers,
    resumeTimers,
    restoreFocusToPrevElement,
    recordPointerFocusOrigin,
    handleDocumentPointerDown,
    disposeTimers,
  }
}

export const [ToastProviderContextProvider, useToastProviderContext] =
  createContextProvider<ToastProviderContextValue>('ToastProvider')

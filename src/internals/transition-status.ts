import { createEffect, createMemo, createSignal, getOwner, onCleanup, untrack } from 'solid-js'
import type { Accessor } from 'solid-js'

import { createElementRegistrationRef } from './element-ref'

export type TransitionStatus = 'starting' | 'idle' | 'ending'

export interface CreateTransitionStatusOptions {
  open: Accessor<boolean>
  element?: Accessor<HTMLElement | null | undefined>
  onOpenChangeComplete?: (open: boolean) => void
}

export interface TransitionStatusController {
  mounted: Accessor<boolean>
  transitionStatus: Accessor<TransitionStatus>
  dataAttrs: {
    readonly 'data-open': boolean
    readonly 'data-closed': boolean
    readonly 'data-starting-style': boolean
    readonly 'data-ending-style': boolean
  }
  /**
   * Creates a `ref` callback that registers an element for exit-animation detection
   * and automatically unregisters it when the calling owner cleans up.
   */
  createElementRef: () => (element: HTMLElement) => void
}

type TransitionDriverState =
  | { readonly phase: 'idle' }
  | { readonly phase: 'entering-frame'; readonly gen: number; readonly rafId: number }
  | { readonly phase: 'exiting-frame'; readonly gen: number; readonly rafId: number }
  | { readonly phase: 'exiting-microtask'; readonly gen: number }
  | { readonly phase: 'exiting-animations'; readonly gen: number }

const IDLE_DRIVER_STATE: TransitionDriverState = { phase: 'idle' }

export function isFiniteAnimation(animation: Animation): boolean {
  const timing = animation.effect?.getComputedTiming()
  if (!timing) {
    return true
  }
  if (typeof timing.endTime === 'number' && !Number.isFinite(timing.endTime)) {
    return false
  }
  if (typeof timing.iterations === 'number' && !Number.isFinite(timing.iterations)) {
    return false
  }
  if (typeof timing.activeDuration === 'number' && !Number.isFinite(timing.activeDuration)) {
    return false
  }
  return typeof timing.duration === 'number' ? Number.isFinite(timing.duration) : true
}

export function getFiniteAnimations(element: HTMLElement | null | undefined): Array<Animation> {
  if (!element || typeof element.getAnimations !== 'function') {
    return []
  }
  return element.getAnimations().filter(isFiniteAnimation)
}

export function createTransitionStatus(
  options: CreateTransitionStatusOptions,
): TransitionStatusController {
  const elements = new Set<HTMLElement>()
  const [hasAnimatedElements, setHasAnimatedElements] = createSignal(false)
  let driverState: TransitionDriverState = IDLE_DRIVER_STATE

  const syncAnimatedElements = (): void => {
    let found = false
    for (const el of elements) {
      if (typeof el.getAnimations === 'function') {
        found = true
        break
      }
    }
    setHasAnimatedElements(found)
  }

  const hasWebAnimations = (): boolean => hasAnimatedElements()

  const openState = createMemo<{ isOpen: boolean; gen: number }>((prev) => {
    const isOpen = options.open()
    if (!prev) {
      return { isOpen, gen: 0 }
    }
    if (isOpen === prev.isOpen) {
      return prev
    }
    return { isOpen, gen: prev.gen + 1 }
  })

  const [settledGen, setSettledGen] = createSignal(0)

  const transitionStatus = createMemo<TransitionStatus>(() => {
    const { isOpen, gen } = openState()
    if (gen === 0 || settledGen() >= gen) {
      return 'idle'
    }
    if (isOpen) {
      return typeof requestAnimationFrame === 'function' ? 'starting' : 'idle'
    }
    return hasWebAnimations() ? 'ending' : 'idle'
  })

  const mounted = createMemo<boolean>(() => {
    const { isOpen, gen } = openState()
    if (isOpen) {
      return true
    }
    if (gen === 0 || settledGen() >= gen) {
      return false
    }
    return hasWebAnimations()
  })

  function transitionDriver(next: TransitionDriverState): void {
    const prev = driverState
    if (
      (prev.phase === 'entering-frame' || prev.phase === 'exiting-frame') &&
      typeof cancelAnimationFrame === 'function'
    ) {
      cancelAnimationFrame(prev.rafId)
    }
    driverState = next
  }

  if (getOwner()) {
    onCleanup(() => {
      transitionDriver(IDLE_DRIVER_STATE)
      elements.clear()
    })
  }

  if (options.element) {
    createEffect(options.element, (el) => {
      if (!el) {
        return
      }
      elements.add(el)
      syncAnimatedElements()
      return () => {
        elements.delete(el)
        syncAnimatedElements()
      }
    })
  }

  createEffect(openState, ({ isOpen, gen }) => {
    if (gen === 0) {
      return
    }

    transitionDriver(IDLE_DRIVER_STATE)

    if (isOpen) {
      if (typeof requestAnimationFrame === 'function') {
        const rafId = requestAnimationFrame(() => {
          if (driverState.phase !== 'entering-frame' || driverState.gen !== gen) {
            return
          }
          driverState = IDLE_DRIVER_STATE
          setSettledGen(gen)
          untrack(() => options.onOpenChangeComplete?.(true))
        })
        driverState = { phase: 'entering-frame', gen, rafId }
      } else {
        untrack(() => options.onOpenChangeComplete?.(true))
      }
      return
    }

    const finishClose = () => {
      if (
        (driverState.phase !== 'exiting-frame' &&
          driverState.phase !== 'exiting-microtask' &&
          driverState.phase !== 'exiting-animations') ||
        driverState.gen !== gen
      ) {
        return
      }
      driverState = IDLE_DRIVER_STATE
      setSettledGen(gen)
      untrack(() => options.onOpenChangeComplete?.(false))
    }

    if (!untrack(hasWebAnimations)) {
      untrack(() => options.onOpenChangeComplete?.(false))
      return
    }

    let retryCount = 0
    const MAX_ABORT_RETRIES = 3

    const checkExitAnimations = () => {
      if (
        (driverState.phase !== 'exiting-frame' &&
          driverState.phase !== 'exiting-microtask' &&
          driverState.phase !== 'exiting-animations') ||
        driverState.gen !== gen
      ) {
        return
      }

      const animations: Array<Animation> = []
      for (const el of elements) {
        animations.push(...getFiniteAnimations(el))
      }

      if (animations.length === 0) {
        finishClose()
        return
      }

      driverState = { phase: 'exiting-animations', gen }
      void Promise.all(animations.map((a) => a.finished)).then(
        () => {
          finishClose()
        },
        () => {
          if (driverState.phase !== 'exiting-animations' || driverState.gen !== gen) {
            return
          }
          if (retryCount < MAX_ABORT_RETRIES) {
            retryCount += 1
            checkExitAnimations()
          } else {
            finishClose()
          }
        },
      )
    }

    // Wait a frame so Solid flushes `data-ending-style` / `data-closed` to the DOM
    // and CSS transitions start before querying `element.getAnimations()`.
    if (typeof requestAnimationFrame === 'function') {
      const rafId = requestAnimationFrame(() => {
        checkExitAnimations()
      })
      driverState = { phase: 'exiting-frame', gen, rafId }
    } else {
      driverState = { phase: 'exiting-microtask', gen }
      queueMicrotask(checkExitAnimations)
    }
  })

  const dataAttrs: TransitionStatusController['dataAttrs'] = {
    get 'data-open'() {
      return options.open()
    },
    get 'data-closed'() {
      return !options.open()
    },
    get 'data-starting-style'() {
      return transitionStatus() === 'starting'
    },
    get 'data-ending-style'() {
      return transitionStatus() === 'ending'
    },
  }

  function createElementRef(): (element: HTMLElement) => void {
    return createElementRegistrationRef((element) => {
      elements.add(element)
      syncAnimatedElements()
      return () => {
        elements.delete(element)
        syncAnimatedElements()
      }
    })[0]
  }

  return {
    mounted,
    transitionStatus,
    dataAttrs,
    createElementRef,
  }
}

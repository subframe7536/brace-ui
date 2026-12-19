import { createEffect, untrack } from 'solid-js'
import type { Accessor } from 'solid-js'

import { createChangeEventDetails } from '../event-details'
import type { BaseUIChangeEventDetails } from '../event-details'
import { attachEventListener } from '../event-listener'
import { REASONS } from '../reasons'

import { createOutsidePressHandlers } from './outside-press'
import type { OutsidePressMode } from './outside-press'
import { isInsideOverlayLayer, isTopOverlay, pushOverlayLayer } from './overlay-stack'
import type { OverlayStackEntry } from './overlay-stack'

const handledOverlayEscapeEvents = new WeakSet<Event>()

export function isOverlayEscapeHandled(event: Event): boolean {
  return handledOverlayEscapeEvents.has(event)
}

export function markOverlayEscapeHandled(event: Event): void {
  handledOverlayEscapeEvents.add(event)
}

export type OverlayChangeEventDetails<R extends string = string> = BaseUIChangeEventDetails<R> & {
  /** Prevents the popup from unmounting until the `unmount` action is called. */
  preventUnmountOnClose: () => void
  readonly isUnmountPrevented?: () => boolean
}

/**
 * Creates a cancelable change event details object with `preventUnmountOnClose()` support.
 */
export function createOverlayChangeEventDetails<R extends string>(
  reason: R,
  event?: Event,
  trigger?: Element,
): OverlayChangeEventDetails<R> {
  let unmountPrevented = false
  const details = createChangeEventDetails(reason as never, event as never, trigger, {
    preventUnmountOnClose() {
      unmountPrevented = true
    },
    isUnmountPrevented() {
      return unmountPrevented
    },
  })
  return details as unknown as OverlayChangeEventDetails<R>
}

export interface CreateOverlayDismissalOptions<
  R extends string = string,
  D extends BaseUIChangeEventDetails<R, any> = OverlayChangeEventDetails<R>,
> {
  open: Accessor<boolean>
  enabled?: Accessor<boolean>
  layerEntry: OverlayStackEntry
  /**
   * When provided, automatically registers `layerEntry` on the overlay stack whenever `open()` and
   * `registerLayer()` are truthy. Pass `false` if the caller manages stack registration separately.
   */
  registerLayer?: Accessor<boolean>
  escapeKey?: boolean
  outsidePress?: boolean
  /**
   * Whether document outside-press listeners attach in the capture phase.
   * @default true
   */
  outsidePressCapture?: boolean
  pressEvent?: OutsidePressMode | (() => OutsidePressMode)
  isOutsidePressEnabled?: () => boolean
  isInside?: (target: Node) => boolean
  createDetails?: (
    reason: typeof REASONS.escapeKey | typeof REASONS.outsidePress,
    event: Event,
  ) => D
  onDismiss: (
    reason: typeof REASONS.escapeKey | typeof REASONS.outsidePress,
    event: Event,
    details: D,
  ) => void
}

/**
 * Registers Escape-key and outside-press dismissal handlers (and optionally overlay stack membership)
 * for an open floating overlay.
 */

/**
 * Tracks IME composition state on a document so pressing Escape to dismiss an
 * IME candidate window does not also dismiss an open overlay.
 *
 * Covers active composition (`isComposing`), legacy/IME process key (`keyCode === 229`),
 * and Safari's `compositionend`-before-`keydown` ordering.
 */
export function createImeEscapeGuard(doc: Document): {
  isImeEscape: (event: KeyboardEvent) => boolean
  dispose: () => void
} {
  let compositionEndPending = false
  let timer: number | undefined
  const win = doc.defaultView ?? window
  const isWebKit =
    typeof navigator !== 'undefined' &&
    /AppleWebKit/i.test(navigator.userAgent) &&
    !/Chrome|Chromium|Edg/i.test(navigator.userAgent)

  const releaseCompositionEnd = attachEventListener(
    doc,
    'compositionend',
    () => {
      compositionEndPending = true
      if (timer !== undefined) {
        win.clearTimeout(timer)
      }
      timer = win.setTimeout(
        () => {
          timer = undefined
          compositionEndPending = false
        },
        isWebKit ? 5 : 0,
      )
    },
    true,
  )

  return {
    isImeEscape(event: KeyboardEvent): boolean {
      return compositionEndPending || event.isComposing || event.keyCode === 229
    },
    dispose(): void {
      releaseCompositionEnd()
      if (timer !== undefined) {
        win.clearTimeout(timer)
        timer = undefined
      }
      compositionEndPending = false
    },
  }
}

export function createOverlayDismissal<
  R extends string = string,
  D extends BaseUIChangeEventDetails<R, any> = OverlayChangeEventDetails<R>,
>(options: CreateOverlayDismissalOptions<R, D>): void {
  const {
    open,
    enabled,
    layerEntry,
    registerLayer,
    escapeKey = true,
    outsidePress = true,
    outsidePressCapture = true,
    isOutsidePressEnabled = () => isTopOverlay(layerEntry),
    isInside = (target) => isInsideOverlayLayer(layerEntry, target),
  } = options

  const getExplicitDocument = (): Document | undefined =>
    typeof layerEntry.ownerDocument === 'function'
      ? layerEntry.ownerDocument()
      : layerEntry.ownerDocument

  if (registerLayer) {
    createEffect(
      () => {
        if (!open() || !registerLayer()) {
          return null
        }
        return {
          explicitDoc: getExplicitDocument(),
          content: layerEntry.contentElement(),
          trigger: layerEntry.triggerElement(),
        }
      },
      (active) => {
        if (!active) {
          return
        }
        return untrack(() => pushOverlayLayer(layerEntry))
      },
    )
  }

  const makeDetails = (
    reason: typeof REASONS.escapeKey | typeof REASONS.outsidePress,
    event: Event,
  ): D =>
    options.createDetails
      ? options.createDetails(reason, event)
      : (createOverlayChangeEventDetails(
          reason as R,
          event,
          untrack(layerEntry.triggerElement),
        ) as unknown as D)

  createEffect(
    () => {
      if (!open() || (enabled && !enabled())) {
        return null
      }
      return {
        explicitDoc: getExplicitDocument(),
        content: layerEntry.contentElement(),
        trigger: layerEntry.triggerElement(),
      }
    },
    (active) => {
      if (!active) {
        return
      }

      const doc =
        active.explicitDoc ??
        active.content?.ownerDocument ??
        active.trigger?.ownerDocument ??
        document
      const cleanups: Array<() => void> = []

      if (escapeKey) {
        const imeGuard = createImeEscapeGuard(doc)
        cleanups.push(
          () => imeGuard.dispose(),
          attachEventListener(doc, 'keydown', (event) => {
            if (
              event.key !== 'Escape' ||
              event.defaultPrevented ||
              isOverlayEscapeHandled(event) ||
              imeGuard.isImeEscape(event)
            ) {
              return
            }
            if (!isTopOverlay(layerEntry)) {
              return
            }
            const details = makeDetails(REASONS.escapeKey, event)
            options.onDismiss(REASONS.escapeKey, event, details)
            if (!details.isCanceled && !details.isPropagationAllowed) {
              markOverlayEscapeHandled(event)
              event.stopPropagation()
            }
          }),
        )
      }

      if (outsidePress) {
        const handlers = createOutsidePressHandlers({
          isEnabled: isOutsidePressEnabled,
          isInside,
          ...(options.pressEvent ? { pressEvent: options.pressEvent } : {}),
          onPress: (event) => {
            const details = makeDetails(REASONS.outsidePress, event)
            options.onDismiss(REASONS.outsidePress, event, details)
          },
        })

        cleanups.push(
          attachEventListener(doc, 'pointerdown', handlers.pointerdown, outsidePressCapture),
          attachEventListener(doc, 'pointermove', handlers.pointermove, outsidePressCapture),
          attachEventListener(doc, 'pointerup', handlers.pointerup, outsidePressCapture),
          attachEventListener(doc, 'pointercancel', handlers.pointercancel, outsidePressCapture),
          attachEventListener(doc, 'click', handlers.clickCapture, true),
          attachEventListener(doc, 'click', handlers.click, false),
          () => handlers.dispose(),
        )
      }

      return () => {
        for (const cleanup of cleanups) {
          cleanup()
        }
      }
    },
  )
}

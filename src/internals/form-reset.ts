import { createEffect, untrack } from 'solid-js'
import type { Accessor } from 'solid-js'

import { attachEventListener } from './event-listener'

function isHtmlFormElement(node: unknown): node is HTMLFormElement {
  return (
    typeof node === 'object' &&
    node !== null &&
    (node as Node).nodeType === 1 &&
    (node as Element).tagName === 'FORM'
  )
}

function getFormElement(
  element: Element | null | undefined,
  explicitFormId?: string,
): HTMLFormElement | null {
  if (!element) {
    return null
  }

  if (explicitFormId !== undefined) {
    if (explicitFormId) {
      const ownerDoc = element.ownerDocument ?? document
      const linkedForm = ownerDoc.getElementById(explicitFormId)
      if (isHtmlFormElement(linkedForm)) {
        return linkedForm
      }
    }
    return null
  }

  if ('form' in element) {
    if (isHtmlFormElement(element.form)) {
      return element.form
    }
    if (element.form === null && !element.hasAttribute('form')) {
      return null
    }
  }

  if (element.hasAttribute('form')) {
    const formId = element.getAttribute('form')
    if (formId) {
      const ownerDoc = element.ownerDocument ?? document
      const linkedForm = ownerDoc.getElementById(formId)
      if (isHtmlFormElement(linkedForm)) {
        return linkedForm
      }
    }
    return null
  }

  return element.closest('form')
}

function getResetDispatchRoot(form: HTMLFormElement): EventTarget {
  const rootNode = form.getRootNode()
  if (rootNode.nodeType === 9) {
    return (rootNode as Document).defaultView ?? rootNode
  }
  return rootNode
}

function isInputElement(node: unknown): node is HTMLInputElement {
  return (
    typeof node === 'object' &&
    node !== null &&
    (node as Node).nodeType === 1 &&
    (node as Element).localName === 'input'
  )
}

interface PendingResetPreservation {
  token: number
  isChecked: boolean
  keepValue: string | boolean
  origDefault: string | boolean
  form: HTMLFormElement | null
}

interface PendingFormEntry {
  controls: Set<HTMLInputElement | HTMLTextAreaElement>
  stopCapture: () => void
}

let nextPreservationToken = 0
const pendingResetMap = new WeakMap<
  HTMLInputElement | HTMLTextAreaElement,
  PendingResetPreservation
>()
const pendingControlsByForm = new WeakMap<HTMLFormElement, PendingFormEntry>()
const flushedResetEvents = new WeakSet<Event>()

function restorePendingControl(
  element: HTMLInputElement | HTMLTextAreaElement,
  expectedToken?: number,
): void {
  const pending = pendingResetMap.get(element)
  if (!pending || (expectedToken !== undefined && pending.token !== expectedToken)) {
    return
  }
  pendingResetMap.delete(element)
  if (pending.form) {
    const entry = pendingControlsByForm.get(pending.form)
    if (entry) {
      entry.controls.delete(element)
      if (entry.controls.size === 0) {
        entry.stopCapture()
        pendingControlsByForm.delete(pending.form)
      }
    }
  }
  if (pending.isChecked && isInputElement(element)) {
    const keepChecked = Boolean(pending.keepValue)
    const origDefaultChecked = Boolean(pending.origDefault)
    const currentChecked = element.checked
    if (element.defaultChecked === keepChecked) {
      element.defaultChecked = origDefaultChecked
    }
    if (element.checked !== currentChecked) {
      element.checked = currentChecked
    }
    return
  }
  const keepValue = String(pending.keepValue)
  const origDefaultValue = String(pending.origDefault)
  const currentValue = element.value
  if (element.defaultValue === keepValue) {
    element.defaultValue = origDefaultValue
  }
  if (element.value !== currentValue) {
    element.value = currentValue
  }
}

function restorePendingPreservationsForForm(form: HTMLFormElement): void {
  const entry = pendingControlsByForm.get(form)
  if (!entry) {
    return
  }
  const controls = Array.from(entry.controls)
  for (let i = 0; i < controls.length; i += 1) {
    restorePendingControl(controls[i]!)
  }
}

function flushPendingPreservationsForForm(form: HTMLFormElement, event: Event): void {
  if (flushedResetEvents.has(event)) {
    return
  }
  flushedResetEvents.add(event)
  restorePendingPreservationsForForm(form)
}

function trackPendingControlForForm(
  form: HTMLFormElement | null,
  element: HTMLInputElement | HTMLTextAreaElement,
): void {
  if (!form) {
    return
  }
  let entry = pendingControlsByForm.get(form)
  if (!entry) {
    const onNextReset = (event: Event): void => {
      flushPendingPreservationsForForm(form, event)
    }
    form.addEventListener('reset', onNextReset, true)
    entry = {
      controls: new Set(),
      stopCapture: () => form.removeEventListener('reset', onNextReset, true),
    }
    pendingControlsByForm.set(form, entry)
  }
  entry.controls.add(element)
}

export function getResetFormFromEvent(event: Event | null | undefined): HTMLFormElement | null {
  if (!event) {
    return null
  }
  return isHtmlFormElement(event.target) ? event.target : null
}

/**
 * Preserves a native form control's current value or checked state across an uncanceled native
 * `form.reset()` without calling `event.preventDefault()` (which would abort reset for sibling
 * controls in the same form).
 *
 * Temporarily aligns `defaultValue` / `defaultChecked` before the browser's synchronous native
 * reset runs so `new FormData(form)` immediately after `form.reset()` observes the retained
 * state, then restores the original default baseline in a microtask (or synchronously before any
 * subsequent reset on the same form). Guards against stale microtasks overwriting newer
 * synchronous commits or interleaved consecutive resets, and skips temporary patching when the
 * native default baseline already matches the current state.
 */
export function preserveNativeControlOnReset(
  element: HTMLInputElement | HTMLTextAreaElement | null | undefined,
  expectedValue?: string | boolean,
  resetForm?: HTMLFormElement | null,
): void {
  if (!element) {
    return
  }
  const ownerForm = getFormElement(element)
  if (resetForm && ownerForm !== resetForm) {
    return
  }
  if (isInputElement(element) && element.type === 'file') {
    return
  }
  const trackingForm = resetForm ?? ownerForm

  if (isInputElement(element) && (element.type === 'checkbox' || element.type === 'radio')) {
    const keepChecked = typeof expectedValue === 'boolean' ? expectedValue : element.checked
    const pending = pendingResetMap.get(element)
    if (!pending && element.defaultChecked === keepChecked && element.checked === keepChecked) {
      return
    }
    const origDefaultChecked = pending ? Boolean(pending.origDefault) : element.defaultChecked
    const token = ++nextPreservationToken
    pendingResetMap.set(element, {
      token,
      isChecked: true,
      keepValue: keepChecked,
      origDefault: origDefaultChecked,
      form: trackingForm,
    })
    trackPendingControlForForm(trackingForm, element)
    element.defaultChecked = keepChecked
    element.checked = keepChecked
    setTimeout(() => {
      restorePendingControl(element, token)
    }, 0)
    return
  }

  const keepValue = typeof expectedValue === 'string' ? expectedValue : element.value
  const pending = pendingResetMap.get(element)
  if (!pending && element.defaultValue === keepValue && element.value === keepValue) {
    return
  }
  const origDefaultValue = pending ? String(pending.origDefault) : element.defaultValue
  const token = ++nextPreservationToken
  pendingResetMap.set(element, {
    token,
    isChecked: false,
    keepValue,
    origDefault: origDefaultValue,
    form: trackingForm,
  })
  trackPendingControlForForm(trackingForm, element)
  element.defaultValue = keepValue
  element.value = keepValue
  setTimeout(() => {
    restorePendingControl(element, token)
  }, 0)
}

export interface PreserveContainerResetOptions {
  /** Only preserve controls associated with this resetting form. */
  resetForm?: HTMLFormElement | null | undefined
  /** Optional ownership predicate to exclude controls belonging to nested independent groups. */
  isOwned?: ((control: HTMLInputElement | HTMLTextAreaElement) => boolean) | undefined
}

/**
 * Preserves matching native inputs owned by a container across an uncanceled native
 * `form.reset()` without canceling the form-level reset event.
 */
export function preserveNativeControlsInContainerOnReset(
  container: Element | null | undefined,
  selector = 'input, textarea',
  options?: PreserveContainerResetOptions,
): void {
  if (!container) {
    return
  }
  const controls = container.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(selector)
  for (const control of controls) {
    if (options?.isOwned && !options.isOwned(control)) {
      continue
    }
    preserveNativeControlOnReset(control, undefined, options?.resetForm)
  }
}

/**
 * Listens for native `<form>` `reset` events on the form associated with `getElement()`
 * (via the element's `.form` property, `form` attribute, or nearest ancestor `<form>`)
 * and invokes `onReset`.
 *
 * Attaches at the bubble root (`window` for document trees, or the owning `ShadowRoot`) so
 * cancellation via `event.preventDefault()` from late-registered form listeners or ancestor
 * bubble listeners is honored while keeping normal resets synchronous before `form.reset()`
 * returns.
 *
 * Per-control cancellation via `details.cancel()` must stay local to the affected component
 * (using `preserveNativeControlOnReset` to keep its native DOM control synchronized) rather than
 * calling `event.preventDefault()` on the form-level reset event.
 *
 * Limitations: when a listener calls `event.stopPropagation()` without `preventDefault()` (or
 * dispatches a non-bubbling synthetic `reset` event), headless-state reconciliation falls back
 * to a microtask on the form itself, so native controls should keep their DOM `defaultValue`
 * baseline synchronized for controlled values rather than relying on the reset callback to
 * patch `defaultValue` before an immediate `new FormData(form)`. A listener registered *after*
 * this hook on the same dispatch root (`window` / `ShadowRoot`) can also still cancel after
 * the root listener runs, as DOM events do not expose a synchronous post-dispatch hook.
 */
function scheduleAfterResetDispatch(event: Event, callback: () => void): void {
  queueMicrotask(() => {
    // During trusted browser event dispatch, microtasks flush between listeners
    // while `event.eventPhase` is still active (!== 0). Defer to a macrotask
    // so late bubble/root listeners finish before checking final dispatch state.
    if (event.eventPhase !== 0) {
      setTimeout(callback, 0)
      return
    }
    callback()
  })
}

export interface FormResetListenerOptions {
  /**
   * Optional callback invoked in a microtask after a synchronous `onReset` run
   * if a listener registered later on the dispatch root subsequently called
   * `event.preventDefault()`.
   */
  onLateCancel?: ((event: Event) => void) | undefined
}

export function createFormResetListener(
  getElement: Accessor<Element | null | undefined>,
  onReset: (event: Event) => void,
  formId?: Accessor<string | undefined>,
  options?: FormResetListenerOptions,
): void {
  createEffect(
    () => [getElement(), formId?.()] as const,
    ([element, explicitFormId]) => {
      const form = getFormElement(element, formId ? explicitFormId : undefined)
      if (!form) {
        return
      }

      const handledEvents = new WeakSet<Event>()
      let disposed = false

      const runReset = (event: Event): void => {
        if (disposed || event.defaultPrevented || handledEvents.has(event)) {
          return
        }
        handledEvents.add(event)
        flushPendingPreservationsForForm(form, event)
        untrack(() => onReset(event))
        if (options?.onLateCancel) {
          scheduleAfterResetDispatch(event, () => {
            if (disposed || !event.defaultPrevented) {
              return
            }
            restorePendingPreservationsForForm(form)
            untrack(() => options.onLateCancel?.(event))
          })
        }
      }

      const dispatchRoot = getResetDispatchRoot(form)
      if (dispatchRoot === form) {
        const stopForm = attachEventListener(form, 'reset', runReset)
        return () => {
          disposed = true
          stopForm()
        }
      }

      const activeTailCleanups = new Set<() => void>()
      const stopFormCapture = attachEventListener(
        form,
        'reset',
        (event) => {
          if (
            disposed ||
            event.target !== form ||
            event.defaultPrevented ||
            handledEvents.has(event)
          ) {
            return
          }
          // Attach a per-event tail bubble listener on dispatchRoot during form capture
          // so it runs synchronously AFTER any bubble listeners installed on window/ShadowRoot
          // even if those listeners were registered after mount.
          const onTailReset = (tailEvent: Event): void => {
            if (tailEvent !== event) {
              return
            }
            cleanupTail()
            runReset(tailEvent)
          }
          const cleanupTail = (): void => {
            dispatchRoot.removeEventListener('reset', onTailReset)
            activeTailCleanups.delete(cleanupTail)
          }
          activeTailCleanups.add(cleanupTail)
          dispatchRoot.addEventListener('reset', onTailReset)
          scheduleAfterResetDispatch(event, () => {
            cleanupTail()
            runReset(event)
          })
        },
        { capture: true },
      )

      return () => {
        disposed = true
        stopFormCapture()
        for (const cleanup of activeTailCleanups) {
          cleanup()
        }
        activeTailCleanups.clear()
      }
    },
  )
}

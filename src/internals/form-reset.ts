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

function getFormElement(element: Element | null | undefined): HTMLFormElement | null {
  if (!element) {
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

  const formId = element.getAttribute('form')
  if (formId) {
    const ownerDoc = element.ownerDocument ?? document
    const linkedForm = ownerDoc.getElementById(formId)
    if (isHtmlFormElement(linkedForm)) {
      return linkedForm
    }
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
  origDefault: string | boolean
}

const pendingResetMap = new WeakMap<
  HTMLInputElement | HTMLTextAreaElement,
  PendingResetPreservation
>()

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
 * state, then restores the original default baseline in a microtask. Guards against stale
 * microtasks overwriting newer synchronous commits or interleaved consecutive resets, and skips
 * temporary patching when the native default baseline already matches the current state.
 */
export function preserveNativeControlOnReset(
  element: HTMLInputElement | HTMLTextAreaElement | null | undefined,
  expectedValue?: string | boolean,
  resetForm?: HTMLFormElement | null,
): void {
  if (!element) {
    return
  }
  if (resetForm && getFormElement(element) !== resetForm) {
    return
  }
  if (isInputElement(element) && element.type === 'file') {
    return
  }
  if (isInputElement(element) && (element.type === 'checkbox' || element.type === 'radio')) {
    const keepChecked = typeof expectedValue === 'boolean' ? expectedValue : element.checked
    const pending = pendingResetMap.get(element)
    if (!pending && element.defaultChecked === keepChecked && element.checked === keepChecked) {
      return
    }
    const origDefaultChecked = pending ? Boolean(pending.origDefault) : element.defaultChecked
    const token = (pending?.token ?? 0) + 1
    pendingResetMap.set(element, { token, origDefault: origDefaultChecked })
    element.defaultChecked = keepChecked
    element.checked = keepChecked
    queueMicrotask(() => {
      if (pendingResetMap.get(element)?.token !== token) {
        return
      }
      pendingResetMap.delete(element)
      const stillMatches = element.checked === keepChecked
      if (element.defaultChecked === keepChecked) {
        element.defaultChecked = origDefaultChecked
      }
      if (stillMatches && element.checked !== keepChecked) {
        element.checked = keepChecked
      }
    })
    return
  }

  const keepValue = typeof expectedValue === 'string' ? expectedValue : element.value
  const pending = pendingResetMap.get(element)
  if (!pending && element.defaultValue === keepValue && element.value === keepValue) {
    return
  }
  const origDefaultValue = pending ? String(pending.origDefault) : element.defaultValue
  const token = (pending?.token ?? 0) + 1
  pendingResetMap.set(element, { token, origDefault: origDefaultValue })
  element.defaultValue = keepValue
  element.value = keepValue
  queueMicrotask(() => {
    if (pendingResetMap.get(element)?.token !== token) {
      return
    }
    pendingResetMap.delete(element)
    const stillMatches = element.value === keepValue
    if (element.defaultValue === keepValue) {
      element.defaultValue = origDefaultValue
    }
    if (stillMatches && element.value !== keepValue) {
      element.value = keepValue
    }
  })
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
export function createFormResetListener(
  getElement: Accessor<Element | null | undefined>,
  onReset: (event: Event) => void,
  formId?: Accessor<string | undefined>,
): void {
  createEffect(
    () => [getElement(), formId?.()] as const,
    ([element]) => {
      const form = getFormElement(element)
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
        untrack(() => onReset(event))
      }

      const dispatchRoot = getResetDispatchRoot(form)
      if (dispatchRoot === form) {
        const stopForm = attachEventListener(form, 'reset', runReset)
        return () => {
          disposed = true
          stopForm()
        }
      }

      const stopRoot = attachEventListener(dispatchRoot, 'reset', (event) => {
        if (event.target === form) {
          runReset(event)
        }
      })
      const stopForm = attachEventListener(form, 'reset', (event) => {
        if (event.defaultPrevented) {
          return
        }
        queueMicrotask(() => {
          runReset(event)
        })
      })

      return () => {
        disposed = true
        stopRoot()
        stopForm()
      }
    },
  )
}

import type { REASONS } from './reasons'

interface ReasonToEventMap {
  [REASONS.none]: Event
  [REASONS.triggerPress]: MouseEvent | PointerEvent | TouchEvent | KeyboardEvent
  [REASONS.triggerHover]: MouseEvent
  [REASONS.triggerFocus]: FocusEvent
  [REASONS.outsidePress]: MouseEvent | PointerEvent | TouchEvent
  [REASONS.itemPress]: MouseEvent | KeyboardEvent | PointerEvent
  [REASONS.closePress]: MouseEvent | KeyboardEvent | PointerEvent
  [REASONS.linkPress]: MouseEvent | PointerEvent
  [REASONS.clearPress]: PointerEvent | MouseEvent | KeyboardEvent
  [REASONS.inputChange]: InputEvent | Event
  [REASONS.inputClear]: InputEvent | FocusEvent | Event
  [REASONS.inputBlur]: FocusEvent
  [REASONS.focusOut]: FocusEvent | KeyboardEvent
  [REASONS.escapeKey]: KeyboardEvent
  [REASONS.closeWatcher]: Event
  [REASONS.listNavigation]: KeyboardEvent
  [REASONS.keyboard]: KeyboardEvent
  [REASONS.pointer]: PointerEvent
  [REASONS.cancelOpen]: MouseEvent
  [REASONS.siblingOpen]: Event
  [REASONS.disabled]: Event
  [REASONS.imperativeAction]: Event
  [REASONS.windowResize]: UIEvent
  'input-paste': ClipboardEvent
  wheel: WheelEvent
  scrub: PointerEvent
  'increment-press': PointerEvent | MouseEvent | KeyboardEvent
  'decrement-press': PointerEvent | MouseEvent | KeyboardEvent
  'track-press': PointerEvent | TouchEvent | MouseEvent
  drag: PointerEvent | TouchEvent | MouseEvent
  'input-press': MouseEvent | PointerEvent | TouchEvent
  swipe: PointerEvent | TouchEvent | MouseEvent
  'chip-remove-press': MouseEvent | PointerEvent | KeyboardEvent
  'form-submit': SubmitEvent
  'form-reset': Event
  drop: DragEvent
  paste: ClipboardEvent
}

export type ReasonToEvent<Reason extends string> = Reason extends keyof ReasonToEventMap
  ? ReasonToEventMap[Reason]
  : Event

type BaseUIChangeEventDetail<Reason extends string, CustomProperties extends object> = {
  reason: Reason
  event: ReasonToEvent<Reason>
  cancel: () => void
  allowPropagation: () => void
  readonly isCanceled: boolean
  readonly isPropagationAllowed: boolean
  trigger: Element | undefined
} & CustomProperties

export type BaseUIChangeEventDetails<
  Reason extends string,
  CustomProperties extends object = Record<string, never>,
> = Reason extends string ? BaseUIChangeEventDetail<Reason, CustomProperties> : never

type BaseUIGenericEventDetail<Reason extends string, CustomProperties extends object> = {
  reason: Reason
  event: ReasonToEvent<Reason>
} & CustomProperties

export type BaseUIGenericEventDetails<
  Reason extends string,
  CustomProperties extends object = Record<string, never>,
> = Reason extends string ? BaseUIGenericEventDetail<Reason, CustomProperties> : never

export type BaseUIHighlightEventDetails<
  Reason extends string,
  CustomProperties extends object = Record<string, never>,
> = Reason extends typeof REASONS.pointer
  ? { reason: Reason; event: MouseEvent | PointerEvent } & CustomProperties
  : BaseUIGenericEventDetails<Reason, CustomProperties>

export function createChangeEventDetails<
  Reason extends string,
  CustomProperties extends object = Record<string, never>,
>(
  reason: Reason,
  event?: ReasonToEvent<Reason>,
  trigger?: Element,
  customProperties?: CustomProperties,
): BaseUIChangeEventDetails<Reason, CustomProperties> {
  let canceled = false
  let allowPropagation = false
  const details = {
    reason,
    event: (event ?? new Event('base-ui')) as ReasonToEvent<Reason>,
    cancel() {
      canceled = true
    },
    allowPropagation() {
      allowPropagation = true
    },
    get isCanceled() {
      return canceled
    },
    get isPropagationAllowed() {
      return allowPropagation
    },
    trigger,
    ...customProperties,
  }
  return details as BaseUIChangeEventDetails<Reason, CustomProperties>
}

export function createGenericEventDetails<
  Reason extends string,
  CustomProperties extends object = Record<string, never>,
>(
  reason: Reason,
  event?: ReasonToEvent<Reason>,
  customProperties?: CustomProperties,
): BaseUIGenericEventDetails<Reason, CustomProperties> {
  const details = {
    reason,
    event: (event ?? new Event('base-ui')) as ReasonToEvent<Reason>,
    ...customProperties,
  }
  return details as BaseUIGenericEventDetails<Reason, CustomProperties>
}

import type { JSX } from '@solidjs/web'
import { createEffect, omit } from 'solid-js'

import { composeHandlers } from '../../internals/events'
import { isInsideOverlayLayer } from '../../internals/overlay/overlay-stack'
import { Render } from '../../internals/render'
import type { TransitionStatus } from '../../internals/transition-status'
import type { BaseUIComponentProps } from '../../internals/types'
import { useDialogContext } from '../root/DialogRootContext'

import { createDialogPopupBehavior } from './createDialogPopupBehavior'

export type FocusTarget =
  | boolean
  | HTMLElement
  | null
  | (() => HTMLElement | null | undefined)
  | undefined

export interface DialogPopupState extends Record<string, unknown> {
  /**
   * Whether the dialog is currently open.
   */
  open: boolean
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
  /**
   * Whether the dialog is nested within a parent dialog.
   */
  nested: boolean
  /**
   * Whether the dialog has nested dialogs open.
   */
  nestedDialogOpen: boolean
}

export interface DialogPopupProps extends BaseUIComponentProps<'div', DialogPopupState> {
  /**
   * Determines the element to focus when the dialog is opened.
   *
   * - `false`: Do not move focus.
   * - `true`: Move focus based on the default behavior (first tabbable element or popup).
   * - `HTMLElement` or getter: Move focus to the specified element.
   */
  initialFocus?: FocusTarget
  /**
   * Determines the element to focus when the dialog is closed.
   *
   * - `false`: Do not move focus.
   * - `true`: Move focus based on the default behavior (trigger or previously focused element).
   * - `HTMLElement` or getter: Move focus to the specified element.
   */
  finalFocus?: FocusTarget
}

/**
 * A container for the dialog contents.
 * Renders a `<div>` element.
 */
export function DialogPopup(props: DialogPopupProps): JSX.Element {
  const ctx = useDialogContext()

  const { el, setEl, fallbackId, handleKeyDown } = createDialogPopupBehavior({
    ctx,
    id: () => props.id,
    render: () => props.render,
    initialFocus: () => props.initialFocus,
    finalFocus: () => props.finalFocus,
    defaultInitialFocus: 'content',
    outsidePressEvent: () => {
      if (ctx.backdropElement() || ctx.modal() === true) {
        return 'intentional'
      }
      return {
        mouse: ctx.modal() === 'trap-focus' ? 'sloppy' : 'intentional',
        touch: 'sloppy',
      }
    },
    isInside: (target) =>
      isInsideOverlayLayer(ctx.layerEntry, target) || ctx.hasMatchingTrigger(target),
    isSuppressedOutsidePress: (event) => ctx.isSuppressedOutsideClick(event),
    attachOutsideClickListener: true,
  })

  createEffect(
    () => ({ node: el(), count: ctx.nestedOpenDialogCount() }),
    ({ node, count }) => {
      if (!node) {
        return
      }
      if (count > 0) {
        node.style.setProperty('--nested-dialogs', String(count))
      } else {
        node.style.removeProperty('--nested-dialogs')
      }
    },
  )

  const state: DialogPopupState = {
    get open() {
      return ctx.open()
    },
    get transitionStatus() {
      return ctx.transitionStatus()
    },
    get nested() {
      return ctx.nested()
    },
    get nestedDialogOpen() {
      return ctx.nestedOpenDialogCount() > 0
    },
  }

  const rest = omit(props, 'id', 'initialFocus', 'finalFocus', 'ref', 'onKeyDown')

  return (
    <Render
      defaultTag="div"
      state={state}
      id={fallbackId()}
      role={ctx.role()}
      hidden={!ctx.mounted() ? true : undefined}
      aria-modal={ctx.modal() === true ? 'true' : undefined}
      aria-labelledby={ctx.titleId()}
      aria-describedby={ctx.descriptionId()}
      tabindex={-1}
      {...ctx.transition.dataAttrs}
      data-nested={ctx.nested()}
      data-nested-dialog-open={ctx.nestedOpenDialogCount() > 0}
      {...rest}
      ref={[props.ref, (node) => setEl(node)]}
      onKeyDown={composeHandlers(props.onKeyDown, handleKeyDown)}
    />
  )
}

export namespace DialogPopup {
  export type Props = DialogPopupProps
  export type State = DialogPopupState
}

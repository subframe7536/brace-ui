import type { JSX } from '@solidjs/web'
import { omit } from 'solid-js'

import { createElementSetterRef } from '../../internals/element-ref'
import { Render } from '../../internals/render'
import type { TransitionStatus } from '../../internals/transition-status'
import type { BaseUIComponentProps } from '../../internals/types'
import { useDialogPortalContext } from '../portal/DialogPortalContext'
import { useDialogContext } from '../root/DialogRootContext'

export interface DialogViewportState extends Record<string, unknown> {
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

export interface DialogViewportProps extends BaseUIComponentProps<'div', DialogViewportState> {}

/**
 * A positioning container for the dialog popup that can be made scrollable.
 * Renders a `<div>` element.
 */
export function DialogViewport(props: DialogViewportProps): JSX.Element {
  const ctx = useDialogContext()
  useDialogPortalContext()
  const viewportRef = createElementSetterRef(ctx.setViewportElement, ctx.viewportElement)
  const rest = omit(props, 'ref')

  const state: DialogViewportState = {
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

  return (
    <Render
      defaultTag="div"
      state={state}
      role="presentation"
      hidden={!ctx.mounted() ? true : undefined}
      {...ctx.transition.dataAttrs}
      data-nested={ctx.nested()}
      data-nested-dialog-open={ctx.nestedOpenDialogCount() > 0}
      {...rest}
      ref={[props.ref, viewportRef]}
    />
  )
}

export namespace DialogViewport {
  export type Props = DialogViewportProps
  export type State = DialogViewportState
}

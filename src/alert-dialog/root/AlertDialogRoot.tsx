import type { JSX } from '@solidjs/web'

import { DialogRoot } from '../../dialog/root/DialogRoot'
import type { DialogRootProps } from '../../dialog/root/DialogRoot'
import type { AlertDialogHandle } from '../handle'

export interface AlertDialogRootState {}

export type AlertDialogRootActions = DialogRoot.Actions

export type AlertDialogRootChangeEventReason = DialogRoot.ChangeEventReason

export type AlertDialogRootChangeEventDetails = DialogRoot.ChangeEventDetails

export interface AlertDialogRootProps<Payload = unknown> extends Omit<
  DialogRoot.Props<Payload>,
  | 'modal'
  | 'disablePointerDismissal'
  | 'closeOnOutsidePress'
  | 'role'
  | 'onOpenChange'
  | 'actionsRef'
  | 'handle'
> {
  /**
   * Event handler called when the alert dialog is opened or closed.
   */
  onOpenChange?:
    | ((open: boolean, eventDetails: AlertDialogRoot.ChangeEventDetails) => void)
    | undefined
  /**
   * A callback ref to imperative actions.
   * When specified, the alert dialog can be closed imperatively.
   */
  actionsRef?: ((actions: AlertDialogRoot.Actions) => void) | undefined
  /**
   * A handle to associate the alert dialog with a trigger.
   * If specified, allows external triggers to control the alert dialog's open state.
   * Can be created with the `AlertDialog.createHandle()` method.
   */
  handle?: AlertDialogHandle<Payload> | undefined
}

/**
 * Groups all parts of the alert dialog.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Alert Dialog](https://base-ui.com/react/components/alert-dialog)
 */
export function AlertDialogRoot<Payload = unknown>(
  props: AlertDialogRootProps<Payload>,
): JSX.Element {
  return (
    <DialogRoot
      {...(props as DialogRootProps<Payload>)}
      modal={true}
      disablePointerDismissal={true}
      closeOnOutsidePress={false}
      role="alertdialog"
    />
  )
}

export namespace AlertDialogRoot {
  export type State = AlertDialogRootState
  export type Props<Payload = unknown> = AlertDialogRootProps<Payload>
  export type Actions = AlertDialogRootActions
  export type ChangeEventReason = AlertDialogRootChangeEventReason
  export type ChangeEventDetails = AlertDialogRootChangeEventDetails
}

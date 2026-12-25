import type { JSX } from '@solidjs/web'

import { DialogTrigger } from '../../dialog/trigger/DialogTrigger'
import type { DialogTriggerProps, DialogTriggerState } from '../../dialog/trigger/DialogTrigger'
import type { AlertDialogHandle } from '../handle'

export interface AlertDialogTriggerState extends DialogTriggerState {}

export interface AlertDialogTriggerProps<Payload = unknown> extends Omit<
  DialogTriggerProps<Payload>,
  'handle'
> {
  /**
   * A handle to associate the trigger with an alert dialog.
   * Can be created with the `AlertDialog.createHandle()` method.
   */
  handle?: AlertDialogHandle<Payload> | undefined
}

/**
 * A button that opens the alert dialog.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Alert Dialog](https://base-ui.com/react/components/alert-dialog)
 */
export function AlertDialogTrigger<Payload = unknown>(
  props: AlertDialogTriggerProps<Payload>,
): JSX.Element {
  return <DialogTrigger {...props} />
}

export namespace AlertDialogTrigger {
  export type Props<Payload = unknown> = AlertDialogTriggerProps<Payload>
  export type State = AlertDialogTriggerState
}

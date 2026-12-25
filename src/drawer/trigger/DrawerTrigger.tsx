import type { JSX } from '@solidjs/web'

import { DialogTrigger } from '../../dialog/trigger/DialogTrigger'
import type { DialogTriggerProps, DialogTriggerState } from '../../dialog/trigger/DialogTrigger'
import type { DrawerHandle } from '../handle'

export type DrawerTriggerState = DialogTriggerState

export interface DrawerTriggerProps<Payload = unknown> extends Omit<
  DialogTriggerProps<Payload>,
  'handle'
> {
  /**
   * A handle to associate the trigger with a drawer.
   * Can be created with the `Drawer.createHandle()` method.
   */
  handle?: DrawerHandle<Payload> | undefined
}

/**
 * A button that opens the drawer.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Drawer](https://base-ui.com/react/components/drawer)
 */
export function DrawerTrigger<Payload = unknown>(props: DrawerTriggerProps<Payload>): JSX.Element {
  return <DialogTrigger {...props} />
}

export namespace DrawerTrigger {
  export type Props<Payload = unknown> = DrawerTriggerProps<Payload>
  export type State = DrawerTriggerState
}

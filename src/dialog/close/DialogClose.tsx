import type { JSX } from '@solidjs/web'
import { omit, untrack } from 'solid-js'

import { createButtonBehavior } from '../../internals/button-behavior'
import { composeHandlers } from '../../internals/events'
import { createOverlayChangeEventDetails } from '../../internals/overlay/dismissal'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { useDialogContext } from '../root/DialogRootContext'

export interface DialogCloseState extends Record<string, unknown> {
  /**
   * Whether the button is currently disabled.
   */
  disabled: boolean
}

export interface DialogCloseProps
  extends BaseUIComponentProps<'button', DialogCloseState>, NativeButtonProps {
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
}

/**
 * A button that closes the dialog.
 * Renders a `<button>` element.
 */
export function DialogClose(props: DialogCloseProps): JSX.Element {
  const ctx = useDialogContext()
  const disabled = () => Boolean(props.disabled)
  const isNativeButton = () => props.nativeButton ?? true

  const button = createButtonBehavior({
    disabled,
    nativeButton: isNativeButton,
    tabIndex: () => props.tabindex,
    type: () => props.type,
  })

  const state: DialogCloseState = {
    get disabled() {
      return disabled()
    },
  }

  const rest = omit(
    props,
    'nativeButton',
    'disabled',
    'type',
    'tabindex',
    'onClick',
    'onKeyDown',
    'onKeyUp',
  )

  return (
    <Render
      defaultTag="button"
      state={state}
      type={button.type()}
      role={button.role()}
      tabindex={button.tabIndex()}
      disabled={button.disabled()}
      aria-disabled={button.ariaDisabled()}
      data-disabled={button.dataDisabled()}
      {...rest}
      onClick={composeHandlers(props.onClick, (event) => {
        button.handleClick(event, (e) => {
          if (!untrack(ctx.open)) {
            return
          }
          ctx.setOpen(
            false,
            createOverlayChangeEventDetails(REASONS.closePress, e, untrack(ctx.triggerElement)),
          )
        })
      })}
      onKeyDown={composeHandlers(props.onKeyDown, button.handleKeyDown)}
      onKeyUp={composeHandlers(props.onKeyUp, button.handleKeyUp)}
    />
  )
}

export namespace DialogClose {
  export type Props = DialogCloseProps
  export type State = DialogCloseState
}

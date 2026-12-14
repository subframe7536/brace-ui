import type { JSX } from '@solidjs/web'
import { untrack, omit, onSettled } from 'solid-js'

import { composeHandlers } from '../../internals/events'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { usePopoverContext } from '../root/PopoverRootContext'

export interface PopoverCloseState extends Record<string, unknown> {}

export interface PopoverCloseProps
  extends BaseUIComponentProps<'button', PopoverCloseState>, NativeButtonProps {
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
}

/**
 * A button that closes the popover.
 * Renders a `<button>` element.
 */
export function PopoverClose(props: PopoverCloseProps): JSX.Element {
  const ctx = usePopoverContext()
  const disabled = () => Boolean(props.disabled)
  const isNativeButton = () => props.nativeButton ?? true

  onSettled(() => ctx.registerClosePart())

  const rest = omit(props, 'nativeButton', 'disabled', 'onClick', 'onKeyDown')

  return (
    <Render
      defaultTag="button"
      type={isNativeButton() ? (props.type ?? 'button') : undefined}
      role={isNativeButton() ? undefined : 'button'}
      tabindex={isNativeButton() ? undefined : disabled() ? undefined : 0}
      disabled={isNativeButton() ? disabled() : undefined}
      aria-disabled={!isNativeButton() && disabled() ? 'true' : undefined}
      data-disabled={disabled()}
      {...rest}
      onClick={composeHandlers(props.onClick, (event) => {
        if (disabled() || !ctx.open()) {
          return
        }
        ctx.setOpen(
          false,
          ctx.createEventDetails(REASONS.closePress, event, untrack(ctx.triggerElement)),
        )
      })}
      onKeyDown={composeHandlers(props.onKeyDown, (event) => {
        if (disabled() || !ctx.open() || isNativeButton()) {
          return
        }
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          ctx.setOpen(
            false,
            ctx.createEventDetails(REASONS.closePress, event, untrack(ctx.triggerElement)),
          )
        }
      })}
    />
  )
}

export namespace PopoverClose {
  export type Props = PopoverCloseProps
  export type State = PopoverCloseState
}

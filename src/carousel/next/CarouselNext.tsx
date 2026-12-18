import type { JSX } from '@solidjs/web'
import { omit } from 'solid-js'

import { createButtonBehavior } from '../../internals/button-behavior'
import { invokeHandlers } from '../../internals/events'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, NativeButtonProps, Orientation } from '../../internals/types'
import { useCarouselRootContext } from '../root/CarouselRootContext'

export interface CarouselNextState extends Record<string, unknown> {
  /**
   * Whether the next slide button is disabled.
   */
  disabled: boolean
  /**
   * The layout and scrolling orientation of the carousel.
   */
  orientation: Orientation
}

export interface CarouselNextProps
  extends NativeButtonProps, BaseUIComponentProps<'button', CarouselNextState> {
  /**
   * Whether the button should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the button remains focusable when disabled.
   * @default false
   */
  focusableWhenDisabled?: boolean | undefined
}

/**
 * A button that navigates to the next slide.
 * Automatically disabled when the carousel is disabled, or when `loop` is `false`
 * and the carousel cannot scroll further forward.
 * Renders a `<button>` element.
 */
export function CarouselNext(props: CarouselNextProps): JSX.Element {
  const root = useCarouselRootContext()

  const isDisabled = (): boolean =>
    Boolean(props.disabled) || root.disabled() || (!root.loop() && !root.canScrollNext())
  const focusableWhenDisabled = (): boolean => Boolean(props.focusableWhenDisabled)
  const isNativeButton = (): boolean => props.nativeButton ?? true

  const behavior = createButtonBehavior({
    disabled: isDisabled,
    focusableWhenDisabled,
    nativeButton: isNativeButton,
    tabIndex: () => props.tabindex,
    type: () => props.type,
  })

  const handleClick = (event: MouseEvent): void => {
    behavior.handleClick(event, (ev) => {
      root.scrollNext(
        'trigger-press',
        ev,
        ev.currentTarget instanceof Element ? ev.currentTarget : undefined,
      )
    })
  }

  const state: CarouselNextState = {
    get disabled() {
      return isDisabled()
    },
    get orientation() {
      return root.orientation()
    },
  }

  const rest = omit(
    props,
    'nativeButton',
    'disabled',
    'focusableWhenDisabled',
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
      aria-controls={root.trackId()}
      type={behavior.type()}
      role={behavior.role()}
      disabled={behavior.disabled()}
      aria-disabled={behavior.ariaDisabled()}
      data-orientation={root.orientation()}
      data-disabled={behavior.dataDisabled()}
      tabindex={behavior.tabIndex()}
      {...rest}
      onClick={(event) => {
        if (isDisabled()) {
          event.preventDefault()
          return
        }
        invokeHandlers(event, props.onClick, handleClick)
      }}
      onKeyDown={(event) => {
        if (isDisabled()) {
          behavior.handleKeyDown(event)
          return
        }
        invokeHandlers(event, props.onKeyDown, behavior.handleKeyDown)
      }}
      onKeyUp={(event) => {
        if (isDisabled()) {
          return
        }
        invokeHandlers(event, props.onKeyUp, behavior.handleKeyUp)
      }}
    />
  )
}

export namespace CarouselNext {
  export type State = CarouselNextState
  export type Props = CarouselNextProps
}

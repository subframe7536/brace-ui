import type { JSX } from '@solidjs/web'
import { omit } from 'solid-js'

import { createButtonBehavior } from '../../internals/button-behavior'
import { invokeHandlers } from '../../internals/events'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, NativeButtonProps, Orientation } from '../../internals/types'
import { useCarouselRootContext } from '../root/CarouselRootContext'

export interface CarouselPreviousState extends Record<string, unknown> {
  /**
   * Whether the previous slide button is disabled.
   */
  disabled: boolean
  /**
   * The layout and scrolling orientation of the carousel.
   */
  orientation: Orientation
}

export interface CarouselPreviousProps
  extends NativeButtonProps, BaseUIComponentProps<'button', CarouselPreviousState> {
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
 * A button that navigates to the previous slide.
 * Automatically disabled when the carousel is disabled, or when `loop` is `false`
 * and the carousel cannot scroll further backward.
 * Renders a `<button>` element.
 */
export function CarouselPrevious(props: CarouselPreviousProps): JSX.Element {
  const root = useCarouselRootContext()

  const isDisabled = (): boolean =>
    Boolean(props.disabled) || root.disabled() || (!root.loop() && !root.canScrollPrev())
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
      root.scrollPrev(
        'trigger-press',
        ev,
        ev.currentTarget instanceof Element ? ev.currentTarget : undefined,
      )
    })
  }

  const state: CarouselPreviousState = {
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

export namespace CarouselPrevious {
  export type State = CarouselPreviousState
  export type Props = CarouselPreviousProps
}

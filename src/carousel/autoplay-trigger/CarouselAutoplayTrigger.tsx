import type { JSX } from '@solidjs/web'
import { omit } from 'solid-js'

import { createButtonBehavior } from '../../internals/button-behavior'
import { invokeHandlers } from '../../internals/events'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, NativeButtonProps, Orientation } from '../../internals/types'
import { useCarouselRootContext } from '../root/CarouselRootContext'

export interface CarouselAutoplayTriggerState extends Record<string, unknown> {
  /**
   * Whether autoplay is currently active.
   */
  playing: boolean
  /**
   * Whether the autoplay trigger button is disabled.
   */
  disabled: boolean
  /**
   * The layout and scrolling orientation of the carousel.
   */
  orientation: Orientation
}

export interface CarouselAutoplayTriggerProps
  extends NativeButtonProps, BaseUIComponentProps<'button', CarouselAutoplayTriggerState> {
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
 * A toggle button that starts or pauses carousel autoplay.
 * Renders a `<button>` element with `aria-pressed`.
 */
export function CarouselAutoplayTrigger(props: CarouselAutoplayTriggerProps): JSX.Element {
  const root = useCarouselRootContext()

  const isDisabled = (): boolean => Boolean(props.disabled) || root.disabled()
  const isPlaying = (): boolean => root.playing()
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
    behavior.handleClick(event, () => {
      root.toggleAutoplay(event)
    })
  }

  const state: CarouselAutoplayTriggerState = {
    get playing() {
      return isPlaying()
    },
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
      type={behavior.type()}
      role={behavior.role()}
      disabled={behavior.disabled()}
      aria-disabled={behavior.ariaDisabled()}
      aria-pressed={isPlaying() ? 'true' : 'false'}
      data-paused={root.paused() ? '' : undefined}
      data-playing={isPlaying() ? '' : undefined}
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

export namespace CarouselAutoplayTrigger {
  export type State = CarouselAutoplayTriggerState
  export type Props = CarouselAutoplayTriggerProps
}

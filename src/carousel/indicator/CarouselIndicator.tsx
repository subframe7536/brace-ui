import type { JSX } from '@solidjs/web'
import { createSignal, createEffect, omit } from 'solid-js'

import { createButtonBehavior } from '../../internals/button-behavior'
import { invokeHandlers } from '../../internals/events'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, NativeButtonProps, Orientation } from '../../internals/types'
import { useIndicatorGroup } from '../indicator-group/CarouselIndicatorGroupContext'
import { useCarouselRootContext } from '../root/CarouselRootContext'

export interface CarouselIndicatorState extends Record<string, unknown> {
  /**
   * Whether this indicator corresponds to the currently active slide.
   */
  active: boolean
  /**
   * The zero-based page index targeted by this indicator.
   */
  index: number
  /**
   * Whether the indicator button is disabled.
   */
  disabled: boolean
  /**
   * The layout and scrolling orientation of the carousel.
   */
  orientation: Orientation
}

export interface CarouselIndicatorProps
  extends NativeButtonProps, BaseUIComponentProps<'button', CarouselIndicatorState> {
  /**
   * The zero-based index of the page this indicator activates.
   */
  index: number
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
 * A pagination dot button that navigates directly to the page at `index`.
 * Renders a `<button>` element.
 */
export function CarouselIndicator(props: CarouselIndicatorProps): JSX.Element {
  const root = useCarouselRootContext()

  const isDisabled = (): boolean =>
    Boolean(props.disabled) ||
    root.disabled() ||
    (root.count() > 0 && !Object.hasOwn(root.pages(), props.index))
  const group = useIndicatorGroup()
  const [element, setElement] = createSignal<HTMLElement>()
  const registration = { element, disabled: isDisabled, page: () => props.index }
  createEffect(element, (el) => (el ? group?.registerItem(registration) : undefined))
  const isActive = (): boolean => props.index === root.indicatorPage()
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
    const targetIndex = root.pages()[props.index] ?? props.index
    behavior.handleClick(event, (ev) => {
      root.scrollTo(
        targetIndex,
        'indicator-press',
        ev,
        ev.currentTarget instanceof Element ? ev.currentTarget : undefined,
      )
    })
  }

  const state: CarouselIndicatorState = {
    get active() {
      return isActive()
    },
    get index() {
      return props.index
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
    'ref',
    'index',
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
      aria-current={isActive() ? 'true' : undefined}
      data-active={isActive() ? '' : undefined}
      ref={[
        props.ref,
        (node: HTMLButtonElement) => {
          setElement(node)
        },
      ]}
      data-index={props.index}
      data-orientation={root.orientation()}
      data-disabled={behavior.dataDisabled()}
      tabindex={group ? group.getItemTabIndex(registration) : behavior.tabIndex()}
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

export namespace CarouselIndicator {
  export type State = CarouselIndicatorState
  export type Props = CarouselIndicatorProps
}

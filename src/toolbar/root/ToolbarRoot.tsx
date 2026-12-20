import type { JSX } from '@solidjs/web'
import { omit, untrack } from 'solid-js'

import { createCompositeNavigation } from '../../internals/composite'
import { useDirection } from '../../internals/direction-context'
import { composeHandlers } from '../../internals/events'
import {
  containsComposed,
  getEventTarget,
  isHTMLElement,
  isNode,
} from '../../internals/overlay/dom'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, Orientation as BaseOrientation } from '../../internals/types'

import { ToolbarRootContextProvider } from './ToolbarRootContext'
import type { ToolbarCompositeItem, ToolbarRootContextValue } from './ToolbarRootContext'

function isElementDisabled(element: HTMLElement): boolean {
  return element.hasAttribute('disabled') || element.getAttribute('aria-disabled') === 'true'
}

function isNativeInput(
  element: EventTarget | null,
): element is HTMLElement & (HTMLInputElement | HTMLTextAreaElement) {
  if (!isHTMLElement(element)) {
    return false
  }
  if (element.tagName === 'TEXTAREA') {
    return true
  }
  if (element.tagName === 'INPUT') {
    try {
      return (
        (element as HTMLInputElement).selectionStart !== undefined &&
        (element as HTMLInputElement).selectionStart !== null
      )
    } catch {
      return false
    }
  }
  return false
}

export interface ToolbarRootItemMetadata {
  disabled: boolean
  focusableWhenDisabled: boolean
}

export type ToolbarRootOrientation = BaseOrientation

export interface ToolbarRootState extends Record<string, unknown> {
  /**
   * Whether the component is disabled.
   */
  disabled: boolean
  /**
   * The component orientation.
   */
  orientation: ToolbarRoot.Orientation
}

export interface ToolbarRootProps extends BaseUIComponentProps<'div', ToolbarRootState> {
  /**
   * Whether the toolbar is disabled.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * The orientation of the toolbar.
   * @default 'horizontal'
   */
  orientation?: ToolbarRoot.Orientation | undefined
  /**
   * If `true`, using keyboard navigation will wrap focus to the other end of the toolbar once the end is reached.
   *
   * @default true
   */
  loopFocus?: boolean | undefined
}

/**
 * A container for grouping a set of controls, such as buttons, toggle groups, or menus.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Toolbar](https://base-ui.com/react/components/toolbar)
 */
export function ToolbarRoot(props: ToolbarRootProps): JSX.Element {
  const direction = useDirection()

  const disabled = (): boolean => Boolean(props.disabled)
  const loopFocus = (): boolean => props.loopFocus ?? true
  const orientation = (): ToolbarRootOrientation => props.orientation ?? 'horizontal'

  let rootElement: HTMLDivElement | null = null

  const composite = createCompositeNavigation<ToolbarCompositeItem>({
    orientation,
    direction,
    loop: loopFocus,
    manageFocus: () => true,
  })

  const findTargetItemIndex = (target: Node): number => {
    const list = untrack(composite.items)
    return list.findIndex((item) => {
      const el = untrack(item.element)
      return Boolean(el && containsComposed(el, target))
    })
  }

  const handleFocusIn = (event: FocusEvent): void => {
    if (event.currentTarget && !event.composedPath().includes(event.currentTarget)) {
      return
    }
    const target = getEventTarget(event)
    if (!rootElement || !isNode(target)) {
      return
    }

    const focusedIndex = findTargetItemIndex(target)

    if (focusedIndex !== -1) {
      composite.setActiveIndex(focusedIndex)
    }

    if (isNativeInput(target)) {
      try {
        target.setSelectionRange(0, target.value.length)
      } catch {
        // Ignore inputs that do not support text selection ranges.
      }
    }
  }

  const handleKeyDown = (event: KeyboardEvent): void => {
    if (event.currentTarget && !event.composedPath().includes(event.currentTarget)) {
      return
    }
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
      return
    }

    const target = getEventTarget(event)
    if (isNativeInput(target) && !isElementDisabled(target)) {
      if (event.key === 'Home' || event.key === 'End') {
        return
      }

      const selectionStart = target.selectionStart
      const selectionEnd = target.selectionEnd
      const textContent = target.value

      // Return to native textbox behavior when there is an active text selection.
      if (
        selectionStart === undefined ||
        selectionStart === null ||
        selectionStart !== selectionEnd
      ) {
        return
      }

      const isRtl = untrack(direction) === 'rtl'
      const currentOrientation = untrack(orientation)
      const horizontalForwardKey = isRtl ? 'ArrowLeft' : 'ArrowRight'
      const horizontalBackwardKey = isRtl ? 'ArrowRight' : 'ArrowLeft'
      const forwardKey = currentOrientation === 'vertical' ? 'ArrowDown' : horizontalForwardKey
      const backwardKey = currentOrientation === 'vertical' ? 'ArrowUp' : horizontalBackwardKey

      // Arrow-ing forward and not in the last position of the text.
      if (event.key !== backwardKey && selectionStart < textContent.length) {
        return
      }
      // Arrow-ing backward and not in the first position of the text.
      if (event.key !== forwardKey && selectionStart > 0) {
        return
      }
    }

    if (isNode(target)) {
      const targetIndex = findTargetItemIndex(target)
      if (targetIndex !== -1 && targetIndex !== untrack(composite.activeIndex)) {
        composite.setActiveIndex(targetIndex)
      }
    }

    composite.handleKeyDown(event)
  }

  const state: ToolbarRootState = {
    get disabled() {
      return disabled()
    },
    get orientation() {
      return orientation()
    },
  }

  const contextValue: ToolbarRootContextValue = {
    disabled,
    orientation,
    registerItem: composite.registerItem,
    getItemTabIndex: composite.getItemTabIndex,
  }

  const rest = omit(props, 'disabled', 'loopFocus', 'orientation', 'ref', 'onFocusIn', 'onKeyDown')

  return (
    <ToolbarRootContextProvider value={contextValue}>
      <Render
        defaultTag="div"
        state={state}
        role="toolbar"
        data-base-ui-composite-root=""
        aria-orientation={orientation()}
        data-orientation={orientation()}
        data-disabled={disabled()}
        {...rest}
        ref={[
          props.ref,
          (el) => {
            rootElement = el as HTMLDivElement
          },
        ]}
        onFocusIn={composeHandlers(props.onFocusIn, handleFocusIn)}
        onKeyDown={composeHandlers(props.onKeyDown, handleKeyDown)}
      />
    </ToolbarRootContextProvider>
  )
}

export namespace ToolbarRoot {
  export type ItemMetadata = ToolbarRootItemMetadata
  export type Orientation = ToolbarRootOrientation
  export type State = ToolbarRootState
  export type Props = ToolbarRootProps
}

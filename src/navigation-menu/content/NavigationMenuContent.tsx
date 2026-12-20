import { Portal } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { Show, createEffect, createMemo, createSignal, omit } from 'solid-js'

import { createCompositeNavigation } from '../../internals/composite'
import { useDirection } from '../../internals/direction-context'
import { composeHandlers } from '../../internals/events'
import { containsComposed, isElement, isNode } from '../../internals/overlay/dom'
import { Render } from '../../internals/render'
import { createTransitionStatus } from '../../internals/transition-status'
import type { TransitionStatus } from '../../internals/transition-status'
import type { BaseUIComponentProps, ElementPropsOf } from '../../internals/types'
import { useNavigationMenuItemContext } from '../item/NavigationMenuItemContext'
import { useNavigationMenuRootContext } from '../root/NavigationMenuRootContext'
import type { NavigationMenuActivationDirection } from '../root/NavigationMenuRootContext'
import { NavigationMenuCompositeProvider } from '../utils/compositeContext'
import { FOCUS_GUARD_ATTR } from '../utils/focusGuards'

export interface NavigationMenuContentState extends Record<string, unknown> {
  /**
   * If `true`, the component is open.
   */
  open: boolean
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
  /**
   * The direction of the activation.
   */
  activationDirection: NavigationMenuActivationDirection
}

export interface NavigationMenuContentProps extends BaseUIComponentProps<
  'div',
  NavigationMenuContentState
> {
  /**
   * Whether to keep the content mounted in the DOM while the popup is closed.
   * Ensures the content is present during server-side rendering for web crawlers.
   * @default false
   */
  keepMounted?: boolean | undefined
}

/**
 * A container for the content of the navigation menu item that is moved into the popup
 * when the item is active.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export function NavigationMenuContent(props: NavigationMenuContentProps): JSX.Element {
  const root = useNavigationMenuRootContext()
  const item = useNavigationMenuItemContext()
  const direction = useDirection()

  const keepMounted = () => Boolean(props.keepMounted)
  const open = () => root.mounted() && root.value() === item.value()

  const [el, setEl] = createSignal<HTMLDivElement>()
  const [focusInside, setFocusInside] = createSignal(false)

  const contentTransition = createTransitionStatus({ open })
  const transitionRef = contentTransition.createElementRef()

  const mounted = () => contentTransition.mounted() && root.mounted()

  const portalContainer = () => root.viewportTargetElement() ?? root.viewportElement()

  const hasMountedInPortal = createMemo<boolean>((prev) =>
    Boolean(prev || (keepMounted() && portalContainer())),
  )

  const composite = createCompositeNavigation({
    orientation: () => 'both',
    direction,
    loop: () => false,
    manageFocus: () => true,
  })

  const state: NavigationMenuContentState = {
    get open() {
      return open()
    },
    get transitionStatus() {
      return contentTransition.transitionStatus()
    },
    get activationDirection() {
      return root.activationDirection()
    },
  }

  const handleFocus = (event: FocusEvent): void => {
    const target = event.target
    if (isElement(target) && target.hasAttribute(FOCUS_GUARD_ATTR)) {
      return
    }
    setFocusInside(true)
  }

  const handleBlur = (event: FocusEvent): void => {
    const currentTarget = event.currentTarget as HTMLElement
    const relatedTarget = event.relatedTarget
    if (!isNode(relatedTarget) || !containsComposed(currentTarget, relatedTarget)) {
      setFocusInside(false)
    }
  }

  const handleKeyDown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented) {
      return
    }
    const target = event.target
    if (
      isElement(target) &&
      (target.tagName === 'TEXTAREA' ||
        (target.tagName === 'INPUT' && (target as HTMLInputElement).selectionStart !== null)) &&
      !(target as HTMLInputElement | HTMLTextAreaElement).disabled
    ) {
      const input = target as HTMLInputElement | HTMLTextAreaElement
      const selectionStart = input.selectionStart
      const selectionEnd = input.selectionEnd
      const textContent = input.value ?? ''
      if (selectionStart === null || event.shiftKey || selectionStart !== selectionEnd) {
        return
      }
      const isRtl = direction() === 'rtl'
      const forwardKey = isRtl ? 'ArrowLeft' : 'ArrowRight'
      const backwardKey = isRtl ? 'ArrowRight' : 'ArrowLeft'
      if (event.key !== backwardKey && selectionStart < textContent.length) {
        return
      }
      if (event.key !== forwardKey && selectionStart > 0) {
        return
      }
    }
    composite.handleKeyDown(event)
  }

  const baseStyle = (): JSX.CSSProperties | undefined => {
    const isExiting = !open() && mounted()
    if (!isExiting) {
      return undefined
    }
    return {
      position: 'absolute',
      top: '0',
      left: '0',
    }
  }

  const rest = omit(props, 'keepMounted', 'ref', 'onFocus', 'onBlur', 'onKeyDown')

  const renderContent = (isHidden: () => boolean): JSX.Element => (
    <NavigationMenuCompositeProvider value={composite}>
      <Render
        defaultTag="div"
        state={state}
        hidden={isHidden() ? true : undefined}
        inert={!open() && mounted() && !focusInside() ? true : undefined}
        data-open={open()}
        data-closed={!open()}
        data-starting-style={contentTransition.transitionStatus() === 'starting'}
        data-ending-style={contentTransition.transitionStatus() === 'ending'}
        data-activation-direction={root.activationDirection() ?? undefined}
        {...rest}
        ref={[props.ref, transitionRef, (node) => setEl(node as HTMLDivElement)]}
        baseStyle={baseStyle()}
        onFocus={composeHandlers(props.onFocus, handleFocus) as ElementPropsOf<'div'>['onFocus']}
        onBlur={composeHandlers(props.onBlur, handleBlur) as ElementPropsOf<'div'>['onBlur']}
        onKeyDown={
          composeHandlers(props.onKeyDown, handleKeyDown) as ElementPropsOf<'div'>['onKeyDown']
        }
      />
    </NavigationMenuCompositeProvider>
  )

  const shouldRenderInline = () => keepMounted() && !portalContainer() && !hasMountedInPortal()

  const shouldRenderInPortal = () => Boolean(portalContainer()) && (mounted() || keepMounted())

  createEffect(
    () => (shouldRenderInline() || shouldRenderInPortal() ? el() : undefined),
    (node) => {
      if (!node) {
        return
      }
      return root.registerContent(item.value, node)
    },
  )

  return (
    <>
      <Show when={shouldRenderInline()}>{renderContent(() => true)}</Show>
      <Show when={shouldRenderInPortal()}>
        <Portal mount={portalContainer()}>
          {renderContent(() => keepMounted() && !mounted())}
        </Portal>
      </Show>
    </>
  )
}

export namespace NavigationMenuContent {
  export type State = NavigationMenuContentState
  export type Props = NavigationMenuContentProps
}

import type { JSX } from '@solidjs/web'
import { createEffect, createMemo, createSignal, omit } from 'solid-js'

import { Render } from '../../internals/render'
import type { BaseUIComponentProps, Orientation } from '../../internals/types'
import { useCarouselRootContext } from '../root/CarouselRootContext'
import type { CarouselSlideRegistration } from '../root/CarouselRootContext'

export interface CarouselItemState extends Record<string, unknown> {
  /**
   * The zero-based index of this slide within the carousel.
   */
  index: number
  /**
   * Whether this slide is the currently active slide.
   */
  active: boolean
  /**
   * Whether this slide is currently visible within the viewport.
   */
  inView: boolean
  /**
   * Whether the carousel is disabled.
   */
  disabled: boolean
  /**
   * The layout and scrolling orientation of the carousel.
   */
  orientation: Orientation
}

export interface CarouselItemProps extends BaseUIComponentProps<'div', CarouselItemState> {}

/**
 * An individual slide inside `Carousel.Track`.
 * Renders a `<div>` element with `role="group"` and `aria-roledescription="slide"`.
 */
export function CarouselItem(props: CarouselItemProps): JSX.Element {
  const root = useCarouselRootContext()

  const [itemEl, setItemEl] = createSignal<HTMLDivElement | null>(null)

  const [focused, setFocused] = createSignal(false)
  const enter = () => setFocused(true)
  const leave = () => setFocused(false)
  const registration: CarouselSlideRegistration = {
    element: () => itemEl() ?? undefined,
  }

  createEffect(
    () => itemEl(),
    (el) => {
      if (!el) {
        return
      }
      el.addEventListener('focusin', enter)
      el.addEventListener('focusout', leave)
      const unregister = root.registerSlide(registration)
      return () => {
        el.removeEventListener('focusin', enter)
        el.removeEventListener('focusout', leave)
        unregister()
      }
    },
  )

  const itemIndex = createMemo(() => root.getSlideIndex(registration))
  const active = (): boolean => {
    const idx = itemIndex()
    if (idx < 0) {
      return false
    }
    const page = root.page()
    return idx >= (root.pages()[page] ?? 0) && idx < (root.pages()[page + 1] ?? root.count())
  }
  const inView = (): boolean => {
    const idx = itemIndex()
    return idx >= 0 && root.isSlideInView(idx)
  }

  const hidden = () => !root.disabled() && !focused() && root.hasVisibility() && !inView()
  const ariaLabel = (): string | JSX.RemoveAttribute => {
    if (props['aria-label'] !== undefined) {
      return props['aria-label']
    }
    const idx = itemIndex()
    const total = root.count()
    if (idx >= 0 && total > 0) {
      return root.getItemAriaLabel(idx, total)
    }
    return undefined
  }

  const state: CarouselItemState = {
    get index() {
      return itemIndex()
    },
    get active() {
      return active()
    },
    get inView() {
      return inView()
    },
    get disabled() {
      return root.disabled()
    },
    get orientation() {
      return root.orientation()
    },
  }

  const baseStyle = (): JSX.CSSProperties => ({
    'scroll-snap-align':
      root.dragFree() || (root.slidesPerPage() !== undefined && !root.pages().includes(itemIndex()))
        ? 'none'
        : root.align(),
    'scroll-snap-stop': root.skipSnaps() ? 'normal' : 'always',
    'flex-shrink': 0,
  })

  const rest = omit(props, 'ref', 'aria-label')

  return (
    <Render
      defaultTag="div"
      state={state}
      baseStyle={baseStyle()}
      inert={hidden()}
      aria-hidden={hidden() ? 'true' : undefined}
      data-first={itemIndex() === 0 ? '' : undefined}
      data-last={itemIndex() >= 0 && itemIndex() === root.count() - 1 ? '' : undefined}
      role="group"
      aria-roledescription="slide"
      aria-label={ariaLabel()}
      data-orientation={root.orientation()}
      data-disabled={root.disabled() ? '' : undefined}
      data-active={active() ? '' : undefined}
      data-in-view={inView() ? '' : undefined}
      data-index={itemIndex() >= 0 ? itemIndex() : undefined}
      ref={[
        props.ref,
        (el: HTMLDivElement) => {
          setItemEl(el)
        },
      ]}
      {...rest}
    />
  )
}

export namespace CarouselItem {
  export type State = CarouselItemState
  export type Props = CarouselItemProps
}

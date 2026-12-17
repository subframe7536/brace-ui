import type { JSX } from '@solidjs/web'
import { Show, createEffect, createMemo, createSignal, omit } from 'solid-js'

import { composeHandlers } from '../../internals/events'
import { Render } from '../../internals/render'
import { createTransitionStatus } from '../../internals/transition-status'
import type { TransitionStatus } from '../../internals/transition-status'
import type { BaseUIComponentProps, ElementPropsOf } from '../../internals/types'
import type { AvatarRootState, ImageLoadingStatus } from '../root/AvatarRoot'
import { useAvatarRootContext } from '../root/AvatarRootContext'

export interface AvatarImageState extends AvatarRootState {
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export interface AvatarImageProps extends BaseUIComponentProps<'img', AvatarImageState> {
  /**
   * Callback fired when the loading status changes.
   */
  onLoadingStatusChange?: ((status: ImageLoadingStatus) => void) | undefined
  /**
   * Whether the image element stays mounted and loads in place instead of being preloaded.
   * Supports `loading="lazy"` and optimized image components.
   * @default false
   */
  keepMounted?: boolean | undefined
}

/**
 * The image to be displayed in the avatar.
 * Renders an `<img>` element.
 *
 * Initial `imageLoadingStatus` is deterministic across SSR and hydration:
 * - `'idle'` during SSR (and before the `<img>` ref attaches when `keepMounted` is `true`)
 * - `'error'` when both `src` and `srcset` are omitted in preload mode
 * - `'loading'` on the client while preloading or before the image completes
 *
 * Documentation: [Base UI Avatar](https://base-ui.com/react/components/avatar)
 */
export function AvatarImage(props: AvatarImageProps): JSX.Element {
  const { setImageLoadingStatus: setRootImageLoadingStatus } = useAvatarRootContext()
  const [imageEl, setImageEl] = createSignal<HTMLImageElement | undefined>()
  let hasMountedImage = false
  const [skipInitialStartingStyle, setSkipInitialStartingStyle] = createSignal(false)

  const keepMounted = () => Boolean(props.keepMounted)

  const derivedKeepMountedStatus = createMemo<ImageLoadingStatus>(() => {
    if (!keepMounted()) {
      return 'idle'
    }
    const image = imageEl()
    void props.src
    void props.srcset
    void props.sizes
    void props.crossorigin
    void props.referrerpolicy
    void props.render
    if (!image) {
      return 'idle'
    }
    if (!image.complete) {
      return 'loading'
    }
    return image.naturalWidth > 0 ? 'loaded' : 'error'
  })

  // Single writable derivation for loading status across preload and `keepMounted` modes.
  // Async `onload` / `onerror` callbacks override the derived status until source inputs change.
  const [imageLoadingStatus, setImageLoadingStatus] = createSignal<ImageLoadingStatus>(() => {
    if (keepMounted()) {
      const image = imageEl()
      void props.src
      void props.srcset
      void props.sizes
      void props.crossorigin
      void props.referrerpolicy
      void props.render
      if (!image) {
        return 'idle'
      }
      if (!image.complete) {
        return 'loading'
      }
      return image.naturalWidth > 0 ? 'loaded' : 'error'
    }

    const src = typeof props.src === 'string' ? props.src : undefined
    const srcset = typeof props.srcset === 'string' ? props.srcset : undefined
    void props.sizes
    void props.crossorigin
    void props.referrerpolicy

    if (!src && !srcset) {
      return 'error'
    }
    if (typeof window === 'undefined' || window.Image === undefined) {
      return 'idle'
    }
    return 'loading'
  })

  // Preload mode: probe the image off-DOM so the element only mounts once loaded.
  createEffect(
    () => ({
      enabled: !keepMounted(),
      src: typeof props.src === 'string' ? props.src : undefined,
      srcset: typeof props.srcset === 'string' ? props.srcset : undefined,
      sizes: typeof props.sizes === 'string' ? props.sizes : undefined,
      crossorigin: typeof props.crossorigin === 'string' ? props.crossorigin : undefined,
      referrerpolicy: typeof props.referrerpolicy === 'string' ? props.referrerpolicy : undefined,
    }),
    ({ enabled, src, srcset, sizes, crossorigin, referrerpolicy }) => {
      if (!enabled || (!src && !srcset)) {
        return
      }

      if (typeof window === 'undefined' || window.Image === undefined) {
        return
      }

      let isMounted = true
      const image = new window.Image()

      const updateStatus = (status: ImageLoadingStatus) => () => {
        if (!isMounted) {
          return
        }
        setImageLoadingStatus(status)
      }

      image.onload = updateStatus('loaded')
      image.onerror = updateStatus('error')
      if (referrerpolicy) {
        image.referrerPolicy = referrerpolicy
      }
      image.crossOrigin = crossorigin === '' ? 'anonymous' : (crossorigin ?? null)
      if (sizes) {
        image.sizes = sizes
      }
      if (srcset) {
        image.srcset = srcset
      }
      if (src) {
        image.src = src
      }

      // Fast path for cached/decoded images
      if (image.complete) {
        if (image.naturalWidth > 0) {
          setSkipInitialStartingStyle(true)
          setImageLoadingStatus('loaded')
        } else {
          setSkipInitialStartingStyle(false)
          setImageLoadingStatus('error')
        }
      } else {
        setSkipInitialStartingStyle(false)
      }

      return () => {
        isMounted = false
        image.onload = null
        image.onerror = null
      }
    },
  )

  createEffect(imageLoadingStatus, (status) => {
    if (status === 'idle') {
      return
    }
    props.onLoadingStatusChange?.(status)
    setRootImageLoadingStatus(status)
    // Reset the root status when this image goes away or reports a new status.
    return () => {
      setRootImageLoadingStatus('idle')
    }
  })

  createEffect(imageLoadingStatus, (status) => {
    if (keepMounted() && (status === 'loading' || status === 'error')) {
      setSkipInitialStartingStyle(false)
    }
  })

  const isVisible = () => imageLoadingStatus() === 'loaded'
  const transition = createTransitionStatus({ open: isVisible, element: imageEl })

  let sawStartingWithSkip = false

  createEffect(
    () => ({
      status: transition.transitionStatus(),
      visible: isVisible(),
      skip: skipInitialStartingStyle(),
    }),
    ({ status, visible, skip }) => {
      if (!skip) {
        sawStartingWithSkip = false
        return
      }
      if (status === 'starting') {
        sawStartingWithSkip = true
        return
      }
      if (status === 'idle' && visible && sawStartingWithSkip) {
        sawStartingWithSkip = false
        setSkipInitialStartingStyle(false)
      }
    },
  )

  const effectiveTransitionStatus = (): TransitionStatus => {
    const status = transition.transitionStatus()
    if (
      (skipInitialStartingStyle() || (keepMounted() && derivedKeepMountedStatus() === 'loaded')) &&
      status === 'starting'
    ) {
      return 'idle'
    }
    return keepMounted() && status === 'ending' ? 'idle' : status
  }

  const state: AvatarImageState = {
    get imageLoadingStatus() {
      return imageLoadingStatus()
    },
    get transitionStatus() {
      return effectiveTransitionStatus()
    },
  }

  const shouldRender = () => keepMounted() || transition.mounted()

  const rest = omit(
    props,
    'ref',
    'onLoadingStatusChange',
    'keepMounted',
    'sizes',
    'srcset',
    'src',
    'aria-hidden',
    'onLoad',
    'onError',
  )

  const sourceProps = (): Partial<Pick<ElementPropsOf<'img'>, 'sizes' | 'srcset' | 'src'>> => {
    const result: Partial<Pick<ElementPropsOf<'img'>, 'sizes' | 'srcset' | 'src'>> = {}
    if (props.sizes !== undefined) {
      result.sizes = props.sizes
    }
    if (props.srcset !== undefined) {
      result.srcset = props.srcset
    }
    if (props.src !== undefined) {
      result.src = props.src
    }
    return result
  }

  return (
    <Show when={shouldRender()}>
      <Render
        defaultTag="img"
        state={state}
        {...rest}
        {...sourceProps()}
        ref={[
          props.ref,
          (node) => {
            if (node && !hasMountedImage) {
              hasMountedImage = true
              if (keepMounted() && node.complete && node.naturalWidth > 0) {
                setSkipInitialStartingStyle(true)
              }
            }
            setImageEl(node)
          },
        ]}
        data-loading={keepMounted() && imageLoadingStatus() === 'loading'}
        data-error={keepMounted() && imageLoadingStatus() === 'error'}
        data-starting-style={effectiveTransitionStatus() === 'starting'}
        data-ending-style={!keepMounted() && transition.transitionStatus() === 'ending'}
        aria-hidden={
          props['aria-hidden'] !== undefined
            ? props['aria-hidden']
            : keepMounted() && imageLoadingStatus() !== 'loaded'
              ? 'true'
              : undefined
        }
        onLoad={composeHandlers(props.onLoad, () => {
          if (keepMounted()) {
            setImageLoadingStatus('loaded')
          }
        })}
        onError={composeHandlers(props.onError, () => {
          if (keepMounted()) {
            setImageLoadingStatus('error')
          }
        })}
      />
    </Show>
  )
}

export namespace AvatarImage {
  export type State = AvatarImageState
  export type Props = AvatarImageProps
}

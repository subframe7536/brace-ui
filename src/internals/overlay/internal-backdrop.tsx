import type { JSX } from '@solidjs/web'

export interface InternalBackdropProps {
  ref?: ((element: HTMLDivElement) => void) | undefined
  /**
   * Makes the backdrop inert, e.g. while the popup plays its exit animation.
   */
  inert?: boolean | undefined
  /**
   * The element to cut out of the backdrop so it stays interactive while the backdrop is present,
   * such as the trigger that toggles the popup.
   */
  cutout?: Element | null | undefined
}

function getCutoutClipPath(cutout: Element | null | undefined): string | undefined {
  if (!cutout) {
    return undefined
  }
  const rect = cutout.getBoundingClientRect()
  return `polygon(0% 0%,100% 0%,100% 100%,0% 100%,0% 0%,${rect.left}px ${rect.top}px,${rect.left}px ${rect.bottom}px,${rect.right}px ${rect.bottom}px,${rect.right}px ${rect.top}px,${rect.left}px ${rect.top}px)`
}

/**
 * A transparent, full-viewport layer rendered behind a modal popup. It swallows pointer
 * interaction with the page underneath, so a press outside the popup closes it without also
 * activating whatever lies beneath.
 * @internal
 */
export function InternalBackdrop(props: InternalBackdropProps): JSX.Element {
  return (
    <div
      ref={props.ref}
      role="presentation"
      // Marks the element for outside-press detection, matching Base UI.
      data-base-ui-inert
      inert={props.inert || undefined}
      style={{
        position: 'fixed',
        inset: 0,
        'user-select': 'none',
        '-webkit-user-select': 'none',
        'clip-path': getCutoutClipPath(props.cutout),
      }}
    />
  )
}

import type { ReferenceElement } from '@floating-ui/dom'
import type { Accessor } from 'solid-js'

import { createContextProvider } from '../../internals/create-context-provider'

export interface ContextMenuRootContextValue {
  anchor: Accessor<ReferenceElement>
  setAnchor: (anchor: ReferenceElement) => void
  getBackdropElement: () => HTMLElement | undefined
  setBackdropElement: (element: HTMLElement | undefined) => void
  /**
   * The internal backdrop the positioner renders behind a modal context menu.
   */
  getInternalBackdropElement: () => HTMLElement | undefined
  setInternalBackdropElement: (element: HTMLElement | undefined) => void
  rootId: Accessor<string>
  preventScroll: Accessor<boolean>
  getInitialCursorPoint: () => { x: number; y: number } | null
  setInitialCursorPoint: (point: { x: number; y: number } | null) => void
}

const [ContextMenuRootProvider, useContextMenuRootContext] =
  createContextProvider<ContextMenuRootContextValue>('ContextMenuRoot')

export function createVirtualAnchor(x: number, y: number, size = 0): ReferenceElement {
  return {
    getBoundingClientRect() {
      return {
        x,
        y,
        top: y,
        left: x,
        right: x + size,
        bottom: y + size,
        width: size,
        height: size,
        toJSON() {
          return this
        },
      } as DOMRect
    },
  }
}

export { ContextMenuRootProvider, useContextMenuRootContext }

export const useOptionalContextMenuRootContext = () => useContextMenuRootContext(true)

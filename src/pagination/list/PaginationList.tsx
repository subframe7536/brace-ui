import type { JSX } from '@solidjs/web'

import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePaginationRootContext } from '../root/PaginationRootContext'
import type { PaginationEntry } from '../utils/range'

export interface PaginationListState extends Record<string, unknown> {
  /**
   * The active 1-indexed page number, clamped to `[1, pageCount]`.
   */
  page: number
  /**
   * The effective total number of pages (at least `1`).
   */
  pageCount: number
  /**
   * Whether the pagination component is disabled.
   */
  disabled: boolean
  /**
   * The computed sequence of page numbers and ellipsis markers.
   */
  readonly items: ReadonlyArray<PaginationEntry>
}

export interface PaginationListProps extends BaseUIComponentProps<'div', PaginationListState> {}

/**
 * Contains the list of pagination controls and page items.
 * Renders a `<div>` element.
 */
export function PaginationList(props: PaginationListProps): JSX.Element {
  const root = usePaginationRootContext()

  const state: PaginationListState = {
    get page() {
      return root.page()
    },
    get pageCount() {
      return root.pageCount()
    },
    get disabled() {
      return root.disabled()
    },
    get items() {
      return root.items()
    },
  }

  return <Render defaultTag="div" state={state} {...props} />
}

export namespace PaginationList {
  export type State = PaginationListState
  export type Props = PaginationListProps
}

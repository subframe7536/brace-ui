import type { JSX } from '@solidjs/web'
import { For } from 'solid-js'
import type { Accessor } from 'solid-js'

import { usePaginationRootContext } from '../root/PaginationRootContext'
import type { PaginationEntry } from '../utils/range'

export interface PaginationItemsProps {
  /**
   * A render function invoked for each computed pagination entry (page number or ellipsis marker).
   * Receives a reactive `index` accessor so retained items observe position shifts
   * without losing DOM identity or focus.
   */
  children: (item: PaginationEntry, index: Accessor<number>) => JSX.Element
}

/**
 * Renders the computed sequence of page items and ellipses for the pagination component.
 * Does not render a DOM element of its own.
 */
export function PaginationItems(props: PaginationItemsProps): JSX.Element {
  const root = usePaginationRootContext()

  return <For each={root.items()}>{(item, index) => <>{props.children(item, index)}</>}</For>
}

export namespace PaginationItems {
  export type Props = PaginationItemsProps
}

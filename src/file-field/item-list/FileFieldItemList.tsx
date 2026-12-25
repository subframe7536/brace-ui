import type { JSX } from '@solidjs/web'
import { For, Show, omit } from 'solid-js'
import type { Accessor } from 'solid-js'

import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { isRenderPropChildren } from '../../internals/utils'
import { useFileFieldRootContext } from '../root/FileFieldRootContext'

export interface FileFieldItemListState extends Record<string, unknown> {
  /**
   * Whether no files are currently selected.
   */
  empty: boolean
  /**
   * The number of currently selected files.
   */
  count: number
  /**
   * Whether the file field is disabled.
   */
  disabled: boolean
}

export interface FileFieldItemListProps extends Omit<
  BaseUIComponentProps<'div', FileFieldItemListState>,
  'children'
> {
  /**
   * The list items, or a render function called for each selected `File` with `(file, index)`.
   */
  children?: JSX.Element | ((file: File, index: Accessor<number>) => JSX.Element)
}

/**
 * A list container for displaying selected files.
 * Supports either standard children or a per-file function child `(file, index) => JSX.Element`.
 * Renders a `<div>` element with `role="list"`.
 */
export function FileFieldItemList(props: FileFieldItemListProps): JSX.Element {
  const root = useFileFieldRootContext()

  const empty = (): boolean => root.state.empty
  const count = (): number => root.files().length
  const disabled = (): boolean => root.state.disabled

  const state: FileFieldItemListState = {
    get empty() {
      return empty()
    },
    get count() {
      return count()
    },
    get disabled() {
      return disabled()
    },
  }

  const rest = omit(props, 'children')

  return (
    <Render
      defaultTag="div"
      role="list"
      state={state}
      data-empty={empty()}
      data-disabled={disabled()}
      {...rest}
    >
      <Show when={isRenderPropChildren(props)} fallback={props.children as JSX.Element}>
        <For each={root.files()}>
          {props.children as (file: File, index: Accessor<number>) => JSX.Element}
        </For>
      </Show>
    </Render>
  )
}

export namespace FileFieldItemList {
  export type State = FileFieldItemListState
  export type Props = FileFieldItemListProps
}

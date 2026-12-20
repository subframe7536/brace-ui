import type { JSX } from '@solidjs/web'
import { merge } from 'solid-js'

import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { useFileFieldItemContext } from '../item/FileFieldItemContext'
import { useFileFieldRootContext } from '../root/FileFieldRootContext'

export interface FileFieldItemNameState extends Record<string, unknown> {
  /**
   * The file's name.
   */
  name: string
  /**
   * Whether the file field is disabled.
   */
  disabled: boolean
}

export interface FileFieldItemNameProps extends BaseUIComponentProps<
  'span',
  FileFieldItemNameState
> {}

/**
 * Displays the name of the file represented by the parent `FileField.Item`.
 * Renders a `<span>` element.
 */
export function FileFieldItemName(props: FileFieldItemNameProps): JSX.Element {
  const root = useFileFieldRootContext()
  const item = useFileFieldItemContext()

  const name = (): string => item.file().name
  const disabled = (): boolean => root.state.disabled

  const state: FileFieldItemNameState = {
    get name() {
      return name()
    },
    get disabled() {
      return disabled()
    },
  }

  const merged = merge(
    {
      get children() {
        return name()
      },
    },
    props,
  )

  return <Render defaultTag="span" state={state} data-disabled={disabled()} {...merged} />
}

export namespace FileFieldItemName {
  export type State = FileFieldItemNameState
  export type Props = FileFieldItemNameProps
}

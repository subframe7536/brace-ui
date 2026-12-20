import type { JSX } from '@solidjs/web'
import { merge } from 'solid-js'

import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { useSelectContext } from '../root/SelectRootContext'

export interface SelectIconState extends Record<string, unknown> {
  open: boolean
}

export interface SelectIconProps extends BaseUIComponentProps<'span', SelectIconState> {}

/**
 * An icon that indicates that the trigger button opens a select.
 * Renders a `<span>` element.
 */
export function SelectIcon(props: SelectIconProps): JSX.Element {
  const ctx = useSelectContext()

  const state: SelectIconState = {
    get open() {
      return ctx.open()
    },
  }

  const merged = merge({ children: '▼' }, props)

  return (
    <Render
      defaultTag="span"
      state={state}
      aria-hidden="true"
      data-popup-open={ctx.open()}
      {...merged}
    />
  )
}

export namespace SelectIcon {
  export type Props = SelectIconProps
  export type State = SelectIconState
}

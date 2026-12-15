import type { JSX } from '@solidjs/web'
import { createEffect, createSignal, omit, onSettled, untrack } from 'solid-js'

import { composeHandlers } from '../../internals/events'
import { useFieldRootContext } from '../../internals/field-root-context'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { VISUALLY_HIDDEN_INPUT_STYLE } from '../../internals/utils'
import { useFileFieldRootContext } from '../root/FileFieldRootContext'

export interface FileFieldHiddenInputState extends Record<string, unknown> {
  /**
   * Whether the file field is disabled.
   */
  disabled: boolean
  /**
   * Whether the file field is required.
   */
  required: boolean
  /**
   * Whether the file field is read-only.
   */
  readOnly: boolean
}

export interface FileFieldHiddenInputProps extends Omit<
  BaseUIComponentProps<'input', FileFieldHiddenInputState>,
  | 'type'
  | 'value'
  | 'defaultValue'
  | 'multiple'
  | 'accept'
  | 'disabled'
  | 'required'
  | 'name'
  | 'form'
> {
  /**
   * Specifies which camera to use for capturing image or video data on supported devices.
   */
  capture?: 'user' | 'environment' | undefined
}

export function syncInputFiles(input: HTMLInputElement, files: ReadonlyArray<File>): void {
  if (files.length === 0) {
    try {
      input.value = ''
    } catch {
      // Ignore in environments where resetting value is restricted.
    }
    if (typeof DataTransfer !== 'undefined') {
      try {
        const dataTransfer = new DataTransfer()
        input.files = dataTransfer.files
      } catch {
        // Graceful fallback when DataTransfer or input.files assignment is unavailable.
      }
    }
    return
  }

  if (typeof DataTransfer !== 'undefined') {
    try {
      const dataTransfer = new DataTransfer()
      for (const file of files) {
        dataTransfer.items.add(file)
      }
      input.files = dataTransfer.files
    } catch {
      // Graceful fallback when DataTransfer or input.files assignment is unavailable.
    }
  }
}

/**
 * A visually hidden native `<input type="file">` synchronized with the selected files
 * for native form submission and reset.
 * Renders an `<input>` element.
 */
export function FileFieldHiddenInput(props: FileFieldHiddenInputProps): JSX.Element {
  const root = useFileFieldRootContext()
  const field = useFieldRootContext(true)

  const [inputEl, setInputEl] = createSignal<HTMLInputElement | null>(null)
  let currentInput: HTMLInputElement | null = null

  onSettled(() => {
    const input = currentInput
    if (!input) {
      return
    }
    root.setInputElement(input)
    field.validation.setInputElement(input)
    return () => {
      if (root.getInputElement() === input) {
        root.setInputElement(null)
      }
      if (field.validation.getInputElement() === input) {
        field.validation.setInputElement(null)
      }
    }
  })

  createEffect(
    () => [inputEl(), root.files()] as const,
    ([input, files]) => {
      if (!input) {
        return
      }
      syncInputFiles(input, files)
    },
  )

  createEffect(
    () => [inputEl(), root.directory()] as const,
    ([input, isDirectory]) => {
      if (!input) {
        return
      }
      input.webkitdirectory = isDirectory
      if (isDirectory) {
        input.setAttribute('webkitdirectory', '')
        input.setAttribute('directory', '')
      } else {
        input.removeAttribute('webkitdirectory')
        input.removeAttribute('directory')
      }
    },
  )

  const handleChange = (event: Event): void => {
    const input = event.currentTarget as HTMLInputElement
    const selectedFiles = input.files ? Array.from(input.files) : []
    if (selectedFiles.length > 0) {
      root.addFiles(selectedFiles, 'input-change', event, input)
    }
    // Re-sync input.files with committed state in case files were rejected or canceled.
    syncInputFiles(input, untrack(root.files))
  }

  const state: FileFieldHiddenInputState = {
    get disabled() {
      return root.state.disabled
    },
    get required() {
      return root.state.required
    },
    get readOnly() {
      return root.state.readOnly
    },
  }

  const rest = omit(props, 'id', 'tabindex', 'aria-hidden', 'ref', 'onChange')

  return (
    <Render
      defaultTag="input"
      state={state}
      baseStyle={VISUALLY_HIDDEN_INPUT_STYLE}
      type="file"
      id={props.id ?? root.inputId()}
      name={root.name()}
      form={root.form()}
      accept={root.acceptString()}
      multiple={root.multiple() || undefined}
      disabled={root.state.disabled || undefined}
      required={root.state.required || undefined}
      tabindex={props.tabindex ?? -1}
      aria-hidden={props['aria-hidden'] ?? 'true'}
      {...rest}
      ref={[
        props.ref,
        (el) => {
          currentInput = el as HTMLInputElement
          setInputEl(currentInput)
        },
      ]}
      onChange={composeHandlers(
        props.onChange as JSX.EventHandlerUnion<HTMLInputElement, Event> | undefined,
        handleChange,
      )}
    />
  )
}

export namespace FileFieldHiddenInput {
  export type State = FileFieldHiddenInputState
  export type Props = FileFieldHiddenInputProps
}

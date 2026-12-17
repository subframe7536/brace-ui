import type { Accessor } from 'solid-js'

import { createContextProvider } from '../../internals/create-context-provider'

import type { FileFieldRoot } from './FileFieldRoot'

export interface FileFieldRootContextValue {
  /**
   * The Root's reactive state object shared across all FileField parts.
   */
  state: FileFieldRoot.State
  /**
   * Reactive accessor returning the currently selected files.
   */
  files: Accessor<Array<File>>
  /**
   * The resolved `id` for the hidden file `<input>`.
   */
  inputId: Accessor<string>
  /**
   * Effective field `name` for form submission.
   */
  name: Accessor<string | undefined>
  /**
   * Associated form `id`, if provided.
   */
  form: Accessor<string | undefined>
  /**
   * Normalized comma-separated `accept` string for `<input type="file">`.
   */
  acceptString: Accessor<string | undefined>
  /**
   * Parsed lowercase `accept` tokens for drag/drop and file validation.
   */
  acceptTokens: Accessor<Array<string>>
  /**
   * Whether multiple files may be selected.
   */
  multiple: Accessor<boolean>
  /**
   * Whether directory selection and recursive folder drops are enabled.
   */
  directory: Accessor<boolean>
  /**
   * Maximum number of allowed files, if configured.
   */
  maxFiles: Accessor<number | undefined>
  /**
   * Opens the native file picker dialog by clicking the hidden `<input type="file">`.
   */
  openFilePicker: () => void
  /**
   * Validates and adds incoming files, firing `onReject` and/or `onValueChange`.
   */
  /**
   * Starts an asynchronous selection batch and returns a token used to detect stale/superseded results.
   */
  beginAsyncSelection: () => number
  addFiles: (
    incomingFiles: ReadonlyArray<File>,
    reason: FileFieldRoot.ChangeEventReason,
    event: Event,
    trigger?: Element,
    asyncToken?: number,
    readErrors?: ReadonlyArray<FileFieldRoot.ReadError>,
  ) => void
  /**
   * Removes a specific file from the selected file list.
   */
  removeFile: (
    file: File,
    reason: FileFieldRoot.ChangeEventReason,
    event: Event,
    trigger?: Element,
  ) => void
  /**
   * Clears all selected files.
   */
  clearFiles: (reason: FileFieldRoot.ChangeEventReason, event: Event, trigger?: Element) => void
  /**
   * Updates the drag state reported by `FileField.Dropzone`.
   */
  setDragState: (dragging: boolean, dragValid: boolean, dragInvalid: boolean) => void
  /**
   * Registers the hidden `<input type="file">` element.
   */
  getInputElement: () => HTMLInputElement | null
  setInputElement: (element: HTMLInputElement | null) => void
  /**
   * Registers the primary interactive dropzone or control element for focus management.
   */
  getControlElement: () => HTMLElement | null
  setControlElement: (element: HTMLElement | null) => void
}

export const [FileFieldRootContextProvider, useFileFieldRootContext] =
  createContextProvider<FileFieldRootContextValue>('FileFieldRoot')

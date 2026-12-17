import type { JSX } from '@solidjs/web'
import { onCleanup, Show, createSignal, omit, untrack } from 'solid-js'

import { useFieldsetRootContext } from '../../fieldset/root/FieldsetRootContext'
import { createControllableValue } from '../../internals/controllable-value'
import { createChangeEventDetails } from '../../internals/event-details'
import type { BaseUIChangeEventDetails } from '../../internals/event-details'
import {
  createFieldValueSync,
  useFieldRootContext,
  useRegisterFieldControl,
} from '../../internals/field-root-context'
import type { FieldRootState } from '../../internals/field-root-context'
import { useFormContext } from '../../internals/form-context'
import { createFormResetListener, getResetFormFromEvent } from '../../internals/form-reset'
import {
  LabelableProvider,
  useLabelableContext,
  useLabelableId,
} from '../../internals/labelable-provider'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { VISUALLY_HIDDEN_STYLE, mergeGetterState } from '../../internals/utils'
import { syncInputFiles } from '../hidden-input/FileFieldHiddenInput'
import {
  areFileArraysEqual,
  normalizeAccept,
  parseAcceptTokens,
  validateFiles,
} from '../utils/validate'
import type { FileFieldRejection, FileFieldRejectionReason } from '../utils/validate'

import { FileFieldRootContextProvider } from './FileFieldRootContext'
import type { FileFieldRootContextValue } from './FileFieldRootContext'

export type FileFieldRootChangeEventReason =
  | 'input-change'
  | 'drop'
  | 'paste'
  | 'item-delete'
  | 'clear-press'
  | 'form-reset'
  | 'none'

export type FileFieldRootChangeEventDetails =
  BaseUIChangeEventDetails<FileFieldRoot.ChangeEventReason>

export type FileFieldRootRejectionReason = FileFieldRejectionReason

export type FileFieldRootFileRejection = FileFieldRejection

export interface FileFieldRootReadError {
  /**
   * Relative path of the file or directory entry that failed to read.
   */
  path: string
  /**
   * Underlying error reported while reading the dropped filesystem entry.
   */
  cause: unknown
}

export type FileFieldRootAnnouncementEvent =
  | {
      type: 'add'
      accepted: Array<File>
      rejected: Array<FileFieldRejection>
      readErrorCount?: number | undefined
      files: Array<File>
      reason: FileFieldRootChangeEventReason
    }
  | {
      type: 'reject'
      accepted: Array<File>
      rejected: Array<FileFieldRejection>
      readErrorCount?: number | undefined
      files: Array<File>
      reason: FileFieldRootChangeEventReason
    }
  | {
      type: 'read-error'
      readErrorCount: number
      files: Array<File>
      reason: FileFieldRootChangeEventReason
    }
  | {
      type: 'remove'
      file: File
      files: Array<File>
      reason: FileFieldRootChangeEventReason
    }
  | {
      type: 'clear'
      clearedCount: number
      files: Array<File>
      reason: FileFieldRootChangeEventReason
    }
  | {
      type: 'reset'
      files: Array<File>
      reason: FileFieldRootChangeEventReason
    }

function formatReadErrorPart(count: number): string {
  return count === 1 ? '1 file failed to read.' : `${count} files failed to read.`
}

function defaultGetAnnouncement(event: FileFieldRootAnnouncementEvent): string {
  switch (event.type) {
    case 'add': {
      const firstAccepted = event.accepted[0]
      const parts = [
        event.accepted.length === 1 && firstAccepted
          ? `Added ${firstAccepted.name}.`
          : `Added ${event.accepted.length} files.`,
      ]
      if (event.rejected.length > 0) {
        parts.push(
          event.rejected.length === 1
            ? '1 file rejected.'
            : `${event.rejected.length} files rejected.`,
        )
      }
      if (event.readErrorCount && event.readErrorCount > 0) {
        parts.push(formatReadErrorPart(event.readErrorCount))
      }
      return parts.join(' ')
    }
    case 'reject': {
      const firstRejected = event.rejected[0]
      const rejectedPart =
        event.rejected.length === 1 && firstRejected
          ? firstRejected.message
            ? `Rejected ${firstRejected.file.name}: ${firstRejected.message}.`
            : `Rejected ${firstRejected.file.name}.`
          : `${event.rejected.length} files rejected.`
      if (event.readErrorCount && event.readErrorCount > 0) {
        return `${rejectedPart} ${formatReadErrorPart(event.readErrorCount)}`
      }
      return rejectedPart
    }
    case 'read-error':
      return formatReadErrorPart(event.readErrorCount)
    case 'remove':
      return `Removed ${event.file.name}.`
    case 'clear':
      return event.clearedCount === 1 ? 'Cleared 1 file.' : `Cleared ${event.clearedCount} files.`
    case 'reset':
      return 'Reset file selection.'
  }
}

export interface FileFieldRootState extends FieldRootState, Record<string, unknown> {
  /**
   * The currently selected files.
   */
  files: Array<File>
  /**
   * Whether the file field should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the user should be unable to modify the selected files.
   */
  readOnly: boolean
  /**
   * Whether the user must select at least one file before submitting a form.
   */
  required: boolean
  /**
   * Whether no files are currently selected.
   */
  empty: boolean
  /**
   * Whether files are currently being dragged over the dropzone.
   */
  dragging: boolean
  /**
   * Whether the dragged files appear valid according to the field's constraints.
   */
  dragValid: boolean
  /**
   * Whether the dragged files appear invalid according to the field's constraints.
   */
  dragInvalid: boolean
}

export interface FileFieldRootProps extends Omit<
  BaseUIComponentProps<'div', FileFieldRootState>,
  'onChange'
> {
  /**
   * The controlled list of selected files.
   *
   * To render an uncontrolled file field, use the `defaultValue` prop instead.
   */
  value?: ReadonlyArray<File> | undefined
  /**
   * The uncontrolled initial list of selected files.
   *
   * To render a controlled file field, use the `value` prop instead.
   * @default []
   */
  defaultValue?: ReadonlyArray<File> | undefined
  /**
   * Callback fired when the selected files change.
   * Call `eventDetails.cancel()` to prevent the change.
   */
  onValueChange?:
    | ((files: Array<File>, eventDetails: FileFieldRoot.ChangeEventDetails) => void)
    | undefined
  /**
   * Callback fired when one or more incoming files fail validation.
   */
  onReject?:
    | ((
        rejections: Array<FileFieldRoot.FileRejection>,
        eventDetails: FileFieldRoot.ChangeEventDetails,
      ) => void)
    | undefined
  /**
   * Callback fired when one or more dropped filesystem entries fail to read.
   * Call `eventDetails.cancel()` to reject the entire drop instead of committing
   * the readable subset.
   */
  onReadError?:
    | ((
        errors: Array<FileFieldRoot.ReadError>,
        eventDetails: FileFieldRoot.ChangeEventDetails,
      ) => void)
    | undefined
  /**
   * Accepted file types as a comma-separated string or array of MIME types / extensions
   * (for example, `'image/*'` or `['.png', '.jpg', 'application/pdf']`).
   */
  accept?: string | ReadonlyArray<string> | undefined
  /**
   * Whether multiple files can be selected.
   * When `false`, selecting a new file replaces the current file.
   * @default false
   */
  multiple?: boolean | undefined
  /**
   * Whether the user can select a directory instead of individual files.
   * Applies `webkitdirectory` to the hidden file input and recursively traverses
   * dropped directory entries when supported by the browser.
   * @default false
   */
  directory?: boolean | undefined
  /**
   * Maximum number of files allowed.
   */
  maxFiles?: number | undefined
  /**
   * Maximum allowed file size in bytes.
   */
  maxSize?: number | undefined
  /**
   * Minimum allowed file size in bytes.
   */
  minSize?: number | undefined
  /**
   * Custom per-file validator. Return a non-empty error message string to reject the file
   * with reason `'custom'`, or `null`/`undefined` to accept it.
   */
  validate?: ((file: File) => string | null | undefined) | undefined
  /**
   * Whether duplicate files (matching name, size, type, and lastModified) are allowed.
   * @default false
   */
  allowDuplicates?: boolean | undefined
  /**
   * Customizes the live-region announcement text produced for `FileField.Announcement`
   * when files are added, rejected, removed, cleared, or reset.
   * Return `null` or `''` to suppress an announcement.
   */
  announcement?: ((event: FileFieldRoot.AnnouncementEvent) => string | null | undefined) | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to add, remove, or clear files.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the user must select a file before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * Identifies the field when a form is submitted.
   */
  name?: string | undefined
  /**
   * Identifies the form that owns the hidden file input.
   * Useful when the file field is rendered outside the `<form>` element.
   */
  form?: string | undefined
  /**
   * The `id` applied to the hidden `<input type="file">` element.
   */
  id?: string | undefined
}

const compensatedFormDataInputs = new WeakMap<FormData, WeakSet<HTMLInputElement>>()

function isFileInputDisabled(el: HTMLInputElement): boolean {
  return el.disabled || (typeof el.matches === 'function' && el.matches(':disabled'))
}

const EMPTY_FILES: Array<File> = []

function FileFieldRootInner(props: FileFieldRootProps): JSX.Element {
  const fieldset = useFieldsetRootContext(true)
  const field = useFieldRootContext(true)
  const formContext = useFormContext()

  const disabled = (): boolean =>
    Boolean(fieldset?.disabled() || field.disabled() || props.disabled)
  const readOnly = (): boolean => Boolean(props.readOnly)
  const required = (): boolean => Boolean(props.required)
  const name = (): string | undefined => field.name() ?? props.name
  const form = (): string | undefined => props.form
  const multiple = (): boolean => Boolean(props.multiple)
  const directory = (): boolean => Boolean(props.directory)
  const maxFiles = (): number | undefined => props.maxFiles
  const acceptString = (): string | undefined => normalizeAccept(props.accept)
  const acceptTokens = (): Array<string> => parseAcceptTokens(props.accept)

  const inputId = useLabelableId({ id: () => props.id })

  const initialFiles = untrack(() => (props.defaultValue ? [...props.defaultValue] : EMPTY_FILES))

  const [files, setFiles] = createControllableValue<Array<File>, FileFieldRoot.ChangeEventDetails>({
    value: () => (props.value !== undefined ? [...props.value] : undefined),
    defaultValue: () => initialFiles,
    onChange: (nextFiles, eventDetails) => {
      props.onValueChange?.(nextFiles, eventDetails)
    },
    equals: areFileArraysEqual,
  })

  const [dragging, setDragging] = createSignal(false)
  const [dragValid, setDragValid] = createSignal(false)
  const [dragInvalid, setDragInvalid] = createSignal(false)
  const [announcement, setAnnouncement] = createSignal('')

  const [rootElement, setRootElement] = createSignal<HTMLDivElement | null>(null)
  const [inputElement, setInputElementSignal] = createSignal<HTMLInputElement | null>(null)
  let inputEl: HTMLInputElement | null = null
  let controlEl: HTMLElement | null = null

  const empty = (): boolean => files().length === 0

  const announce = (event: FileFieldRootAnnouncementEvent): void => {
    const message = props.announcement ? props.announcement(event) : defaultGetAnnouncement(event)
    if (message === null || message === undefined) {
      return
    }
    setAnnouncement(message)
  }

  const setDragState = (
    nextDragging: boolean,
    nextDragValid: boolean,
    nextDragInvalid: boolean,
  ): void => {
    setDragging(nextDragging)
    setDragValid(nextDragValid)
    setDragInvalid(nextDragInvalid)
  }

  const openFilePicker = (): void => {
    if (untrack(disabled) || untrack(readOnly)) {
      return
    }
    inputEl?.click()
  }

  let disposed = false
  let selectionEpoch = 0
  let cleanupPendingResetFormData: (() => void) | null = null

  onCleanup(() => {
    disposed = true
    selectionEpoch += 1
    cleanupPendingResetFormData?.()
    cleanupPendingResetFormData = null
  })

  const beginAsyncSelection = (): number => {
    if (!untrack(multiple)) {
      selectionEpoch += 1
    }
    return selectionEpoch
  }

  const addFiles = (
    incomingFiles: ReadonlyArray<File>,
    reason: FileFieldRoot.ChangeEventReason,
    event: Event,
    trigger?: Element,
    asyncToken?: number,
    readErrors?: ReadonlyArray<FileFieldRoot.ReadError>,
  ): void => {
    const errors = readErrors ? [...readErrors] : []
    if (
      disposed ||
      untrack(disabled) ||
      untrack(readOnly) ||
      (incomingFiles.length === 0 && errors.length === 0)
    ) {
      return
    }
    if (asyncToken !== undefined) {
      if (asyncToken !== selectionEpoch) {
        return
      }
    } else if (!untrack(multiple)) {
      selectionEpoch += 1
    }

    const expectedEpoch = selectionEpoch
    const eventDetails = createChangeEventDetails(reason, event, trigger)

    if (errors.length > 0) {
      props.onReadError?.(errors, eventDetails)
      if (
        disposed ||
        untrack(disabled) ||
        untrack(readOnly) ||
        selectionEpoch !== expectedEpoch ||
        eventDetails.isCanceled
      ) {
        return
      }
    }

    const readErrorCount = errors.length > 0 ? errors.length : undefined
    const currentFiles = untrack(files)

    if (incomingFiles.length === 0) {
      if (readErrorCount) {
        announce({
          type: 'read-error',
          readErrorCount,
          files: currentFiles,
          reason,
        })
      }
      return
    }

    const { accepted, rejected, nextFiles } = validateFiles(incomingFiles, currentFiles, {
      accept: props.accept,
      multiple: props.multiple,
      directory: props.directory,
      maxFiles: props.maxFiles,
      maxSize: props.maxSize,
      minSize: props.minSize,
      validate: props.validate,
      allowDuplicates: props.allowDuplicates,
    })

    if (rejected.length > 0) {
      props.onReject?.(rejected, eventDetails)
      if (disposed || untrack(disabled) || untrack(readOnly) || selectionEpoch !== expectedEpoch) {
        return
      }
    }

    if (accepted.length > 0 && !eventDetails.isCanceled) {
      setFiles(nextFiles, eventDetails)
      if (!eventDetails.isCanceled && !disposed && selectionEpoch === expectedEpoch) {
        announce({
          type: 'add',
          accepted,
          rejected,
          readErrorCount,
          files: nextFiles,
          reason,
        })
      }
    } else if (rejected.length > 0 && !eventDetails.isCanceled) {
      announce({
        type: 'reject',
        accepted: [],
        rejected,
        readErrorCount,
        files: currentFiles,
        reason,
      })
    } else if (readErrorCount && !eventDetails.isCanceled) {
      announce({
        type: 'read-error',
        readErrorCount,
        files: currentFiles,
        reason,
      })
    }
  }

  const removeFile = (
    fileToRemove: File,
    reason: FileFieldRoot.ChangeEventReason,
    event: Event,
    trigger?: Element,
  ): void => {
    if (untrack(disabled) || untrack(readOnly)) {
      return
    }

    const currentFiles = untrack(files)
    const index = currentFiles.indexOf(fileToRemove)
    if (index === -1) {
      return
    }

    const nextFiles = currentFiles.filter((_, i) => i !== index)
    const eventDetails = createChangeEventDetails(reason, event, trigger)
    setFiles(nextFiles, eventDetails)
    if (!eventDetails.isCanceled) {
      announce({
        type: 'remove',
        file: fileToRemove,
        files: nextFiles,
        reason,
      })
    }
  }

  const clearFiles = (
    reason: FileFieldRoot.ChangeEventReason,
    event: Event,
    trigger?: Element,
  ): void => {
    if (untrack(disabled) || untrack(readOnly)) {
      return
    }
    selectionEpoch += 1

    const currentFiles = untrack(files)
    if (currentFiles.length === 0) {
      return
    }

    const eventDetails = createChangeEventDetails(reason, event, trigger)
    setFiles([], eventDetails)
    if (!eventDetails.isCanceled) {
      announce({
        type: 'clear',
        clearedCount: currentFiles.length,
        files: [],
        reason,
      })
    }
  }

  useRegisterFieldControl({
    enabled: () => true,
    id: inputId,
    name,
    form,
    value: files,
    getControlElement: () => controlEl ?? inputEl ?? untrack(rootElement),
    getValue: () => untrack(files),
  })

  createFieldValueSync<Array<File>>({
    value: files,
    name,
    getControlElement: () => untrack(inputElement),
    equals: areFileArraysEqual,
    isFilled: (current) => current.length > 0,
    isDirty: (current, initial) => {
      const baseline = Array.isArray(initial) ? (initial as Array<File>) : EMPTY_FILES
      return !areFileArraysEqual(current, baseline)
    },
  })

  const preserveFileInputOnReset = (
    retainedFiles: ReadonlyArray<File>,
    resetForm: HTMLFormElement | null,
  ): void => {
    const input = untrack(inputElement)
    if (!input || retainedFiles.length === 0) {
      return
    }
    if (resetForm && input.form !== resetForm) {
      return
    }
    const filesToRestore = [...retainedFiles]
    cleanupPendingResetFormData?.()
    cleanupPendingResetFormData = null

    let active = true
    let timeoutId: ReturnType<typeof setTimeout> | undefined
    const isSnapshotCurrent = (): boolean => areFileArraysEqual(untrack(files), filesToRestore)

    const cleanup = (): void => {
      if (!active) {
        return
      }
      active = false
      if (timeoutId !== undefined) {
        clearTimeout(timeoutId)
        timeoutId = undefined
      }
      if (resetForm) {
        resetForm.removeEventListener('formdata', onFormData)
      }
      if (cleanupPendingResetFormData === cleanup) {
        cleanupPendingResetFormData = null
      }
    }

    const onFormData = (fdEvent: FormDataEvent): void => {
      if (
        !active ||
        disposed ||
        isFileInputDisabled(input) ||
        (resetForm && input.form !== resetForm)
      ) {
        return
      }
      if (!isSnapshotCurrent()) {
        cleanup()
        return
      }
      if (!input.files || input.files.length > 0) {
        return
      }
      const fieldName = input.name
      let compensated = compensatedFormDataInputs.get(fdEvent.formData)
      if (!compensated) {
        compensated = new WeakSet<HTMLInputElement>()
        compensatedFormDataInputs.set(fdEvent.formData, compensated)
      }
      let emptyIndex = 0
      if (fieldName && resetForm) {
        for (const el of Array.from(resetForm.elements)) {
          if (el === input) {
            break
          }
          if (
            el instanceof HTMLInputElement &&
            el.type === 'file' &&
            el.name === fieldName &&
            !isFileInputDisabled(el) &&
            !compensated.has(el) &&
            el.files?.length === 0
          ) {
            emptyIndex += 1
          }
        }
      }
      compensated.add(input)
      syncInputFiles(input, filesToRestore)
      cleanup()
      if (fieldName) {
        const existingValues = fdEvent.formData.getAll(fieldName)
        const nextValues: Array<FormDataEntryValue> = []
        let seenEmpty = 0
        let replaced = false
        for (const entry of existingValues) {
          if (!replaced && entry instanceof File && entry.name === '' && entry.size === 0) {
            if (seenEmpty === emptyIndex) {
              nextValues.push(...filesToRestore)
              replaced = true
              continue
            }
            seenEmpty += 1
          }
          nextValues.push(entry)
        }
        if (!replaced) {
          nextValues.push(...filesToRestore)
        }
        fdEvent.formData.delete(fieldName)
        for (const value of nextValues) {
          fdEvent.formData.append(fieldName, value)
        }
      }
    }

    if (resetForm) {
      resetForm.addEventListener('formdata', onFormData)
    }
    cleanupPendingResetFormData = cleanup

    const restoreIfCleared = (finalPass: boolean): void => {
      if (!active || disposed) {
        cleanup()
        return
      }
      if (!isSnapshotCurrent()) {
        cleanup()
        return
      }
      if (input.files && input.files.length === 0) {
        syncInputFiles(input, filesToRestore)
        cleanup()
        return
      }
      if (finalPass) {
        cleanup()
      }
    }

    queueMicrotask(() => {
      restoreIfCleared(false)
    })
    timeoutId = setTimeout(() => {
      timeoutId = undefined
      restoreIfCleared(true)
    }, 0)
  }

  createFormResetListener(
    () => inputElement() ?? rootElement(),
    (event) => {
      const resetForm = getResetFormFromEvent(event)
      const currentFiles = untrack(files)
      if (untrack(() => props.value !== undefined)) {
        preserveFileInputOnReset(currentFiles, resetForm)
        return
      }
      selectionEpoch += 1
      if (
        currentFiles.length === initialFiles.length &&
        currentFiles.every((f, i) => f === initialFiles[i])
      ) {
        preserveFileInputOnReset(currentFiles, resetForm)
        return
      }
      const eventDetails = createChangeEventDetails('form-reset', event)
      const resetFiles = [...initialFiles]
      setFiles(resetFiles, eventDetails)
      if (eventDetails.isCanceled) {
        preserveFileInputOnReset(currentFiles, resetForm)
        return
      }
      preserveFileInputOnReset(resetFiles, resetForm)
      formContext.clearErrors(untrack(name), untrack(inputElement))
      field.setDirty(false)
      field.setTouched(false)
      announce({
        type: 'reset',
        files: resetFiles,
        reason: 'form-reset',
      })
    },
    form,
  )

  const state: FileFieldRootState = mergeGetterState(field.state, {
    get files() {
      return files()
    },
    get disabled() {
      return disabled()
    },
    get readOnly() {
      return readOnly()
    },
    get required() {
      return required()
    },
    get empty() {
      return empty()
    },
    get dragging() {
      return dragging()
    },
    get dragValid() {
      return dragValid()
    },
    get dragInvalid() {
      return dragInvalid()
    },
  })

  const contextValue: FileFieldRootContextValue = {
    state,
    files,
    inputId,
    name,
    form,
    acceptString,
    acceptTokens,
    multiple,
    directory,
    maxFiles,
    openFilePicker,
    beginAsyncSelection,
    addFiles,
    removeFile,
    clearFiles,
    setDragState,
    getInputElement: () => inputEl,
    setInputElement: (element) => {
      inputEl = element
      setInputElementSignal(element)
    },
    getControlElement: () => controlEl,
    setControlElement: (element) => {
      controlEl = element
    },
  }

  const rest = omit(
    props,
    'value',
    'defaultValue',
    'onValueChange',
    'onReject',
    'onReadError',
    'accept',
    'multiple',
    'directory',
    'maxFiles',
    'maxSize',
    'minSize',
    'validate',
    'allowDuplicates',
    'announcement',
    'disabled',
    'readOnly',
    'required',
    'name',
    'form',
    'id',
    'ref',
    'children',
  )

  return (
    <FileFieldRootContextProvider value={contextValue}>
      <Render
        defaultTag="div"
        state={state}
        data-disabled={disabled()}
        data-readonly={readOnly()}
        data-required={required()}
        data-empty={empty()}
        data-dragging={dragging()}
        data-valid={state.valid === true}
        data-invalid={state.valid === false}
        data-touched={state.touched}
        data-dirty={state.dirty}
        data-filled={state.filled}
        data-focused={state.focused}
        {...rest}
        ref={[props.ref, (el) => setRootElement(el as HTMLDivElement)]}
      >
        {props.children}
        <div role="status" aria-live="polite" aria-atomic="true" style={VISUALLY_HIDDEN_STYLE}>
          {announcement()}
        </div>
      </Render>
    </FileFieldRootContextProvider>
  )
}

/**
 * Groups all parts of the file field and manages file selection, validation, and form integration.
 * Renders a `<div>` element.
 */
export function FileFieldRoot(props: FileFieldRootProps): JSX.Element {
  const parentLabelable = useLabelableContext()
  return (
    <Show
      when={parentLabelable.hasProvider}
      fallback={
        <LabelableProvider>
          <FileFieldRootInner {...props} />
        </LabelableProvider>
      }
    >
      <FileFieldRootInner {...props} />
    </Show>
  )
}

export namespace FileFieldRoot {
  export type State = FileFieldRootState
  export type Props = FileFieldRootProps
  export type ChangeEventReason = FileFieldRootChangeEventReason
  export type ChangeEventDetails = FileFieldRootChangeEventDetails
  export type RejectionReason = FileFieldRootRejectionReason
  export type FileRejection = FileFieldRootFileRejection
  export type ReadError = FileFieldRootReadError
  export type AnnouncementEvent = FileFieldRootAnnouncementEvent
}

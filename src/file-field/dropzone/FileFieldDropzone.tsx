import type { JSX } from '@solidjs/web'
import { createEffect, createSignal, omit, untrack } from 'solid-js'

import { composeHandlers } from '../../internals/events'
import {
  resolveFieldAriaProps,
  useFieldRootContext,
  useSetFieldFocused,
} from '../../internals/field-root-context'
import { useLabelableContext } from '../../internals/labelable-provider'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import type { FileFieldRoot } from '../root/FileFieldRoot'
import { useFileFieldRootContext } from '../root/FileFieldRootContext'
import { matchesDraggedItemType } from '../utils/validate'

const INTERACTIVE_SELECTOR = 'button,input,select,textarea,a[href],label,[role="button"]'

const handledPasteEvents = new WeakSet<Event>()

function isEditableTarget(target: EventTarget | null): boolean {
  const element =
    target instanceof Element ? target : target instanceof Node ? target.parentElement : null
  if (!element) {
    return false
  }
  const tagName = element.tagName
  if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') {
    return true
  }
  if ((element as HTMLElement).isContentEditable) {
    return true
  }
  const contentEditable = element.closest('[contenteditable]')
  if (contentEditable) {
    const value = contentEditable.getAttribute('contenteditable')
    return value === '' || value?.toLowerCase() !== 'false'
  }
  return false
}

function getPastedFiles(clipboardData: DataTransfer | null): Array<File> {
  if (!clipboardData) {
    return []
  }
  if (clipboardData.files && clipboardData.files.length > 0) {
    return Array.from(clipboardData.files)
  }
  if (clipboardData.items && clipboardData.items.length > 0) {
    const files: Array<File> = []
    for (const item of Array.from(clipboardData.items)) {
      if (item.kind === 'file' && typeof item.getAsFile === 'function') {
        const file = item.getAsFile()
        if (file) {
          files.push(file)
        }
      }
    }
    return files
  }
  return []
}

interface WebkitFileSystemEntry {
  isFile: boolean
  isDirectory: boolean
  name?: string
  fullPath?: string
}

interface WebkitFileSystemFileEntry extends WebkitFileSystemEntry {
  isFile: true
  isDirectory: false
  file: (successCallback: (file: File) => void, errorCallback?: (error: unknown) => void) => void
}

interface WebkitFileSystemDirectoryReader {
  readEntries: (
    successCallback: (entries: Array<WebkitFileSystemEntry>) => void,
    errorCallback?: (error: unknown) => void,
  ) => void
}

interface WebkitFileSystemDirectoryEntry extends WebkitFileSystemEntry {
  isFile: false
  isDirectory: true
  createReader: () => WebkitFileSystemDirectoryReader
}

type DataTransferItemWithEntry = Omit<DataTransferItem, 'webkitGetAsEntry'> & {
  webkitGetAsEntry?: () => WebkitFileSystemEntry | null
}

interface CollectedEntryResult {
  files: Array<File>
  errors: Array<FileFieldRoot.ReadError>
}

function resolveEntryPath(entry: WebkitFileSystemEntry, parentPath: string): string {
  const fromFullPath = entry.fullPath?.replace(/^\/+/, '')
  if (fromFullPath) {
    return fromFullPath
  }
  const name = entry.name ?? ''
  return parentPath && name ? `${parentPath}/${name}` : name || parentPath
}

function readAllDirectoryEntries(
  reader: WebkitFileSystemDirectoryReader,
  dirPath: string,
): Promise<{
  entries: Array<WebkitFileSystemEntry>
  errors: Array<FileFieldRoot.ReadError>
}> {
  return new Promise((resolve) => {
    const all: Array<WebkitFileSystemEntry> = []
    const readBatch = (): void => {
      try {
        reader.readEntries(
          (batch) => {
            if (batch.length === 0) {
              resolve({ entries: all, errors: [] })
              return
            }
            all.push(...batch)
            readBatch()
          },
          (cause) => resolve({ entries: all, errors: [{ path: dirPath, cause }] }),
        )
      } catch (error) {
        resolve({ entries: all, errors: [{ path: dirPath, cause: error }] })
      }
    }
    readBatch()
  })
}

async function collectFilesFromEntry(
  entry: WebkitFileSystemEntry,
  parentPath = '',
): Promise<CollectedEntryResult> {
  const entryPath = resolveEntryPath(entry, parentPath)

  if (entry.isFile) {
    const fileEntry = entry as WebkitFileSystemFileEntry
    return new Promise((resolve) => {
      try {
        fileEntry.file(
          (file) => {
            if (entryPath && !file.webkitRelativePath) {
              try {
                Object.defineProperty(file, 'webkitRelativePath', {
                  value: entryPath,
                  configurable: true,
                })
              } catch {
                // Ignore if webkitRelativePath is non-configurable.
              }
            }
            resolve({ files: [file], errors: [] })
          },
          (cause) => resolve({ files: [], errors: [{ path: entryPath, cause }] }),
        )
      } catch (error) {
        resolve({ files: [], errors: [{ path: entryPath, cause: error }] })
      }
    })
  }

  if (entry.isDirectory) {
    const dirEntry = entry as WebkitFileSystemDirectoryEntry
    let reader: WebkitFileSystemDirectoryReader
    try {
      reader = dirEntry.createReader()
    } catch (error) {
      return { files: [], errors: [{ path: entryPath, cause: error }] }
    }
    const { entries: children, errors: dirErrors } = await readAllDirectoryEntries(
      reader,
      entryPath,
    )
    const nested = await Promise.all(
      children.map((child) => collectFilesFromEntry(child, entryPath)),
    )
    return {
      files: nested.flatMap((result) => result.files),
      errors: [...dirErrors, ...nested.flatMap((result) => result.errors)],
    }
  }

  return { files: [], errors: [] }
}

function getDroppedEntries(dataTransfer: DataTransfer | null): Array<WebkitFileSystemEntry> {
  if (!dataTransfer?.items) {
    return []
  }
  const entries: Array<WebkitFileSystemEntry> = []
  for (const item of Array.from(dataTransfer.items) as Array<DataTransferItemWithEntry>) {
    if (item.kind !== 'file' || typeof item.webkitGetAsEntry !== 'function') {
      continue
    }
    const entry = item.webkitGetAsEntry()
    if (entry) {
      entries.push(entry)
    }
  }
  return entries
}

function isDragEventWithFiles(event: DragEvent): boolean {
  const dt = event.dataTransfer
  if (!dt) {
    return Boolean(event.target && 'files' in event.target)
  }
  if (dt.types && dt.types.length > 0) {
    return Array.from(dt.types).some(
      (type) => type === 'Files' || type === 'application/x-moz-file',
    )
  }
  if (dt.items && dt.items.length > 0) {
    return Array.from(dt.items).some((item) => item.kind === 'file')
  }
  return Boolean(dt.files && dt.files.length > 0)
}

export interface FileFieldDropzoneState extends Record<string, unknown> {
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
  /**
   * Whether the file field is disabled.
   */
  disabled: boolean
  /**
   * Whether the file field is read-only.
   */
  readOnly: boolean
  /**
   * Whether no files are currently selected.
   */
  empty: boolean
}

export interface FileFieldDropzoneProps extends BaseUIComponentProps<
  'div',
  FileFieldDropzoneState
> {
  /**
   * When `true`, clicking or pressing Enter/Space on the dropzone does not open the file picker.
   * @default false
   */
  noClick?: boolean | undefined
  /**
   * When `true`, drag-and-drop interactions are disabled on the dropzone.
   * @default false
   */
  noDrag?: boolean | undefined
  /**
   * When `true`, pasting files from the clipboard while the dropzone is focused adds them to the field.
   * Set to `false` to opt out of clipboard file paste.
   * @default true
   */
  allowPaste?: boolean | undefined
  /**
   * Whether the dropzone renders a native `<button>` element via `render`.
   * When `true`, omits redundant `role="button"`, `tabindex`, and `aria-disabled` attributes.
   * @default false
   */
  nativeButton?: boolean | undefined
}

/**
 * A drag-and-drop target area for selecting files.
 * Renders a `<div>` element.
 */
export function FileFieldDropzone(props: FileFieldDropzoneProps): JSX.Element {
  const root = useFileFieldRootContext()
  const field = useFieldRootContext(true)
  const labelable = useLabelableContext()

  const [dropzoneEl, setDropzoneEl] = createSignal<HTMLDivElement | null>(null)
  const [dragging, setDragging] = createSignal(false)
  const [dragValid, setDragValid] = createSignal(false)
  const [dragInvalid, setDragInvalid] = createSignal(false)

  let dragDepth = 0

  const disabled = (): boolean => root.state.disabled
  const readOnly = (): boolean => root.state.readOnly
  const empty = (): boolean => root.state.empty
  const noClick = (): boolean => Boolean(props.noClick)
  const noDrag = (): boolean => Boolean(props.noDrag)
  const allowPaste = (): boolean => props.allowPaste ?? true
  const isNativeButton = (): boolean => Boolean(props.nativeButton)

  const setFieldFocused = useSetFieldFocused(disabled, dropzoneEl)

  createEffect(
    () => dropzoneEl(),
    (el) => {
      if (!el) {
        return
      }
      root.setControlElement(el)
      return () => {
        if (root.getControlElement() === el) {
          root.setControlElement(null)
        }
      }
    },
  )

  const updateDragState = (nextDragging: boolean, valid: boolean, invalid: boolean): void => {
    setDragging(nextDragging)
    setDragValid(valid)
    setDragInvalid(invalid)
    root.setDragState(nextDragging, valid, invalid)
  }

  const resetDragState = (): void => {
    dragDepth = 0
    updateDragState(false, false, false)
  }

  const evaluateDragValidity = (
    dataTransfer: DataTransfer | null,
  ): { valid: boolean; invalid: boolean } => {
    if (!dataTransfer) {
      return { valid: true, invalid: false }
    }

    const items = dataTransfer.items ? Array.from(dataTransfer.items) : []
    const fileItems = items.filter((item) => item.kind === 'file')
    const acceptTokens = untrack(root.acceptTokens)

    if (fileItems.length > 0) {
      const hasInvalidType = fileItems.some(
        (item) => !matchesDraggedItemType(item.type, acceptTokens),
      )
      if (hasInvalidType) {
        return { valid: false, invalid: true }
      }

      const multiple = untrack(root.multiple)
      const directory = untrack(root.directory)
      const maxFiles = untrack(root.maxFiles)
      const existingCount = multiple ? untrack(root.files).length : 0
      const effectiveMax =
        multiple || directory ? maxFiles : maxFiles !== undefined ? Math.min(maxFiles, 1) : 1

      if (effectiveMax !== undefined && existingCount + fileItems.length > effectiveMax) {
        return { valid: false, invalid: true }
      }
    }

    return { valid: true, invalid: false }
  }

  const handleDragEnter = (event: DragEvent): void => {
    if (untrack(noDrag) || untrack(disabled) || untrack(readOnly) || !isDragEventWithFiles(event)) {
      return
    }
    event.preventDefault()
    dragDepth += 1
    if (dragDepth === 1) {
      const { valid, invalid } = evaluateDragValidity(event.dataTransfer)
      updateDragState(true, valid, invalid)
    }
  }

  const handleDragOver = (event: DragEvent): void => {
    if (untrack(noDrag) || untrack(disabled) || untrack(readOnly) || !isDragEventWithFiles(event)) {
      return
    }
    event.preventDefault()
    let isInvalid = untrack(dragInvalid)
    if (!untrack(dragging)) {
      dragDepth = Math.max(dragDepth, 1)
      const { valid, invalid } = evaluateDragValidity(event.dataTransfer)
      isInvalid = invalid
      updateDragState(true, valid, invalid)
    }
    if (event.dataTransfer) {
      try {
        event.dataTransfer.dropEffect = isInvalid ? 'none' : 'copy'
      } catch {
        // Ignore read-only dataTransfer in simulated environments.
      }
    }
  }

  const handleDragLeave = (event: DragEvent): void => {
    if (untrack(noDrag) || !isDragEventWithFiles(event)) {
      return
    }
    event.preventDefault()
    dragDepth = Math.max(0, dragDepth - 1)
    if (dragDepth === 0) {
      updateDragState(false, false, false)
    }
  }

  const handleDrop = (event: DragEvent): void => {
    if (untrack(noDrag)) {
      return
    }
    if (!isDragEventWithFiles(event)) {
      resetDragState()
      return
    }
    event.preventDefault()
    resetDragState()

    if (untrack(disabled) || untrack(readOnly)) {
      return
    }

    const triggerEl = event.currentTarget as Element
    if (untrack(root.directory)) {
      const entries = getDroppedEntries(event.dataTransfer)
      if (entries.some((entry) => entry.isDirectory)) {
        const asyncToken = root.beginAsyncSelection()
        void Promise.all(entries.map((entry) => collectFilesFromEntry(entry))).then((results) => {
          const extractedFiles = results.flatMap((result) => result.files)
          const readErrors = results.flatMap((result) => result.errors)
          if (extractedFiles.length > 0 || readErrors.length > 0) {
            root.addFiles(extractedFiles, 'drop', event, triggerEl, asyncToken, readErrors)
          }
        })
        return
      }
    }

    const droppedFiles = event.dataTransfer?.files ? Array.from(event.dataTransfer.files) : []
    if (droppedFiles.length > 0) {
      root.addFiles(droppedFiles, 'drop', event, triggerEl)
    }
  }

  const handlePaste = (event: ClipboardEvent): void => {
    if (
      event.defaultPrevented ||
      handledPasteEvents.has(event) ||
      !untrack(allowPaste) ||
      untrack(disabled) ||
      untrack(readOnly)
    ) {
      return
    }
    const target = event.composedPath?.()[0] ?? event.target
    if (isEditableTarget(target)) {
      return
    }
    const pastedFiles = getPastedFiles(event.clipboardData)
    if (pastedFiles.length > 0) {
      handledPasteEvents.add(event)
      event.preventDefault()
      root.addFiles(pastedFiles, 'paste', event, event.currentTarget as Element)
    }
  }

  const handleClick = (event: MouseEvent): void => {
    if (untrack(noClick) || untrack(disabled) || untrack(readOnly)) {
      return
    }
    const target = event.target
    if (target instanceof Element && target !== event.currentTarget) {
      const interactive = target.closest(INTERACTIVE_SELECTOR)
      if (interactive && interactive !== event.currentTarget) {
        return
      }
    }
    root.openFilePicker()
  }

  const handleKeyDown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || untrack(noClick) || untrack(disabled) || untrack(readOnly)) {
      return
    }
    if (event.target !== event.currentTarget) {
      return
    }
    if (untrack(isNativeButton)) {
      return
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      root.openFilePicker()
    }
  }

  const handleFocus = (): void => {
    setFieldFocused(true)
  }

  const handleBlur = (event: FocusEvent): void => {
    const currentTarget = event.currentTarget as HTMLElement | null
    const related = event.relatedTarget as Node | null
    if (currentTarget && related && currentTarget.contains(related)) {
      return
    }
    setFieldFocused(false)
    field.setTouched(true)
    if (field.validationMode() === 'onBlur') {
      void field.validation.commit(untrack(root.files))
    }
  }

  const { ariaInvalid, ariaDescribedBy } = resolveFieldAriaProps({
    validation: field.validation,
    disabled,
    stateInvalid: () => field.state.valid === false,
    externalAriaInvalid: () => props['aria-invalid'],
    externalAriaDescribedBy: () => props['aria-describedby'],
    getAriaDescribedBy: labelable.getAriaDescribedBy,
  })

  const state: FileFieldDropzoneState = {
    get dragging() {
      return dragging()
    },
    get dragValid() {
      return dragValid()
    },
    get dragInvalid() {
      return dragInvalid()
    },
    get disabled() {
      return disabled()
    },
    get readOnly() {
      return readOnly()
    },
    get empty() {
      return empty()
    },
  }

  const resolvedRole = (): JSX.AriaAttributes['role'] => {
    if (props.role !== undefined) {
      return props.role
    }
    if (isNativeButton()) {
      return undefined
    }
    return noClick() ? undefined : 'button'
  }

  const resolvedTabIndex = (): number | string | JSX.RemoveAttribute => {
    if (props.tabindex !== undefined) {
      return props.tabindex
    }
    if (isNativeButton() || disabled()) {
      return undefined
    }
    return !noClick() || allowPaste() ? 0 : undefined
  }

  const rest = omit(
    props,
    'noClick',
    'noDrag',
    'allowPaste',
    'nativeButton',
    'role',
    'tabindex',
    'aria-disabled',
    'aria-invalid',
    'aria-describedby',
    'aria-labelledby',
    'ref',
    'onDragEnter',
    'onDragOver',
    'onDragLeave',
    'onDrop',
    'onPaste',
    'onClick',
    'onKeyDown',
    'onFocus',
    'onBlur',
  )

  return (
    <Render
      defaultTag="div"
      state={state}
      {...(isNativeButton()
        ? ({
            type: (props as Record<string, unknown>).type ?? 'button',
            disabled: disabled(),
          } as Record<string, unknown>)
        : {})}
      role={resolvedRole()}
      tabindex={resolvedTabIndex()}
      aria-disabled={
        props['aria-disabled'] ?? (!isNativeButton() && disabled() ? 'true' : undefined)
      }
      aria-invalid={ariaInvalid()}
      aria-describedby={ariaDescribedBy()}
      aria-labelledby={props['aria-labelledby'] ?? labelable.labelId()}
      data-dragging={dragging()}
      data-drag-valid={dragValid()}
      data-drag-invalid={dragInvalid()}
      data-disabled={disabled()}
      data-readonly={readOnly()}
      data-empty={empty()}
      {...rest}
      ref={[props.ref, (el) => setDropzoneEl(el as HTMLDivElement)]}
      onDragEnter={composeHandlers(props.onDragEnter, handleDragEnter)}
      onDragOver={composeHandlers(props.onDragOver, handleDragOver)}
      onDragLeave={composeHandlers(props.onDragLeave, handleDragLeave)}
      onDrop={composeHandlers(props.onDrop, handleDrop)}
      onPaste={composeHandlers(props.onPaste, handlePaste)}
      onClick={composeHandlers(props.onClick, handleClick)}
      onKeyDown={composeHandlers(props.onKeyDown, handleKeyDown)}
      onFocus={composeHandlers(props.onFocus, handleFocus)}
      onBlur={composeHandlers(props.onBlur, handleBlur)}
    />
  )
}

export namespace FileFieldDropzone {
  export type State = FileFieldDropzoneState
  export type Props = FileFieldDropzoneProps
}

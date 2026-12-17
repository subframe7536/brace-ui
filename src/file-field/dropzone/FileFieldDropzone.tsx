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
import type { BaseUIComponentProps, MaybeBaseUIEvent } from '../../internals/types'
import type { FileFieldRoot } from '../root/FileFieldRoot'
import { useFileFieldRootContext } from '../root/FileFieldRootContext'
import { matchesDraggedItemType } from '../utils/validate'

const INTERACTIVE_SELECTOR = 'button,input,select,textarea,a[href],label,[role="button"]'

const NON_TEXT_INPUT_TYPES = new Set([
  'button',
  'checkbox',
  'color',
  'file',
  'hidden',
  'image',
  'radio',
  'range',
  'reset',
  'submit',
])

const URL_TEXT_RE = /^[a-z][\w+.-]*:\S+$/i
const LONE_IMAGE_WRAPPERS = String.raw`(?:\s|<!--(?:[^-]|-(?!->))*-->|<\/?(?:html|head|body|meta)\b[^>]*>)*`
const LONE_IMAGE_HTML_RE = new RegExp(
  `^${LONE_IMAGE_WRAPPERS}<img\\b[^>]*>${LONE_IMAGE_WRAPPERS}$`,
  'i',
)

const handledPasteEvents = new WeakSet<Event>()

interface ExternalPasteEntry {
  priority: 'specific' | 'document' | 'window'
  isEligible?: () => boolean
  matches: (event: ClipboardEvent) => boolean
  execute: (event: ClipboardEvent) => void
}

interface RootPasteRegistry {
  entries: Set<ExternalPasteEntry>
  listener: (event: Event) => void
}

const rootPasteRegistries = new WeakMap<EventTarget, RootPasteRegistry>()
const deferredDocumentMatches = new WeakMap<Event, Map<Document, Set<ExternalPasteEntry>>>()

function getDeferredDocumentTarget(rootTarget: EventTarget, event: Event): Document | null {
  if (
    !isNode(rootTarget) ||
    isDocument(rootTarget) ||
    !event.bubbles ||
    typeof event.composedPath !== 'function'
  ) {
    return null
  }
  const path = event.composedPath()
  const currentIndex = path.indexOf(rootTarget)
  if (currentIndex === -1) {
    return null
  }
  for (let i = currentIndex + 1; i < path.length; i += 1) {
    const ancestor = path[i]
    if (isDocument(ancestor) && rootPasteRegistries.has(ancestor)) {
      return ancestor
    }
  }
  return null
}

function registerExternalPasteListener(
  rootTarget: EventTarget,
  entry: ExternalPasteEntry,
): () => void {
  let registry = rootPasteRegistries.get(rootTarget)
  if (!registry) {
    const entries = new Set<ExternalPasteEntry>()
    const listener = (rawEvent: Event): void => {
      const event = rawEvent as ClipboardEvent
      const deferredDocument = getDeferredDocumentTarget(rootTarget, event)
      if (deferredDocument) {
        let byDocument = deferredDocumentMatches.get(event)
        let deferred = byDocument?.get(deferredDocument)
        for (const candidate of entries) {
          if (candidate.priority === 'specific' && candidate.matches(event)) {
            if (!byDocument) {
              byDocument = new Map<Document, Set<ExternalPasteEntry>>()
              deferredDocumentMatches.set(event, byDocument)
            }
            if (!deferred) {
              deferred = new Set<ExternalPasteEntry>()
              byDocument.set(deferredDocument, deferred)
            }
            deferred.add(candidate)
          }
        }
        return
      }

      let deferred: Set<ExternalPasteEntry> | undefined
      if (isDocument(rootTarget)) {
        const deferredByDocument = deferredDocumentMatches.get(event)
        deferred = deferredByDocument?.get(rootTarget)
        if (deferred) {
          deferredByDocument?.delete(rootTarget)
          for (const candidate of deferred) {
            if (candidate.priority === 'specific') {
              candidate.execute(event)
            }
          }
        }
      }
      for (const candidate of entries) {
        if (
          candidate.priority === 'specific' &&
          !deferred?.has(candidate) &&
          candidate.matches(event)
        ) {
          candidate.execute(event)
        }
      }
      for (const candidate of entries) {
        if (candidate.priority === 'document' && candidate.matches(event)) {
          candidate.execute(event)
        }
      }
      let windowCandidate: ExternalPasteEntry | null = null
      let eligibleWindowCount = 0
      for (const candidate of entries) {
        if (candidate.priority === 'window' && (candidate.isEligible?.() ?? true)) {
          eligibleWindowCount += 1
          windowCandidate = candidate
          if (eligibleWindowCount > 1) {
            break
          }
        }
      }
      if (eligibleWindowCount === 1 && windowCandidate && windowCandidate.matches(event)) {
        windowCandidate.execute(event)
      }
    }
    registry = { entries, listener }
    rootPasteRegistries.set(rootTarget, registry)
    rootTarget.addEventListener('paste', listener)
  }

  registry.entries.add(entry)

  return () => {
    registry.entries.delete(entry)
    if (registry.entries.size === 0) {
      rootTarget.removeEventListener('paste', registry.listener)
      rootPasteRegistries.delete(rootTarget)
    }
  }
}

function isNode(value: unknown): value is Node {
  return (
    typeof value === 'object' &&
    value !== null &&
    'nodeType' in value &&
    typeof (value as Node).nodeType === 'number'
  )
}

function isElement(value: unknown): value is Element {
  return isNode(value) && value.nodeType === 1
}

function isDocument(value: unknown): value is Document {
  return isNode(value) && value.nodeType === 9
}

function isShadowRoot(value: unknown): value is ShadowRoot {
  return isNode(value) && value.nodeType === 11 && 'host' in value
}

function isEditableTarget(target: EventTarget | null): boolean {
  let element: Element | null = isElement(target)
    ? target
    : isNode(target)
      ? target.parentElement
      : null

  while (element?.shadowRoot?.activeElement && isElement(element.shadowRoot.activeElement)) {
    element = element.shadowRoot.activeElement
  }

  if (!element) {
    return false
  }

  if ((element as HTMLElement).isContentEditable) {
    return true
  }

  const tagName = element.tagName?.toUpperCase()
  if (tagName === 'TEXTAREA' || tagName === 'IFRAME') {
    return true
  }

  if (tagName === 'INPUT') {
    const inputType = (
      (element as HTMLInputElement).type ||
      element.getAttribute('type') ||
      'text'
    ).toLowerCase()
    return !NON_TEXT_INPUT_TYPES.has(inputType)
  }

  return false
}

function isTextPasteInEditableTarget(event: ClipboardEvent): boolean {
  const target = event.composedPath?.()[0] ?? event.target
  if (!isEditableTarget(target)) {
    return false
  }

  const data = event.clipboardData
  if (!data || typeof data.getData !== 'function') {
    return false
  }

  const text = (data.getData('text/plain') ?? '').trim()
  const html = (data.getData('text/html') ?? '').trim()
  if (!text || !html) {
    return false
  }

  return !URL_TEXT_RE.test(text) || !LONE_IMAGE_HTML_RE.test(html)
}

function getEventRoot(element: Element): EventTarget | null {
  const rootNode = typeof element.getRootNode === 'function' ? element.getRootNode() : null
  if (isShadowRoot(rootNode) || isDocument(rootNode)) {
    return rootNode
  }
  if (element.isConnected && element.ownerDocument) {
    return element.ownerDocument
  }
  return element
}

function safeQuerySelector(root: ParentNode, selector: string): Element | null {
  if (!selector) {
    return null
  }
  try {
    return root.querySelector(selector)
  } catch {
    return null
  }
}

function isNodeInsideElement(container: Element, node: Node): boolean {
  if (typeof container.contains === 'function') {
    try {
      if (container.contains(node)) {
        return true
      }
    } catch {
      return false
    }
  }

  let currentRoot = typeof node.getRootNode === 'function' ? node.getRootNode() : null
  while (isShadowRoot(currentRoot)) {
    const host = currentRoot.host
    if (!isElement(host)) {
      break
    }
    if (host === container) {
      return true
    }
    if (typeof container.contains === 'function') {
      try {
        if (container.contains(host)) {
          return true
        }
      } catch {
        return false
      }
    }
    currentRoot = typeof host.getRootNode === 'function' ? host.getRootNode() : null
  }

  return false
}

function isEventInsideTarget(event: Event, container: Element): boolean {
  const path = typeof event.composedPath === 'function' ? event.composedPath() : []
  if (path.includes(container)) {
    return true
  }

  const firstTarget = path[0] ?? event.target
  if (isNode(firstTarget)) {
    return isNodeInsideElement(container, firstTarget)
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

export type FileFieldDropzonePasteTarget =
  | 'document'
  | (string & {})
  | Element
  | null
  | (() => Element | null | undefined)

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
   * When `true`, pasting files from the clipboard adds them to the field on the dropzone itself
   * and on the configured `pasteTarget` (or the dropzone's `ownerDocument.defaultView` `Window`
   * when `pasteTarget` is omitted). Pure file/image pastes inside editable descendants also attach
   * as files, while mixed rich-text pastes with both text and HTML remain with the editor.
   * Disabled by default; pass `allowPaste` explicitly to opt in (`pasteTarget` alone does not opt
   * in).
   * @default false
   */
  allowPaste?: boolean | undefined
  /**
   * Controls where external clipboard file paste events are listened for when `allowPaste` is
   * `true`. Additive to local dropzone paste; has no effect unless `allowPaste` is also enabled.
   * - Omitted / `undefined`: listens in the bubble phase on the dropzone's own
   *   `ownerDocument.defaultView` (`Window`). Only attaches when a single eligible implicit-window
   *   dropzone exists in that frame; multiple eligible candidates leave native paste untouched.
   * - `null`: local-only (only paste events inside the dropzone itself).
   * - `Element`, `() => Element | null | undefined`, CSS selector string, or `'document'` (the
   *   dropzone's `ownerDocument`): listens on that explicit target and replaces the implicit
   *   `Window` route (even if an accessor or selector currently resolves to nothing).
   */
  pasteTarget?: FileFieldDropzonePasteTarget | undefined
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
  const allowPaste = (): boolean => Boolean(props.allowPaste)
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

  const processPasteEvent = (
    event: ClipboardEvent,
    triggerEl: Element | null,
    skipEditableTextCheck = false,
  ): void => {
    if (
      event.defaultPrevented ||
      (event as MaybeBaseUIEvent<ClipboardEvent>).baseUIHandlerPrevented ||
      handledPasteEvents.has(event) ||
      !untrack(allowPaste) ||
      untrack(disabled) ||
      untrack(readOnly)
    ) {
      return
    }
    if (!skipEditableTextCheck && isTextPasteInEditableTarget(event)) {
      return
    }
    const pastedFiles = getPastedFiles(event.clipboardData)
    if (pastedFiles.length > 0) {
      handledPasteEvents.add(event)
      event.preventDefault()
      root.addFiles(pastedFiles, 'paste', event, triggerEl ?? undefined)
    }
  }

  createEffect(
    () => {
      const el = dropzoneEl()
      if (!el || !allowPaste()) {
        return null
      }
      const target = props.pasteTarget
      if (target === null) {
        return null
      }
      const resolvedAccessorTarget = typeof target === 'function' ? target() : undefined
      return { el, target, resolvedAccessorTarget }
    },
    (config) => {
      if (!config) {
        return
      }
      const { el, target, resolvedAccessorTarget } = config
      const ownerDoc = el.ownerDocument
      const ownerWindow = ownerDoc?.defaultView ?? null
      const dropzoneRoot = typeof el.getRootNode === 'function' ? el.getRootNode() : ownerDoc
      const listenerRoots = new Set<EventTarget>()

      const addElementRoots = (element: Element): void => {
        const targetRoot = getEventRoot(element)
        if (targetRoot) {
          listenerRoots.add(targetRoot)
        }
        if (isShadowRoot(targetRoot) && isDocument(targetRoot.host?.ownerDocument)) {
          listenerRoots.add(targetRoot.host.ownerDocument)
        }
        if (isDocument(element.ownerDocument)) {
          listenerRoots.add(element.ownerDocument)
        }
      }

      if (target === undefined) {
        if (ownerWindow) {
          listenerRoots.add(ownerWindow)
        }
      } else if (target === 'document') {
        if (ownerDoc) {
          listenerRoots.add(ownerDoc)
        }
      } else if (typeof target === 'string') {
        if (ownerDoc) {
          listenerRoots.add(ownerDoc)
        }
        if (isShadowRoot(dropzoneRoot)) {
          listenerRoots.add(dropzoneRoot)
          if (isDocument(dropzoneRoot.host?.ownerDocument)) {
            listenerRoots.add(dropzoneRoot.host.ownerDocument)
          }
        }
      } else if (typeof target === 'function') {
        if (isElement(resolvedAccessorTarget)) {
          addElementRoots(resolvedAccessorTarget)
        }
        if (ownerDoc) {
          listenerRoots.add(ownerDoc)
        }
        if (isShadowRoot(dropzoneRoot)) {
          listenerRoots.add(dropzoneRoot)
          if (isDocument(dropzoneRoot.host?.ownerDocument)) {
            listenerRoots.add(dropzoneRoot.host.ownerDocument)
          }
        }
      } else if (isElement(target)) {
        addElementRoots(target)
        if (ownerDoc) {
          listenerRoots.add(ownerDoc)
        }
        if (isShadowRoot(dropzoneRoot)) {
          listenerRoots.add(dropzoneRoot)
          if (isDocument(dropzoneRoot.host?.ownerDocument)) {
            listenerRoots.add(dropzoneRoot.host.ownerDocument)
          }
        }
      }

      if (listenerRoots.size === 0) {
        return
      }

      let active = true

      const isEligible = (): boolean =>
        active && untrack(allowPaste) && !untrack(disabled) && !untrack(readOnly)

      const matchesExternalPaste = (event: ClipboardEvent): boolean => {
        if (
          !isEligible() ||
          event.defaultPrevented ||
          (event as MaybeBaseUIEvent<ClipboardEvent>).baseUIHandlerPrevented ||
          handledPasteEvents.has(event)
        ) {
          return false
        }

        if (target !== 'document' && target !== undefined) {
          let resolvedTarget: Element | null = null
          if (typeof target === 'string') {
            resolvedTarget =
              (isShadowRoot(dropzoneRoot) ? safeQuerySelector(dropzoneRoot, target) : null) ??
              (ownerDoc ? safeQuerySelector(ownerDoc, target) : null)
          } else if (typeof target === 'function') {
            const candidate = untrack(target)
            resolvedTarget = isElement(candidate) ? candidate : null
          } else if (isElement(target)) {
            resolvedTarget = target
          }

          if (!resolvedTarget || !isEventInsideTarget(event, resolvedTarget)) {
            return false
          }
        }

        return !isTextPasteInEditableTarget(event)
      }

      const executeExternalPaste = (event: ClipboardEvent): void => {
        if (!active) {
          return
        }
        processPasteEvent(event, untrack(dropzoneEl) ?? el, true)
      }

      const entry: ExternalPasteEntry = {
        priority: target === undefined ? 'window' : target === 'document' ? 'document' : 'specific',
        isEligible,
        matches: matchesExternalPaste,
        execute: executeExternalPaste,
      }
      const cleanups: Array<() => void> = []
      for (const listenerRoot of listenerRoots) {
        cleanups.push(registerExternalPasteListener(listenerRoot, entry))
      }

      return () => {
        active = false
        for (const cleanup of cleanups) {
          cleanup()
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
    const currentTarget = isElement(event.currentTarget) ? event.currentTarget : untrack(dropzoneEl)
    processPasteEvent(event, currentTarget)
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
    'pasteTarget',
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
  export type PasteTarget = FileFieldDropzonePasteTarget
  export type State = FileFieldDropzoneState
  export type Props = FileFieldDropzoneProps
}

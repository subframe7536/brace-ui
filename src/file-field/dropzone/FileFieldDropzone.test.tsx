import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush, Show } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Field } from '../../field'
import { FileField } from '../index'

function createTestFile(name: string, size: number, type: string): File {
  return new File([new Uint8Array(size)], name, { type })
}

function createDragEvent(
  type: string,
  files: Array<File>,
  options?: {
    types?: Array<string>
    items?: Array<{
      kind: string
      type: string
      getAsFile?: () => File | null
      webkitGetAsEntry?: () => unknown
    }>
  },
): Event & { dataTransfer: { dropEffect: string } } {
  const event = new Event(type, { bubbles: true, cancelable: true })
  const items =
    options?.items ??
    files.map((file) => ({
      kind: 'file',
      type: file.type,
      getAsFile: () => file,
    }))
  const dataTransfer = {
    files,
    items,
    types: options?.types ?? ['Files'],
    dropEffect: 'none',
  }
  Object.defineProperty(event, 'dataTransfer', {
    value: dataTransfer,
  })
  return event as Event & { dataTransfer: { dropEffect: string } }
}

function createPasteEvent(options?: {
  files?: Array<File>
  items?: Array<{
    kind: string
    type: string
    getAsFile?: () => File | null
  }>
  text?: string
  html?: string
  cancelable?: boolean
  composed?: boolean
}): Event {
  const event = new Event('paste', {
    bubbles: true,
    cancelable: options?.cancelable ?? true,
    composed: options?.composed ?? true,
  })
  const dataByType: Record<string, string> = {
    'text/plain': options?.text ?? '',
    'text/html': options?.html ?? '',
  }
  const clipboardData = {
    files: options?.files ?? [],
    items: options?.items ?? [],
    getData: (type: string) => dataByType[type] ?? '',
  }
  Object.defineProperty(event, 'clipboardData', {
    value: clipboardData,
  })
  return event
}

describe('<FileField.Dropzone />', () => {
  describe('drag and drop', () => {
    it('handles nested dragenter/dragleave without flicker and drops files', () => {
      const onValueChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const file = createTestFile('banner.png', 1024, 'image/png')

      render(() => (
        <FileField.Root accept="image/*" data-testid="root" onValueChange={onValueChange}>
          <FileField.Dropzone data-testid="dropzone">
            <span data-testid="child">Drop image here</span>
          </FileField.Dropzone>
          <FileField.HiddenInput />
        </FileField.Root>
      ))
      flush()

      const root = screen.getByTestId('root')
      const dropzone = screen.getByTestId('dropzone')
      const child = screen.getByTestId('child')

      expect(dropzone.hasAttribute('data-empty')).toBe(true)
      expect(dropzone.hasAttribute('data-dragging')).toBe(false)

      // Enter dropzone -> depth 1
      fireEvent(dropzone, createDragEvent('dragenter', [file]))
      expect(dropzone.hasAttribute('data-dragging')).toBe(true)
      expect(root.hasAttribute('data-dragging')).toBe(true)
      expect(dropzone.hasAttribute('data-drag-valid')).toBe(true)
      expect(dropzone.hasAttribute('data-drag-invalid')).toBe(false)

      // Enter child -> depth 2
      fireEvent(child, createDragEvent('dragenter', [file]))
      expect(dropzone.hasAttribute('data-dragging')).toBe(true)

      // Leave child -> depth 1 (still dragging, no flicker)
      fireEvent(child, createDragEvent('dragleave', [file]))
      expect(dropzone.hasAttribute('data-dragging')).toBe(true)

      // Drop -> resets dragging and adds file
      fireEvent(dropzone, createDragEvent('drop', [file]))
      expect(dropzone.hasAttribute('data-dragging')).toBe(false)
      expect(root.hasAttribute('data-dragging')).toBe(false)
      expect(dropzone.hasAttribute('data-drag-valid')).toBe(false)
      expect(dropzone.hasAttribute('data-empty')).toBe(false)
      expect(onValueChange).toHaveBeenCalledWith(
        [file],
        expect.objectContaining({ reason: 'drop' }),
      )
    })

    it('sets dropEffect to copy for valid drags and none for invalid drags on dragover', () => {
      const png = createTestFile('photo.png', 500, 'image/png')
      const pdf = createTestFile('doc.pdf', 500, 'application/pdf')

      render(() => (
        <FileField.Root accept="image/*">
          <FileField.Dropzone data-testid="dropzone">Drop images</FileField.Dropzone>
        </FileField.Root>
      ))
      flush()

      const dropzone = screen.getByTestId('dropzone')

      // Direct dragover without prior dragenter
      const validDragOver = createDragEvent('dragover', [png])
      fireEvent(dropzone, validDragOver)
      expect(dropzone.hasAttribute('data-dragging')).toBe(true)
      expect(dropzone.hasAttribute('data-drag-valid')).toBe(true)
      expect(validDragOver.dataTransfer.dropEffect).toBe('copy')

      fireEvent(dropzone, createDragEvent('dragleave', [png]))
      expect(dropzone.hasAttribute('data-dragging')).toBe(false)

      const invalidDragOver = createDragEvent('dragover', [pdf])
      fireEvent(dropzone, invalidDragOver)
      expect(dropzone.hasAttribute('data-dragging')).toBe(true)
      expect(dropzone.hasAttribute('data-drag-invalid')).toBe(true)
      expect(invalidDragOver.dataTransfer.dropEffect).toBe('none')
    })

    it('sets data-drag-invalid when dragged item count exceeds maxFiles or single-file limit', () => {
      const f1 = createTestFile('a.png', 100, 'image/png')
      const f2 = createTestFile('b.png', 100, 'image/png')
      const f3 = createTestFile('c.png', 100, 'image/png')

      const single = render(() => (
        <FileField.Root accept="image/*">
          <FileField.Dropzone data-testid="dz-single">Single</FileField.Dropzone>
        </FileField.Root>
      ))
      flush()

      const dzSingle = screen.getByTestId('dz-single')
      fireEvent(dzSingle, createDragEvent('dragenter', [f1, f2]))
      expect(dzSingle.hasAttribute('data-drag-invalid')).toBe(true)
      expect(dzSingle.hasAttribute('data-drag-valid')).toBe(false)
      single.unmount()

      render(() => (
        <FileField.Root multiple maxFiles={2} defaultValue={[f1]}>
          <FileField.Dropzone data-testid="dz-multi">Multi</FileField.Dropzone>
        </FileField.Root>
      ))
      flush()

      const dzMulti = screen.getByTestId('dz-multi')
      // Already has 1 file, dragging 2 more exceeds maxFiles=2
      fireEvent(dzMulti, createDragEvent('dragenter', [f2, f3]))
      expect(dzMulti.hasAttribute('data-drag-invalid')).toBe(true)
    })

    it('ignores non-file drag events (e.g. text selection drags) and recognizes application/x-moz-file', () => {
      const onValueChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const mozFile = createTestFile('moz.png', 100, 'application/x-moz-file')

      render(() => (
        <FileField.Root accept="image/*" onValueChange={onValueChange}>
          <FileField.Dropzone data-testid="dropzone">Drop files</FileField.Dropzone>
        </FileField.Root>
      ))
      flush()

      const dropzone = screen.getByTestId('dropzone')

      // Dragging plain text should not activate dragging state
      const textDrag = createDragEvent('dragenter', [], {
        types: ['text/plain'],
        items: [{ kind: 'string', type: 'text/plain' }],
      })
      fireEvent(dropzone, textDrag)
      expect(dropzone.hasAttribute('data-dragging')).toBe(false)

      const textDrop = createDragEvent('drop', [], {
        types: ['text/plain'],
        items: [{ kind: 'string', type: 'text/plain' }],
      })
      fireEvent(dropzone, textDrop)
      expect(onValueChange).not.toHaveBeenCalled()

      // Firefox application/x-moz-file drag type is recognized
      const mozDrag = createDragEvent('dragenter', [mozFile], {
        types: ['application/x-moz-file'],
      })
      fireEvent(dropzone, mozDrag)
      expect(dropzone.hasAttribute('data-dragging')).toBe(true)
      expect(dropzone.hasAttribute('data-drag-valid')).toBe(true)

      fireEvent(dropzone, createDragEvent('drop', [mozFile], { types: ['application/x-moz-file'] }))
      expect(onValueChange).toHaveBeenCalledWith(
        [mozFile],
        expect.objectContaining({ reason: 'drop' }),
      )
    })

    it('ignores drag events when noDrag is true', () => {
      const onValueChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const file = createTestFile('a.png', 100, 'image/png')

      render(() => (
        <FileField.Root onValueChange={onValueChange}>
          <FileField.Dropzone noDrag data-testid="dropzone">
            No drag
          </FileField.Dropzone>
        </FileField.Root>
      ))
      flush()

      const dropzone = screen.getByTestId('dropzone')
      fireEvent(dropzone, createDragEvent('dragenter', [file]))
      expect(dropzone.hasAttribute('data-dragging')).toBe(false)
      fireEvent(dropzone, createDragEvent('drop', [file]))
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('recursively collects files when dropping a directory with directory={true}', async () => {
      const onValueChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const topFile = createTestFile('readme.md', 50, 'text/markdown')
      const nestedFile = createTestFile('index.ts', 120, 'text/typescript')

      const makeFileEntry = (file: File) => ({
        isFile: true,
        isDirectory: false,
        file: (cb: (f: File) => void) => cb(file),
      })

      const makeDirEntry = (entries: Array<unknown>) => ({
        isFile: false,
        isDirectory: true,
        createReader: () => {
          let read = false
          return {
            readEntries: (cb: (batch: Array<unknown>) => void) => {
              if (!read) {
                read = true
                cb(entries)
              } else {
                cb([])
              }
            },
          }
        },
      })

      const rootDirEntry = makeDirEntry([
        makeFileEntry(topFile),
        makeDirEntry([makeFileEntry(nestedFile)]),
      ])

      render(() => (
        <FileField.Root directory onValueChange={onValueChange}>
          <FileField.Dropzone data-testid="dropzone">Drop folder</FileField.Dropzone>
        </FileField.Root>
      ))
      flush()

      const dropzone = screen.getByTestId('dropzone')
      const dirDrop = createDragEvent('drop', [], {
        items: [
          {
            kind: 'file',
            type: '',
            webkitGetAsEntry: () => rootDirEntry,
          },
        ],
      })

      fireEvent(dropzone, dirDrop)

      await vi.waitFor(() => {
        expect(onValueChange).toHaveBeenCalledWith(
          [topFile, nestedFile],
          expect.objectContaining({ reason: 'drop' }),
        )
      })
    })
  })

  describe('click, keyboard, and nested interactive elements', () => {
    it('opens the file picker on click unless noClick is set', () => {
      const first = render(() => (
        <FileField.Root>
          <FileField.Dropzone data-testid="dz">Click me</FileField.Dropzone>
          <FileField.HiddenInput data-testid="input" />
        </FileField.Root>
      ))
      flush()

      const dz = screen.getByTestId('dz')
      const input = screen.getByTestId('input') as HTMLInputElement
      const clickSpy = vi.spyOn(input, 'click')

      expect(dz.getAttribute('role')).toBe('button')
      expect(dz.getAttribute('tabindex')).toBe('0')

      fireEvent.click(dz)
      expect(clickSpy).toHaveBeenCalledTimes(1)
      first.unmount()

      const second = render(() => (
        <FileField.Root>
          <FileField.Dropzone noClick data-testid="dz-noclick">
            Drop only
          </FileField.Dropzone>
          <FileField.HiddenInput data-testid="input-2" />
        </FileField.Root>
      ))
      flush()

      const dzNoClick = screen.getByTestId('dz-noclick')
      const input2 = screen.getByTestId('input-2') as HTMLInputElement
      const clickSpy2 = vi.spyOn(input2, 'click')

      // noClick with default allowPaste (false) omits both role="button" and tabindex
      expect(dzNoClick.getAttribute('role')).toBeNull()
      expect(dzNoClick.getAttribute('tabindex')).toBeNull()

      fireEvent.click(dzNoClick)
      expect(clickSpy2).not.toHaveBeenCalled()
      second.unmount()

      const third = render(() => (
        <FileField.Root>
          <FileField.Dropzone noClick allowPaste data-testid="dz-noclick-paste">
            Drop and paste
          </FileField.Dropzone>
          <FileField.HiddenInput data-testid="input-3" />
        </FileField.Root>
      ))
      flush()

      const dzNoClickPaste = screen.getByTestId('dz-noclick-paste')
      expect(dzNoClickPaste.getAttribute('role')).toBeNull()
      expect(dzNoClickPaste.getAttribute('tabindex')).toBe('0')
      third.unmount()

      render(() => (
        <FileField.Root>
          <FileField.Dropzone noClick allowPaste={false} data-testid="dz-noclick-nopaste">
            Drop only
          </FileField.Dropzone>
          <FileField.HiddenInput data-testid="input-4" />
        </FileField.Root>
      ))
      flush()

      const dzNoClickNoPaste = screen.getByTestId('dz-noclick-nopaste')
      expect(dzNoClickNoPaste.getAttribute('role')).toBeNull()
      expect(dzNoClickNoPaste.getAttribute('tabindex')).toBeNull()
    })

    it('does not double-open file picker when clicking a nested Trigger or label inside Dropzone', () => {
      render(() => (
        <FileField.Root>
          <FileField.Dropzone data-testid="dropzone">
            <label data-testid="inner-label">Choose a file</label>
            <FileField.Trigger data-testid="inner-trigger">Browse</FileField.Trigger>
          </FileField.Dropzone>
          <FileField.HiddenInput data-testid="input" />
        </FileField.Root>
      ))
      flush()

      const input = screen.getByTestId('input') as HTMLInputElement
      const clickSpy = vi.spyOn(input, 'click')

      // Clicking nested Trigger should open file picker exactly once
      fireEvent.click(screen.getByTestId('inner-trigger'))
      expect(clickSpy).toHaveBeenCalledTimes(1)

      // Clicking nested <label> should not trigger dropzone click handler
      clickSpy.mockClear()
      fireEvent.click(screen.getByTestId('inner-label'))
      expect(clickSpy).not.toHaveBeenCalled()
    })

    it('opens the file picker on Enter and Space keys and respects defaultPrevented', () => {
      let preventKey = false

      render(() => (
        <FileField.Root>
          <FileField.Dropzone
            data-testid="dropzone"
            onKeyDown={(event) => {
              if (preventKey) {
                event.preventDefault()
              }
            }}
          >
            Press Enter or Space
          </FileField.Dropzone>
          <FileField.HiddenInput data-testid="input" />
        </FileField.Root>
      ))
      flush()

      const dropzone = screen.getByTestId('dropzone')
      const input = screen.getByTestId('input') as HTMLInputElement
      const clickSpy = vi.spyOn(input, 'click')

      fireEvent.keyDown(dropzone, { key: 'Enter' })
      expect(clickSpy).toHaveBeenCalledTimes(1)

      fireEvent.keyDown(dropzone, { key: ' ' })
      expect(clickSpy).toHaveBeenCalledTimes(2)

      // Other keys do not open file picker
      fireEvent.keyDown(dropzone, { key: 'Escape' })
      fireEvent.keyDown(dropzone, { key: 'a' })
      expect(clickSpy).toHaveBeenCalledTimes(2)

      // defaultPrevented suppresses opening file picker
      preventKey = true
      fireEvent.keyDown(dropzone, { key: 'Enter' })
      expect(clickSpy).toHaveBeenCalledTimes(2)
    })
  })

  describe('clipboard paste', () => {
    it('disables file paste by default (omitted/false), does not opt in via pasteTarget alone, and attaches when allowPaste is true', () => {
      const onDefaultChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const onTargetOnlyChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const onFalseChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const onTrueChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const fileA = createTestFile('default-clip.png', 256, 'image/png')
      const fileB = createTestFile('target-only-clip.png', 256, 'image/png')
      const fileC = createTestFile('blocked-clip.png', 256, 'image/png')
      const fileD = createTestFile('explicit-clip.png', 256, 'image/png')

      // Default (allowPaste omitted) -> disabled, native paste untouched
      const defaultRender = render(() => (
        <FileField.Root onValueChange={onDefaultChange}>
          <FileField.Dropzone noClick data-testid="dz-default">
            No paste by default
          </FileField.Dropzone>
        </FileField.Root>
      ))
      flush()

      const dzDefault = screen.getByTestId('dz-default')
      expect(dzDefault.getAttribute('role')).toBeNull()
      expect(dzDefault.getAttribute('tabindex')).toBeNull()

      const defaultPaste = createPasteEvent({ files: [fileA] })
      fireEvent(dzDefault, defaultPaste)
      expect(defaultPaste.defaultPrevented).toBe(false)
      expect(onDefaultChange).not.toHaveBeenCalled()
      defaultRender.unmount()

      // pasteTarget alone without allowPaste -> not opt-in (both local and external untouched)
      const extTarget = document.createElement('div')
      document.body.append(extTarget)
      const targetOnlyRender = render(() => (
        <div>
          <FileField.Root onValueChange={onTargetOnlyChange}>
            <FileField.Dropzone pasteTarget={extTarget} data-testid="dz-target-only">
              Target only
            </FileField.Dropzone>
          </FileField.Root>
          <FileField.Root onValueChange={onTargetOnlyChange}>
            <FileField.Dropzone pasteTarget="document" data-testid="dz-doc-only">
              Doc only
            </FileField.Dropzone>
          </FileField.Root>
        </div>
      ))
      flush()

      const localTargetOnlyPaste = createPasteEvent({ files: [fileB] })
      fireEvent(screen.getByTestId('dz-target-only'), localTargetOnlyPaste)
      expect(localTargetOnlyPaste.defaultPrevented).toBe(false)

      const extTargetOnlyPaste = createPasteEvent({ files: [fileB] })
      fireEvent(extTarget, extTargetOnlyPaste)
      expect(extTargetOnlyPaste.defaultPrevented).toBe(false)

      const docTargetOnlyPaste = createPasteEvent({ files: [fileB] })
      fireEvent(document.body, docTargetOnlyPaste)
      expect(docTargetOnlyPaste.defaultPrevented).toBe(false)
      expect(onTargetOnlyChange).not.toHaveBeenCalled()
      targetOnlyRender.unmount()
      extTarget.remove()

      // Explicit allowPaste={false} -> disabled locally and externally
      const falseRender = render(() => (
        <FileField.Root onValueChange={onFalseChange}>
          <FileField.Dropzone
            noClick
            allowPaste={false}
            pasteTarget="document"
            data-testid="dz-false"
          >
            No paste
          </FileField.Dropzone>
        </FileField.Root>
      ))
      flush()

      const dzFalse = screen.getByTestId('dz-false')
      expect(dzFalse.getAttribute('role')).toBeNull()
      expect(dzFalse.getAttribute('tabindex')).toBeNull()

      const falsePaste = createPasteEvent({ files: [fileC] })
      fireEvent(dzFalse, falsePaste)
      expect(falsePaste.defaultPrevented).toBe(false)
      const falseDocPaste = createPasteEvent({ files: [fileC] })
      fireEvent(document.body, falseDocPaste)
      expect(falseDocPaste.defaultPrevented).toBe(false)
      expect(onFalseChange).not.toHaveBeenCalled()
      falseRender.unmount()

      // Explicit allowPaste={true} -> enabled and focusable with noClick
      render(() => (
        <FileField.Root onValueChange={onTrueChange}>
          <FileField.Dropzone noClick allowPaste data-testid="dz-true">
            Paste here
          </FileField.Dropzone>
          <FileField.ItemList>
            {(f) => (
              <FileField.Item file={f}>
                <FileField.ItemName />
              </FileField.Item>
            )}
          </FileField.ItemList>
        </FileField.Root>
      ))
      flush()

      const dzTrue = screen.getByTestId('dz-true')
      expect(dzTrue.getAttribute('role')).toBeNull()
      expect(dzTrue.getAttribute('tabindex')).toBe('0')

      const truePaste = createPasteEvent({ files: [fileD] })
      fireEvent(dzTrue, truePaste)
      expect(truePaste.defaultPrevented).toBe(true)
      expect(onTrueChange).toHaveBeenCalledWith(
        [fileD],
        expect.objectContaining({ reason: 'paste' }),
      )
      expect(screen.getByText('explicit-clip.png')).toBeTruthy()
    })

    it('reactively updates local/external paste behavior and noClick focusability when allowPaste changes', () => {
      const onValueChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const [allowPaste, setAllowPaste] = createSignal<boolean | undefined>(undefined)
      const file1 = createTestFile('first.png', 100, 'image/png')
      const file2 = createTestFile('second.png', 100, 'image/png')
      const file3 = createTestFile('third.png', 100, 'image/png')
      const file4 = createTestFile('fourth.png', 100, 'image/png')

      render(() => (
        <FileField.Root multiple onValueChange={onValueChange}>
          <FileField.Dropzone
            noClick
            allowPaste={allowPaste()}
            pasteTarget="document"
            data-testid="dropzone"
          >
            Reactive paste
          </FileField.Dropzone>
        </FileField.Root>
      ))
      flush()

      const dropzone = screen.getByTestId('dropzone')
      // Starts undefined -> disabled locally & externally, noClick not auto-focusable
      expect(dropzone.getAttribute('tabindex')).toBeNull()
      const initialBlocked = createPasteEvent({ files: [file1] })
      fireEvent(dropzone, initialBlocked)
      expect(initialBlocked.defaultPrevented).toBe(false)
      const initialDocBlocked = createPasteEvent({ files: [file1] })
      fireEvent(document.body, initialDocBlocked)
      expect(initialDocBlocked.defaultPrevented).toBe(false)
      expect(onValueChange).not.toHaveBeenCalled()

      // Toggle on -> attaches locally & externally, noClick becomes focusable
      setAllowPaste(true)
      flush()
      expect(dropzone.getAttribute('tabindex')).toBe('0')

      const localEnabled = createPasteEvent({ files: [file1] })
      fireEvent(dropzone, localEnabled)
      expect(localEnabled.defaultPrevented).toBe(true)
      expect(onValueChange).toHaveBeenCalledTimes(1)

      const docEnabled = createPasteEvent({ files: [file2] })
      fireEvent(document.body, docEnabled)
      expect(docEnabled.defaultPrevented).toBe(true)
      expect(onValueChange).toHaveBeenCalledTimes(2)

      // Toggle off -> removes external listener and disables both paths
      setAllowPaste(false)
      flush()
      expect(dropzone.getAttribute('tabindex')).toBeNull()

      const blocked = createPasteEvent({ files: [file3] })
      fireEvent(dropzone, blocked)
      expect(blocked.defaultPrevented).toBe(false)
      const docBlocked = createPasteEvent({ files: [file3] })
      fireEvent(document.body, docBlocked)
      expect(docBlocked.defaultPrevented).toBe(false)
      expect(onValueChange).toHaveBeenCalledTimes(2)

      // Toggle back on
      setAllowPaste(true)
      flush()
      expect(dropzone.getAttribute('tabindex')).toBe('0')

      const resumed = createPasteEvent({ files: [file4] })
      fireEvent(dropzone, resumed)
      expect(resumed.defaultPrevented).toBe(true)
      expect(onValueChange).toHaveBeenCalledTimes(3)
      expect(onValueChange).toHaveBeenLastCalledWith(
        [file1, file2, file4],
        expect.objectContaining({ reason: 'paste' }),
      )
    })

    it('extracts files from clipboardData.items fallback and ignores ordinary text paste', () => {
      const onValueChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const file = createTestFile('from-items.png', 128, 'image/png')

      render(() => (
        <FileField.Root onValueChange={onValueChange}>
          <FileField.Dropzone allowPaste data-testid="dropzone">
            Paste here
          </FileField.Dropzone>
        </FileField.Root>
      ))
      flush()

      const dropzone = screen.getByTestId('dropzone')

      // Ordinary text paste (empty files, string item) is ignored and not defaultPrevented
      const textPaste = createPasteEvent({
        files: [],
        items: [{ kind: 'string', type: 'text/plain' }],
      })
      fireEvent(dropzone, textPaste)
      expect(textPaste.defaultPrevented).toBe(false)
      expect(onValueChange).not.toHaveBeenCalled()

      // File item fallback when clipboardData.files is empty
      const itemPaste = createPasteEvent({
        files: [],
        items: [
          { kind: 'string', type: 'text/plain' },
          { kind: 'file', type: 'image/png', getAsFile: () => file },
        ],
      })
      fireEvent(dropzone, itemPaste)
      expect(itemPaste.defaultPrevented).toBe(true)
      expect(onValueChange).toHaveBeenCalledWith(
        [file],
        expect.objectContaining({ reason: 'paste' }),
      )
    })

    it('attaches pure/filename/html-only/lone-img file pastes inside editable descendants while preserving mixed rich text', () => {
      const onValueChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const pureFile = createTestFile('pure.png', 128, 'image/png')
      const filenameFile = createTestFile('photo.png', 128, 'image/png')
      const htmlOnlyFile = createTestFile('html-only.png', 128, 'image/png')
      const loneImgFile = createTestFile('lone-img.png', 128, 'image/png')
      const previewFile = createTestFile('preview.png', 128, 'image/png')
      const btnFile = createTestFile('btn.png', 128, 'image/png')
      const invalidCeFile = createTestFile('invalid-ce.png', 128, 'image/png')

      render(() => (
        <FileField.Root multiple onValueChange={onValueChange}>
          <FileField.Dropzone allowPaste data-testid="dropzone">
            <input type="text" data-testid="inner-input" />
            <input type="button" value="Non-text" data-testid="inner-btn-input" />
            <textarea data-testid="inner-textarea" />
            <div contenteditable="true" data-testid="inner-editable">
              <span data-testid="inner-editable-child">Rich text</span>
            </div>
            <div data-testid="inner-invalid-editable">Invalid contenteditable</div>
          </FileField.Dropzone>
        </FileField.Root>
      ))
      flush()

      const innerInput = screen.getByTestId('inner-input')
      const innerBtnInput = screen.getByTestId('inner-btn-input')
      const innerTextarea = screen.getByTestId('inner-textarea')
      const innerEditable = screen.getByTestId('inner-editable')
      const innerEditableChild = screen.getByTestId('inner-editable-child')
      const innerInvalidEditable = screen.getByTestId('inner-invalid-editable')
      const editableTextNode = innerEditableChild.firstChild!
      // jsdom does not implement HTMLElement.prototype.isContentEditable; mirror browser values
      Object.defineProperty(innerEditable, 'isContentEditable', { value: true, configurable: true })
      Object.defineProperty(innerEditableChild, 'isContentEditable', {
        value: true,
        configurable: true,
      })
      innerInvalidEditable.setAttribute('contenteditable', 'bogus')
      Object.defineProperty(innerInvalidEditable, 'isContentEditable', {
        value: false,
        configurable: true,
      })

      // 1. Mixed rich text (meaningful text/plain + text/html + preview image) stays with editor
      for (const target of [innerInput, innerTextarea, innerEditableChild]) {
        const mixedRichText = createPasteEvent({
          files: [previewFile],
          text: 'Hello rich world',
          html: '<p>Hello <b>rich</b> world</p>',
        })
        fireEvent(target, mixedRichText)
        expect(mixedRichText.defaultPrevented).toBe(false)
      }

      // Text node inside contenteditable also preserves mixed rich text
      const textNodeMixed = createPasteEvent({
        files: [previewFile],
        text: 'Formatted paragraph',
        html: '<p>Formatted paragraph</p>',
      })
      editableTextNode.dispatchEvent(textNodeMixed)
      expect(textNodeMixed.defaultPrevented).toBe(false)

      // URL text with multi-node HTML stays with editor
      const urlWithRichHtml = createPasteEvent({
        files: [previewFile],
        text: 'https://example.com/page',
        html: '<a href="https://example.com/page">Link</a><img src="https://example.com/a.png">',
      })
      fireEvent(innerTextarea, urlWithRichHtml)
      expect(urlWithRichHtml.defaultPrevented).toBe(false)

      // Non-URL text with lone <img> HTML stays with editor
      const captionWithImg = createPasteEvent({
        files: [previewFile],
        text: 'Figure 1 caption',
        html: '<img src="https://example.com/a.png">',
      })
      fireEvent(innerTextarea, captionWithImg)
      expect(captionWithImg.defaultPrevented).toBe(false)
      expect(onValueChange).not.toHaveBeenCalled()

      // 2. Pure image/file inside editable descendant attaches
      const purePaste = createPasteEvent({ files: [pureFile] })
      fireEvent(innerTextarea, purePaste)
      expect(purePaste.defaultPrevented).toBe(true)
      expect(onValueChange).toHaveBeenLastCalledWith(
        [pureFile],
        expect.objectContaining({ reason: 'paste' }),
      )

      // 3. Filename-only (text/plain present, empty text/html) attaches
      const filenamePaste = createPasteEvent({
        files: [filenameFile],
        text: 'photo.png',
        html: '',
      })
      fireEvent(innerInput, filenamePaste)
      expect(filenamePaste.defaultPrevented).toBe(true)
      expect(onValueChange).toHaveBeenLastCalledWith(
        [pureFile, filenameFile],
        expect.objectContaining({ reason: 'paste' }),
      )

      // 4. HTML-only image (empty text/plain, html present) attaches
      const htmlOnlyPaste = createPasteEvent({
        files: [htmlOnlyFile],
        text: '',
        html: '<img src="https://example.com/html-only.png">',
      })
      fireEvent(innerEditableChild, htmlOnlyPaste)
      expect(htmlOnlyPaste.defaultPrevented).toBe(true)
      expect(onValueChange).toHaveBeenLastCalledWith(
        [pureFile, filenameFile, htmlOnlyFile],
        expect.objectContaining({ reason: 'paste' }),
      )

      // 5. Lone wrapped <img> with matching URL-shaped text/plain attaches
      const loneImgPaste = createPasteEvent({
        files: [loneImgFile],
        text: 'https://example.com/lone-img.png',
        html: '<html><head><meta charset="utf-8"></head><body><!--StartFragment--><img src="https://example.com/lone-img.png" alt="lone"><!--EndFragment--></body></html>',
      })
      editableTextNode.dispatchEvent(loneImgPaste)
      expect(loneImgPaste.defaultPrevented).toBe(true)
      expect(onValueChange).toHaveBeenLastCalledWith(
        [pureFile, filenameFile, htmlOnlyFile, loneImgFile],
        expect.objectContaining({ reason: 'paste' }),
      )

      // 6. Non-text <input type="button"> is not treated as an editable text field
      const btnPaste = createPasteEvent({
        files: [btnFile],
        text: 'Hello rich world',
        html: '<p>Hello <b>rich</b> world</p>',
      })
      fireEvent(innerBtnInput, btnPaste)
      expect(btnPaste.defaultPrevented).toBe(true)
      expect(onValueChange).toHaveBeenCalledTimes(5)

      // 7. Standalone invalid contenteditable relies on native isContentEditable (false -> attaches)
      const invalidCePaste = createPasteEvent({
        files: [invalidCeFile],
        text: 'Hello rich world',
        html: '<p>Hello <b>rich</b> world</p>',
      })
      fireEvent(innerInvalidEditable, invalidCePaste)
      expect(invalidCePaste.defaultPrevented).toBe(true)
      expect(onValueChange).toHaveBeenCalledTimes(6)
    })

    it('supports Element, accessor, CSS selector, and document pasteTarget shapes additively', () => {
      const onElementChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const onAccessorChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const onSelectorChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const onDocumentChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const file1 = createTestFile('el.png', 100, 'image/png')
      const file2 = createTestFile('acc-1.png', 100, 'image/png')
      const file3 = createTestFile('acc-2.png', 100, 'image/png')
      const file4 = createTestFile('sel-1.png', 100, 'image/png')
      const file5 = createTestFile('sel-2.png', 100, 'image/png')
      const file6 = createTestFile('doc.png', 100, 'image/png')
      const fileLocal = createTestFile('local.png', 100, 'image/png')

      // 1. Direct Element target (additive with local paste)
      const directEl = document.createElement('div')
      document.body.append(directEl)
      const elRender = render(() => (
        <FileField.Root multiple onValueChange={onElementChange}>
          <FileField.Dropzone allowPaste pasteTarget={directEl} data-testid="dz-el">
            Dropzone
          </FileField.Dropzone>
        </FileField.Root>
      ))
      flush()

      fireEvent(directEl, createPasteEvent({ files: [file1] }))
      expect(onElementChange).toHaveBeenCalledWith(
        [file1],
        expect.objectContaining({ reason: 'paste' }),
      )
      // Local paste still works additively without duplication
      fireEvent(screen.getByTestId('dz-el'), createPasteEvent({ files: [fileLocal] }))
      expect(onElementChange).toHaveBeenCalledTimes(2)
      expect(onElementChange).toHaveBeenLastCalledWith(
        [file1, fileLocal],
        expect.objectContaining({ reason: 'paste' }),
      )
      elRender.unmount()
      directEl.remove()

      // 2. Accessor target: starts null -> element -> replaced element -> null
      const [accessorEl, setAccessorEl] = createSignal<Element | null | undefined>(null)
      const firstBox = document.createElement('div')
      const secondBox = document.createElement('div')
      document.body.append(firstBox, secondBox)

      const accRender = render(() => (
        <FileField.Root multiple onValueChange={onAccessorChange}>
          <FileField.Dropzone allowPaste pasteTarget={() => accessorEl()} data-testid="dz-acc">
            Dropzone
          </FileField.Dropzone>
        </FileField.Root>
      ))
      flush()

      fireEvent(firstBox, createPasteEvent({ files: [file2] }))
      expect(onAccessorChange).not.toHaveBeenCalled()

      setAccessorEl(firstBox)
      flush()
      fireEvent(firstBox, createPasteEvent({ files: [file2] }))
      expect(onAccessorChange).toHaveBeenCalledWith(
        [file2],
        expect.objectContaining({ reason: 'paste' }),
      )

      setAccessorEl(secondBox)
      flush()
      fireEvent(firstBox, createPasteEvent({ files: [file3] }))
      expect(onAccessorChange).toHaveBeenCalledTimes(1)
      fireEvent(secondBox, createPasteEvent({ files: [file3] }))
      expect(onAccessorChange).toHaveBeenCalledTimes(2)

      setAccessorEl(undefined)
      flush()
      fireEvent(secondBox, createPasteEvent({ files: [file3] }))
      expect(onAccessorChange).toHaveBeenCalledTimes(2)
      accRender.unmount()
      firstBox.remove()
      secondBox.remove()

      // 3. CSS selector target: late mount + DOM replacement + invalid selector resilience
      const [selector, setSelector] = createSignal<string>('#dynamic-composer')
      const selRender = render(() => (
        <FileField.Root multiple onValueChange={onSelectorChange}>
          <FileField.Dropzone allowPaste pasteTarget={selector()} data-testid="dz-sel">
            Dropzone
          </FileField.Dropzone>
        </FileField.Root>
      ))
      flush()

      const composer1 = document.createElement('div')
      composer1.id = 'dynamic-composer'
      const composer1Input = document.createElement('textarea')
      composer1.append(composer1Input)
      document.body.append(composer1)

      // Pure image paste inside selector target's textarea attaches
      fireEvent(composer1Input, createPasteEvent({ files: [file4] }))
      expect(onSelectorChange).toHaveBeenCalledWith(
        [file4],
        expect.objectContaining({ reason: 'paste' }),
      )

      // Replace element matching the selector
      composer1.remove()
      const composer2 = document.createElement('div')
      composer2.id = 'dynamic-composer'
      document.body.append(composer2)

      fireEvent(composer2, createPasteEvent({ files: [file5] }))
      expect(onSelectorChange).toHaveBeenCalledTimes(2)
      expect(onSelectorChange).toHaveBeenLastCalledWith(
        [file4, file5],
        expect.objectContaining({ reason: 'paste' }),
      )

      // Invalid CSS selector does not throw
      setSelector('[[[invalid')
      flush()
      expect(() => fireEvent(composer2, createPasteEvent({ files: [file5] }))).not.toThrow()
      expect(onSelectorChange).toHaveBeenCalledTimes(2)
      selRender.unmount()
      composer2.remove()

      // 4. 'document' target handles paste anywhere in ownerDocument without duplicating local paste
      const docRender = render(() => (
        <div>
          <div data-testid="outside-doc">Outside</div>
          <FileField.Root multiple onValueChange={onDocumentChange}>
            <FileField.Dropzone allowPaste pasteTarget="document" data-testid="dz-doc">
              Dropzone
            </FileField.Dropzone>
          </FileField.Root>
        </div>
      ))
      flush()

      fireEvent(screen.getByTestId('outside-doc'), createPasteEvent({ files: [file6] }))
      expect(onDocumentChange).toHaveBeenCalledTimes(1)
      expect(onDocumentChange).toHaveBeenLastCalledWith(
        [file6],
        expect.objectContaining({ reason: 'paste' }),
      )

      // Local paste on the same Dropzone only fires once (not duplicated by document listener)
      fireEvent(screen.getByTestId('dz-doc'), createPasteEvent({ files: [fileLocal] }))
      expect(onDocumentChange).toHaveBeenCalledTimes(2)
      docRender.unmount()
    })

    it('disables both local and pasteTarget paste when allowPaste is false and cleans up listeners', () => {
      const onValueChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const [allowPaste, setAllowPaste] = createSignal(true)
      const [pasteTarget, setPasteTarget] = createSignal<
        FileField.Dropzone.PasteTarget | undefined
      >(undefined)
      const file = createTestFile('toggle.png', 100, 'image/png')
      const addSpy = vi.spyOn(document, 'addEventListener')
      const removeSpy = vi.spyOn(document, 'removeEventListener')

      const rendered = render(() => (
        <div>
          <div data-testid="outside">Outside</div>
          <FileField.Root multiple onValueChange={onValueChange}>
            <FileField.Dropzone
              allowPaste={allowPaste()}
              pasteTarget={pasteTarget()}
              data-testid="dz"
            >
              Dropzone
            </FileField.Dropzone>
          </FileField.Root>
        </div>
      ))
      flush()

      // Omitted pasteTarget with allowPaste=true uses window, not document
      expect(addSpy.mock.calls.filter(([type]) => type === 'paste')).toHaveLength(0)

      // Switch to explicit document pasteTarget
      setPasteTarget('document')
      flush()
      expect(addSpy.mock.calls.filter(([type]) => type === 'paste')).toHaveLength(1)

      fireEvent(screen.getByTestId('outside'), createPasteEvent({ files: [file] }))
      expect(onValueChange).toHaveBeenCalledTimes(1)

      // Disable allowPaste -> removes document listener and blocks both paths
      setAllowPaste(false)
      flush()
      expect(removeSpy.mock.calls.filter(([type]) => type === 'paste')).toHaveLength(1)

      fireEvent(screen.getByTestId('outside'), createPasteEvent({ files: [file] }))
      fireEvent(screen.getByTestId('dz'), createPasteEvent({ files: [file] }))
      expect(onValueChange).toHaveBeenCalledTimes(1)

      // Re-enable and unmount -> cleans up listener
      setAllowPaste(true)
      flush()
      expect(addSpy.mock.calls.filter(([type]) => type === 'paste')).toHaveLength(2)

      rendered.unmount()
      expect(removeSpy.mock.calls.filter(([type]) => type === 'paste')).toHaveLength(2)

      fireEvent(document.body, createPasteEvent({ files: [file] }))
      expect(onValueChange).toHaveBeenCalledTimes(1)

      addSpy.mockRestore()
      removeSpy.mockRestore()
    })

    it('defaults omitted/undefined pasteTarget to bubble-phase ownerWindow, while null and unresolved explicit targets replace it', () => {
      const onLoneChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const onNullChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const onMissingAccessorChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const onMissingSelectorChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const file1 = createTestFile('win-lone.png', 120, 'image/png')
      const file2 = createTestFile('win-undef.png', 120, 'image/png')
      const file3 = createTestFile('null-local.png', 120, 'image/png')
      const file4 = createTestFile('unresolved.png', 120, 'image/png')

      const winAddSpy = vi.spyOn(window, 'addEventListener')
      const winRemoveSpy = vi.spyOn(window, 'removeEventListener')

      // 1. Omitted pasteTarget with allowPaste={true} attaches bubble-phase listener on window
      const loneRender = render(() => (
        <div>
          <div data-testid="outside-lone">Outside</div>
          <FileField.Root multiple onValueChange={onLoneChange}>
            <FileField.Dropzone allowPaste data-testid="dz-lone">
              Dropzone
            </FileField.Dropzone>
          </FileField.Root>
        </div>
      ))
      flush()

      const winPasteAdds = winAddSpy.mock.calls.filter(([type]) => type === 'paste')
      expect(winPasteAdds).toHaveLength(1)
      expect(winPasteAdds[0]?.[2]).toBeUndefined()

      const outsideEvent = createPasteEvent({ files: [file1] })
      fireEvent(screen.getByTestId('outside-lone'), outsideEvent)
      expect(outsideEvent.defaultPrevented).toBe(true)
      expect(onLoneChange).toHaveBeenCalledTimes(1)
      expect(onLoneChange).toHaveBeenLastCalledWith(
        [file1],
        expect.objectContaining({ reason: 'paste' }),
      )

      // Pasting directly inside the dropzone is consumed once (not duplicated by window)
      const localEvent = createPasteEvent({ files: [file2] })
      fireEvent(screen.getByTestId('dz-lone'), localEvent)
      expect(localEvent.defaultPrevented).toBe(true)
      expect(onLoneChange).toHaveBeenCalledTimes(2)
      loneRender.unmount()

      expect(winRemoveSpy.mock.calls.filter(([type]) => type === 'paste')).toHaveLength(1)

      // 2. Explicit pasteTarget={null} is local-only (no window listener)
      const nullRender = render(() => (
        <div>
          <div data-testid="outside-null">Outside</div>
          <FileField.Root multiple onValueChange={onNullChange}>
            <FileField.Dropzone allowPaste pasteTarget={null} data-testid="dz-null">
              Local only
            </FileField.Dropzone>
          </FileField.Root>
        </div>
      ))
      flush()

      expect(winAddSpy.mock.calls.filter(([type]) => type === 'paste')).toHaveLength(1)
      const outsideNullEvent = createPasteEvent({ files: [file3] })
      fireEvent(screen.getByTestId('outside-null'), outsideNullEvent)
      expect(outsideNullEvent.defaultPrevented).toBe(false)
      expect(onNullChange).not.toHaveBeenCalled()

      fireEvent(screen.getByTestId('dz-null'), createPasteEvent({ files: [file3] }))
      expect(onNullChange).toHaveBeenCalledTimes(1)
      nullRender.unmount()

      // 3. Explicit accessor/selector resolving to nothing replaces implicit Window (no fallback)
      const unresolvedRender = render(() => (
        <div>
          <div data-testid="outside-unresolved">Outside</div>
          <FileField.Root multiple onValueChange={onMissingAccessorChange}>
            <FileField.Dropzone allowPaste pasteTarget={() => null} data-testid="dz-miss-acc">
              Missing accessor
            </FileField.Dropzone>
          </FileField.Root>
          <FileField.Root multiple onValueChange={onMissingSelectorChange}>
            <FileField.Dropzone allowPaste pasteTarget="#does-not-exist" data-testid="dz-miss-sel">
              Missing selector
            </FileField.Dropzone>
          </FileField.Root>
        </div>
      ))
      flush()

      expect(winAddSpy.mock.calls.filter(([type]) => type === 'paste')).toHaveLength(1)
      const unresolvedEvent = createPasteEvent({ files: [file4] })
      fireEvent(screen.getByTestId('outside-unresolved'), unresolvedEvent)
      expect(unresolvedEvent.defaultPrevented).toBe(false)
      expect(onMissingAccessorChange).not.toHaveBeenCalled()
      expect(onMissingSelectorChange).not.toHaveBeenCalled()
      unresolvedRender.unmount()

      winAddSpy.mockRestore()
      winRemoveSpy.mockRestore()
    })

    it('declines implicit Window paste when multiple eligible owners exist and resumes once a single owner remains', () => {
      const onFirstChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const onSecondChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const [secondDisabled, setSecondDisabled] = createSignal(false)
      const [secondReadOnly, setSecondReadOnly] = createSignal(false)
      const [secondAllowPaste, setSecondAllowPaste] = createSignal(true)
      const [secondTarget, setSecondTarget] = createSignal<
        FileField.Dropzone.PasteTarget | undefined
      >(undefined)
      const [showSecond, setShowSecond] = createSignal(true)

      const file1 = createTestFile('ambiguous.png', 100, 'image/png')
      const file2 = createTestFile('disambiguated-disabled.png', 100, 'image/png')
      const file3 = createTestFile('disambiguated-readonly.png', 100, 'image/png')
      const file4 = createTestFile('disambiguated-allow.png', 100, 'image/png')
      const file5 = createTestFile('disambiguated-null.png', 100, 'image/png')
      const file6 = createTestFile('disambiguated-unmount.png', 100, 'image/png')

      render(() => (
        <div>
          <div data-testid="outside">Outside</div>
          <FileField.Root multiple onValueChange={onFirstChange}>
            <FileField.Dropzone allowPaste data-testid="dz-first">
              First
            </FileField.Dropzone>
          </FileField.Root>
          <Show when={showSecond()}>
            <FileField.Root
              multiple
              disabled={secondDisabled()}
              readOnly={secondReadOnly()}
              onValueChange={onSecondChange}
            >
              <FileField.Dropzone
                allowPaste={secondAllowPaste()}
                pasteTarget={secondTarget()}
                data-testid="dz-second"
              >
                Second
              </FileField.Dropzone>
            </FileField.Root>
          </Show>
        </div>
      ))
      flush()

      const outside = screen.getByTestId('outside')

      // Two eligible implicit Window owners -> ambiguous, no attachment, native paste untouched
      const ambiguousEvent = createPasteEvent({ files: [file1] })
      fireEvent(outside, ambiguousEvent)
      expect(ambiguousEvent.defaultPrevented).toBe(false)
      expect(onFirstChange).not.toHaveBeenCalled()
      expect(onSecondChange).not.toHaveBeenCalled()

      // Second becomes disabled -> first is lone eligible Window owner
      setSecondDisabled(true)
      flush()
      const afterDisabled = createPasteEvent({ files: [file2] })
      fireEvent(outside, afterDisabled)
      expect(afterDisabled.defaultPrevented).toBe(true)
      expect(onFirstChange).toHaveBeenCalledTimes(1)
      expect(onSecondChange).not.toHaveBeenCalled()

      // Re-enable second, then mark readOnly -> first is lone eligible Window owner
      setSecondDisabled(false)
      setSecondReadOnly(true)
      flush()
      const afterReadOnly = createPasteEvent({ files: [file3] })
      fireEvent(outside, afterReadOnly)
      expect(afterReadOnly.defaultPrevented).toBe(true)
      expect(onFirstChange).toHaveBeenCalledTimes(2)

      // Clear readOnly -> ambiguous again
      setSecondReadOnly(false)
      flush()
      const ambiguousAgain = createPasteEvent({ files: [file1] })
      fireEvent(outside, ambiguousAgain)
      expect(ambiguousAgain.defaultPrevented).toBe(false)
      expect(onFirstChange).toHaveBeenCalledTimes(2)

      // Second disables allowPaste -> first attaches
      setSecondAllowPaste(false)
      flush()
      fireEvent(outside, createPasteEvent({ files: [file4] }))
      expect(onFirstChange).toHaveBeenCalledTimes(3)

      // Second re-enables allowPaste but switches to local-only (null) -> first attaches
      setSecondAllowPaste(true)
      setSecondTarget(null)
      flush()
      fireEvent(outside, createPasteEvent({ files: [file5] }))
      expect(onFirstChange).toHaveBeenCalledTimes(4)

      // Second returns to implicit Window -> ambiguous, then unmounts -> first attaches
      setSecondTarget(undefined)
      flush()
      const ambiguousBeforeUnmount = createPasteEvent({ files: [file1] })
      fireEvent(outside, ambiguousBeforeUnmount)
      expect(ambiguousBeforeUnmount.defaultPrevented).toBe(false)
      expect(onFirstChange).toHaveBeenCalledTimes(4)

      setShowSecond(false)
      flush()
      fireEvent(outside, createPasteEvent({ files: [file6] }))
      expect(onFirstChange).toHaveBeenCalledTimes(5)
      expect(onSecondChange).not.toHaveBeenCalled()
    })

    it('orders priority local > explicit specific > explicit document > implicit Window and respects text/mixed/veto/stopPropagation', () => {
      const onLocalChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const onSpecificChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const onDocChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const onWindowChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const [enableDoc, setEnableDoc] = createSignal(true)
      const [localVeto, setLocalVeto] = createSignal<
        'none' | 'preventDefault' | 'preventBaseUIHandler' | 'stopPropagation' | 'cancel'
      >('none')
      const [specificEl, setSpecificEl] = createSignal<HTMLDivElement | null>(null)

      const file1 = createTestFile('p1.png', 100, 'image/png')
      const file2 = createTestFile('p2.png', 100, 'image/png')
      const file3 = createTestFile('p3.png', 100, 'image/png')
      const file4 = createTestFile('p4.png', 100, 'image/png')
      const file5 = createTestFile('p5.png', 100, 'image/png')

      render(() => (
        <div>
          <div data-testid="outside-priority">Outside</div>
          <textarea data-testid="outside-textarea" />
          <div ref={(el) => setSpecificEl(el)} data-testid="specific-area">
            Specific
          </div>
          <FileField.Root
            multiple
            onValueChange={(files, details) => {
              if (localVeto() === 'cancel') {
                details.cancel()
              }
              onLocalChange(files, details)
            }}
          >
            <FileField.Dropzone
              allowPaste
              pasteTarget={null}
              data-testid="local-dz"
              onPaste={(event) => {
                if (localVeto() === 'preventDefault') {
                  event.preventDefault()
                } else if (localVeto() === 'preventBaseUIHandler') {
                  event.preventBaseUIHandler()
                } else if (localVeto() === 'stopPropagation') {
                  event.stopPropagation()
                }
              }}
            >
              Local
            </FileField.Dropzone>
          </FileField.Root>
          <FileField.Root multiple onValueChange={onSpecificChange}>
            <FileField.Dropzone allowPaste pasteTarget={() => specificEl()}>
              Specific owner
            </FileField.Dropzone>
          </FileField.Root>
          <FileField.Root multiple onValueChange={onDocChange}>
            <FileField.Dropzone allowPaste={enableDoc()} pasteTarget="document">
              Document owner
            </FileField.Dropzone>
          </FileField.Root>
          <FileField.Root multiple onValueChange={onWindowChange}>
            <FileField.Dropzone allowPaste>Window owner</FileField.Dropzone>
          </FileField.Root>
        </div>
      ))
      flush()

      const outside = screen.getByTestId('outside-priority')
      const outsideTextarea = screen.getByTestId('outside-textarea')
      const specificArea = screen.getByTestId('specific-area')
      const localDz = screen.getByTestId('local-dz')

      // 1. Local beats document and implicit Window
      fireEvent(localDz, createPasteEvent({ files: [file1] }))
      expect(onLocalChange).toHaveBeenCalledTimes(1)
      expect(onDocChange).not.toHaveBeenCalled()
      expect(onWindowChange).not.toHaveBeenCalled()

      // 2. Explicit specific beats explicit document and implicit Window
      fireEvent(specificArea, createPasteEvent({ files: [file2] }))
      expect(onSpecificChange).toHaveBeenCalledTimes(1)
      expect(onDocChange).not.toHaveBeenCalled()
      expect(onWindowChange).not.toHaveBeenCalled()

      // 3. Explicit document beats implicit Window
      fireEvent(outside, createPasteEvent({ files: [file3] }))
      expect(onDocChange).toHaveBeenCalledTimes(1)
      expect(onWindowChange).not.toHaveBeenCalled()

      // 4. Disable document owner -> implicit Window handles outside paste
      setEnableDoc(false)
      flush()
      fireEvent(outside, createPasteEvent({ files: [file4] }))
      expect(onWindowChange).toHaveBeenCalledTimes(1)

      // 5. Ordinary text and mixed rich text inside editable stay native
      const plainText = createPasteEvent({ text: 'hello world' })
      fireEvent(outsideTextarea, plainText)
      expect(plainText.defaultPrevented).toBe(false)

      const mixedRichText = createPasteEvent({
        files: [file4],
        text: 'Hello rich text',
        html: '<p><strong>Hello</strong> rich text</p><img src="blob:1" />',
      })
      fireEvent(outsideTextarea, mixedRichText)
      expect(mixedRichText.defaultPrevented).toBe(false)
      expect(onWindowChange).toHaveBeenCalledTimes(1)

      // Pure image inside editable outside attaches to lone implicit Window
      const pureImageInTextarea = createPasteEvent({ files: [file5] })
      fireEvent(outsideTextarea, pureImageInTextarea)
      expect(pureImageInTextarea.defaultPrevented).toBe(true)
      expect(onWindowChange).toHaveBeenCalledTimes(2)

      // 6. Local vetoes prevent implicit Window from claiming
      for (const mode of [
        'preventDefault',
        'preventBaseUIHandler',
        'stopPropagation',
        'cancel',
      ] as const) {
        setLocalVeto(mode)
        flush()
        fireEvent(localDz, createPasteEvent({ files: [file1] }))
        expect(onWindowChange).toHaveBeenCalledTimes(2)
      }
    })

    it('isolates implicit Window paste per frame (ownerDocument.defaultView) without cross-frame ambiguity', () => {
      const onParentChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const onIframeChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const parentFile = createTestFile('parent-win.png', 100, 'image/png')
      const iframeFile = createTestFile('iframe-win.png', 100, 'image/png')

      const parentRender = render(() => (
        <div>
          <div data-testid="parent-outside">Parent outside</div>
          <FileField.Root multiple onValueChange={onParentChange}>
            <FileField.Dropzone allowPaste data-testid="parent-dz">
              Parent dropzone
            </FileField.Dropzone>
          </FileField.Root>
        </div>
      ))
      flush()

      const iframe = document.createElement('iframe')
      document.body.append(iframe)
      const iframeDoc = iframe.contentDocument!
      const iframeHost = iframeDoc.createElement('div')
      const iframeOutside = iframeDoc.createElement('div')
      iframeDoc.body.append(iframeHost, iframeOutside)

      const iframeRender = render(
        () => (
          <FileField.Root multiple onValueChange={onIframeChange}>
            <FileField.Dropzone allowPaste data-testid="iframe-win-dz">
              Iframe dropzone
            </FileField.Dropzone>
          </FileField.Root>
        ),
        { container: iframeHost },
      )
      flush()

      // Parent window paste routes only to parent dropzone (no ambiguity with iframe dropzone)
      fireEvent(screen.getByTestId('parent-outside'), createPasteEvent({ files: [parentFile] }))
      expect(onParentChange).toHaveBeenCalledTimes(1)
      expect(onIframeChange).not.toHaveBeenCalled()

      // Iframe paste routes only to iframe dropzone via iframe.contentWindow
      fireEvent(iframeOutside, createPasteEvent({ files: [iframeFile] }))
      expect(onIframeChange).toHaveBeenCalledTimes(1)
      expect(onParentChange).toHaveBeenCalledTimes(1)

      iframeRender.unmount()
      iframe.remove()
      parentRender.unmount()
    })

    it('prefers nearest eligible local owner over document/overlapping pasteTarget and respects cancellation', () => {
      const onDocZoneChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const onLocalZoneChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const [localDisabled, setLocalDisabled] = createSignal(false)
      const [localAllowPaste, setLocalAllowPaste] = createSignal(true)
      const file1 = createTestFile('local-wins.png', 100, 'image/png')
      const file2 = createTestFile('fallback-doc.png', 100, 'image/png')
      const file3 = createTestFile('canceled.png', 100, 'image/png')

      render(() => (
        <div>
          <div
            data-testid="canceling-wrapper"
            onPaste={(event) => {
              event.preventDefault()
            }}
          >
            Cancels paste
          </div>
          <FileField.Root multiple onValueChange={onDocZoneChange}>
            <FileField.Dropzone
              allowPaste
              pasteTarget="document"
              data-testid="doc-dz"
              onPaste={(event) => {
                if (event.clipboardData?.files?.[0]?.name === 'canceled.png') {
                  event.preventBaseUIHandler()
                }
              }}
            >
              Document zone
            </FileField.Dropzone>
          </FileField.Root>
          <FileField.Root multiple disabled={localDisabled()} onValueChange={onLocalZoneChange}>
            <FileField.Dropzone allowPaste={localAllowPaste()} data-testid="local-dz">
              Local zone
            </FileField.Dropzone>
          </FileField.Root>
        </div>
      ))
      flush()

      const localDz = screen.getByTestId('local-dz')
      const docDz = screen.getByTestId('doc-dz')
      const cancelingWrapper = screen.getByTestId('canceling-wrapper')

      // Nearest eligible local owner wins over pasteTarget="document"
      fireEvent(localDz, createPasteEvent({ files: [file1] }))
      expect(onLocalZoneChange).toHaveBeenCalledTimes(1)
      expect(onLocalZoneChange).toHaveBeenLastCalledWith(
        [file1],
        expect.objectContaining({ reason: 'paste' }),
      )
      expect(onDocZoneChange).not.toHaveBeenCalled()

      // When local owner is disabled, pasteTarget="document" handles it
      setLocalDisabled(true)
      flush()
      fireEvent(localDz, createPasteEvent({ files: [file2] }))
      expect(onLocalZoneChange).toHaveBeenCalledTimes(1)
      expect(onDocZoneChange).toHaveBeenCalledTimes(1)

      // When local owner has allowPaste={false}, pasteTarget="document" handles it
      setLocalDisabled(false)
      setLocalAllowPaste(false)
      flush()
      const file2b = createTestFile('fallback-doc-2.png', 100, 'image/png')
      fireEvent(localDz, createPasteEvent({ files: [file2b] }))
      expect(onLocalZoneChange).toHaveBeenCalledTimes(1)
      expect(onDocZoneChange).toHaveBeenCalledTimes(2)

      // Already-canceled event on external target is respected
      fireEvent(cancelingWrapper, createPasteEvent({ files: [file3] }))
      expect(onDocZoneChange).toHaveBeenCalledTimes(2)

      // preventBaseUIHandler on Dropzone also prevents its own pasteTarget="document" listener
      fireEvent(docDz, createPasteEvent({ files: [file3] }))
      expect(onDocZoneChange).toHaveBeenCalledTimes(2)
    })

    it('uses Dropzone ownerDocument and supports ShadowRoot targets safely across realms', () => {
      const onIframeChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const onShadowChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const iframeFile = createTestFile('iframe.png', 100, 'image/png')
      const shadowFile = createTestFile('shadow.png', 100, 'image/png')

      // 1. Separate HTMLDocument (iframe-like ownerDocument)
      const otherDoc = document.implementation.createHTMLDocument('other')
      const otherContainer = otherDoc.createElement('div')
      const otherOutside = otherDoc.createElement('div')
      otherDoc.body.append(otherContainer, otherOutside)

      const iframeRender = render(
        () => (
          <FileField.Root onValueChange={onIframeChange}>
            <FileField.Dropzone allowPaste pasteTarget="document" data-testid="iframe-dz">
              Iframe dropzone
            </FileField.Dropzone>
          </FileField.Root>
        ),
        { container: otherContainer },
      )
      flush()

      // Pasting in the main document does NOT trigger the other document's Dropzone
      fireEvent(document.body, createPasteEvent({ files: [iframeFile] }))
      expect(onIframeChange).not.toHaveBeenCalled()

      // Pasting in the Dropzone's ownerDocument DOES trigger it
      otherOutside.dispatchEvent(createPasteEvent({ files: [iframeFile] }))
      expect(onIframeChange).toHaveBeenCalledWith(
        [iframeFile],
        expect.objectContaining({ reason: 'paste' }),
      )
      iframeRender.unmount()

      // 2. ShadowRoot selector target
      const shadowHost = document.createElement('div')
      document.body.append(shadowHost)
      const shadowRoot = shadowHost.attachShadow({ mode: 'open' })
      const shadowMount = document.createElement('div')
      shadowRoot.append(shadowMount)

      const shadowRender = render(
        () => (
          <div>
            <div id="shadow-composer">
              <textarea id="shadow-textarea" />
            </div>
            <FileField.Root onValueChange={onShadowChange}>
              <FileField.Dropzone allowPaste pasteTarget="#shadow-composer">
                Shadow dropzone
              </FileField.Dropzone>
            </FileField.Root>
          </div>
        ),
        { container: shadowMount },
      )
      flush()

      const shadowTextarea = shadowRoot.querySelector('#shadow-textarea')!
      shadowTextarea.dispatchEvent(createPasteEvent({ files: [shadowFile] }))
      expect(onShadowChange).toHaveBeenCalledWith(
        [shadowFile],
        expect.objectContaining({ reason: 'paste' }),
      )

      shadowRender.unmount()
      shadowHost.remove()
    })

    it('keeps explicit Element pasteTarget live when moved from open or closed ShadowRoot into ownerDocument', () => {
      for (const mode of ['open', 'closed'] as const) {
        const onValueChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
        const beforeMoveFile = createTestFile(`before-${mode}.png`, 100, 'image/png')
        const afterMoveFile = createTestFile(`after-${mode}.png`, 100, 'image/png')
        const afterUnmountFile = createTestFile(`unmount-${mode}.png`, 100, 'image/png')

        const shadowHost = document.createElement('div')
        document.body.append(shadowHost)
        const shadowRoot = shadowHost.attachShadow({ mode })
        const movingTarget = document.createElement('div')
        shadowRoot.append(movingTarget)

        const rendered = render(() => (
          <FileField.Root multiple onValueChange={onValueChange}>
            <FileField.Dropzone allowPaste pasteTarget={movingTarget}>
              Dropzone
            </FileField.Dropzone>
          </FileField.Root>
        ))
        flush()

        movingTarget.dispatchEvent(createPasteEvent({ files: [beforeMoveFile] }))
        flush()
        expect(onValueChange).toHaveBeenCalledTimes(1)
        expect(onValueChange).toHaveBeenLastCalledWith(
          [beforeMoveFile],
          expect.objectContaining({ reason: 'paste' }),
        )

        // Move the same Element from ShadowRoot into Dropzone ownerDocument
        document.body.append(movingTarget)
        movingTarget.dispatchEvent(createPasteEvent({ files: [afterMoveFile] }))
        expect(onValueChange).toHaveBeenCalledTimes(2)
        expect(onValueChange).toHaveBeenLastCalledWith(
          [beforeMoveFile, afterMoveFile],
          expect.objectContaining({ reason: 'paste' }),
        )

        rendered.unmount()
        movingTarget.dispatchEvent(createPasteEvent({ files: [afterUnmountFile] }))
        expect(onValueChange).toHaveBeenCalledTimes(2)

        movingTarget.remove()
        shadowHost.remove()
      }
    })

    it('preserves outer local Dropzone priority and cancellation over external pasteTarget across open and closed ShadowRoots', () => {
      for (const mode of ['open', 'closed'] as const) {
        const onLocalChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
        const onExternalChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
        const onDocChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
        const [localDisabled, setLocalDisabled] = createSignal(false)
        const [localReadOnly, setLocalReadOnly] = createSignal(false)
        const [localAllowPaste, setLocalAllowPaste] = createSignal(true)
        let vetoMode: 'none' | 'preventDefault' | 'preventBaseUI' | 'cancelDetails' = 'none'

        const shadowHost = document.createElement('div')
        const shadowRoot = shadowHost.attachShadow({ mode })
        const innerTarget = document.createElement('div')
        shadowRoot.append(innerTarget)

        const rendered = render(() => (
          <div>
            <FileField.Root
              multiple
              disabled={localDisabled()}
              readOnly={localReadOnly()}
              onValueChange={(files, details) => {
                if (vetoMode === 'cancelDetails') {
                  details.cancel()
                  return
                }
                onLocalChange(files, details)
              }}
            >
              <FileField.Dropzone
                allowPaste={localAllowPaste()}
                data-testid={`outer-local-${mode}`}
                onPaste={(event) => {
                  if (vetoMode === 'preventDefault') {
                    event.preventDefault()
                  } else if (vetoMode === 'preventBaseUI') {
                    event.preventBaseUIHandler()
                  }
                }}
              >
                Outer local
              </FileField.Dropzone>
            </FileField.Root>
            <FileField.Root multiple onValueChange={onExternalChange}>
              <FileField.Dropzone allowPaste pasteTarget={() => innerTarget}>
                External specific
              </FileField.Dropzone>
            </FileField.Root>
            <FileField.Root multiple onValueChange={onDocChange}>
              <FileField.Dropzone allowPaste pasteTarget="document">
                Document fallback
              </FileField.Dropzone>
            </FileField.Root>
          </div>
        ))
        flush()

        const outerLocal = screen.getByTestId(`outer-local-${mode}`)
        outerLocal.append(shadowHost)

        // 1. Eligible outer local Dropzone has first refusal and consumes once
        const f1 = createTestFile(`local-first-${mode}.png`, 100, 'image/png')
        innerTarget.dispatchEvent(createPasteEvent({ files: [f1] }))
        expect(onLocalChange).toHaveBeenCalledTimes(1)
        expect(onLocalChange).toHaveBeenLastCalledWith(
          [f1],
          expect.objectContaining({ reason: 'paste' }),
        )
        expect(onExternalChange).not.toHaveBeenCalled()
        expect(onDocChange).not.toHaveBeenCalled()

        // 2. Local preventDefault() vetoes external pasteTarget
        vetoMode = 'preventDefault'
        const f2 = createTestFile(`veto-default-${mode}.png`, 100, 'image/png')
        innerTarget.dispatchEvent(createPasteEvent({ files: [f2] }))
        expect(onLocalChange).toHaveBeenCalledTimes(1)
        expect(onExternalChange).not.toHaveBeenCalled()
        expect(onDocChange).not.toHaveBeenCalled()

        // 3. Local preventBaseUIHandler() vetoes external pasteTarget
        vetoMode = 'preventBaseUI'
        const f3 = createTestFile(`veto-baseui-${mode}.png`, 100, 'image/png')
        innerTarget.dispatchEvent(createPasteEvent({ files: [f3] }))
        expect(onLocalChange).toHaveBeenCalledTimes(1)
        expect(onExternalChange).not.toHaveBeenCalled()
        expect(onDocChange).not.toHaveBeenCalled()

        // 4. Local details.cancel() prevents external pasteTarget from receiving
        vetoMode = 'cancelDetails'
        const f4 = createTestFile(`veto-details-${mode}.png`, 100, 'image/png')
        innerTarget.dispatchEvent(createPasteEvent({ files: [f4] }))
        expect(onLocalChange).toHaveBeenCalledTimes(1)
        expect(onExternalChange).not.toHaveBeenCalled()
        expect(onDocChange).not.toHaveBeenCalled()

        // 5. When outer local is ineligible (disabled / readOnly / allowPaste=false), specific beats document
        vetoMode = 'none'
        setLocalDisabled(true)
        flush()
        const f5 = createTestFile(`fallback-disabled-${mode}.png`, 100, 'image/png')
        innerTarget.dispatchEvent(createPasteEvent({ files: [f5] }))
        expect(onExternalChange).toHaveBeenCalledTimes(1)
        expect(onDocChange).not.toHaveBeenCalled()

        setLocalDisabled(false)
        setLocalReadOnly(true)
        flush()
        const f6 = createTestFile(`fallback-readonly-${mode}.png`, 100, 'image/png')
        innerTarget.dispatchEvent(createPasteEvent({ files: [f6] }))
        expect(onExternalChange).toHaveBeenCalledTimes(2)
        expect(onDocChange).not.toHaveBeenCalled()

        setLocalReadOnly(false)
        setLocalAllowPaste(false)
        flush()
        const f7 = createTestFile(`fallback-no-paste-${mode}.png`, 100, 'image/png')
        innerTarget.dispatchEvent(createPasteEvent({ files: [f7] }))
        expect(onExternalChange).toHaveBeenCalledTimes(3)
        expect(onDocChange).not.toHaveBeenCalled()

        rendered.unmount()
      }
    })

    it('defers preallocated detached Element pasteTarget once attached under an eligible local Dropzone', () => {
      const onLocalChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const onExternalChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const onDocChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const [localDisabled, setLocalDisabled] = createSignal(false)
      let vetoMode:
        | 'none'
        | 'preventDefault'
        | 'preventBaseUI'
        | 'cancelDetails'
        | 'stopPropagation' = 'none'

      // Detached when bound to pasteTarget
      const preallocatedTarget = document.createElement('div')

      const rendered = render(() => (
        <div>
          <FileField.Root
            multiple
            disabled={localDisabled()}
            onValueChange={(files, details) => {
              if (vetoMode === 'cancelDetails') {
                details.cancel()
                return
              }
              onLocalChange(files, details)
            }}
          >
            <FileField.Dropzone
              allowPaste
              data-testid="outer-local-preallocated"
              onPaste={(event) => {
                if (vetoMode === 'preventDefault') {
                  event.preventDefault()
                } else if (vetoMode === 'preventBaseUI') {
                  event.preventBaseUIHandler()
                } else if (vetoMode === 'stopPropagation') {
                  event.stopPropagation()
                }
              }}
            >
              Outer local
            </FileField.Dropzone>
          </FileField.Root>
          <FileField.Root multiple onValueChange={onExternalChange}>
            <FileField.Dropzone allowPaste pasteTarget={preallocatedTarget}>
              External specific
            </FileField.Dropzone>
          </FileField.Root>
          <FileField.Root multiple onValueChange={onDocChange}>
            <FileField.Dropzone allowPaste pasteTarget="document">
              Document fallback
            </FileField.Dropzone>
          </FileField.Root>
        </div>
      ))
      flush()

      // Still detached -> external direct listener handles it
      const detachedFile = createTestFile('detached.png', 100, 'image/png')
      preallocatedTarget.dispatchEvent(createPasteEvent({ files: [detachedFile] }))
      flush()
      expect(onExternalChange).toHaveBeenCalledTimes(1)
      expect(onLocalChange).not.toHaveBeenCalled()
      expect(onDocChange).not.toHaveBeenCalled()

      // Attach under eligible outer local Dropzone without changing pasteTarget prop identity
      const outerLocal = screen.getByTestId('outer-local-preallocated')
      outerLocal.append(preallocatedTarget)

      // 1. Eligible local Dropzone accepts and consumes once
      const f1 = createTestFile('attached-local.png', 100, 'image/png')
      preallocatedTarget.dispatchEvent(createPasteEvent({ files: [f1] }))
      flush()
      expect(onLocalChange).toHaveBeenCalledTimes(1)
      expect(onLocalChange).toHaveBeenLastCalledWith(
        [f1],
        expect.objectContaining({ reason: 'paste' }),
      )
      expect(onExternalChange).toHaveBeenCalledTimes(1)
      expect(onDocChange).not.toHaveBeenCalled()

      // 2. Local preventDefault() vetoes external
      vetoMode = 'preventDefault'
      preallocatedTarget.dispatchEvent(
        createPasteEvent({ files: [createTestFile('veto-default.png', 100, 'image/png')] }),
      )
      expect(onLocalChange).toHaveBeenCalledTimes(1)
      expect(onExternalChange).toHaveBeenCalledTimes(1)
      expect(onDocChange).not.toHaveBeenCalled()

      // 3. Local preventBaseUIHandler() vetoes external
      vetoMode = 'preventBaseUI'
      preallocatedTarget.dispatchEvent(
        createPasteEvent({ files: [createTestFile('veto-baseui.png', 100, 'image/png')] }),
      )
      expect(onLocalChange).toHaveBeenCalledTimes(1)
      expect(onExternalChange).toHaveBeenCalledTimes(1)
      expect(onDocChange).not.toHaveBeenCalled()

      // 4. Local details.cancel() vetoes external
      vetoMode = 'cancelDetails'
      preallocatedTarget.dispatchEvent(
        createPasteEvent({ files: [createTestFile('veto-details.png', 100, 'image/png')] }),
      )
      expect(onLocalChange).toHaveBeenCalledTimes(1)
      expect(onExternalChange).toHaveBeenCalledTimes(1)
      expect(onDocChange).not.toHaveBeenCalled()

      // 5. Local stopPropagation() prevents document drain (even when local is disabled)
      vetoMode = 'stopPropagation'
      setLocalDisabled(true)
      flush()
      preallocatedTarget.dispatchEvent(
        createPasteEvent({ files: [createTestFile('veto-stop.png', 100, 'image/png')] }),
      )
      expect(onLocalChange).toHaveBeenCalledTimes(1)
      expect(onExternalChange).toHaveBeenCalledTimes(1)
      expect(onDocChange).not.toHaveBeenCalled()

      // 6. When outer local is disabled without veto, external specific receives once (beating document)
      vetoMode = 'none'
      const f6 = createTestFile('fallback-disabled.png', 100, 'image/png')
      preallocatedTarget.dispatchEvent(createPasteEvent({ files: [f6] }))
      flush()
      expect(onExternalChange).toHaveBeenCalledTimes(2)
      expect(onExternalChange).toHaveBeenLastCalledWith(
        [detachedFile, f6],
        expect.objectContaining({ reason: 'paste' }),
      )
      expect(onDocChange).not.toHaveBeenCalled()

      rendered.unmount()
    })

    it('defers ShadowRoot pasteTarget when target paste handler removes its open or closed host without stopping propagation', () => {
      for (const mode of ['open', 'closed'] as const) {
        const onLocalChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
        const onExternalChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
        const onDocChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
        const [localDisabled, setLocalDisabled] = createSignal(false)
        let vetoMode:
          | 'none'
          | 'preventDefault'
          | 'preventBaseUI'
          | 'cancelDetails'
          | 'stopPropagation' = 'none'

        const shadowHost = document.createElement('div')
        const shadowRoot = shadowHost.attachShadow({ mode })
        const innerTarget = document.createElement('div')
        shadowRoot.append(innerTarget)
        innerTarget.addEventListener('paste', () => {
          shadowHost.remove()
        })

        const rendered = render(() => (
          <div>
            <FileField.Root
              multiple
              disabled={localDisabled()}
              onValueChange={(files, details) => {
                if (vetoMode === 'cancelDetails') {
                  details.cancel()
                  return
                }
                onLocalChange(files, details)
              }}
            >
              <FileField.Dropzone
                allowPaste
                data-testid={`outer-local-disconnect-${mode}`}
                onPaste={(event) => {
                  if (vetoMode === 'preventDefault') {
                    event.preventDefault()
                  } else if (vetoMode === 'preventBaseUI') {
                    event.preventBaseUIHandler()
                  } else if (vetoMode === 'stopPropagation') {
                    event.stopPropagation()
                  }
                }}
              >
                Outer local
              </FileField.Dropzone>
            </FileField.Root>
            <FileField.Root multiple onValueChange={onExternalChange}>
              <FileField.Dropzone allowPaste pasteTarget={innerTarget}>
                External specific
              </FileField.Dropzone>
            </FileField.Root>
            <FileField.Root multiple onValueChange={onDocChange}>
              <FileField.Dropzone allowPaste pasteTarget="document">
                Document fallback
              </FileField.Dropzone>
            </FileField.Root>
          </div>
        ))
        flush()

        const outerLocal = screen.getByTestId(`outer-local-disconnect-${mode}`)

        // 1. Eligible local Dropzone still gets first refusal and consumes once after host removal
        outerLocal.append(shadowHost)
        const f1 = createTestFile(`disconnect-local-${mode}.png`, 100, 'image/png')
        innerTarget.dispatchEvent(createPasteEvent({ files: [f1] }))
        flush()
        expect(shadowHost.isConnected).toBe(false)
        expect(onLocalChange).toHaveBeenCalledTimes(1)
        expect(onLocalChange).toHaveBeenLastCalledWith(
          [f1],
          expect.objectContaining({ reason: 'paste' }),
        )
        expect(onExternalChange).not.toHaveBeenCalled()
        expect(onDocChange).not.toHaveBeenCalled()

        // 2. Local preventDefault() still vetoes external after host removal
        vetoMode = 'preventDefault'
        outerLocal.append(shadowHost)
        innerTarget.dispatchEvent(
          createPasteEvent({
            files: [createTestFile(`disconnect-default-${mode}.png`, 100, 'image/png')],
          }),
        )
        expect(shadowHost.isConnected).toBe(false)
        expect(onLocalChange).toHaveBeenCalledTimes(1)
        expect(onExternalChange).not.toHaveBeenCalled()
        expect(onDocChange).not.toHaveBeenCalled()

        // 3. Local preventBaseUIHandler() still vetoes external after host removal
        vetoMode = 'preventBaseUI'
        outerLocal.append(shadowHost)
        innerTarget.dispatchEvent(
          createPasteEvent({
            files: [createTestFile(`disconnect-baseui-${mode}.png`, 100, 'image/png')],
          }),
        )
        expect(shadowHost.isConnected).toBe(false)
        expect(onLocalChange).toHaveBeenCalledTimes(1)
        expect(onExternalChange).not.toHaveBeenCalled()
        expect(onDocChange).not.toHaveBeenCalled()

        // 4. Local details.cancel() still vetoes external after host removal
        vetoMode = 'cancelDetails'
        outerLocal.append(shadowHost)
        innerTarget.dispatchEvent(
          createPasteEvent({
            files: [createTestFile(`disconnect-details-${mode}.png`, 100, 'image/png')],
          }),
        )
        expect(shadowHost.isConnected).toBe(false)
        expect(onLocalChange).toHaveBeenCalledTimes(1)
        expect(onExternalChange).not.toHaveBeenCalled()
        expect(onDocChange).not.toHaveBeenCalled()

        // 5. Local stopPropagation() prevents document drain after host removal
        vetoMode = 'stopPropagation'
        setLocalDisabled(true)
        flush()
        outerLocal.append(shadowHost)
        innerTarget.dispatchEvent(
          createPasteEvent({
            files: [createTestFile(`disconnect-stop-${mode}.png`, 100, 'image/png')],
          }),
        )
        expect(shadowHost.isConnected).toBe(false)
        expect(onLocalChange).toHaveBeenCalledTimes(1)
        expect(onExternalChange).not.toHaveBeenCalled()
        expect(onDocChange).not.toHaveBeenCalled()

        // 6. When outer local is disabled without veto, external specific drains once at document
        vetoMode = 'none'
        outerLocal.append(shadowHost)
        const f6 = createTestFile(`disconnect-fallback-${mode}.png`, 100, 'image/png')
        innerTarget.dispatchEvent(createPasteEvent({ files: [f6] }))
        flush()
        expect(shadowHost.isConnected).toBe(false)
        expect(onExternalChange).toHaveBeenCalledTimes(1)
        expect(onExternalChange).toHaveBeenLastCalledWith(
          [f6],
          expect.objectContaining({ reason: 'paste' }),
        )
        expect(onDocChange).not.toHaveBeenCalled()

        rendered.unmount()
      }
    })

    it('respects consumer event.preventDefault, preventBaseUIHandler, and details.cancel', () => {
      const onValueChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const file = createTestFile('cancel.png', 128, 'image/png')
      let mode: 'none' | 'preventDefault' | 'preventBaseUI' | 'cancelDetails' = 'preventDefault'

      render(() => (
        <FileField.Root
          onValueChange={(files, details) => {
            if (mode === 'cancelDetails') {
              details.cancel()
              return
            }
            onValueChange(files, details)
          }}
        >
          <FileField.Dropzone
            allowPaste
            data-testid="dropzone"
            onPaste={(event) => {
              if (mode === 'preventDefault') {
                event.preventDefault()
              } else if (mode === 'preventBaseUI') {
                event.preventBaseUIHandler()
              }
            }}
          >
            Paste here
          </FileField.Dropzone>
          <FileField.ItemList>
            {(f) => (
              <FileField.Item file={f}>
                <FileField.ItemName />
              </FileField.Item>
            )}
          </FileField.ItemList>
        </FileField.Root>
      ))
      flush()

      const dropzone = screen.getByTestId('dropzone')

      // 1. Consumer event.preventDefault()
      fireEvent(dropzone, createPasteEvent({ files: [file] }))
      expect(onValueChange).not.toHaveBeenCalled()
      expect(screen.queryByText('cancel.png')).toBeNull()

      // 2. Consumer event.preventBaseUIHandler()
      mode = 'preventBaseUI'
      const baseUiCancelled = createPasteEvent({ files: [file] })
      fireEvent(dropzone, baseUiCancelled)
      expect(baseUiCancelled.defaultPrevented).toBe(false)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(screen.queryByText('cancel.png')).toBeNull()

      // 3. details.cancel() inside onValueChange
      mode = 'cancelDetails'
      const detailsCancelled = createPasteEvent({ files: [file] })
      fireEvent(dropzone, detailsCancelled)
      expect(detailsCancelled.defaultPrevented).toBe(true)
      expect(screen.queryByText('cancel.png')).toBeNull()
    })

    it('reuses normal validation, limits, onReject, and HiddenInput sync on paste', () => {
      const onValueChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const onReject = vi.fn<NonNullable<FileField.Root.Props['onReject']>>()
      const good1 = createTestFile('ok1.png', 100, 'image/png')
      const good2 = createTestFile('ok2.png', 100, 'image/png')
      const badType = createTestFile('doc.pdf', 100, 'application/pdf')
      const tooBig = createTestFile('huge.png', 2000, 'image/png')

      render(() => (
        <FileField.Root
          multiple
          accept="image/*"
          maxSize={500}
          maxFiles={1}
          onValueChange={onValueChange}
          onReject={onReject}
        >
          <FileField.Dropzone allowPaste data-testid="dropzone">
            Paste images
          </FileField.Dropzone>
          <FileField.HiddenInput data-testid="hidden-input" />
        </FileField.Root>
      ))
      flush()

      const dropzone = screen.getByTestId('dropzone')
      fireEvent(dropzone, createPasteEvent({ files: [good1, badType, tooBig, good2] }))

      expect(onValueChange).toHaveBeenCalledWith(
        [good1],
        expect.objectContaining({ reason: 'paste' }),
      )
      expect(onReject).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({ file: badType, reason: 'file-invalid-type' }),
          expect.objectContaining({ file: tooBig, reason: 'file-too-large' }),
          expect.objectContaining({ file: good2, reason: 'too-many-files' }),
        ]),
        expect.objectContaining({ reason: 'paste' }),
      )
    })

    it('keeps drag, click, and paste independent and stays local with pasteTarget={null}', () => {
      const onPasteOnlyChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const onNoPasteChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const file = createTestFile('indep.png', 120, 'image/png')

      render(() => (
        <div>
          <div data-testid="outside">Outside</div>
          <FileField.Root onValueChange={onPasteOnlyChange}>
            <FileField.Dropzone
              allowPaste
              pasteTarget={null}
              noClick
              noDrag
              data-testid="dz-paste-only"
            >
              Paste only
            </FileField.Dropzone>
            <FileField.HiddenInput data-testid="input-paste-only" />
          </FileField.Root>
          <FileField.Root onValueChange={onNoPasteChange}>
            <FileField.Dropzone allowPaste={false} data-testid="dz-no-paste">
              Click and drag only
            </FileField.Dropzone>
            <FileField.HiddenInput data-testid="input-no-paste" />
          </FileField.Root>
        </div>
      ))
      flush()

      const outside = screen.getByTestId('outside')
      const dzPasteOnly = screen.getByTestId('dz-paste-only')
      const dzNoPaste = screen.getByTestId('dz-no-paste')
      const pasteOnlyInput = screen.getByTestId('input-paste-only') as HTMLInputElement
      const noPasteInput = screen.getByTestId('input-no-paste') as HTMLInputElement
      const pasteOnlyClickSpy = vi.spyOn(pasteOnlyInput, 'click')
      const noPasteClickSpy = vi.spyOn(noPasteInput, 'click')

      // Pasting outside does not trigger either Dropzone (pasteTarget={null} is local-only)
      const outsidePaste = createPasteEvent({ files: [file] })
      fireEvent(outside, outsidePaste)
      expect(outsidePaste.defaultPrevented).toBe(false)
      expect(onPasteOnlyChange).not.toHaveBeenCalled()
      expect(onNoPasteChange).not.toHaveBeenCalled()

      // noClick + noDrag still supports paste
      fireEvent.click(dzPasteOnly)
      expect(pasteOnlyClickSpy).not.toHaveBeenCalled()
      fireEvent(dzPasteOnly, createDragEvent('drop', [file]))
      expect(onPasteOnlyChange).not.toHaveBeenCalled()

      fireEvent(dzPasteOnly, createPasteEvent({ files: [file] }))
      expect(onPasteOnlyChange).toHaveBeenCalledWith(
        [file],
        expect.objectContaining({ reason: 'paste' }),
      )

      // allowPaste={false} still supports click and drag/drop
      fireEvent.click(dzNoPaste)
      expect(noPasteClickSpy).toHaveBeenCalledTimes(1)
      fireEvent(dzNoPaste, createDragEvent('drop', [file]))
      expect(onNoPasteChange).toHaveBeenCalledWith(
        [file],
        expect.objectContaining({ reason: 'drop' }),
      )
    })

    it('prevents duplicate consumption when native paste bubbles through nested Dropzones', () => {
      const onOuterChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const onInnerChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const file1 = createTestFile('nested-1.png', 100, 'image/png')
      const file2 = createTestFile('nested-2.png', 100, 'image/png')

      render(() => (
        <FileField.Root multiple onValueChange={onOuterChange}>
          <FileField.Dropzone allowPaste data-testid="outer-dz">
            <FileField.Root multiple onValueChange={onInnerChange}>
              <FileField.Dropzone allowPaste data-testid="inner-dz">
                Inner
              </FileField.Dropzone>
            </FileField.Root>
          </FileField.Dropzone>
        </FileField.Root>
      ))
      flush()

      const innerDz = screen.getByTestId('inner-dz')

      // Standard cancelable paste event bubbling from inner to outer
      const cancelablePaste = createPasteEvent({ files: [file1], cancelable: true })
      fireEvent(innerDz, cancelablePaste)
      expect(cancelablePaste.defaultPrevented).toBe(true)
      expect(onInnerChange).toHaveBeenCalledTimes(1)
      expect(onInnerChange).toHaveBeenCalledWith(
        [file1],
        expect.objectContaining({ reason: 'paste' }),
      )
      expect(onOuterChange).not.toHaveBeenCalled()

      // Non-cancelable synthetic paste event also deduplicates via WeakSet tracking
      const nonCancelablePaste = createPasteEvent({ files: [file2], cancelable: false })
      fireEvent(innerDz, nonCancelablePaste)
      expect(onInnerChange).toHaveBeenCalledTimes(2)
      expect(onOuterChange).not.toHaveBeenCalled()
    })
  })

  describe('disabled, readOnly, focus, and Field ARIA integration', () => {
    it('blocks click, keyboard, drag/drop, and paste when disabled or readOnly', () => {
      const file = createTestFile('a.png', 100, 'image/png')
      const onValueChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()

      const disabledRender = render(() => (
        <FileField.Root disabled onValueChange={onValueChange}>
          <FileField.Dropzone allowPaste data-testid="dz-disabled">
            Disabled
          </FileField.Dropzone>
          <FileField.HiddenInput data-testid="input-disabled" />
        </FileField.Root>
      ))
      flush()

      const dzDisabled = screen.getByTestId('dz-disabled')
      const clickSpy = vi.spyOn(screen.getByTestId('input-disabled') as HTMLInputElement, 'click')

      expect(dzDisabled.getAttribute('aria-disabled')).toBe('true')
      expect(dzDisabled.getAttribute('tabindex')).toBeNull()
      expect(dzDisabled.hasAttribute('data-disabled')).toBe(true)

      fireEvent.click(dzDisabled)
      fireEvent.keyDown(dzDisabled, { key: 'Enter' })
      fireEvent(dzDisabled, createDragEvent('dragenter', [file]))
      fireEvent(dzDisabled, createDragEvent('drop', [file]))
      const pasteEvent = new Event('paste', { bubbles: true, cancelable: true })
      Object.defineProperty(pasteEvent, 'clipboardData', { value: { files: [file] } })
      fireEvent(dzDisabled, pasteEvent)

      expect(dzDisabled.hasAttribute('data-dragging')).toBe(false)
      expect(clickSpy).not.toHaveBeenCalled()
      expect(onValueChange).not.toHaveBeenCalled()
      disabledRender.unmount()

      render(() => (
        <FileField.Root readOnly onValueChange={onValueChange}>
          <FileField.Dropzone allowPaste data-testid="dz-readonly">
            ReadOnly
          </FileField.Dropzone>
          <FileField.HiddenInput data-testid="input-readonly" />
        </FileField.Root>
      ))
      flush()

      const dzReadOnly = screen.getByTestId('dz-readonly')
      const clickSpyRO = vi.spyOn(screen.getByTestId('input-readonly') as HTMLInputElement, 'click')

      expect(dzReadOnly.hasAttribute('data-readonly')).toBe(true)
      fireEvent.click(dzReadOnly)
      fireEvent.keyDown(dzReadOnly, { key: ' ' })
      fireEvent(dzReadOnly, createDragEvent('dragenter', [file]))
      fireEvent(dzReadOnly, createDragEvent('drop', [file]))
      fireEvent(dzReadOnly, pasteEvent)

      expect(dzReadOnly.hasAttribute('data-dragging')).toBe(false)
      expect(clickSpyRO).not.toHaveBeenCalled()
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('wires Field ARIA attributes and updates focused/touched state on focus and blur', () => {
      render(() => (
        <Field.Root invalid>
          <Field.Label data-testid="label">Documents</Field.Label>
          <Field.Description data-testid="desc">PDF files only</Field.Description>
          <FileField.Root data-testid="root">
            <FileField.Dropzone data-testid="dropzone">
              <button type="button" data-testid="inner-btn">
                Inner
              </button>
            </FileField.Dropzone>
            <FileField.HiddenInput />
          </FileField.Root>
        </Field.Root>
      ))
      flush()

      const root = screen.getByTestId('root')
      const dropzone = screen.getByTestId('dropzone')
      const label = screen.getByTestId('label')
      const desc = screen.getByTestId('desc')
      const innerBtn = screen.getByTestId('inner-btn')

      expect(dropzone.getAttribute('aria-labelledby')).toBe(label.id)
      expect(dropzone.getAttribute('aria-describedby')).toContain(desc.id)
      expect(dropzone.getAttribute('aria-invalid')).toBe('true')

      fireEvent.focus(dropzone)
      expect(root.hasAttribute('data-focused')).toBe(true)

      // Blurring to an element inside dropzone keeps focus and does not mark touched
      fireEvent.blur(dropzone, { relatedTarget: innerBtn })
      expect(root.hasAttribute('data-focused')).toBe(true)
      expect(root.hasAttribute('data-touched')).toBe(false)

      // Blurring outside dropzone clears focus and marks touched
      fireEvent.blur(dropzone, { relatedTarget: document.body })
      expect(root.hasAttribute('data-focused')).toBe(false)
      expect(root.hasAttribute('data-touched')).toBe(true)
    })
  })
})

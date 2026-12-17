import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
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
  cancelable?: boolean
}): Event {
  const event = new Event('paste', {
    bubbles: true,
    cancelable: options?.cancelable ?? true,
  })
  const clipboardData = {
    files: options?.files ?? [],
    items: options?.items ?? [],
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
            Drop and paste
          </FileField.Dropzone>
          <FileField.HiddenInput data-testid="input-2" />
        </FileField.Root>
      ))
      flush()

      const dzNoClick = screen.getByTestId('dz-noclick')
      const input2 = screen.getByTestId('input-2') as HTMLInputElement
      const clickSpy2 = vi.spyOn(input2, 'click')

      // noClick with default allowPaste (true) omits role="button" but stays keyboard focusable
      expect(dzNoClick.getAttribute('role')).toBeNull()
      expect(dzNoClick.getAttribute('tabindex')).toBe('0')

      fireEvent.click(dzNoClick)
      expect(clickSpy2).not.toHaveBeenCalled()
      second.unmount()

      render(() => (
        <FileField.Root>
          <FileField.Dropzone noClick allowPaste={false} data-testid="dz-noclick-nopaste">
            Drop only
          </FileField.Dropzone>
          <FileField.HiddenInput data-testid="input-3" />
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
    it('enables file paste by default, supports explicit true, and opts out with allowPaste={false}', () => {
      const onDefaultChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const onTrueChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const onFalseChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const fileA = createTestFile('default-clip.png', 256, 'image/png')
      const fileB = createTestFile('explicit-clip.png', 256, 'image/png')
      const fileC = createTestFile('blocked-clip.png', 256, 'image/png')

      // Default (allowPaste omitted) -> enabled
      const defaultRender = render(() => (
        <FileField.Root onValueChange={onDefaultChange}>
          <FileField.Dropzone noClick data-testid="dz-default">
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

      const dzDefault = screen.getByTestId('dz-default')
      expect(dzDefault.getAttribute('role')).toBeNull()
      expect(dzDefault.getAttribute('tabindex')).toBe('0')

      const defaultPaste = createPasteEvent({ files: [fileA] })
      fireEvent(dzDefault, defaultPaste)
      expect(defaultPaste.defaultPrevented).toBe(true)
      expect(onDefaultChange).toHaveBeenCalledWith(
        [fileA],
        expect.objectContaining({ reason: 'paste' }),
      )
      expect(screen.getByText('default-clip.png')).toBeTruthy()
      defaultRender.unmount()

      // Explicit allowPaste={true}
      const trueRender = render(() => (
        <FileField.Root onValueChange={onTrueChange}>
          <FileField.Dropzone noClick allowPaste data-testid="dz-true">
            Paste here
          </FileField.Dropzone>
        </FileField.Root>
      ))
      flush()

      const dzTrue = screen.getByTestId('dz-true')
      expect(dzTrue.getAttribute('role')).toBeNull()
      expect(dzTrue.getAttribute('tabindex')).toBe('0')

      const truePaste = createPasteEvent({ files: [fileB] })
      fireEvent(dzTrue, truePaste)
      expect(truePaste.defaultPrevented).toBe(true)
      expect(onTrueChange).toHaveBeenCalledWith(
        [fileB],
        expect.objectContaining({ reason: 'paste' }),
      )
      trueRender.unmount()

      // Explicit allowPaste={false} -> opts out
      render(() => (
        <FileField.Root onValueChange={onFalseChange}>
          <FileField.Dropzone noClick allowPaste={false} data-testid="dz-false">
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
      expect(onFalseChange).not.toHaveBeenCalled()
    })

    it('reactively updates paste behavior and noClick focusability when allowPaste changes', () => {
      const onValueChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const [allowPaste, setAllowPaste] = createSignal<boolean | undefined>(undefined)
      const file1 = createTestFile('first.png', 100, 'image/png')
      const file2 = createTestFile('second.png', 100, 'image/png')
      const file3 = createTestFile('third.png', 100, 'image/png')

      render(() => (
        <FileField.Root multiple onValueChange={onValueChange}>
          <FileField.Dropzone noClick allowPaste={allowPaste()} data-testid="dropzone">
            Reactive paste
          </FileField.Dropzone>
        </FileField.Root>
      ))
      flush()

      const dropzone = screen.getByTestId('dropzone')
      expect(dropzone.getAttribute('tabindex')).toBe('0')

      fireEvent(dropzone, createPasteEvent({ files: [file1] }))
      expect(onValueChange).toHaveBeenCalledTimes(1)

      // Toggle off
      setAllowPaste(false)
      flush()
      expect(dropzone.getAttribute('tabindex')).toBeNull()

      const blocked = createPasteEvent({ files: [file2] })
      fireEvent(dropzone, blocked)
      expect(blocked.defaultPrevented).toBe(false)
      expect(onValueChange).toHaveBeenCalledTimes(1)

      // Toggle back on
      setAllowPaste(true)
      flush()
      expect(dropzone.getAttribute('tabindex')).toBe('0')

      const resumed = createPasteEvent({ files: [file3] })
      fireEvent(dropzone, resumed)
      expect(resumed.defaultPrevented).toBe(true)
      expect(onValueChange).toHaveBeenCalledTimes(2)
      expect(onValueChange).toHaveBeenLastCalledWith(
        [file1, file3],
        expect.objectContaining({ reason: 'paste' }),
      )
    })

    it('extracts files from clipboardData.items fallback and ignores ordinary text paste', () => {
      const onValueChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const file = createTestFile('from-items.png', 128, 'image/png')

      render(() => (
        <FileField.Root onValueChange={onValueChange}>
          <FileField.Dropzone data-testid="dropzone">Paste here</FileField.Dropzone>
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

    it('does not hijack paste inside editable descendants', () => {
      const onValueChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const file = createTestFile('descendant.png', 128, 'image/png')

      render(() => (
        <FileField.Root onValueChange={onValueChange}>
          <FileField.Dropzone data-testid="dropzone">
            <input type="text" data-testid="inner-input" />
            <textarea data-testid="inner-textarea" />
            <select data-testid="inner-select">
              <option value="a">A</option>
            </select>
            <div contenteditable="true" data-testid="inner-editable">
              <span data-testid="inner-editable-child">Rich text</span>
            </div>
          </FileField.Dropzone>
        </FileField.Root>
      ))
      flush()

      const targets = [
        screen.getByTestId('inner-input'),
        screen.getByTestId('inner-textarea'),
        screen.getByTestId('inner-select'),
        screen.getByTestId('inner-editable'),
        screen.getByTestId('inner-editable-child'),
      ]

      for (const target of targets) {
        const paste = createPasteEvent({ files: [file] })
        fireEvent(target, paste)
        expect(paste.defaultPrevented).toBe(false)
      }

      // Text node inside contenteditable is also protected
      const textNode = screen.getByTestId('inner-editable-child').firstChild!
      const textNodePaste = createPasteEvent({ files: [file] })
      textNode.dispatchEvent(textNodePaste)
      expect(textNodePaste.defaultPrevented).toBe(false)

      expect(onValueChange).not.toHaveBeenCalled()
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
          <FileField.Dropzone data-testid="dropzone">Paste images</FileField.Dropzone>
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

    it('keeps drag, click, and paste independent and stays local to the Dropzone', () => {
      const onPasteOnlyChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const onNoPasteChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const file = createTestFile('indep.png', 120, 'image/png')

      render(() => (
        <div>
          <div data-testid="outside">Outside</div>
          <FileField.Root onValueChange={onPasteOnlyChange}>
            <FileField.Dropzone noClick noDrag data-testid="dz-paste-only">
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

      // Pasting outside does not trigger either Dropzone (local scope, no document listener)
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
          <FileField.Dropzone data-testid="outer-dz">
            <FileField.Root multiple onValueChange={onInnerChange}>
              <FileField.Dropzone data-testid="inner-dz">Inner</FileField.Dropzone>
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

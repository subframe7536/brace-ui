import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Field } from '../../field'
import { Fieldset } from '../../fieldset'
import { Form } from '../../form'
import { FileField } from '../index'

function createTestFile(
  name: string,
  size: number,
  type: string,
  lastModified = 1_700_000_000_000,
): File {
  const content = new Uint8Array(size)
  return new File([content], name, { type, lastModified })
}

function selectFilesOnInput(input: HTMLInputElement, files: Array<File>): void {
  Object.defineProperty(input, 'files', {
    configurable: true,
    value: files,
  })
  fireEvent.change(input)
}

describe('<FileField.Root />', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('file selection via input and trigger', () => {
    it('selects a file via HiddenInput and updates state and data attributes', () => {
      const onValueChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const file = createTestFile('resume.pdf', 2048, 'application/pdf')

      render(() => (
        <FileField.Root data-testid="root" onValueChange={onValueChange}>
          <FileField.Trigger>Choose file</FileField.Trigger>
          <FileField.HiddenInput data-testid="input" />
          <FileField.ItemList data-testid="list">
            {(f) => (
              <FileField.Item file={f}>
                <FileField.ItemName />
                <FileField.ItemSize />
              </FileField.Item>
            )}
          </FileField.ItemList>
        </FileField.Root>
      ))
      flush()

      const root = screen.getByTestId('root')
      const input = screen.getByTestId<HTMLInputElement>('input')

      expect(root.hasAttribute('data-empty')).toBe(true)
      expect(input.type).toBe('file')

      selectFilesOnInput(input, [file])

      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]?.[0]).toEqual([file])
      expect(onValueChange.mock.calls[0]?.[1].reason).toBe('input-change')
      expect(root.hasAttribute('data-empty')).toBe(false)
      expect(screen.getByText('resume.pdf')).toBeTruthy()
      expect(screen.getByText('2 KB')).toBeTruthy()
    })

    it('opens the hidden input when Trigger is clicked', () => {
      render(() => (
        <FileField.Root>
          <FileField.Trigger>Upload</FileField.Trigger>
          <FileField.HiddenInput data-testid="input" />
        </FileField.Root>
      ))
      flush()

      const input = screen.getByTestId<HTMLInputElement>('input')
      const clickSpy = vi.spyOn(input, 'click')

      fireEvent.click(screen.getByRole('button', { name: 'Upload' }))
      expect(clickSpy).toHaveBeenCalledTimes(1)
    })

    it('replaces the file in single-file mode and appends in multiple mode', () => {
      const fileA = createTestFile('a.txt', 10, 'text/plain')
      const fileB = createTestFile('b.txt', 20, 'text/plain')

      const single = render(() => (
        <FileField.Root>
          <FileField.HiddenInput data-testid="single-input" />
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

      const singleInput = screen.getByTestId<HTMLInputElement>('single-input')
      selectFilesOnInput(singleInput, [fileA])
      expect(screen.getByText('a.txt')).toBeTruthy()

      selectFilesOnInput(singleInput, [fileB])
      expect(screen.queryByText('a.txt')).toBeNull()
      expect(screen.getByText('b.txt')).toBeTruthy()
      single.unmount()

      render(() => (
        <FileField.Root multiple>
          <FileField.HiddenInput data-testid="multi-input" />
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

      const multiInput = screen.getByTestId<HTMLInputElement>('multi-input')
      selectFilesOnInput(multiInput, [fileA])
      selectFilesOnInput(multiInput, [fileB])
      expect(screen.getByText('a.txt')).toBeTruthy()
      expect(screen.getByText('b.txt')).toBeTruthy()
    })

    it('ignores empty file selections on input change', () => {
      const onValueChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const onReject = vi.fn<NonNullable<FileField.Root.Props['onReject']>>()

      render(() => (
        <FileField.Root onValueChange={onValueChange} onReject={onReject}>
          <FileField.HiddenInput data-testid="input" />
        </FileField.Root>
      ))
      flush()

      selectFilesOnInput(screen.getByTestId<HTMLInputElement>('input'), [])
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onReject).not.toHaveBeenCalled()
    })

    it('supports controlled value updates', () => {
      const fileA = createTestFile('a.txt', 10, 'text/plain')
      const fileB = createTestFile('b.txt', 20, 'text/plain')
      const [files, setFiles] = createSignal<Array<File>>([fileA])

      render(() => (
        <FileField.Root value={files()} onValueChange={(next) => setFiles(next)}>
          <FileField.HiddenInput data-testid="input" />
          <FileField.Clear>Clear</FileField.Clear>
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

      expect(screen.getByText('a.txt')).toBeTruthy()
      selectFilesOnInput(screen.getByTestId<HTMLInputElement>('input'), [fileB])
      expect(screen.getByText('b.txt')).toBeTruthy()
      expect(files()).toEqual([fileB])

      fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
      expect(files()).toEqual([])
      expect(screen.queryByText('b.txt')).toBeNull()
    })
  })

  describe('validation and rejections', () => {
    it('validates accept MIME wildcards, exact MIME types, and file extensions', () => {
      const onValueChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const onReject = vi.fn<NonNullable<FileField.Root.Props['onReject']>>()

      render(() => (
        <FileField.Root
          multiple
          accept={['image/*', '.pdf']}
          onValueChange={onValueChange}
          onReject={onReject}
        >
          <FileField.HiddenInput data-testid="input" />
        </FileField.Root>
      ))
      flush()

      const input = screen.getByTestId<HTMLInputElement>('input')
      expect(input.getAttribute('accept')).toBe('image/*,.pdf')

      const png = createTestFile('photo.png', 500, 'image/png')
      const pdf = createTestFile('doc.pdf', 500, 'application/pdf')
      const txt = createTestFile('notes.txt', 500, 'text/plain')

      selectFilesOnInput(input, [png, pdf, txt])

      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]?.[0]).toEqual([png, pdf])
      expect(onReject).toHaveBeenCalledTimes(1)
      expect(onReject.mock.calls[0]?.[0]).toEqual([{ file: txt, reason: 'file-invalid-type' }])
    })

    it('handles comma-separated string accept, case-insensitive extensions, catch-all, and application/x-moz-file', () => {
      const onValueChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const onReject = vi.fn<NonNullable<FileField.Root.Props['onReject']>>()

      const first = render(() => (
        <FileField.Root
          multiple
          accept=" IMAGE/* , application/json , .TAR.GZ "
          onValueChange={onValueChange}
          onReject={onReject}
        >
          <FileField.HiddenInput data-testid="input-1" />
        </FileField.Root>
      ))
      flush()

      const upperPng = createTestFile('PHOTO.PNG', 100, 'IMAGE/PNG')
      const jsonFile = createTestFile('data.json', 100, 'application/json')
      const archive = createTestFile('backup.tar.gz', 100, '')
      const mozFile = createTestFile('moz-dropped', 100, 'application/x-moz-file')
      const badFile = createTestFile('script.sh', 100, 'text/x-shellscript')

      selectFilesOnInput(screen.getByTestId<HTMLInputElement>('input-1'), [
        upperPng,
        jsonFile,
        archive,
        mozFile,
        badFile,
      ])

      expect(onValueChange.mock.calls[0]?.[0]).toEqual([upperPng, jsonFile, archive, mozFile])
      expect(onReject.mock.calls[0]?.[0]).toEqual([{ file: badFile, reason: 'file-invalid-type' }])
      first.unmount()

      const onValueChangeAll = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      render(() => (
        <FileField.Root multiple accept="*/*" onValueChange={onValueChangeAll}>
          <FileField.HiddenInput data-testid="input-2" />
        </FileField.Root>
      ))
      flush()

      selectFilesOnInput(screen.getByTestId<HTMLInputElement>('input-2'), [badFile])
      expect(onValueChangeAll.mock.calls[0]?.[0]).toEqual([badFile])
    })

    it('validates minSize and maxSize constraints including exact inclusive boundaries and 0-byte files', () => {
      const onValueChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const onReject = vi.fn<NonNullable<FileField.Root.Props['onReject']>>()

      render(() => (
        <FileField.Root
          multiple
          minSize={100}
          maxSize={1000}
          onValueChange={onValueChange}
          onReject={onReject}
        >
          <FileField.HiddenInput data-testid="input" />
        </FileField.Root>
      ))
      flush()

      const emptyFile = createTestFile('empty.txt', 0, 'text/plain')
      const belowMin = createTestFile('tiny.txt', 99, 'text/plain')
      const exactMin = createTestFile('min.txt', 100, 'text/plain')
      const ok = createTestFile('ok.txt', 500, 'text/plain')
      const exactMax = createTestFile('max.txt', 1000, 'text/plain')
      const aboveMax = createTestFile('huge.txt', 1001, 'text/plain')

      selectFilesOnInput(screen.getByTestId<HTMLInputElement>('input'), [
        emptyFile,
        belowMin,
        exactMin,
        ok,
        exactMax,
        aboveMax,
      ])

      expect(onValueChange.mock.calls[0]?.[0]).toEqual([exactMin, ok, exactMax])
      expect(onReject.mock.calls[0]?.[0]).toEqual([
        { file: emptyFile, reason: 'file-too-small' },
        { file: belowMin, reason: 'file-too-small' },
        { file: aboveMax, reason: 'file-too-large' },
      ])
    })

    it('enforces maxFiles across single-file mode, incremental batches, deletion, and maxFiles=0', () => {
      const onValueChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const onReject = vi.fn<NonNullable<FileField.Root.Props['onReject']>>()

      const f1 = createTestFile('1.txt', 10, 'text/plain')
      const f2 = createTestFile('2.txt', 20, 'text/plain')
      const f3 = createTestFile('3.txt', 30, 'text/plain')
      const f4 = createTestFile('4.txt', 40, 'text/plain')

      // Single-file mode rejects extra files in the same batch
      const single = render(() => (
        <FileField.Root onValueChange={onValueChange} onReject={onReject}>
          <FileField.HiddenInput data-testid="single-input" />
        </FileField.Root>
      ))
      flush()

      selectFilesOnInput(screen.getByTestId<HTMLInputElement>('single-input'), [f1, f2])
      expect(onValueChange.mock.calls[0]?.[0]).toEqual([f1])
      expect(onReject.mock.calls[0]?.[0]).toEqual([{ file: f2, reason: 'too-many-files' }])
      single.unmount()

      // Multiple mode enforces maxFiles across batches and frees slots on delete
      onValueChange.mockClear()
      onReject.mockClear()

      const multi = render(() => (
        <FileField.Root multiple maxFiles={2} onValueChange={onValueChange} onReject={onReject}>
          <FileField.HiddenInput data-testid="multi-input" />
          <FileField.ItemList>
            {(f) => (
              <FileField.Item file={f}>
                <FileField.ItemName />
                <FileField.ItemDelete aria-label={`Delete ${f.name}`}>x</FileField.ItemDelete>
              </FileField.Item>
            )}
          </FileField.ItemList>
        </FileField.Root>
      ))
      flush()

      const multiInput = screen.getByTestId<HTMLInputElement>('multi-input')
      selectFilesOnInput(multiInput, [f1])
      selectFilesOnInput(multiInput, [f2, f3])

      expect(onValueChange).toHaveBeenLastCalledWith([f1, f2], expect.any(Object))
      expect(onReject.mock.calls[0]?.[0]).toEqual([{ file: f3, reason: 'too-many-files' }])

      // Deleting one file frees a slot
      fireEvent.click(screen.getByRole('button', { name: 'Delete 1.txt' }))
      selectFilesOnInput(multiInput, [f4])
      expect(onValueChange).toHaveBeenLastCalledWith([f2, f4], expect.any(Object))
      multi.unmount()

      // maxFiles={0} rejects all incoming files without calling onValueChange
      onValueChange.mockClear()
      onReject.mockClear()
      render(() => (
        <FileField.Root multiple maxFiles={0} onValueChange={onValueChange} onReject={onReject}>
          <FileField.HiddenInput data-testid="zero-input" />
        </FileField.Root>
      ))
      flush()

      selectFilesOnInput(screen.getByTestId<HTMLInputElement>('zero-input'), [f1])
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onReject.mock.calls[0]?.[0]).toEqual([{ file: f1, reason: 'too-many-files' }])
    })

    it('preserves existing files when all incoming files are rejected, and allows canceling from onReject', () => {
      const existing = createTestFile('existing.png', 100, 'image/png')
      const valid = createTestFile('valid.png', 100, 'image/png')
      const invalid = createTestFile('bad.txt', 100, 'text/plain')

      const onValueChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const onReject = vi.fn<NonNullable<FileField.Root.Props['onReject']>>()

      const first = render(() => (
        <FileField.Root
          multiple
          accept="image/*"
          defaultValue={[existing]}
          onValueChange={onValueChange}
          onReject={onReject}
        >
          <FileField.HiddenInput data-testid="input-1" />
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

      selectFilesOnInput(screen.getByTestId<HTMLInputElement>('input-1'), [invalid])
      expect(onReject).toHaveBeenCalledTimes(1)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(screen.getByText('existing.png')).toBeTruthy()
      first.unmount()

      // Canceling in onReject prevents accepted files in the same batch from committing
      const onValueChangeCanceled = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      render(() => (
        <FileField.Root
          multiple
          accept="image/*"
          onValueChange={onValueChangeCanceled}
          onReject={(_rejections, eventDetails) => {
            eventDetails.cancel()
          }}
        >
          <FileField.HiddenInput data-testid="input-2" />
        </FileField.Root>
      ))
      flush()

      selectFilesOnInput(screen.getByTestId<HTMLInputElement>('input-2'), [valid, invalid])
      expect(onValueChangeCanceled).not.toHaveBeenCalled()
    })

    it('rejects duplicates across batches and within the same batch, while allowing distinct metadata or allowDuplicates', () => {
      const onValueChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const onReject = vi.fn<NonNullable<FileField.Root.Props['onReject']>>()
      const f1 = createTestFile('dup.txt', 100, 'text/plain', 1000)
      const f1Copy = createTestFile('dup.txt', 100, 'text/plain', 1000)
      const f1DifferentModified = createTestFile('dup.txt', 100, 'text/plain', 2000)

      const first = render(() => (
        <FileField.Root multiple onValueChange={onValueChange} onReject={onReject}>
          <FileField.HiddenInput data-testid="input" />
        </FileField.Root>
      ))
      flush()

      const input = screen.getByTestId<HTMLInputElement>('input')
      // Same-batch duplicate
      selectFilesOnInput(input, [f1, f1Copy, f1DifferentModified])
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]?.[0]).toEqual([f1, f1DifferentModified])
      expect(onReject).toHaveBeenCalledTimes(1)
      expect(onReject.mock.calls[0]?.[0]).toEqual([{ file: f1Copy, reason: 'duplicate' }])

      // Cross-batch duplicate
      selectFilesOnInput(input, [f1Copy])
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onReject).toHaveBeenCalledTimes(2)
      first.unmount()

      const onValueChange2 = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      render(() => (
        <FileField.Root multiple allowDuplicates onValueChange={onValueChange2}>
          <FileField.HiddenInput data-testid="input-2" />
        </FileField.Root>
      ))
      flush()

      const input2 = screen.getByTestId<HTMLInputElement>('input-2')
      selectFilesOnInput(input2, [f1])
      selectFilesOnInput(input2, [f1Copy])

      expect(onValueChange2).toHaveBeenCalledTimes(2)
      expect(onValueChange2.mock.calls[1]?.[0]).toEqual([f1, f1Copy])
    })

    it('supports custom validate callback returning a message, empty string, null, or undefined', () => {
      const onValueChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const onReject = vi.fn<NonNullable<FileField.Root.Props['onReject']>>()

      render(() => (
        <FileField.Root
          multiple
          validate={(file) => {
            if (file.name.includes('secret')) {
              return 'Filename not allowed'
            }
            if (file.name.includes('empty-msg')) {
              return ''
            }
            return file.name.includes('undef') ? undefined : null
          }}
          onValueChange={onValueChange}
          onReject={onReject}
        >
          <FileField.HiddenInput data-testid="input" />
        </FileField.Root>
      ))
      flush()

      const bad = createTestFile('secret.txt', 10, 'text/plain')
      const emptyMsg = createTestFile('empty-msg.txt', 10, 'text/plain')
      const undefFile = createTestFile('undef.txt', 10, 'text/plain')
      const good = createTestFile('public.txt', 10, 'text/plain')

      selectFilesOnInput(screen.getByTestId<HTMLInputElement>('input'), [
        bad,
        emptyMsg,
        undefFile,
        good,
      ])

      expect(onValueChange.mock.calls[0]?.[0]).toEqual([emptyMsg, undefFile, good])
      expect(onReject.mock.calls[0]?.[0]).toEqual([
        { file: bad, reason: 'custom', message: 'Filename not allowed' },
      ])
    })
  })

  describe('disabled, readOnly, and required states', () => {
    it('prevents interaction and sets data-disabled across parts when disabled', () => {
      const f1 = createTestFile('locked.txt', 100, 'text/plain')
      const f2 = createTestFile('new.txt', 100, 'text/plain')
      const onValueChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()

      render(() => (
        <FileField.Root
          disabled
          required
          defaultValue={[f1]}
          data-testid="root"
          onValueChange={onValueChange}
        >
          <FileField.Trigger data-testid="trigger">Upload</FileField.Trigger>
          <FileField.Clear data-testid="clear">Clear</FileField.Clear>
          <FileField.HiddenInput data-testid="input" />
          <FileField.ItemList data-testid="list">
            {(f) => (
              <FileField.Item file={f} data-testid="item">
                <FileField.ItemName data-testid="name" />
                <FileField.ItemSize data-testid="size" />
                <FileField.ItemDelete data-testid="delete">Remove</FileField.ItemDelete>
              </FileField.Item>
            )}
          </FileField.ItemList>
        </FileField.Root>
      ))
      flush()

      const root = screen.getByTestId('root')
      const input = screen.getByTestId<HTMLInputElement>('input')
      const trigger = screen.getByTestId<HTMLButtonElement>('trigger')
      const clear = screen.getByTestId<HTMLButtonElement>('clear')
      const del = screen.getByTestId<HTMLButtonElement>('delete')
      const clickSpy = vi.spyOn(input, 'click')

      expect(root.hasAttribute('data-disabled')).toBe(true)
      expect(root.hasAttribute('data-required')).toBe(true)
      expect(input.disabled).toBe(true)
      expect(input.required).toBe(true)
      expect(trigger.disabled).toBe(true)
      expect(trigger.hasAttribute('data-disabled')).toBe(true)
      expect(clear.disabled).toBe(true)
      expect(del.disabled).toBe(true)
      expect(screen.getByTestId('list').hasAttribute('data-disabled')).toBe(true)
      expect(screen.getByTestId('item').hasAttribute('data-disabled')).toBe(true)
      expect(screen.getByTestId('name').hasAttribute('data-disabled')).toBe(true)
      expect(screen.getByTestId('size').hasAttribute('data-disabled')).toBe(true)

      fireEvent.click(trigger)
      fireEvent.click(clear)
      fireEvent.click(del)
      selectFilesOnInput(input, [f2])

      expect(clickSpy).not.toHaveBeenCalled()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(screen.getByText('locked.txt')).toBeTruthy()
    })

    it('prevents adding, removing, or clearing files when readOnly', () => {
      const f1 = createTestFile('readonly.txt', 100, 'text/plain')
      const f2 = createTestFile('new.txt', 100, 'text/plain')
      const onValueChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()

      render(() => (
        <FileField.Root
          readOnly
          defaultValue={[f1]}
          data-testid="root"
          onValueChange={onValueChange}
        >
          <FileField.Trigger data-testid="trigger">Upload</FileField.Trigger>
          <FileField.Clear data-testid="clear">Clear</FileField.Clear>
          <FileField.HiddenInput data-testid="input" />
          <FileField.ItemList>
            {(f) => (
              <FileField.Item file={f}>
                <FileField.ItemName />
                <FileField.ItemDelete data-testid="delete">Remove</FileField.ItemDelete>
              </FileField.Item>
            )}
          </FileField.ItemList>
        </FileField.Root>
      ))
      flush()

      const root = screen.getByTestId('root')
      const input = screen.getByTestId<HTMLInputElement>('input')
      const trigger = screen.getByTestId<HTMLButtonElement>('trigger')
      const clear = screen.getByTestId<HTMLButtonElement>('clear')
      const del = screen.getByTestId<HTMLButtonElement>('delete')
      const clickSpy = vi.spyOn(input, 'click')

      expect(root.hasAttribute('data-readonly')).toBe(true)
      expect(trigger.hasAttribute('data-readonly')).toBe(true)
      expect(clear.disabled).toBe(true)
      expect(del.disabled).toBe(true)

      fireEvent.click(trigger)
      fireEvent.click(clear)
      fireEvent.click(del)
      selectFilesOnInput(input, [f2])

      expect(clickSpy).not.toHaveBeenCalled()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(screen.getByText('readonly.txt')).toBeTruthy()
    })
  })

  describe('itemDelete, Clear, cancelation, and preventBaseUIHandler', () => {
    it('removes a single item via ItemDelete and clears all via Clear', () => {
      const f1 = createTestFile('one.txt', 10, 'text/plain')
      const f2 = createTestFile('two.txt', 20, 'text/plain')
      const onValueChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()

      render(() => (
        <FileField.Root multiple defaultValue={[f1, f2]} onValueChange={onValueChange}>
          <FileField.Clear>Clear all</FileField.Clear>
          <FileField.ItemList>
            {(f) => (
              <FileField.Item file={f}>
                <FileField.ItemName />
                <FileField.ItemDelete aria-label={`Remove ${f.name}`}>x</FileField.ItemDelete>
              </FileField.Item>
            )}
          </FileField.ItemList>
        </FileField.Root>
      ))
      flush()

      const clearBtn = screen.getByRole<HTMLButtonElement>('button', { name: 'Clear all' })
      expect(clearBtn.disabled).toBe(false)

      fireEvent.click(screen.getByRole('button', { name: 'Remove one.txt' }))
      expect(onValueChange).toHaveBeenLastCalledWith(
        [f2],
        expect.objectContaining({ reason: 'item-delete' }),
      )
      expect(screen.queryByText('one.txt')).toBeNull()
      expect(screen.getByText('two.txt')).toBeTruthy()

      fireEvent.click(clearBtn)
      expect(onValueChange).toHaveBeenLastCalledWith(
        [],
        expect.objectContaining({ reason: 'clear-press' }),
      )
      expect(screen.queryByText('two.txt')).toBeNull()
      expect(clearBtn.disabled).toBe(true)
      expect(clearBtn.hasAttribute('data-empty')).toBe(true)
    })

    it('supports non-native button rendering on Trigger, Clear, and ItemDelete', () => {
      const f1 = createTestFile('doc.txt', 10, 'text/plain')
      render(() => (
        <FileField.Root defaultValue={[f1]}>
          <FileField.Trigger
            nativeButton={false}
            render={(props) => <span {...props} data-testid="trigger" />}
          >
            Pick
          </FileField.Trigger>
          <FileField.Clear
            nativeButton={false}
            render={(props) => <span {...props} data-testid="clear" />}
          >
            Clear
          </FileField.Clear>
          <FileField.HiddenInput data-testid="input" />
          <FileField.ItemList>
            {(f) => (
              <FileField.Item file={f}>
                <FileField.ItemDelete
                  nativeButton={false}
                  render={(props) => <span {...props} data-testid="delete" />}
                >
                  Del
                </FileField.ItemDelete>
              </FileField.Item>
            )}
          </FileField.ItemList>
        </FileField.Root>
      ))
      flush()

      const trigger = screen.getByTestId('trigger')
      const clear = screen.getByTestId('clear')
      const del = screen.getByTestId('delete')
      const input = screen.getByTestId<HTMLInputElement>('input')
      const clickSpy = vi.spyOn(input, 'click')

      expect(trigger.tagName).toBe('SPAN')
      expect(trigger.getAttribute('role')).toBe('button')
      expect(trigger.getAttribute('tabindex')).toBe('0')
      expect(clear.getAttribute('role')).toBe('button')
      expect(del.getAttribute('role')).toBe('button')

      fireEvent.click(trigger)
      expect(clickSpy).toHaveBeenCalledTimes(1)

      fireEvent.click(del)
      expect(clear.getAttribute('aria-disabled')).toBe('true')
    })

    it('respects eventDetails.cancel() in onValueChange', () => {
      const f1 = createTestFile('keep.txt', 10, 'text/plain')

      render(() => (
        <FileField.Root
          defaultValue={[f1]}
          onValueChange={(_files, eventDetails) => {
            eventDetails.cancel()
          }}
        >
          <FileField.Clear>Clear</FileField.Clear>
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

      fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
      expect(screen.getByText('keep.txt')).toBeTruthy()
    })

    it('respects event.preventBaseUIHandler() on Clear and Trigger', () => {
      const f1 = createTestFile('keep.txt', 10, 'text/plain')
      const onValueChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()

      render(() => (
        <FileField.Root defaultValue={[f1]} onValueChange={onValueChange}>
          <FileField.Trigger
            onClick={(event) => {
              event.preventBaseUIHandler()
            }}
          >
            Pick
          </FileField.Trigger>
          <FileField.HiddenInput data-testid="input" />
          <FileField.Clear
            onClick={(event) => {
              event.preventBaseUIHandler()
            }}
          >
            Clear
          </FileField.Clear>
        </FileField.Root>
      ))
      flush()

      const input = screen.getByTestId<HTMLInputElement>('input')
      const clickSpy = vi.spyOn(input, 'click')

      fireEvent.click(screen.getByRole('button', { name: 'Pick' }))
      expect(clickSpy).not.toHaveBeenCalled()

      fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('hiddenInput, Field, Fieldset, and Form integration', () => {
    it('renders HiddenInput with visually hidden styles, ARIA attributes, capture, form, and composed onChange', () => {
      const userOnChange = vi.fn<(event: Event) => void>()
      const file = createTestFile('photo.jpg', 500, 'image/jpeg')

      render(() => (
        <FileField.Root
          id="custom-file-id"
          name="attachments"
          form="external-form"
          accept="image/*"
          multiple
          required
        >
          <FileField.HiddenInput
            data-testid="input"
            capture="environment"
            onChange={userOnChange}
          />
        </FileField.Root>
      ))
      flush()

      const input = screen.getByTestId<HTMLInputElement>('input')
      expect(input.type).toBe('file')
      expect(input.id).toBe('custom-file-id')
      expect(input.name).toBe('attachments')
      expect(input.getAttribute('form')).toBe('external-form')
      expect(input.getAttribute('accept')).toBe('image/*')
      expect(input.multiple).toBe(true)
      expect(input.required).toBe(true)
      expect(input.getAttribute('capture')).toBe('environment')
      expect(input.getAttribute('tabindex')).toBe('-1')
      expect(input.getAttribute('aria-hidden')).toBe('true')
      expect(input.style.position).toBe('absolute')

      selectFilesOnInput(input, [file])
      expect(userOnChange).toHaveBeenCalledTimes(1)
    })

    it('synchronizes HiddenInput.files via DataTransfer and falls back gracefully when DataTransfer is unavailable', () => {
      const f1 = createTestFile('one.txt', 10, 'text/plain')
      const f2 = createTestFile('two.txt', 20, 'text/plain')

      // Install a writable files slot on the input element so jsdom (which rejects non-native FileList
      // on HTMLInputElement.prototype.files) records actual `input.files = dataTransfer.files` assignments.
      let assignedFiles: FileList | null = null
      class MockDataTransfer {
        #files: Array<File> = []
        items = {
          add: (file: File) => {
            this.#files.push(file)
          },
        }
        get files(): FileList {
          const list = [...this.#files] as unknown as FileList & {
            item: (i: number) => File | null
          }
          list.item = (index: number) => this.#files[index] ?? null
          return list
        }
      }

      vi.stubGlobal('DataTransfer', MockDataTransfer)

      const first = render(() => (
        <form data-testid="upload-form">
          <FileField.Root name="docs" multiple defaultValue={[f1]}>
            <FileField.HiddenInput
              data-testid="input"
              ref={(el) => {
                Object.defineProperty(el, 'files', {
                  configurable: true,
                  get: () => assignedFiles,
                  set: (next: FileList | null) => {
                    assignedFiles = next
                  },
                })
              }}
            />
            <FileField.Clear>Clear</FileField.Clear>
          </FileField.Root>
        </form>
      ))
      flush()

      const input = screen.getByTestId<HTMLInputElement>('input')
      expect(Array.from(input.files ?? [])).toEqual([f1])

      // Trigger a change with f2 using the writable files slot so syncInputFiles writes back [f1, f2].
      const nextSelection = new MockDataTransfer()
      nextSelection.items.add(f2)
      input.files = nextSelection.files
      fireEvent.change(input)
      flush()
      expect(Array.from(input.files ?? [])).toEqual([f1, f2])

      fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
      flush()
      expect(Array.from(input.files ?? [])).toEqual([])
      first.unmount()

      // Graceful fallback when DataTransfer is undefined
      vi.stubGlobal('DataTransfer', undefined)
      expect(() => {
        render(() => (
          <FileField.Root defaultValue={[f1]}>
            <FileField.HiddenInput data-testid="fallback-input" />
            <FileField.Clear>Clear</FileField.Clear>
          </FileField.Root>
        ))
        flush()
        fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
      }).not.toThrow()

      vi.unstubAllGlobals()
    })

    it('integrates with Field.Root, Field.Label, Field.Description, and Fieldset.Root disabled state', () => {
      render(() => (
        <Fieldset.Root disabled>
          <Field.Root name="avatar">
            <Field.Label>Avatar</Field.Label>
            <Field.Description>Upload a profile image</Field.Description>
            <FileField.Root data-testid="root">
              <FileField.Trigger>Upload</FileField.Trigger>
              <FileField.HiddenInput data-testid="input" />
            </FileField.Root>
          </Field.Root>
        </Fieldset.Root>
      ))
      flush()

      const root = screen.getByTestId('root')
      const input = screen.getByTestId<HTMLInputElement>('input')
      const label = screen.getByText<HTMLLabelElement>('Avatar')
      const trigger = screen.getByRole<HTMLButtonElement>('button', { name: 'Upload' })

      expect(root.hasAttribute('data-disabled')).toBe(true)
      expect(input.disabled).toBe(true)
      expect(input.name).toBe('avatar')
      expect(label.htmlFor).toBe(input.id)
      expect(trigger.disabled).toBe(true)
    })

    it('tracks dirty and filled states in Field.Root and resets to defaultValue on native form reset', () => {
      const initial = createTestFile('initial.txt', 10, 'text/plain')
      const added = createTestFile('added.txt', 20, 'text/plain')
      const onValueChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()

      render(() => (
        <Form data-testid="form">
          <Field.Root name="docs" data-testid="field">
            <FileField.Root
              multiple
              defaultValue={[initial]}
              data-testid="root"
              onValueChange={onValueChange}
            >
              <FileField.HiddenInput data-testid="input" />
              <FileField.ItemList>
                {(f) => (
                  <FileField.Item file={f}>
                    <FileField.ItemName />
                  </FileField.Item>
                )}
              </FileField.ItemList>
            </FileField.Root>
          </Field.Root>
        </Form>
      ))
      flush()

      const root = screen.getByTestId('root')
      expect(root.hasAttribute('data-filled')).toBe(true)
      expect(root.hasAttribute('data-dirty')).toBe(false)

      selectFilesOnInput(screen.getByTestId<HTMLInputElement>('input'), [added])
      expect(screen.getByText('added.txt')).toBeTruthy()
      expect(root.hasAttribute('data-dirty')).toBe(true)

      fireEvent.reset(screen.getByTestId('form'))
      expect(onValueChange).toHaveBeenLastCalledWith(
        [initial],
        expect.objectContaining({ reason: 'form-reset' }),
      )
      expect(screen.getByText('initial.txt')).toBeTruthy()
      expect(screen.queryByText('added.txt')).toBeNull()
      expect(root.hasAttribute('data-dirty')).toBe(false)
    })

    it('resets via external form id when form prop is specified', () => {
      const added = createTestFile('ext.txt', 20, 'text/plain')
      const onValueChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()

      render(() => (
        <div>
          <form id="ext-upload-form" data-testid="ext-form" />
          <FileField.Root form="ext-upload-form" onValueChange={onValueChange}>
            <FileField.HiddenInput data-testid="input" />
          </FileField.Root>
        </div>
      ))
      flush()

      selectFilesOnInput(screen.getByTestId<HTMLInputElement>('input'), [added])
      expect(onValueChange).toHaveBeenCalledTimes(1)

      fireEvent.reset(screen.getByTestId('ext-form'))
      expect(onValueChange).toHaveBeenLastCalledWith(
        [],
        expect.objectContaining({ reason: 'form-reset' }),
      )
    })
  })

  describe('directory selection', () => {
    it('syncs webkitdirectory and directory attributes reactively on HiddenInput', () => {
      const [dir, setDir] = createSignal(true)

      render(() => (
        <FileField.Root directory={dir()}>
          <FileField.HiddenInput data-testid="input" />
        </FileField.Root>
      ))
      flush()

      const input = screen.getByTestId<HTMLInputElement>('input')
      expect(input.webkitdirectory).toBe(true)
      expect(input.hasAttribute('webkitdirectory')).toBe(true)
      expect(input.hasAttribute('directory')).toBe(true)

      setDir(false)
      flush()

      expect(input.webkitdirectory).toBe(false)
      expect(input.hasAttribute('webkitdirectory')).toBe(false)
      expect(input.hasAttribute('directory')).toBe(false)
    })

    it('accepts multiple files from a selected directory and replaces on next selection unless multiple is true', () => {
      const onValueChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const f1 = createTestFile('a.ts', 10, 'text/typescript')
      const f2 = createTestFile('b.ts', 20, 'text/typescript')
      const f3 = createTestFile('c.ts', 30, 'text/typescript')

      const singleDir = render(() => (
        <FileField.Root directory onValueChange={onValueChange}>
          <FileField.HiddenInput data-testid="input-1" />
        </FileField.Root>
      ))
      flush()

      const input1 = screen.getByTestId<HTMLInputElement>('input-1')
      selectFilesOnInput(input1, [f1, f2])
      expect(onValueChange).toHaveBeenLastCalledWith([f1, f2], expect.any(Object))

      // Next directory selection replaces previous files when multiple is false
      selectFilesOnInput(input1, [f3])
      expect(onValueChange).toHaveBeenLastCalledWith([f3], expect.any(Object))
      singleDir.unmount()

      // With directory + multiple, selections append
      onValueChange.mockClear()
      render(() => (
        <FileField.Root directory multiple onValueChange={onValueChange}>
          <FileField.HiddenInput data-testid="input-2" />
        </FileField.Root>
      ))
      flush()

      const input2 = screen.getByTestId<HTMLInputElement>('input-2')
      selectFilesOnInput(input2, [f1, f2])
      selectFilesOnInput(input2, [f3])
      expect(onValueChange).toHaveBeenLastCalledWith([f1, f2, f3], expect.any(Object))
    })

    it('distinguishes files with the same name in different subdirectories via webkitRelativePath', () => {
      const onValueChange = vi.fn<NonNullable<FileField.Root.Props['onValueChange']>>()
      const onReject = vi.fn<NonNullable<FileField.Root.Props['onReject']>>()
      const fileInA = createTestFile('index.ts', 10, 'text/typescript', 1000)
      const fileInB = createTestFile('index.ts', 10, 'text/typescript', 1000)
      const fileInADup = createTestFile('index.ts', 10, 'text/typescript', 1000)

      Object.defineProperty(fileInA, 'webkitRelativePath', { value: 'dir/a/index.ts' })
      Object.defineProperty(fileInB, 'webkitRelativePath', { value: 'dir/b/index.ts' })
      Object.defineProperty(fileInADup, 'webkitRelativePath', { value: 'dir/a/index.ts' })

      render(() => (
        <FileField.Root directory onValueChange={onValueChange} onReject={onReject}>
          <FileField.HiddenInput data-testid="input" />
        </FileField.Root>
      ))
      flush()

      selectFilesOnInput(screen.getByTestId<HTMLInputElement>('input'), [
        fileInA,
        fileInB,
        fileInADup,
      ])
      expect(onValueChange.mock.calls[0]?.[0]).toEqual([fileInA, fileInB])
      expect(onReject.mock.calls[0]?.[0]).toEqual([{ file: fileInADup, reason: 'duplicate' }])
    })
  })

  describe('screen-reader announcements', () => {
    it('renders a built-in visually hidden polite live region and announces file changes', () => {
      const fileA = createTestFile('a.png', 100, 'image/png')
      const fileB = createTestFile('b.png', 100, 'image/png')
      const badFile = createTestFile('bad.txt', 100, 'text/plain')

      render(() => (
        <Form data-testid="form">
          <FileField.Root multiple accept="image/*">
            <FileField.HiddenInput data-testid="input" />
            <FileField.Clear>Clear</FileField.Clear>
            <FileField.ItemList>
              {(file) => (
                <FileField.Item file={file}>
                  <FileField.ItemDelete aria-label={`Remove ${file.name}`}>x</FileField.ItemDelete>
                </FileField.Item>
              )}
            </FileField.ItemList>
          </FileField.Root>
        </Form>
      ))
      flush()

      const liveRegion = screen.getByRole('status')
      const input = screen.getByTestId<HTMLInputElement>('input')

      expect(liveRegion.getAttribute('aria-live')).toBe('polite')
      expect(liveRegion.getAttribute('aria-atomic')).toBe('true')
      expect(liveRegion.style.position).toBe('fixed')
      expect(liveRegion.textContent).toBe('')

      selectFilesOnInput(input, [fileA])
      expect(liveRegion.textContent).toBe('Added a.png.')

      selectFilesOnInput(input, [fileB, badFile])
      expect(liveRegion.textContent).toBe('Added b.png. 1 file rejected.')

      fireEvent.click(screen.getByRole('button', { name: 'Remove a.png' }))
      expect(liveRegion.textContent).toBe('Removed a.png.')

      fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
      expect(liveRegion.textContent).toBe('Cleared 1 file.')

      selectFilesOnInput(input, [fileA, fileB])
      expect(liveRegion.textContent).toBe('Added 2 files.')
      fireEvent.reset(screen.getByTestId('form'))
      expect(liveRegion.textContent).toBe('Reset file selection.')
    })

    it('supports custom announcement, null suppression, and canceled updates', () => {
      const fileA = createTestFile('report.pdf', 100, 'application/pdf')
      const fileB = createTestFile('notes.txt', 100, 'text/plain')
      let shouldCancel = false

      render(() => (
        <FileField.Root
          multiple
          accept=".pdf"
          onValueChange={(_files, details) => {
            if (shouldCancel) {
              details.cancel()
            }
          }}
          announcement={(event) => {
            if (event.type === 'reject') {
              return null
            }
            if (event.type === 'add') {
              return `Uploaded ${event.files.length} file(s)`
            }
            if (event.type === 'clear') {
              return `Cleared ${event.clearedCount} file(s)`
            }
            return null
          }}
        >
          <FileField.HiddenInput data-testid="input" />
          <FileField.Clear>Clear</FileField.Clear>
        </FileField.Root>
      ))
      flush()

      const liveRegion = screen.getByRole('status')
      const input = screen.getByTestId<HTMLInputElement>('input')

      selectFilesOnInput(input, [fileA])
      expect(liveRegion.textContent).toBe('Uploaded 1 file(s)')

      // Returning null suppresses the announcement
      selectFilesOnInput(input, [fileB])
      expect(liveRegion.textContent).toBe('Uploaded 1 file(s)')

      // Canceled update does not announce
      shouldCancel = true
      fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
      expect(liveRegion.textContent).toBe('Uploaded 1 file(s)')

      shouldCancel = false
      fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
      expect(liveRegion.textContent).toBe('Cleared 1 file(s)')
    })
  })

  describe('context errors and composition', () => {
    it('throws when a FileField part is rendered outside FileField.Root', () => {
      expect(() => {
        render(() => <FileField.Trigger>Orphan</FileField.Trigger>)
      }).toThrow('FileFieldRootContext is missing')
    })

    it('supports function render, function class, function style, and ref on Root', () => {
      let rootNode: HTMLElement | undefined

      render(() => (
        <FileField.Root
          ref={(el) => {
            rootNode = el
          }}
          render={(props, state) => <section {...props} data-custom-empty={String(state.empty)} />}
          class={(state) => (state.empty ? 'is-empty' : 'has-files')}
          style={(state) => ({ opacity: state.disabled ? '0.5' : '1' })}
        >
          <FileField.HiddenInput />
        </FileField.Root>
      ))
      flush()

      expect(rootNode?.tagName).toBe('SECTION')
      expect(rootNode?.getAttribute('data-custom-empty')).toBe('true')
      expect(rootNode?.className).toContain('is-empty')
      expect(rootNode?.style.opacity).toBe('1')
    })

    it('re-registers HiddenInput when render replaces the underlying input element', () => {
      const [renderA, setRenderA] = createSignal(true)
      const firstRef = { current: null as HTMLInputElement | null }
      const secondRef = { current: null as HTMLInputElement | null }

      render(() => (
        <FileField.Root>
          <FileField.Trigger>Upload</FileField.Trigger>
          <FileField.HiddenInput
            render={
              renderA()
                ? (props) => (
                    <input
                      {...props}
                      data-testid="input-a"
                      ref={[
                        props.ref,
                        (el) => {
                          firstRef.current = el
                        },
                      ]}
                    />
                  )
                : (props) => (
                    <input
                      {...props}
                      data-testid="input-b"
                      ref={[
                        props.ref,
                        (el) => {
                          secondRef.current = el
                        },
                      ]}
                    />
                  )
            }
          />
        </FileField.Root>
      ))
      flush()

      expect(screen.getByTestId('input-a')).toBe(firstRef.current)
      setRenderA(false)
      flush()

      const secondInput = screen.getByTestId<HTMLInputElement>('input-b')
      const clickSpy = vi.spyOn(secondInput, 'click')
      fireEvent.click(screen.getByRole('button', { name: 'Upload' }))
      expect(clickSpy).toHaveBeenCalledTimes(1)
    })
  })
})

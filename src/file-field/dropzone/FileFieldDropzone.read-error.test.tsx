import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { FileField } from '../index'

interface MockFileEntry {
  isFile: true
  isDirectory: false
  name: string
  fullPath: string
  file: (success: (file: File) => void, error?: (err: unknown) => void) => void
}

interface MockDirectoryEntry {
  isFile: false
  isDirectory: true
  name: string
  fullPath: string
  createReader: () => {
    readEntries: (
      success: (entries: Array<MockFileEntry | MockDirectoryEntry>) => void,
      error?: (err: unknown) => void,
    ) => void
  }
}

function createMockDropEvent(entries: Array<MockFileEntry | MockDirectoryEntry>): Event {
  const event = new Event('drop', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'dataTransfer', {
    value: {
      types: ['Files'],
      files: [],
      items: entries.map((entry) => ({
        kind: 'file',
        type: '',
        webkitGetAsEntry: () => entry,
      })),
    },
  })
  return event
}

async function flushAsync(): Promise<void> {
  await Promise.resolve()
  await Promise.resolve()
  await new Promise<void>((resolve) => {
    setTimeout(resolve, 0)
  })
  flush()
}

describe('fileField directory read errors (F1)', () => {
  it('reports mixed file read errors before committing readable subset and announces count', async () => {
    const readError = new Error('EACCES: permission denied')
    const order: Array<string> = []
    const onReadError = vi.fn<(...args: Array<any>) => void>(() => {
      order.push('read-error')
    })
    const onReject = vi.fn<(...args: Array<any>) => void>(() => {
      order.push('reject')
    })
    const onValueChange = vi.fn<(...args: Array<any>) => void>(() => {
      order.push('value-change')
    })

    const goodFile = new File(['hello'], 'good.txt', { type: 'text/plain' })
    const badTypeFile = new File(['bin'], 'bad.exe', { type: 'application/octet-stream' })

    const dirEntry: MockDirectoryEntry = {
      isFile: false,
      isDirectory: true,
      name: 'docs',
      fullPath: '/docs',
      createReader: () => {
        let called = false
        return {
          readEntries(success) {
            if (!called) {
              called = true
              success([
                {
                  isFile: true,
                  isDirectory: false,
                  name: 'good.txt',
                  fullPath: '/docs/good.txt',
                  file: (ok) => ok(goodFile),
                },
                {
                  isFile: true,
                  isDirectory: false,
                  name: 'secret.txt',
                  fullPath: '/docs/secret.txt',
                  file: (_ok, fail) => fail?.(readError),
                },
                {
                  isFile: true,
                  isDirectory: false,
                  name: 'bad.exe',
                  fullPath: '/docs/bad.exe',
                  file: (ok) => ok(badTypeFile),
                },
              ])
            } else {
              success([])
            }
          },
        }
      },
    }

    render(() => (
      <FileField.Root
        directory
        multiple
        accept=".txt"
        onReadError={onReadError}
        onReject={onReject}
        onValueChange={onValueChange}
      >
        <FileField.Dropzone data-testid="dz">Drop here</FileField.Dropzone>
      </FileField.Root>
    ))
    flush()

    fireEvent(screen.getByTestId('dz'), createMockDropEvent([dirEntry]))
    await flushAsync()

    expect(order).toEqual(['read-error', 'reject', 'value-change'])
    expect(onReadError).toHaveBeenCalledTimes(1)
    expect(onReadError.mock.calls[0]?.[0]).toEqual([{ path: 'docs/secret.txt', cause: readError }])
    expect(onReject).toHaveBeenCalledTimes(1)
    expect(onReject.mock.calls[0]?.[0].map((r: { file: File }) => r.file.name)).toEqual(['bad.exe'])
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0]?.[0].map((f: File) => f.name)).toEqual(['good.txt'])
    expect(screen.getByRole('status').textContent).toBe(
      'Added good.txt. 1 file rejected. 1 file failed to read.',
    )
  })

  it('reports directory read failure after one batch while committing readable batch', async () => {
    const batchError = new Error('EIO: directory read interrupted')
    const onReadError = vi.fn<(...args: Array<any>) => void>()
    const onValueChange = vi.fn<(...args: Array<any>) => void>()
    const firstFile = new File(['a'], 'a.txt', { type: 'text/plain' })

    const dirEntry: MockDirectoryEntry = {
      isFile: false,
      isDirectory: true,
      name: 'folder',
      fullPath: '/folder',
      createReader: () => {
        let calls = 0
        return {
          readEntries(success, fail) {
            calls += 1
            if (calls === 1) {
              success([
                {
                  isFile: true,
                  isDirectory: false,
                  name: 'a.txt',
                  fullPath: '/folder/a.txt',
                  file: (ok) => ok(firstFile),
                },
              ])
            } else {
              fail?.(batchError)
            }
          },
        }
      },
    }

    render(() => (
      <FileField.Root directory multiple onReadError={onReadError} onValueChange={onValueChange}>
        <FileField.Dropzone data-testid="dz">Drop</FileField.Dropzone>
      </FileField.Root>
    ))
    flush()

    fireEvent(screen.getByTestId('dz'), createMockDropEvent([dirEntry]))
    await flushAsync()

    expect(onReadError).toHaveBeenCalledTimes(1)
    expect(onReadError.mock.calls[0]?.[0]).toEqual([{ path: 'folder', cause: batchError }])
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0]?.[0].map((f: File) => f.name)).toEqual(['a.txt'])
  })

  it('handles all entries failing without committing files and announces read failure', async () => {
    const err1 = new Error('fail-1')
    const err2 = new Error('fail-2')
    const onReadError = vi.fn<(...args: Array<any>) => void>()
    const onValueChange = vi.fn<(...args: Array<any>) => void>()

    const dirEntry: MockDirectoryEntry = {
      isFile: false,
      isDirectory: true,
      name: 'broken',
      fullPath: '/broken',
      createReader: () => {
        let called = false
        return {
          readEntries(success) {
            if (!called) {
              called = true
              success([
                {
                  isFile: true,
                  isDirectory: false,
                  name: 'one.txt',
                  fullPath: '/broken/one.txt',
                  file: (_ok, fail) => fail?.(err1),
                },
                {
                  isFile: true,
                  isDirectory: false,
                  name: 'two.txt',
                  fullPath: '/broken/two.txt',
                  file: (_ok, fail) => fail?.(err2),
                },
              ])
            } else {
              success([])
            }
          },
        }
      },
    }

    render(() => (
      <FileField.Root directory multiple onReadError={onReadError} onValueChange={onValueChange}>
        <FileField.Dropzone data-testid="dz">Drop</FileField.Dropzone>
      </FileField.Root>
    ))
    flush()

    fireEvent(screen.getByTestId('dz'), createMockDropEvent([dirEntry]))
    await flushAsync()

    expect(onReadError).toHaveBeenCalledTimes(1)
    expect(onReadError.mock.calls[0]?.[0]).toEqual([
      { path: 'broken/one.txt', cause: err1 },
      { path: 'broken/two.txt', cause: err2 },
    ])
    expect(onValueChange).not.toHaveBeenCalled()
    expect(screen.getByRole('status').textContent).toBe('2 files failed to read.')
  })

  it('rejects the entire drop when onReadError calls details.cancel()', async () => {
    const err = new Error('blocked')
    const goodFile = new File(['ok'], 'ok.txt', { type: 'text/plain' })
    const onValueChange = vi.fn<(...args: Array<any>) => void>()
    const onReject = vi.fn<(...args: Array<any>) => void>()
    const onReadError = vi.fn<(...args: Array<any>) => void>((_errors, details) => {
      details.cancel()
    })

    const dirEntry: MockDirectoryEntry = {
      isFile: false,
      isDirectory: true,
      name: 'mix',
      fullPath: '/mix',
      createReader: () => {
        let called = false
        return {
          readEntries(success) {
            if (!called) {
              called = true
              success([
                {
                  isFile: true,
                  isDirectory: false,
                  name: 'ok.txt',
                  fullPath: '/mix/ok.txt',
                  file: (ok) => ok(goodFile),
                },
                {
                  isFile: true,
                  isDirectory: false,
                  name: 'err.txt',
                  fullPath: '/mix/err.txt',
                  file: (_ok, fail) => fail?.(err),
                },
              ])
            } else {
              success([])
            }
          },
        }
      },
    }

    render(() => (
      <FileField.Root
        directory
        multiple
        onReadError={onReadError}
        onReject={onReject}
        onValueChange={onValueChange}
      >
        <FileField.Dropzone data-testid="dz">Drop</FileField.Dropzone>
      </FileField.Root>
    ))
    flush()

    fireEvent(screen.getByTestId('dz'), createMockDropEvent([dirEntry]))
    await flushAsync()

    expect(onReadError).toHaveBeenCalledTimes(1)
    expect(onReject).not.toHaveBeenCalled()
    expect(onValueChange).not.toHaveBeenCalled()
    expect(screen.getByRole('status').textContent).toBe('')
  })

  it('ignores stale async read errors after form reset or unmount and checks disabled after callback', async () => {
    let resolvePendingFile: ((file: File) => void) | undefined
    const onReadError = vi.fn<(...args: Array<any>) => void>()
    const onValueChange = vi.fn<(...args: Array<any>) => void>()

    const dirEntry: MockDirectoryEntry = {
      isFile: false,
      isDirectory: true,
      name: 'slow',
      fullPath: '/slow',
      createReader: () => {
        let called = false
        return {
          readEntries(success) {
            if (!called) {
              called = true
              success([
                {
                  isFile: true,
                  isDirectory: false,
                  name: 'pending.txt',
                  fullPath: '/slow/pending.txt',
                  file: (ok) => {
                    resolvePendingFile = ok
                  },
                },
                {
                  isFile: true,
                  isDirectory: false,
                  name: 'bad.txt',
                  fullPath: '/slow/bad.txt',
                  file: (_ok, fail) => fail?.(new Error('nope')),
                },
              ])
            } else {
              success([])
            }
          },
        }
      },
    }

    const { unmount } = render(() => (
      <form data-testid="form">
        <FileField.Root directory multiple onReadError={onReadError} onValueChange={onValueChange}>
          <FileField.Dropzone data-testid="dz">Drop</FileField.Dropzone>
        </FileField.Root>
      </form>
    ))
    flush()

    fireEvent(screen.getByTestId('dz'), createMockDropEvent([dirEntry]))
    await flushAsync()
    expect(resolvePendingFile).toBeTypeOf('function')
    fireEvent.reset(screen.getByTestId('form'))
    resolvePendingFile!(new File(['late'], 'pending.txt', { type: 'text/plain' }))
    await flushAsync()

    expect(onReadError).not.toHaveBeenCalled()
    expect(onValueChange).not.toHaveBeenCalled()

    unmount()

    // Also verify disabled toggled inside onReadError prevents committing readable subset.
    const [disabled, setDisabled] = createSignal(false)
    const onValueChange2 = vi.fn<(...args: Array<any>) => void>()
    const goodFile = new File(['ok'], 'ok.txt', { type: 'text/plain' })
    const dir2: MockDirectoryEntry = {
      isFile: false,
      isDirectory: true,
      name: 'd2',
      fullPath: '/d2',
      createReader: () => {
        let called = false
        return {
          readEntries(success) {
            if (!called) {
              called = true
              success([
                {
                  isFile: true,
                  isDirectory: false,
                  name: 'ok.txt',
                  fullPath: '/d2/ok.txt',
                  file: (ok) => ok(goodFile),
                },
                {
                  isFile: true,
                  isDirectory: false,
                  name: 'bad.txt',
                  fullPath: '/d2/bad.txt',
                  file: (_ok, fail) => fail?.(new Error('fail')),
                },
              ])
            } else {
              success([])
            }
          },
        }
      },
    }

    render(() => (
      <FileField.Root
        directory
        multiple
        disabled={disabled()}
        onReadError={() => {
          setDisabled(true)
          flush()
        }}
        onValueChange={onValueChange2}
      >
        <FileField.Dropzone data-testid="dz2">Drop 2</FileField.Dropzone>
      </FileField.Root>
    ))
    flush()

    fireEvent(screen.getByTestId('dz2'), createMockDropEvent([dir2]))
    await flushAsync()

    expect(onValueChange2).not.toHaveBeenCalled()
  })

  it('ignores stale async directory read settlement after unmount', async () => {
    let resolvePendingFile: ((file: File) => void) | undefined
    let pendingCallbackInvoked = false
    const onReadError = vi.fn<(...args: Array<any>) => void>()
    const onValueChange = vi.fn<(...args: Array<any>) => void>()

    const dirEntry: MockDirectoryEntry = {
      isFile: false,
      isDirectory: true,
      name: 'slow-unmount',
      fullPath: '/slow-unmount',
      createReader: () => {
        let called = false
        return {
          readEntries(success) {
            if (!called) {
              called = true
              success([
                {
                  isFile: true,
                  isDirectory: false,
                  name: 'pending.txt',
                  fullPath: '/slow-unmount/pending.txt',
                  file: (ok) => {
                    resolvePendingFile = (file) => {
                      pendingCallbackInvoked = true
                      ok(file)
                    }
                  },
                },
                {
                  isFile: true,
                  isDirectory: false,
                  name: 'bad.txt',
                  fullPath: '/slow-unmount/bad.txt',
                  file: (_ok, fail) => fail?.(new Error('unmounted-fail')),
                },
              ])
            } else {
              success([])
            }
          },
        }
      },
    }

    const { unmount } = render(() => (
      <FileField.Root directory multiple onReadError={onReadError} onValueChange={onValueChange}>
        <FileField.Dropzone data-testid="dz-unmount">Drop</FileField.Dropzone>
      </FileField.Root>
    ))
    flush()

    fireEvent(screen.getByTestId('dz-unmount'), createMockDropEvent([dirEntry]))
    await flushAsync()
    expect(resolvePendingFile).toBeTypeOf('function')

    unmount()
    resolvePendingFile!(new File(['after-unmount'], 'pending.txt', { type: 'text/plain' }))
    await flushAsync()

    expect(pendingCallbackInvoked).toBe(true)
    expect(onReadError).not.toHaveBeenCalled()
    expect(onValueChange).not.toHaveBeenCalled()
  })
})

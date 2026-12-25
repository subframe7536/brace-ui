import { createRoot, createSignal, flush } from 'solid-js'
import type { Accessor } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { ToastManagerAddOptions, ToastObject } from '../useToastManager'

import { createToastProviderState } from './ToastProviderContext'
import type { ToastProviderContextValue } from './ToastProviderContext'

function withStore(
  initialToasts: Array<ToastManagerAddOptions<any>>,
  fn: (store: ToastProviderContextValue) => Promise<void>,
  options?: { timeout?: number | Accessor<number>; limit?: number | Accessor<number> },
): Promise<void>
function withStore(
  initialToasts: Array<ToastManagerAddOptions<any>>,
  fn: (store: ToastProviderContextValue) => void,
  options?: { timeout?: number | Accessor<number>; limit?: number | Accessor<number> },
): void
function withStore(
  initialToasts: Array<ToastManagerAddOptions<any>>,
  fn: (store: ToastProviderContextValue) => void | Promise<void>,
  options: { timeout?: number | Accessor<number>; limit?: number | Accessor<number> } = {},
): void | Promise<void> {
  let dispose: (() => void) | undefined
  const store = createRoot((d) => {
    dispose = d
    const { timeout: timeoutOpt, limit: limitOpt } = options
    const timeout: Accessor<number> =
      typeof timeoutOpt === 'function' ? timeoutOpt : () => timeoutOpt ?? 0
    const limit: Accessor<number> = typeof limitOpt === 'function' ? limitOpt : () => limitOpt ?? 3
    return createToastProviderState(timeout, limit)
  })

  try {
    for (let i = initialToasts.length - 1; i >= 0; i -= 1) {
      const item = initialToasts[i]
      if (item) {
        store.addToast(item)
      }
    }
    flush()

    const run = fn(store)
    if (run instanceof Promise) {
      return run.finally(() => dispose?.())
    }
    dispose?.()
    return undefined
  } catch (error) {
    dispose?.()
    throw error
  }
}

function getToast(store: ToastProviderContextValue, id: string) {
  return store.toasts().find((toast) => toast.id === id)
}

function expectMetadataToMatchToasts(store: ToastProviderContextValue) {
  let visibleIndex = 0
  let offsetY = 0

  store.toasts().forEach((toast, index) => {
    const isEnding = toast.transitionStatus === 'ending'
    expect(getToast(store, toast.id)).toBe(toast)
    expect(store.getToastIndex(toast.id)).toBe(index)
    expect(store.getToastOffsetY(toast.id)).toBe(offsetY)
    expect(store.getToastVisibleIndex(toast.id)).toBe(isEnding ? -1 : visibleIndex)

    offsetY += toast.height || 0
    if (!isEnding) {
      visibleIndex += 1
    }
  })
}

afterEach(() => {
  vi.useRealTimers()
})

describe('toastProviderStore (createToastProviderState)', () => {
  it('keeps toast metadata synchronized after add, update, close, and remove mutations', () => {
    withStore([{ id: 'newest' }, { id: 'middle' }, { id: 'oldest' }], (store) => {
      store.updateToastInternal('newest', { height: 30 })
      store.updateToastInternal('middle', { height: 40 })
      store.updateToastInternal('oldest', { height: 50 })
      flush()
      expectMetadataToMatchToasts(store)

      store.updateToastInternal('middle', { height: 45 })
      flush()
      expectMetadataToMatchToasts(store)

      store.closeToast('middle')
      flush()
      expectMetadataToMatchToasts(store)
      expect(getToast(store, 'middle')?.transitionStatus).toBe('ending')

      store.removeToast('middle', true)
      flush()
      expectMetadataToMatchToasts(store)

      store.addToast({ id: 'front', title: 'Front', timeout: 0 })
      flush()
      expectMetadataToMatchToasts(store)
    })
  })

  it('ignores height recalculations while a toast is transitioning out', () => {
    withStore([{ id: 'a' }], (store) => {
      store.updateToastInternal('a', { height: 40 })
      store.closeToast('a')
      flush()
      expect(getToast(store, 'a')?.transitionStatus).toBe('ending')

      store.updateToastInternal('a', { height: 80, transitionStatus: undefined })
      flush()

      const toast = getToast(store, 'a')
      expect(toast?.transitionStatus).toBe('ending')
      expect(toast?.height).toBe(0)

      store.removeToast('a', true)
      flush()
      expect(getToast(store, 'a')).toBeUndefined()
    })
  })

  it('ignores mutations targeting an unknown toast id', () => {
    withStore([{ id: 'a', title: 'Keep' }], (store) => {
      store.removeToast('missing')
      store.closeToast('missing')
      store.updateToast('missing', { title: 'nope' })
      flush()

      expect(store.toasts()).toHaveLength(1)
      expect(getToast(store, 'a')?.title).toBe('Keep')
    })
  })

  it('replaces custom data wholesale, supports updater function, and stores function data', () => {
    withStore([{ id: 'a', title: 'Draft', data: { name: 'Draft', count: 1 } }], (store) => {
      const nextData = { count: 2 }
      store.updateToast('a', { data: nextData })
      flush()
      expect(getToast(store, 'a')?.data).toEqual(nextData)

      store.updateToast('a', (prev: ToastObject<{ count: number }>) => ({
        title: `${String(prev.title)} (saved)`,
        data: { count: (prev.data?.count ?? 0) + 1 },
      }))
      flush()
      expect(getToast(store, 'a')?.title).toBe('Draft (saved)')
      expect(getToast(store, 'a')?.data).toEqual({ count: 3 })
      expect(getToast(store, 'a')?.updateKey).toBe(2)

      const fnVal = () => 'value'
      store.updateToast('a', { data: fnVal })
      flush()
      expect(getToast(store, 'a')?.data).toBe(fnVal)
    })
  })

  it('does not call updater for a missing or ending toast, and keeps side effects from updater', () => {
    withStore([{ id: 'a', data: { count: 1 } }], (store) => {
      store.updateToast('a', () => {
        store.addToast({ id: 'b' })
        return { data: { count: 2 } }
      })
      flush()
      expect(store.toasts().map((t) => t.id)).toEqual(['b', 'a'])
      expect(getToast(store, 'a')?.data).toEqual({ count: 2 })

      store.closeToast('a')
      flush()
      const updater = vi.fn<(...args: Array<any>) => any>(() => ({ title: 'ignored' }))
      store.updateToast('a', updater)
      store.updateToast('missing', updater)
      expect(updater).not.toHaveBeenCalled()
    })
  })

  it('handles promiseToast loading -> success and invokes onRemove at most once', async () => {
    await withStore([{ id: 'custom-id', title: 'Previous' }], async (store) => {
      let resolvePromise: ((value: string) => void) | undefined
      const promise = new Promise<string>((resolve) => {
        resolvePromise = resolve
      })

      const pending = store.promiseToast(promise, {
        loading: { id: 'custom-id', title: 'Saving' },
        success: { title: 'Saved' },
        error: 'Failed',
      })
      flush()

      expect(store.toasts()).toHaveLength(1)
      expect(getToast(store, 'custom-id')).toMatchObject({ title: 'Saving', type: 'loading' })

      resolvePromise?.('done')
      await pending
      flush()

      expect(getToast(store, 'custom-id')).toMatchObject({ title: 'Saved', type: 'success' })

      const onRemove = vi.fn<(...args: Array<any>) => any>()
      const id = store.addToast({ title: 'Removable', onRemove })
      flush()
      store.removeToast(id)
      flush()
      store.removeToast(id)
      flush()
      expect(onRemove).toHaveBeenCalledTimes(1)
    })
  })

  it('recomputes limited flags when limit accessor updates', () => {
    const [limit, setLimit] = createSignal(3)
    withStore(
      [{ id: 'c' }, { id: 'b' }, { id: 'a' }],
      (store) => {
        setLimit(1)
        flush()
        expect(getToast(store, 'c')?.limited).toBe(false)
        expect(getToast(store, 'b')?.limited).toBe(true)
        expect(getToast(store, 'a')?.limited).toBe(true)

        setLimit(3)
        flush()
        expect(getToast(store, 'c')?.limited).toBe(false)
        expect(getToast(store, 'b')?.limited).toBe(false)
        expect(getToast(store, 'a')?.limited).toBe(false)
      },
      { limit },
    )
  })

  describe('timer pausing', () => {
    it('re-pauses timers after closing the last toast and adding a new one', () => {
      vi.useFakeTimers()
      withStore([], (store) => {
        const id1 = store.addToast({ title: 'a', timeout: 100 })
        store.pauseTimers()
        store.closeToast(id1)

        const id2 = store.addToast({ title: 'b', timeout: 100 })
        store.pauseTimers()
        vi.advanceTimersByTime(200)
        flush()

        expect(getToast(store, id2)?.transitionStatus).not.toBe('ending')
      })
    })

    it('keeps a rescheduled timer paused while hovering and runs it once collapsed', () => {
      vi.useFakeTimers()
      withStore([], (store) => {
        store.addToast({ id: 'a', title: 'a', timeout: 100 })
        store.setHovering(true)
        store.pauseTimers()

        store.updateToast('a', { timeout: 100 })
        vi.advanceTimersByTime(200)
        flush()
        expect(getToast(store, 'a')?.transitionStatus).not.toBe('ending')

        store.setHovering(false)
        store.resumeTimers()
        vi.advanceTimersByTime(100)
        flush()
        expect(getToast(store, 'a')?.transitionStatus).toBe('ending')
      })
    })

    it('accumulates active time across pause/resume cycles and restarts after clock jump', () => {
      vi.useFakeTimers()
      withStore([], (store) => {
        store.addToast({ id: 'a', title: 'a', timeout: 100 })
        flush()

        vi.advanceTimersByTime(40)
        store.pauseTimers()
        expect(getToast(store, 'a')?.transitionStatus).not.toBe('ending')

        store.resumeTimers()
        vi.advanceTimersByTime(40)
        store.pauseTimers()
        expect(getToast(store, 'a')?.transitionStatus).not.toBe('ending')

        store.resumeTimers()
        vi.advanceTimersByTime(40)
        flush()
        expect(getToast(store, 'a')?.transitionStatus).toBe('ending')

        // Wall-clock jump before pause restarts full delay
        store.addToast({ id: 'b', title: 'b', timeout: 5000 })
        flush()
        vi.setSystemTime(Date.now() + 60_000)
        store.pauseTimers()
        store.resumeTimers()

        vi.advanceTimersByTime(4999)
        flush()
        expect(getToast(store, 'b')?.transitionStatus).not.toBe('ending')

        vi.advanceTimersByTime(1)
        flush()
        expect(getToast(store, 'b')?.transitionStatus).toBe('ending')
      })
    })
  })
})

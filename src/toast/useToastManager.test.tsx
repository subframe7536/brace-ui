import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library'
import { For, createSignal, flush } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useToastManager } from './useToastManager'
import type { ToastObject } from './useToastManager'

import { Toast, ToastRootDataAttributes } from './index'

function ToastList() {
  const manager = useToastManager()
  return (
    <For each={manager.toasts}>
      {(toast) => (
        <Toast.Root toast={toast} data-testid={`root-${toast.id}`}>
          <Toast.Title data-testid={`title-${toast.id}`} />
          <Toast.Description data-testid={`desc-${toast.id}`} />
          <Toast.Close aria-label={`close-${toast.id}`} />
        </Toast.Root>
      )}
    </For>
  )
}

function renderWithManager(providerProps?: { timeout?: number; limit?: number }) {
  let captured!: ReturnType<typeof useToastManager>

  function Capture() {
    captured = useToastManager()
    return null
  }

  render(() => (
    <Toast.Provider timeout={providerProps?.timeout} limit={providerProps?.limit}>
      <Toast.Viewport data-testid="viewport">
        <ToastList />
      </Toast.Viewport>
      <Capture />
    </Toast.Provider>
  ))

  return {
    get manager() {
      return captured
    },
  }
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('useToastManager', () => {
  it('throws when called outside Toast.Provider', () => {
    function InvalidConsumer() {
      useToastManager()
      return null
    }
    expect(() => render(() => <InvalidConsumer />)).toThrow(
      'brace-ui: ToastProviderContext is missing. Ensure it is rendered within <ToastProvider>.',
    )
  })

  it('starts with an empty toasts array', () => {
    const ctx = renderWithManager()
    expect(ctx.manager.toasts).toEqual([])
  })

  it('adds a toast and returns a generated string id', () => {
    const ctx = renderWithManager({ timeout: 0 })
    const id = ctx.manager.add({ title: 'Hello' })
    flush()

    expect(typeof id).toBe('string')
    expect(id.length).toBeGreaterThan(0)
    expect(ctx.manager.toasts).toHaveLength(1)
    expect(screen.getByTestId(`title-${id}`).textContent).toBe('Hello')
  })

  it('uses an explicit id when provided to add()', () => {
    const ctx = renderWithManager({ timeout: 0 })
    const id = ctx.manager.add({ id: 'explicit-1', title: 'Explicit' })
    flush()

    expect(id).toBe('explicit-1')
    expect(screen.getByTestId('title-explicit-1').textContent).toBe('Explicit')
  })

  it('prepends newest toasts to the front of manager.toasts', () => {
    const ctx = renderWithManager({ timeout: 0 })
    ctx.manager.add({ id: 'a', title: 'A' })
    ctx.manager.add({ id: 'b', title: 'B' })
    ctx.manager.add({ id: 'c', title: 'C' })
    flush()

    expect(ctx.manager.toasts.map((t) => t.id)).toEqual(['c', 'b', 'a'])
  })

  it('initializes updateKey to 0 on add and increments it on update', () => {
    const ctx = renderWithManager({ timeout: 0 })
    const id = ctx.manager.add({ title: 'initial' })
    flush()
    expect(ctx.manager.toasts[0]?.updateKey).toBe(0)

    ctx.manager.update(id, { title: 'second' })
    flush()
    expect(ctx.manager.toasts[0]?.updateKey).toBe(1)

    ctx.manager.update(id, { title: 'third' })
    flush()
    expect(ctx.manager.toasts[0]?.updateKey).toBe(2)
  })

  it('upserts an existing toast when add() is called with the same id', () => {
    const ctx = renderWithManager({ timeout: 0 })
    ctx.manager.add({ id: 'dup', title: 'First' })
    flush()
    ctx.manager.add({ id: 'dup', title: 'Second' })
    flush()

    expect(ctx.manager.toasts).toHaveLength(1)
    expect(screen.getByTestId('title-dup').textContent).toBe('Second')
    expect(ctx.manager.toasts[0]?.updateKey).toBe(1)
  })

  it('resets the auto-dismiss timer when upserting via add() with an existing id', () => {
    const ctx = renderWithManager({ timeout: 1000 })
    ctx.manager.add({ id: 'u1', title: 'Initial' })
    flush()

    vi.advanceTimersByTime(800)
    ctx.manager.add({ id: 'u1', title: 'Refreshed' })
    flush()

    vi.advanceTimersByTime(500)
    flush()
    expect(screen.getByTestId('title-u1').textContent).toBe('Refreshed')

    vi.advanceTimersByTime(500)
    flush()
    expect(screen.queryByTestId('root-u1')).toBeNull()
  })

  it('supports custom typed data in add() and update()', () => {
    const ctx = renderWithManager({ timeout: 0 })
    const id = ctx.manager.add({ title: 'Item', data: { step: 1 } })
    flush()
    expect(ctx.manager.toasts[0]?.data).toEqual({ step: 1 })

    ctx.manager.update(id, (prev: ToastObject<{ step: number }>) => ({
      data: { step: (prev.data?.step ?? 0) + 1 },
    }))
    flush()
    expect(ctx.manager.toasts[0]?.data).toEqual({ step: 2 })
  })

  it('updates title, description, and type via partial object', () => {
    const ctx = renderWithManager({ timeout: 0 })
    const id = ctx.manager.add({ id: 't1', title: 'Old', description: 'Old desc', type: 'info' })
    flush()

    ctx.manager.update(id, { title: 'New', description: 'New desc', type: 'success' })
    flush()

    expect(screen.getByTestId('title-t1').textContent).toBe('New')
    expect(screen.getByTestId('desc-t1').textContent).toBe('New desc')
    expect(screen.getByTestId('root-t1').getAttribute(ToastRootDataAttributes.type)).toBe('success')
  })

  it('updates a toast via updater function receiving a snapshot of the previous toast', () => {
    const ctx = renderWithManager({ timeout: 0 })
    const id = ctx.manager.add({ id: 'fn1', title: 'Base' })
    flush()

    ctx.manager.update(id, (prev) => ({
      title: `${String(prev.title)} + Extra`,
    }))
    flush()

    expect(screen.getByTestId('title-fn1').textContent).toBe('Base + Extra')
  })

  it('ignores update() calls for unknown toast ids', () => {
    const ctx = renderWithManager({ timeout: 0 })
    ctx.manager.add({ id: 'a', title: 'A' })
    flush()

    ctx.manager.update('nonexistent', { title: 'B' })
    flush()
    expect(screen.getByTestId('title-a').textContent).toBe('A')
  })

  it('calls onClose and onRemove when a toast is closed by id', () => {
    const onClose = vi.fn<(...args: Array<any>) => any>()
    const onRemove = vi.fn<(...args: Array<any>) => any>()
    const ctx = renderWithManager({ timeout: 0 })

    const id = ctx.manager.add({ id: 'c1', title: 'Closable', onClose, onRemove })
    flush()

    ctx.manager.close(id)
    flush()

    expect(onClose).toHaveBeenCalledTimes(1)
    expect(onRemove).toHaveBeenCalledTimes(1)
    expect(screen.queryByTestId('root-c1')).toBeNull()
  })

  it('closes all toasts when close() is called without arguments', () => {
    const onClose1 = vi.fn<(...args: Array<any>) => any>()
    const onClose2 = vi.fn<(...args: Array<any>) => any>()
    const ctx = renderWithManager({ timeout: 0 })

    ctx.manager.add({ id: 'a', title: 'A', onClose: onClose1 })
    ctx.manager.add({ id: 'b', title: 'B', onClose: onClose2 })
    flush()

    ctx.manager.close()
    flush()

    expect(ctx.manager.toasts).toHaveLength(0)
    expect(onClose1).toHaveBeenCalledTimes(1)
    expect(onClose2).toHaveBeenCalledTimes(1)
  })

  it('does not invoke onClose twice if close(id) is called repeatedly', () => {
    const onClose = vi.fn<(...args: Array<any>) => any>()
    const ctx = renderWithManager({ timeout: 0 })

    const id = ctx.manager.add({ id: 'once', title: 'Once', onClose })
    flush()

    ctx.manager.close(id)
    ctx.manager.close(id)
    flush()

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('ignores close() for an unknown toast id', () => {
    const ctx = renderWithManager({ timeout: 0 })
    ctx.manager.add({ id: 'stay', title: 'Stay' })
    flush()

    ctx.manager.close('does-not-exist')
    flush()

    expect(ctx.manager.toasts).toHaveLength(1)
  })

  it('applies high priority ARIA attributes and live alert region', () => {
    const ctx = renderWithManager({ timeout: 0 })
    ctx.manager.add({ id: 'urgent', title: 'Urgent', priority: 'high' })
    flush()

    const root = screen.getByTestId('root-urgent')
    expect(root.getAttribute('role')).toBe('alertdialog')
    expect(root.getAttribute('aria-modal')).toBe('false')
    expect(screen.getByRole('alert').getAttribute('aria-atomic')).toBe('true')
  })

  it('applies low priority dialog role by default', () => {
    const ctx = renderWithManager({ timeout: 0 })
    ctx.manager.add({ id: 'low', title: 'Info' })
    flush()

    const root = screen.getByTestId('root-low')
    expect(root.getAttribute('role')).toBe('dialog')
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('keeps multiple Toast.Provider instances isolated when one adds or updates', () => {
    function ProviderPanel(props: { label: string; title: string }) {
      const manager = useToastManager()
      const { add, update } = manager
      let id = ''
      return (
        <div>
          <Toast.Viewport>
            <For each={manager.toasts}>
              {(toast) => (
                <Toast.Root toast={toast}>
                  <Toast.Title />
                </Toast.Root>
              )}
            </For>
          </Toast.Viewport>
          <button
            type="button"
            onClick={() => {
              id = add({ title: props.title, timeout: 0 })
            }}
          >
            add {props.label}
          </button>
          <button
            type="button"
            onClick={() => {
              update(id, { title: `${props.title} updated` })
            }}
          >
            update {props.label}
          </button>
        </div>
      )
    }

    render(() => (
      <>
        <Toast.Provider>
          <ProviderPanel label="first" title="First toast" />
        </Toast.Provider>
        <Toast.Provider>
          <ProviderPanel label="second" title="Second toast" />
        </Toast.Provider>
      </>
    ))

    fireEvent.click(screen.getByRole('button', { name: 'add first' }))
    fireEvent.click(screen.getByRole('button', { name: 'add second' }))
    flush()

    fireEvent.click(screen.getByRole('button', { name: 'update first' }))
    flush()

    expect(screen.getByText('First toast updated')).toBeTruthy()
    expect(screen.getByText('Second toast')).toBeTruthy()
    expect(screen.queryByText('Second toast updated')).toBeNull()
  })

  it('handles promise() with string options on resolve', async () => {
    const ctx = renderWithManager({ timeout: 2000 })
    const p = new Promise<string>((resolve) => {
      setTimeout(() => resolve('ok'), 300)
    })

    const handled = ctx.manager.promise(p, {
      loading: 'Loading...',
      success: 'Loaded!',
      error: 'Failed',
    })
    flush()

    const id = ctx.manager.toasts[0]!.id
    expect(screen.getByTestId(`desc-${id}`).textContent).toBe('Loading...')
    expect(screen.getByTestId(`root-${id}`).getAttribute('data-type')).toBe('loading')

    await vi.advanceTimersByTimeAsync(300)
    const val = await handled
    flush()

    expect(val).toBe('ok')
    expect(screen.getByTestId(`desc-${id}`).textContent).toBe('Loaded!')
    expect(screen.getByTestId(`root-${id}`).getAttribute('data-type')).toBe('success')

    vi.advanceTimersByTime(2000)
    flush()
    expect(screen.queryByTestId(`root-${id}`)).toBeNull()
  })

  it('handles promise() with string options on reject and rethrows error', async () => {
    const ctx = renderWithManager({ timeout: 2000 })
    const handled = ctx.manager.promise(Promise.reject(new Error('network')), {
      loading: 'Saving...',
      success: 'Saved',
      error: 'Save failed',
    })

    await expect(handled).rejects.toThrow(/network/)
    flush()

    const id = ctx.manager.toasts[0]!.id
    expect(screen.getByTestId(`desc-${id}`).textContent).toBe('Save failed')
    expect(screen.getByTestId(`root-${id}`).getAttribute('data-type')).toBe('error')
  })

  it('handles promise() with function options for success and error', async () => {
    const ctx = renderWithManager({ timeout: 0 })

    await ctx.manager.promise(Promise.resolve('saved-file.txt'), {
      loading: { title: 'Uploading' },
      success: (name) => ({ title: 'Uploaded', description: name }),
      error: () => 'Error',
    })
    flush()

    const id1 = ctx.manager.toasts[0]!.id
    expect(screen.getByTestId(`title-${id1}`).textContent).toBe('Uploaded')
    expect(screen.getByTestId(`desc-${id1}`).textContent).toBe('saved-file.txt')

    await expect(
      ctx.manager.promise(Promise.reject(new Error('403')), {
        loading: { title: 'Checking' },
        success: 'OK',
        error: (err: Error) => ({ title: 'Denied', description: `Code ${err.message}` }),
      }),
    ).rejects.toThrow(/403/)
    flush()

    const id2 = ctx.manager.toasts[0]!.id
    expect(screen.getByTestId(`title-${id2}`).textContent).toBe('Denied')
    expect(screen.getByTestId(`desc-${id2}`).textContent).toBe('Code 403')
  })

  it('does not auto-dismiss a loading toast from promise() before settlement', async () => {
    const ctx = renderWithManager({ timeout: 500 })
    let resolveFn: ((v: string) => void) | undefined

    const handled = ctx.manager.promise(
      new Promise<string>((resolve) => {
        resolveFn = resolve
      }),
      {
        loading: 'Working',
        success: 'Done',
        error: 'Failed',
      },
    )
    flush()

    vi.advanceTimersByTime(10_000)
    flush()
    expect(ctx.manager.toasts).toHaveLength(1)

    resolveFn?.('yes')
    await handled
    flush()

    vi.advanceTimersByTime(500)
    flush()
    expect(ctx.manager.toasts).toHaveLength(0)
  })

  it('does not reopen a closed promise toast when it settles', async () => {
    const ctx = renderWithManager({ timeout: 0 })
    let resolveFn: ((v: string) => void) | undefined

    const handled = ctx.manager.promise(
      new Promise<string>((resolve) => {
        resolveFn = resolve
      }),
      {
        loading: 'Pending',
        success: 'Resolved',
        error: 'Rejected',
      },
    )
    flush()

    const id = ctx.manager.toasts[0]!.id
    ctx.manager.close(id)
    flush()

    resolveFn?.('done')
    await handled
    flush()

    expect(ctx.manager.toasts).toHaveLength(0)
  })

  it('starts a timer when a loading toast is updated to a non-loading type', () => {
    const ctx = renderWithManager({ timeout: 1000 })
    const id = ctx.manager.add({ id: 'load1', title: 'Loading', type: 'loading' })
    flush()

    vi.advanceTimersByTime(5000)
    flush()
    expect(screen.getByTestId('root-load1')).toBeTruthy()

    ctx.manager.update(id, { title: 'Finished', type: 'success' })
    flush()

    vi.advanceTimersByTime(1000)
    flush()
    expect(screen.queryByTestId('root-load1')).toBeNull()
  })

  it('clears an active timer when a toast is updated to type="loading"', () => {
    const ctx = renderWithManager({ timeout: 1000 })
    const id = ctx.manager.add({ id: 't1', title: 'Info', type: 'info' })
    flush()

    vi.advanceTimersByTime(500)
    ctx.manager.update(id, { type: 'loading' })
    flush()

    vi.advanceTimersByTime(5000)
    flush()
    expect(screen.getByTestId('root-t1')).toBeTruthy()
  })

  it('resets hovering/expanded state when the last toast is closed', () => {
    const ctx = renderWithManager({ timeout: 0 })
    const id = ctx.manager.add({ id: 'h1', title: 'Hover' })
    flush()

    const viewport = screen.getByTestId('viewport')
    fireEvent.mouseEnter(viewport)
    flush()
    expect(viewport.hasAttribute('data-expanded')).toBe(true)

    ctx.manager.close(id)
    flush()
    expect(viewport.hasAttribute('data-expanded')).toBe(false)
  })

  it('clears all timers cleanly on provider unmount', () => {
    const onClose = vi.fn<(...args: Array<any>) => any>()
    let addFn!: (opts: { title: string; timeout: number; onClose: () => void }) => string

    function Capture() {
      const m = useToastManager()
      addFn = m.add
      return null
    }

    const { unmount } = render(() => (
      <Toast.Provider>
        <Toast.Viewport>
          <ToastList />
        </Toast.Viewport>
        <Capture />
      </Toast.Provider>
    ))

    addFn({ title: 'Will unmount', timeout: 1000, onClose })
    flush()

    unmount()
    vi.advanceTimersByTime(5000)
    expect(onClose).not.toHaveBeenCalled()
  })

  describe('prop: limit', () => {
    it('defaults limit to 3 and marks the 4th oldest toast as limited', () => {
      const ctx = renderWithManager({ timeout: 0 })
      ctx.manager.add({ id: 't1', title: '1' })
      ctx.manager.add({ id: 't2', title: '2' })
      ctx.manager.add({ id: 't3', title: '3' })
      ctx.manager.add({ id: 't4', title: '4' })
      flush()

      expect(screen.getByTestId('root-t4').hasAttribute(ToastRootDataAttributes.limited)).toBe(
        false,
      )
      expect(screen.getByTestId('root-t3').hasAttribute(ToastRootDataAttributes.limited)).toBe(
        false,
      )
      expect(screen.getByTestId('root-t2').hasAttribute(ToastRootDataAttributes.limited)).toBe(
        false,
      )
      expect(screen.getByTestId('root-t1').hasAttribute(ToastRootDataAttributes.limited)).toBe(true)
    })

    it('enforces custom limit={1} so only the newest toast is unlimited', () => {
      const ctx = renderWithManager({ timeout: 0, limit: 1 })
      ctx.manager.add({ id: 't1', title: '1' })
      ctx.manager.add({ id: 't2', title: '2' })
      ctx.manager.add({ id: 't3', title: '3' })
      flush()

      expect(screen.getByTestId('root-t3').hasAttribute(ToastRootDataAttributes.limited)).toBe(
        false,
      )
      expect(screen.getByTestId('root-t2').hasAttribute(ToastRootDataAttributes.limited)).toBe(true)
      expect(screen.getByTestId('root-t1').hasAttribute(ToastRootDataAttributes.limited)).toBe(true)
    })

    it('enforces custom limit={2}', () => {
      const ctx = renderWithManager({ timeout: 0, limit: 2 })
      ctx.manager.add({ id: 't1', title: '1' })
      ctx.manager.add({ id: 't2', title: '2' })
      ctx.manager.add({ id: 't3', title: '3' })
      flush()

      expect(screen.getByTestId('root-t3').hasAttribute(ToastRootDataAttributes.limited)).toBe(
        false,
      )
      expect(screen.getByTestId('root-t2').hasAttribute(ToastRootDataAttributes.limited)).toBe(
        false,
      )
      expect(screen.getByTestId('root-t1').hasAttribute(ToastRootDataAttributes.limited)).toBe(true)
    })

    it('marks all toasts as limited when limit={0}', () => {
      const ctx = renderWithManager({ timeout: 0, limit: 0 })
      ctx.manager.add({ id: 't1', title: '1' })
      flush()

      expect(screen.getByTestId('root-t1').hasAttribute(ToastRootDataAttributes.limited)).toBe(true)
    })

    it('promotes a limited toast to unlimited when an active toast closes', () => {
      const ctx = renderWithManager({ timeout: 0, limit: 1 })
      ctx.manager.add({ id: 't1', title: '1' })
      ctx.manager.add({ id: 't2', title: '2' })
      flush()

      expect(screen.getByTestId('root-t1').hasAttribute(ToastRootDataAttributes.limited)).toBe(true)

      ctx.manager.close('t2')
      flush()

      expect(screen.getByTestId('root-t1').hasAttribute(ToastRootDataAttributes.limited)).toBe(
        false,
      )
    })

    it('recomputes data-limited dynamically when limit prop changes', () => {
      const [limit, setLimit] = createSignal(1)

      function TestList() {
        const manager = useToastManager()
        let count = 0
        return (
          <>
            <For each={manager.toasts}>
              {(t) => (
                <Toast.Root toast={t} data-testid={String(t.title)}>
                  <Toast.Title />
                </Toast.Root>
              )}
            </For>
            <button
              type="button"
              onClick={() => {
                count += 1
                manager.add({ title: `toast-${count}`, timeout: 0 })
              }}
            >
              add
            </button>
          </>
        )
      }

      render(() => (
        <Toast.Provider limit={limit()}>
          <Toast.Viewport>
            <TestList />
          </Toast.Viewport>
        </Toast.Provider>
      ))

      const addBtn = screen.getByRole('button', { name: 'add' })
      fireEvent.click(addBtn)
      fireEvent.click(addBtn)
      flush()

      const toast1 = screen.getByTestId('toast-1')
      const toast2 = screen.getByTestId('toast-2')
      expect(toast2.hasAttribute('data-limited')).toBe(false)
      expect(toast1.hasAttribute('data-limited')).toBe(true)

      setLimit(2)
      flush()
      expect(toast1.hasAttribute('data-limited')).toBe(false)

      setLimit(1)
      flush()
      expect(toast1.hasAttribute('data-limited')).toBe(true)
    })

    it('sets inert on limited toasts so they are excluded from focus order', () => {
      const ctx = renderWithManager({ timeout: 0, limit: 1 })
      ctx.manager.add({ id: 't1', title: '1' })
      ctx.manager.add({ id: 't2', title: '2' })
      flush()

      expect(screen.getByTestId('root-t1').hasAttribute('inert')).toBe(true)
      expect(screen.getByTestId('root-t2').hasAttribute('inert')).toBe(false)
    })
  })

  describe('prop: timeout', () => {
    it('auto-dismisses toasts after the default 5000ms timeout', () => {
      const ctx = renderWithManager()
      ctx.manager.add({ id: 'def', title: 'Default timeout' })
      flush()

      vi.advanceTimersByTime(4999)
      flush()
      expect(screen.getByTestId('root-def')).toBeTruthy()

      vi.advanceTimersByTime(1)
      flush()
      expect(screen.queryByTestId('root-def')).toBeNull()
    })

    it('respects a custom provider timeout prop', () => {
      const ctx = renderWithManager({ timeout: 1500 })
      ctx.manager.add({ id: 'custom', title: 'Custom' })
      flush()

      vi.advanceTimersByTime(1499)
      flush()
      expect(screen.getByTestId('root-custom')).toBeTruthy()

      vi.advanceTimersByTime(1)
      flush()
      expect(screen.queryByTestId('root-custom')).toBeNull()
    })

    it('never auto-dismisses when provider timeout is 0', () => {
      const ctx = renderWithManager({ timeout: 0 })
      ctx.manager.add({ id: 'zero', title: 'Persistent' })
      flush()

      vi.advanceTimersByTime(60_000)
      flush()
      expect(screen.getByTestId('root-zero')).toBeTruthy()
    })

    it('allows per-toast timeout to override provider timeout', () => {
      const ctx = renderWithManager({ timeout: 5000 })
      ctx.manager.add({ id: 'fast', title: 'Fast', timeout: 800 })
      ctx.manager.add({ id: 'slow', title: 'Slow', timeout: 8000 })
      flush()

      vi.advanceTimersByTime(800)
      flush()
      expect(screen.queryByTestId('root-fast')).toBeNull()
      expect(screen.getByTestId('root-slow')).toBeTruthy()

      vi.advanceTimersByTime(7200)
      flush()
      expect(screen.queryByTestId('root-slow')).toBeNull()
    })

    it('allows per-toast timeout={0} to disable auto-dismiss when provider timeout is positive', () => {
      const ctx = renderWithManager({ timeout: 1000 })
      ctx.manager.add({ id: 'stay', title: 'Stay', timeout: 0 })
      flush()

      vi.advanceTimersByTime(10_000)
      flush()
      expect(screen.getByTestId('root-stay')).toBeTruthy()
    })

    it('pauses timers on hover and resumes with remaining time on mouseLeave', () => {
      const ctx = renderWithManager({ timeout: 2000 })
      ctx.manager.add({ id: 'hover', title: 'Hover' })
      flush()

      vi.advanceTimersByTime(800)
      flush()

      const viewport = screen.getByTestId('viewport')
      fireEvent.mouseEnter(viewport)
      vi.advanceTimersByTime(5000)
      flush()
      expect(screen.getByTestId('root-hover')).toBeTruthy()

      fireEvent.mouseLeave(viewport)
      vi.advanceTimersByTime(1199)
      flush()
      expect(screen.getByTestId('root-hover')).toBeTruthy()

      vi.advanceTimersByTime(1)
      flush()
      expect(screen.queryByTestId('root-hover')).toBeNull()
    })

    it('keeps newly added toast timer paused when added while viewport is hovered', () => {
      const ctx = renderWithManager({ timeout: 1000 })
      ctx.manager.add({ id: 't1', title: 'First' })
      flush()

      const viewport = screen.getByTestId('viewport')
      fireEvent.mouseEnter(viewport)

      ctx.manager.add({ id: 't2', title: 'Second' })
      flush()

      vi.advanceTimersByTime(5000)
      flush()
      expect(screen.getByTestId('root-t2')).toBeTruthy()

      fireEvent.mouseLeave(viewport)
      vi.advanceTimersByTime(1000)
      flush()
      expect(screen.queryByTestId('root-t2')).toBeNull()
    })

    it('resets toast timer when update() specifies a new timeout', () => {
      const ctx = renderWithManager({ timeout: 1000 })
      ctx.manager.add({ id: 't1', title: 'First' })
      flush()

      vi.advanceTimersByTime(700)
      ctx.manager.update('t1', { timeout: 2000 })
      flush()

      vi.advanceTimersByTime(1500)
      flush()
      expect(screen.getByTestId('root-t1')).toBeTruthy()

      vi.advanceTimersByTime(500)
      flush()
      expect(screen.queryByTestId('root-t1')).toBeNull()
    })

    it('clears timer when update() sets timeout to 0', () => {
      const ctx = renderWithManager({ timeout: 1000 })
      ctx.manager.add({ id: 't1', title: 'First' })
      flush()

      vi.advanceTimersByTime(500)
      ctx.manager.update('t1', { timeout: 0 })
      flush()

      vi.advanceTimersByTime(10_000)
      flush()
      expect(screen.getByTestId('root-t1')).toBeTruthy()
    })

    it('applies updated provider timeout prop to subsequently added toasts', () => {
      const [timeout, setTimeoutVal] = createSignal(5000)
      let addFn!: (opts: { id: string; title: string }) => string

      function Capture() {
        addFn = useToastManager().add
        return null
      }

      render(() => (
        <Toast.Provider timeout={timeout()}>
          <Toast.Viewport>
            <ToastList />
          </Toast.Viewport>
          <Capture />
        </Toast.Provider>
      ))

      setTimeoutVal(1000)
      flush()

      addFn({ id: 'new-t', title: 'New Timeout' })
      flush()

      vi.advanceTimersByTime(1000)
      flush()
      expect(screen.queryByTestId('root-new-t')).toBeNull()
    })
  })
})

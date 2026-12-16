import { fireEvent, render, screen } from '@solidjs/testing-library'
import { For, createSignal, flush } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { Toast } from '../index'

function ToastList() {
  const toastManager = Toast.useToastManager()
  return (
    <Toast.Viewport data-testid="viewport">
      <For each={toastManager.toasts}>
        {(toast) => (
          <Toast.Root toast={toast} data-testid={`toast-${toast.id}`}>
            <Toast.Content>
              <Toast.Title />
              <Toast.Description />
              <Toast.Action />
              <Toast.Close>Close</Toast.Close>
            </Toast.Content>
          </Toast.Root>
        )}
      </For>
    </Toast.Viewport>
  )
}

describe('toast.Provider & ToastManager', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('throws when useToastManager is called outside Toast.Provider', () => {
    function InvalidConsumer() {
      Toast.useToastManager()
      return <div />
    }

    expect(() => render(() => <InvalidConsumer />)).toThrow(
      'brace-ui: ToastProviderContext is missing. Ensure it is rendered within <ToastProvider>.',
    )
  })

  it('adds, updates, and closes toasts via useToastManager', () => {
    const onClose = vi.fn<(...args: Array<any>) => any>()
    const onRemove = vi.fn<(...args: Array<any>) => any>()
    let manager!: ReturnType<typeof Toast.useToastManager>

    function Trigger() {
      manager = Toast.useToastManager()
      return null
    }

    render(() => (
      <Toast.Provider timeout={0}>
        <Trigger />
        <ToastList />
      </Toast.Provider>
    ))

    const id = manager.add({
      id: 'first',
      title: 'Saved',
      description: 'Draft stored',
      type: 'info',
      onClose,
      onRemove,
    })
    flush()

    expect(id).toBe('first')
    expect(screen.getByText('Saved')).toBeTruthy()
    expect(screen.getByText('Draft stored')).toBeTruthy()
    expect(screen.getByTestId('toast-first').getAttribute('data-type')).toBe('info')

    manager.update('first', (prev) => ({
      title: `${prev.title as string} again`,
      type: 'success',
    }))
    flush()

    expect(screen.getByText('Saved again')).toBeTruthy()
    expect(screen.getByTestId('toast-first').getAttribute('data-type')).toBe('success')
    expect(manager.toasts[0]?.updateKey).toBe(1)

    manager.close('first')
    flush()

    expect(onClose).toHaveBeenCalledTimes(1)
    expect(onRemove).toHaveBeenCalledTimes(1)
    expect(screen.queryByTestId('toast-first')).toBeNull()
  })

  it('supports external createToastManager for add, update, close, and close-all', () => {
    const globalManager = Toast.createToastManager()

    render(() => (
      <Toast.Provider toastManager={globalManager} timeout={0}>
        <ToastList />
      </Toast.Provider>
    ))

    globalManager.add({ id: 'a', title: 'Alpha' })
    globalManager.add({ id: 'b', title: 'Beta' })
    flush()

    expect(screen.getByText('Alpha')).toBeTruthy()
    expect(screen.getByText('Beta')).toBeTruthy()

    globalManager.update('a', { title: 'Alpha Updated' })
    flush()
    expect(screen.getByText('Alpha Updated')).toBeTruthy()

    globalManager.close()
    flush()
    expect(screen.queryByText('Alpha Updated')).toBeNull()
    expect(screen.queryByText('Beta')).toBeNull()
  })

  it('upserts when adding a toast with an existing id and refreshes its timeout', () => {
    const manager = Toast.createToastManager()

    render(() => (
      <Toast.Provider toastManager={manager} timeout={1000}>
        <ToastList />
      </Toast.Provider>
    ))

    manager.add({ id: 'dedup', title: 'First' })
    flush()

    vi.advanceTimersByTime(700)
    flush()
    expect(screen.getByText('First')).toBeTruthy()

    // Upsert refreshes the 1000ms timer
    manager.add({ id: 'dedup', title: 'Second' })
    flush()
    expect(screen.getByText('Second')).toBeTruthy()

    vi.advanceTimersByTime(700)
    flush()
    expect(screen.getByText('Second')).toBeTruthy()

    vi.advanceTimersByTime(350)
    flush()
    expect(screen.queryByText('Second')).toBeNull()
  })

  it('handles promise toasts for resolved and rejected promises', async () => {
    const manager = Toast.createToastManager()

    render(() => (
      <Toast.Provider toastManager={manager} timeout={1000}>
        <ToastList />
      </Toast.Provider>
    ))

    let resolvePromise!: (val: string) => void
    const pending = new Promise<string>((resolve) => {
      resolvePromise = resolve
    })

    const handled = manager.promise(pending, {
      loading: { id: 'p1', title: 'Loading...' },
      success: (val) => ({ title: `Done: ${val}` }),
      error: 'Failed',
    })
    flush()

    expect(screen.getByText('Loading...')).toBeTruthy()
    expect(screen.getByTestId('toast-p1').getAttribute('data-type')).toBe('loading')

    // Loading toast should not auto-dismiss
    vi.advanceTimersByTime(5000)
    flush()
    expect(screen.getByText('Loading...')).toBeTruthy()

    resolvePromise('OK')
    await expect(handled).resolves.toBe('OK')
    flush()

    expect(screen.getByText('Done: OK')).toBeTruthy()
    expect(screen.getByTestId('toast-p1').getAttribute('data-type')).toBe('success')

    // Now auto-dismisses after timeout
    vi.advanceTimersByTime(1000)
    flush()
    expect(screen.queryByTestId('toast-p1')).toBeNull()

    // Rejection case
    const rejecting = Promise.reject(new Error('Boom'))
    const handledErr = manager.promise(rejecting, {
      loading: { id: 'p2', title: 'Working...' },
      success: 'Great',
      error: (err: Error) => ({ title: `Err: ${err.message}` }),
    })
    await expect(handledErr).rejects.toThrow('Boom')
    flush()

    expect(screen.getByText('Err: Boom')).toBeTruthy()
    expect(screen.getByTestId('toast-p2').getAttribute('data-type')).toBe('error')
  })

  it('enforces limit by marking oldest toasts data-limited and inert', () => {
    const manager = Toast.createToastManager()
    const [limit, setLimit] = createSignal(2)

    render(() => (
      <Toast.Provider toastManager={manager} limit={limit()} timeout={0}>
        <ToastList />
      </Toast.Provider>
    ))

    manager.add({ id: 't1', title: 'One' })
    manager.add({ id: 't2', title: 'Two' })
    manager.add({ id: 't3', title: 'Three' })
    flush()

    expect(screen.getByTestId('toast-t3').hasAttribute('data-limited')).toBe(false)
    expect(screen.getByTestId('toast-t2').hasAttribute('data-limited')).toBe(false)
    expect(screen.getByTestId('toast-t1').getAttribute('data-limited')).toBe('')
    expect(screen.getByTestId('toast-t1').hasAttribute('inert')).toBe(true)

    // Increasing limit removes data-limited
    setLimit(3)
    flush()
    expect(screen.getByTestId('toast-t1').hasAttribute('data-limited')).toBe(false)
    expect(screen.getByTestId('toast-t1').hasAttribute('inert')).toBe(false)
  })

  it('pauses and resumes auto-dismiss timers on hover and visibilitychange', () => {
    const manager = Toast.createToastManager()

    render(() => (
      <Toast.Provider toastManager={manager} timeout={1000}>
        <ToastList />
      </Toast.Provider>
    ))

    manager.add({ id: 'timer1', title: 'Timer Toast' })
    flush()

    const viewport = screen.getByTestId('viewport')

    // Advance 400ms (600ms remaining), then hover to pause
    vi.advanceTimersByTime(400)
    fireEvent.mouseEnter(viewport)
    expect(viewport.getAttribute('data-expanded')).toBe('')

    // Waiting 2000ms while hovered should NOT dismiss
    vi.advanceTimersByTime(2000)
    flush()
    expect(screen.getByTestId('toast-timer1')).toBeTruthy()

    // Leave hover -> resumes with ~600ms remaining
    fireEvent.mouseLeave(viewport)
    expect(viewport.hasAttribute('data-expanded')).toBe(false)

    // Advance 300ms (300ms remaining), then trigger visibilitychange hidden
    vi.advanceTimersByTime(300)
    flush()
    expect(screen.getByTestId('toast-timer1')).toBeTruthy()

    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'hidden',
    })
    fireEvent(document, new Event('visibilitychange'))

    vi.advanceTimersByTime(2000)
    flush()
    expect(screen.getByTestId('toast-timer1')).toBeTruthy()

    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'visible',
    })
    fireEvent(document, new Event('visibilitychange'))

    // Remaining ~300ms should dismiss it
    vi.advanceTimersByTime(350)
    flush()
    expect(screen.queryByTestId('toast-timer1')).toBeNull()
  })

  it('pauses timers when viewport receives keyboard focus and resumes on blur', () => {
    const manager = Toast.createToastManager()

    render(() => (
      <Toast.Provider toastManager={manager} timeout={1000}>
        <button type="button" data-testid="outside">
          Outside
        </button>
        <ToastList />
      </Toast.Provider>
    ))

    manager.add({ id: 'focus1', title: 'Focus Toast' })
    flush()

    const toastEl = screen.getByTestId('toast-focus1')
    const viewport = screen.getByTestId('viewport')

    const matchesSpy = vi.spyOn(toastEl, 'matches').mockReturnValue(true)

    vi.advanceTimersByTime(500)
    toastEl.focus()
    fireEvent.focus(viewport)

    expect(viewport.getAttribute('data-expanded')).toBe('')

    vi.advanceTimersByTime(2000)
    flush()
    expect(screen.getByTestId('toast-focus1')).toBeTruthy()

    fireEvent.blur(viewport, { relatedTarget: screen.getByTestId('outside') })
    expect(viewport.hasAttribute('data-expanded')).toBe(false)

    vi.advanceTimersByTime(550)
    flush()
    expect(screen.queryByTestId('toast-focus1')).toBeNull()

    matchesSpy.mockRestore()
  })
})

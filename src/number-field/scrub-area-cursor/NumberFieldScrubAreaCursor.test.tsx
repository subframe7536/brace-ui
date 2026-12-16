import { fireEvent, render, screen } from '@solidjs/testing-library'
import { flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { NumberField } from '../index'

describe('<NumberField.ScrubAreaCursor />', () => {
  const originalRequestPointerLock = document.body.requestPointerLock
  const originalUserAgent = navigator.userAgent

  afterEach(() => {
    Object.defineProperty(document.body, 'requestPointerLock', {
      configurable: true,
      value: originalRequestPointerLock,
    })
    Object.defineProperty(navigator, 'userAgent', {
      configurable: true,
      value: originalUserAgent,
    })
  })

  it('has presentation role when rendered while scrubbing', async () => {
    Object.defineProperty(document.body, 'requestPointerLock', {
      configurable: true,
      value: vi.fn<(...args: Array<any>) => any>().mockResolvedValue(undefined),
    })

    render(() => (
      <NumberField.Root defaultValue={5}>
        <NumberField.ScrubArea data-testid="scrub">
          <span>Drag</span>
          <NumberField.ScrubAreaCursor data-testid="cursor">↔</NumberField.ScrubAreaCursor>
        </NumberField.ScrubArea>
        <NumberField.Input />
      </NumberField.Root>
    ))

    fireEvent.pointerDown(screen.getByTestId('scrub'), {
      button: 0,
      pointerType: 'mouse',
      clientX: 100,
      clientY: 100,
    })
    await Promise.resolve()
    flush()

    const cursor = screen.getByTestId('cursor')
    expect(cursor.getAttribute('role')).toBe('presentation')
    expect(cursor.getAttribute('data-scrubbing')).toBe('')
    fireEvent.pointerUp(window, { button: 0, pointerType: 'mouse' })
  })

  it('throws a descriptive error when rendered outside <NumberField.ScrubArea>', () => {
    expect(() =>
      render(() => (
        <NumberField.Root>
          <NumberField.ScrubAreaCursor />
        </NumberField.Root>
      )),
    ).toThrow(/brace-ui: NumberFieldScrubAreaContext is missing/)
  })

  it('renders cursor in document.body while scrubbing with mouse and removes it on pointerup', async () => {
    Object.defineProperty(document.body, 'requestPointerLock', {
      configurable: true,
      value: vi.fn<(...args: Array<any>) => any>().mockResolvedValue(undefined),
    })

    render(() => (
      <NumberField.Root defaultValue={5}>
        <NumberField.ScrubArea data-testid="scrub">
          <span>Drag</span>
          <NumberField.ScrubAreaCursor data-testid="cursor">↔</NumberField.ScrubAreaCursor>
        </NumberField.ScrubArea>
        <NumberField.Input />
      </NumberField.Root>
    ))

    expect(screen.queryByTestId('cursor')).toBeNull()

    fireEvent.pointerDown(screen.getByTestId('scrub'), {
      button: 0,
      pointerType: 'mouse',
      clientX: 100,
      clientY: 100,
    })
    await Promise.resolve()
    flush()

    const cursor = screen.getByTestId('cursor')
    expect(cursor.parentElement).toBe(document.body)

    fireEvent.pointerUp(window, { button: 0, pointerType: 'mouse' })
    flush()
    expect(screen.queryByTestId('cursor')).toBeNull()
  })

  it('only renders a cursor for the active scrub area', async () => {
    Object.defineProperty(document.body, 'requestPointerLock', {
      configurable: true,
      value: vi.fn<(...args: Array<any>) => any>().mockResolvedValue(undefined),
    })

    render(() => (
      <NumberField.Root defaultValue={5}>
        <NumberField.Input />
        <NumberField.ScrubArea data-testid="scrub-area-1">
          <NumberField.ScrubAreaCursor data-testid="scrub-area-cursor" />
        </NumberField.ScrubArea>
        <NumberField.ScrubArea data-testid="scrub-area-2">
          <NumberField.ScrubAreaCursor data-testid="scrub-area-cursor" />
        </NumberField.ScrubArea>
      </NumberField.Root>
    ))

    fireEvent.pointerDown(screen.getByTestId('scrub-area-1'), {
      button: 0,
      pointerType: 'mouse',
      clientX: 50,
      clientY: 50,
    })
    await Promise.resolve()
    flush()

    expect(screen.queryAllByTestId('scrub-area-cursor')).toHaveLength(1)
    fireEvent.pointerUp(window, { button: 0, pointerType: 'mouse' })
  })

  it('does not render cursor for touch input', () => {
    render(() => (
      <NumberField.Root defaultValue={5}>
        <NumberField.ScrubArea data-testid="scrub">
          <span>Drag</span>
          <NumberField.ScrubAreaCursor data-testid="cursor">↔</NumberField.ScrubAreaCursor>
        </NumberField.ScrubArea>
        <NumberField.Input />
      </NumberField.Root>
    ))

    fireEvent.pointerDown(screen.getByTestId('scrub'), {
      button: 0,
      pointerType: 'touch',
    })
    flush()

    expect(screen.queryByTestId('cursor')).toBeNull()
    fireEvent.pointerUp(window, { button: 0, pointerType: 'touch' })
  })

  it('handles pointer lock denial through requestPointerLock API', async () => {
    const requestLockStub = vi.fn<(...args: Array<any>) => any>(() => {
      throw new Error('User denied pointer lock')
    })
    Object.defineProperty(document.body, 'requestPointerLock', {
      configurable: true,
      value: requestLockStub,
    })

    render(() => (
      <NumberField.Root defaultValue={5}>
        <NumberField.ScrubArea data-testid="scrub">
          <NumberField.ScrubAreaCursor data-testid="cursor" />
        </NumberField.ScrubArea>
        <NumberField.Input />
      </NumberField.Root>
    ))

    fireEvent.pointerDown(screen.getByTestId('scrub'), {
      button: 0,
      pointerType: 'mouse',
    })
    await Promise.resolve()
    flush()

    expect(requestLockStub).toHaveBeenCalled()
    expect(screen.queryByTestId('cursor')).toBeNull()
    fireEvent.pointerUp(window, { button: 0, pointerType: 'mouse' })
  })

  it('does not render after a quick tap when pointer lock resolves later', async () => {
    let resolveLock!: () => void
    const lockPromise = new Promise<void>((resolve) => {
      resolveLock = resolve
    })
    Object.defineProperty(document.body, 'requestPointerLock', {
      configurable: true,
      value: vi.fn<(...args: Array<any>) => any>().mockReturnValue(lockPromise),
    })

    render(() => (
      <NumberField.Root defaultValue={5}>
        <NumberField.Input />
        <NumberField.ScrubArea data-testid="scrub">
          <NumberField.ScrubAreaCursor data-testid="cursor" />
        </NumberField.ScrubArea>
      </NumberField.Root>
    ))

    fireEvent.pointerDown(screen.getByTestId('scrub'), {
      button: 0,
      pointerType: 'mouse',
    })
    fireEvent.pointerUp(window, { button: 0, pointerType: 'mouse' })

    resolveLock()
    await lockPromise
    await Promise.resolve()
    flush()

    expect(screen.queryByTestId('cursor')).toBeNull()
  })

  it('does not render on WebKit engines', async () => {
    Object.defineProperty(navigator, 'userAgent', {
      configurable: true,
      value:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15',
    })
    Object.defineProperty(document.body, 'requestPointerLock', {
      configurable: true,
      value: vi.fn<(...args: Array<any>) => any>().mockResolvedValue(undefined),
    })

    render(() => (
      <NumberField.Root defaultValue={5}>
        <NumberField.Input />
        <NumberField.ScrubArea data-testid="scrub">
          <NumberField.ScrubAreaCursor data-testid="cursor" />
        </NumberField.ScrubArea>
      </NumberField.Root>
    ))

    fireEvent.pointerDown(screen.getByTestId('scrub'), {
      button: 0,
      pointerType: 'mouse',
    })
    await Promise.resolve()
    flush()

    expect(screen.queryByTestId('cursor')).toBeNull()
    fireEvent.pointerUp(window, { button: 0, pointerType: 'mouse' })
  })
})

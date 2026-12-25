import { fireEvent, render, screen } from '@solidjs/testing-library'
import { Show, createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { NumberField } from '../index'

function dispatchPointerMove(movementX = 0, movementY = 0) {
  const moveEvent = new Event('pointermove', { bubbles: true, cancelable: true })
  Object.defineProperty(moveEvent, 'movementX', { value: movementX })
  Object.defineProperty(moveEvent, 'movementY', { value: movementY })
  window.dispatchEvent(moveEvent)
  flush()
}

describe('<NumberField.ScrubArea />', () => {
  const originalRequestPointerLock = document.body.requestPointerLock
  const originalVisualViewport = window.visualViewport

  afterEach(() => {
    vi.useRealTimers()
    Object.defineProperty(document.body, 'requestPointerLock', {
      configurable: true,
      value: originalRequestPointerLock,
    })
    Object.defineProperty(window, 'visualViewport', {
      configurable: true,
      value: originalVisualViewport,
    })
  })

  it('has presentation role', () => {
    render(() => (
      <NumberField.Root>
        <NumberField.ScrubArea />
      </NumberField.Root>
    ))
    expect(screen.queryByRole('presentation')).not.toBeNull()
  })

  describe('touch input', () => {
    it('blocks scrolling for a single-touch scrub', () => {
      render(() => (
        <NumberField.Root defaultValue={0}>
          <NumberField.Input />
          <NumberField.ScrubArea data-testid="scrub-area" />
        </NumberField.Root>
      ))
      const scrubArea = screen.getByTestId('scrub-area')
      const touchEvent = new Event('touchstart', { bubbles: true, cancelable: true })
      Object.defineProperty(touchEvent, 'touches', { value: [{ clientX: 0, clientY: 0 }] })
      const notCanceled = scrubArea.dispatchEvent(touchEvent)
      expect(notCanceled).toBe(false)
    })

    it('leaves multi-touch gestures such as pinch-zoom to the browser', () => {
      render(() => (
        <NumberField.Root defaultValue={0}>
          <NumberField.Input />
          <NumberField.ScrubArea data-testid="scrub-area" />
        </NumberField.Root>
      ))
      const scrubArea = screen.getByTestId('scrub-area')
      const touchEvent = new Event('touchstart', { bubbles: true, cancelable: true })
      Object.defineProperty(touchEvent, 'touches', {
        value: [
          { clientX: 0, clientY: 0 },
          { clientX: 10, clientY: 10 },
        ],
      })
      const notCanceled = scrubArea.dispatchEvent(touchEvent)
      expect(notCanceled).toBe(true)
    })
  })

  describe('pointerdown guards', () => {
    it('ignores non-primary pointer buttons', () => {
      render(() => (
        <NumberField.Root defaultValue={0} data-testid="root">
          <NumberField.Input />
          <NumberField.ScrubArea data-testid="scrub-area" />
        </NumberField.Root>
      ))
      fireEvent.pointerDown(screen.getByTestId('scrub-area'), { button: 1, pointerType: 'mouse' })
      expect(screen.getByTestId('root').hasAttribute('data-scrubbing')).toBe(false)
    })

    it('does not start scrubbing when disabled', () => {
      render(() => (
        <NumberField.Root defaultValue={10} disabled data-testid="root">
          <NumberField.ScrubArea data-testid="scrub-area">
            <span>Disabled</span>
          </NumberField.ScrubArea>
          <NumberField.Input />
        </NumberField.Root>
      ))
      fireEvent.pointerDown(screen.getByTestId('scrub-area'), { button: 0, pointerType: 'mouse' })
      expect(screen.getByTestId('root').hasAttribute('data-scrubbing')).toBe(false)
    })

    it('does not start scrubbing when readOnly', () => {
      render(() => (
        <NumberField.Root defaultValue={0} readOnly data-testid="root">
          <NumberField.Input />
          <NumberField.ScrubArea data-testid="scrub-area" />
        </NumberField.Root>
      ))
      fireEvent.pointerDown(screen.getByTestId('scrub-area'), { button: 0, pointerType: 'mouse' })
      expect(screen.getByTestId('root').hasAttribute('data-scrubbing')).toBe(false)
    })

    it('keeps a selection the consumer sets in onFocus when a mouse press focuses the input', () => {
      render(() => (
        <NumberField.Root defaultValue={100}>
          <NumberField.Input
            onFocus={(event) => {
              event.currentTarget.select()
            }}
          />
          <NumberField.ScrubArea data-testid="scrub-area" />
        </NumberField.Root>
      ))

      const input = screen.getByRole<HTMLInputElement>('textbox')
      fireEvent.pointerDown(screen.getByTestId('scrub-area'), {
        button: 0,
        pointerType: 'mouse',
      })

      expect(document.activeElement).toBe(input)
      expect(input.selectionStart).toBe(0)
      expect(input.selectionEnd).toBe(input.value.length)
      fireEvent.pointerUp(window, { button: 0, pointerType: 'mouse' })
    })
  })

  it('increments and decrements the value when scrubbing with the pointer', () => {
    render(() => (
      <NumberField.Root defaultValue={0}>
        <NumberField.Input />
        <NumberField.ScrubArea data-testid="scrub-area">
          <NumberField.ScrubAreaCursor />
        </NumberField.ScrubArea>
      </NumberField.Root>
    ))

    const scrubArea = screen.getByTestId('scrub-area')
    const input = screen.getByRole<HTMLInputElement>('textbox')

    fireEvent.pointerDown(scrubArea, { button: 0, pointerType: 'mouse', clientX: 50, clientY: 50 })
    dispatchPointerMove(-10, 0)
    expect(input.value).toBe('-10')

    dispatchPointerMove(5, 0)
    expect(input.value).toBe('-5')

    dispatchPointerMove(-2, 0)
    expect(input.value).toBe('-7')

    fireEvent.pointerUp(window, { button: 0, pointerType: 'mouse' })
  })

  it('tracks visual viewport scale and removes scrub listeners after pointerup', async () => {
    let scale = 2
    Object.defineProperty(window, 'visualViewport', {
      configurable: true,
      value: {
        offsetLeft: 0,
        offsetTop: 0,
        width: 800,
        height: 600,
        get scale() {
          return scale
        },
      },
    })
    Object.defineProperty(document.body, 'requestPointerLock', {
      configurable: true,
      value: vi.fn<(...args: Array<any>) => any>().mockResolvedValue(undefined),
    })

    const addEventListener = vi.spyOn(window, 'addEventListener')
    const removeEventListener = vi.spyOn(window, 'removeEventListener')

    try {
      render(() => (
        <NumberField.Root defaultValue={0} data-testid="root">
          <NumberField.Input />
          <NumberField.ScrubArea data-testid="scrub-area">
            <NumberField.ScrubAreaCursor data-testid="cursor" />
          </NumberField.ScrubArea>
        </NumberField.Root>
      ))

      const scrubArea = screen.getByTestId('scrub-area')
      const root = screen.getByTestId('root')

      fireEvent.pointerDown(scrubArea, {
        button: 0,
        pointerType: 'mouse',
        clientX: 50,
        clientY: 50,
      })
      await Promise.resolve()
      flush()

      const cursor = screen.getByTestId('cursor')
      expect(cursor.style.transform).toContain('scale(0.5)')

      scale = 4
      dispatchPointerMove(4, 0)
      expect(cursor.style.transform).toContain('scale(0.25)')

      const pointerUpListener = addEventListener.mock.calls.find(([type]) => type === 'pointerup')
      const pointerMoveListener = addEventListener.mock.calls.find(
        ([type]) => type === 'pointermove',
      )
      expect(pointerUpListener).toBeDefined()
      expect(pointerMoveListener).toBeDefined()

      fireEvent.pointerUp(window, { button: 0, pointerType: 'mouse' })
      flush()

      expect(root.hasAttribute('data-scrubbing')).toBe(false)
      expect(screen.queryByTestId('cursor')).toBeNull()
      expect(removeEventListener).toHaveBeenCalledWith('pointerup', pointerUpListener?.[1], true)
      expect(removeEventListener).toHaveBeenCalledWith(
        'pointermove',
        pointerMoveListener?.[1],
        true,
      )
    } finally {
      addEventListener.mockRestore()
      removeEventListener.mockRestore()
    }
  })

  it('clears the root scrubbing state when the scrub area unmounts mid-scrub', () => {
    const [mounted, setMounted] = createSignal(true)
    render(() => (
      <NumberField.Root defaultValue={0} data-testid="root">
        <NumberField.Input />
        <Show when={mounted()}>
          <NumberField.ScrubArea data-testid="scrub-area">
            <NumberField.ScrubAreaCursor />
          </NumberField.ScrubArea>
        </Show>
      </NumberField.Root>
    ))

    const scrubArea = screen.getByTestId('scrub-area')
    const root = screen.getByTestId('root')

    fireEvent.pointerDown(scrubArea, { button: 0, pointerType: 'mouse', clientX: 50, clientY: 50 })
    dispatchPointerMove(-10, 0)
    expect(root.getAttribute('data-scrubbing')).toBe('')

    setMounted(false)
    flush()
    expect(root.hasAttribute('data-scrubbing')).toBe(false)
  })

  it('syncs the visible input value when scrubbing after pasting', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <NumberField.Root defaultValue={10} onValueChange={onValueChange}>
        <NumberField.Input />
        <NumberField.ScrubArea data-testid="scrub-area" />
      </NumberField.Root>
    ))

    const scrubArea = screen.getByTestId('scrub-area')
    const input = screen.getByRole<HTMLInputElement>('textbox')

    input.focus()
    input.select()
    const pasteEvent = new Event('paste', { bubbles: true, cancelable: true })
    Object.defineProperty(pasteEvent, 'clipboardData', {
      value: { getData: () => '20' },
    })
    input.dispatchEvent(pasteEvent)
    flush()

    expect(input.value).toBe('20')
    expect(onValueChange.mock.lastCall?.[0]).toBe(20)

    fireEvent.pointerDown(scrubArea, { button: 0, pointerType: 'mouse', clientX: 50, clientY: 50 })
    dispatchPointerMove(2, 0)
    expect(onValueChange.mock.lastCall?.[0]).toBe(22)
    expect(input.value).toBe('22')

    fireEvent.pointerUp(window, { button: 0, pointerType: 'mouse' })
  })

  it('calls onValueChange while scrubbing and onValueCommitted on pointerup', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => any>()
    const onValueCommitted = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <NumberField.Root
        defaultValue={10}
        onValueChange={onValueChange}
        onValueCommitted={onValueCommitted}
      >
        <NumberField.ScrubArea data-testid="scrub">
          <span>Amount</span>
        </NumberField.ScrubArea>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const scrub = screen.getByTestId('scrub')
    const input = screen.getByRole<HTMLInputElement>('textbox')

    fireEvent.pointerDown(scrub, { button: 0, pointerType: 'mouse', clientX: 50, clientY: 50 })
    expect(scrub.getAttribute('data-scrubbing')).toBe('')

    dispatchPointerMove(4, 0)
    expect(input.value).toBe('14')
    expect(onValueChange).toHaveBeenCalledWith(
      14,
      expect.objectContaining({ reason: 'scrub', direction: 1 }),
    )

    fireEvent.pointerUp(window, { button: 0, pointerType: 'mouse' })
    expect(scrub.hasAttribute('data-scrubbing')).toBe(false)
    expect(onValueCommitted).toHaveBeenCalledTimes(1)
    expect(onValueCommitted).toHaveBeenCalledWith(14, expect.objectContaining({ reason: 'scrub' }))
  })

  it('ignores pointer movement once the scrub has ended', () => {
    render(() => (
      <NumberField.Root defaultValue={0}>
        <NumberField.Input />
        <NumberField.ScrubArea data-testid="scrub-area" />
      </NumberField.Root>
    ))

    const scrubArea = screen.getByTestId('scrub-area')
    const input = screen.getByRole<HTMLInputElement>('textbox')

    fireEvent.pointerDown(scrubArea, { button: 0, pointerType: 'mouse', clientX: 50, clientY: 50 })
    dispatchPointerMove(10, 0)
    expect(input.value).toBe('10')

    fireEvent.pointerUp(window, { button: 0, pointerType: 'mouse' })
    dispatchPointerMove(10, 0)
    expect(input.value).toBe('10')
  })

  it('respects step multiplier during scrubbing', () => {
    render(() => (
      <NumberField.Root defaultValue={0} step={5}>
        <NumberField.Input />
        <NumberField.ScrubArea data-testid="scrub-area" />
      </NumberField.Root>
    ))

    const scrubArea = screen.getByTestId('scrub-area')
    const input = screen.getByRole<HTMLInputElement>('textbox')

    fireEvent.pointerDown(scrubArea, { button: 0, pointerType: 'mouse', clientX: 50, clientY: 50 })
    dispatchPointerMove(2, 0)
    expect(input.value).toBe('10')

    fireEvent.pointerUp(window, { button: 0, pointerType: 'mouse' })
  })

  describe('prop: pixelSensitivity', () => {
    it('does not change the value for a zero-distance move when sensitivity is 0', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <NumberField.Root defaultValue={3.5} step={1} snapOnStep onValueChange={onValueChange}>
          <NumberField.Input />
          <NumberField.ScrubArea data-testid="scrub-area" pixelSensitivity={0} />
        </NumberField.Root>
      ))

      fireEvent.pointerDown(screen.getByTestId('scrub-area'), {
        button: 0,
        pointerType: 'mouse',
        clientX: 50,
        clientY: 50,
      })
      dispatchPointerMove(0, 0)

      expect(screen.getByRole<HTMLInputElement>('textbox').value).toBe(
        new Intl.NumberFormat().format(3.5),
      )
      expect(onValueChange).not.toHaveBeenCalled()
      fireEvent.pointerUp(window, { button: 0, pointerType: 'mouse' })
    })

    it('only increments once cumulative pointer movement meets or exceeds pixelSensitivity', () => {
      render(() => (
        <NumberField.Root defaultValue={0}>
          <NumberField.Input />
          <NumberField.ScrubArea data-testid="scrub-area" pixelSensitivity={5} />
        </NumberField.Root>
      ))

      const scrubArea = screen.getByTestId('scrub-area')
      const input = screen.getByRole<HTMLInputElement>('textbox')

      fireEvent.pointerDown(scrubArea, {
        button: 0,
        pointerType: 'mouse',
        clientX: 50,
        clientY: 50,
      })
      dispatchPointerMove(-2, 0)
      expect(input.value).toBe('0')

      dispatchPointerMove(2, 0)
      expect(input.value).toBe('0')

      dispatchPointerMove(1, 0)
      dispatchPointerMove(1, 0)
      dispatchPointerMove(1, 0)
      dispatchPointerMove(1, 0)
      expect(input.value).toBe('0')

      dispatchPointerMove(1, 0)
      expect(input.value).toBe('1')

      dispatchPointerMove(5, 0)
      expect(input.value).toBe('6')

      dispatchPointerMove(-4, 0)
      expect(input.value).toBe('6')

      dispatchPointerMove(-1, 0)
      expect(input.value).toBe('5')

      dispatchPointerMove(5, 0)
      expect(input.value).toBe('10')

      fireEvent.pointerUp(window, { button: 0, pointerType: 'mouse' })
    })
  })

  describe('prop: teleportDistance', () => {
    it('wraps the virtual cursor around the allowed bounds', async () => {
      Object.defineProperty(document.body, 'requestPointerLock', {
        configurable: true,
        value: vi.fn<(...args: Array<any>) => any>().mockResolvedValue(undefined),
      })

      render(() => (
        <NumberField.Root defaultValue={0}>
          <NumberField.Input />
          <NumberField.ScrubArea
            data-testid="scrub-area"
            teleportDistance={100}
            style={{
              position: 'fixed',
              left: '100px',
              top: '100px',
              width: '20px',
              height: '20px',
            }}
          >
            <NumberField.ScrubAreaCursor data-testid="cursor" />
          </NumberField.ScrubArea>
        </NumberField.Root>
      ))

      const scrubArea = screen.getByTestId('scrub-area')
      vi.spyOn(scrubArea, 'getBoundingClientRect').mockReturnValue({
        left: 100,
        top: 100,
        right: 120,
        bottom: 120,
        width: 20,
        height: 20,
        x: 100,
        y: 100,
        toJSON: () => ({}),
      })

      fireEvent.pointerDown(scrubArea, {
        button: 0,
        pointerType: 'mouse',
        clientX: 110,
        clientY: 110,
      })
      await Promise.resolve()
      flush()

      const cursor = screen.getByTestId('cursor')
      dispatchPointerMove(5000, 0)
      expect(cursor.style.transform).toContain('translate3d(50px,')

      dispatchPointerMove(-5000, 0)
      expect(cursor.style.transform).toContain('translate3d(170px,')

      fireEvent.pointerUp(window, { button: 0, pointerType: 'mouse' })
    })
  })

  describe('prop: direction', () => {
    it('scrubs on vertical movement when direction is vertical', () => {
      render(() => (
        <NumberField.Root defaultValue={0}>
          <NumberField.Input />
          <NumberField.ScrubArea data-testid="scrub-area" direction="vertical" />
        </NumberField.Root>
      ))

      const scrubArea = screen.getByTestId('scrub-area')
      const input = screen.getByRole<HTMLInputElement>('textbox')

      fireEvent.pointerDown(scrubArea, {
        button: 0,
        pointerType: 'mouse',
        clientX: 50,
        clientY: 50,
      })
      dispatchPointerMove(10, 0)
      expect(input.value).toBe('0')

      dispatchPointerMove(0, -10)
      expect(input.value).toBe('10')

      dispatchPointerMove(0, 4)
      expect(input.value).toBe('6')

      fireEvent.pointerUp(window, { button: 0, pointerType: 'mouse' })
    })

    it('only scrubs if the pointer moved in the horizontal direction when direction is horizontal', () => {
      render(() => (
        <NumberField.Root defaultValue={0}>
          <NumberField.Input />
          <NumberField.ScrubArea data-testid="scrub-area" direction="horizontal" />
        </NumberField.Root>
      ))

      const scrubArea = screen.getByTestId('scrub-area')
      const input = screen.getByRole<HTMLInputElement>('textbox')

      fireEvent.pointerDown(scrubArea, {
        button: 0,
        pointerType: 'mouse',
        clientX: 50,
        clientY: 50,
      })
      dispatchPointerMove(10, 0)
      expect(input.value).toBe('10')

      dispatchPointerMove(0, 10)
      expect(input.value).toBe('10')

      fireEvent.pointerUp(window, { button: 0, pointerType: 'mouse' })
    })
  })

  it('fires onClick once when clicked without scrubbing', () => {
    vi.useFakeTimers()
    const handleClick = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <NumberField.Root defaultValue={0}>
        <NumberField.ScrubArea data-testid="scrub-area" onClick={handleClick}>
          <span>Click me</span>
        </NumberField.ScrubArea>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const scrubArea = screen.getByTestId('scrub-area')
    fireEvent.pointerDown(scrubArea, { button: 0, pointerType: 'mouse', clientX: 10, clientY: 10 })
    fireEvent.pointerUp(window, { button: 0, pointerType: 'mouse' })
    fireEvent.click(scrubArea)
    vi.advanceTimersByTime(50)

    expect(handleClick).toHaveBeenCalledTimes(1)
  })

  it('fires synthesized click on child elements when pointerup happens without native click', () => {
    vi.useFakeTimers()
    const handleScrubAreaClick = vi.fn<(...args: Array<any>) => any>()
    const handleLabelClick = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <NumberField.Root defaultValue={0}>
        <NumberField.ScrubArea onClick={handleScrubAreaClick}>
          <span onClick={handleLabelClick}>Amount</span>
        </NumberField.ScrubArea>
        <NumberField.Input />
      </NumberField.Root>
    ))

    const label = screen.getByText('Amount')
    fireEvent.pointerDown(label, { button: 0, pointerType: 'mouse', clientX: 10, clientY: 10 })
    fireEvent.pointerUp(window, { button: 0, pointerType: 'mouse' })
    vi.advanceTimersByTime(50)

    expect(handleLabelClick).toHaveBeenCalledTimes(1)
    expect(handleScrubAreaClick).toHaveBeenCalledTimes(1)
  })

  it('calls exitPointerLock if async requestPointerLock resolves after pointerup', async () => {
    let resolveLock!: () => void
    const exitPointerLock = vi.fn<() => void>()
    const origExit = document.exitPointerLock
    const origRequest = document.body.requestPointerLock
    Object.defineProperty(document, 'exitPointerLock', {
      configurable: true,
      value: exitPointerLock,
    })

    try {
      render(() => (
        <NumberField.Root defaultValue={0}>
          <NumberField.ScrubArea data-testid="scrub" />
          <NumberField.Input />
        </NumberField.Root>
      ))

      const scrub = screen.getByTestId('scrub')
      Object.defineProperty(document.body, 'requestPointerLock', {
        configurable: true,
        value: () =>
          new Promise<void>((resolve) => {
            resolveLock = resolve
          }),
      })

      fireEvent.pointerDown(scrub, { button: 0, pointerType: 'mouse', clientX: 10, clientY: 10 })
      fireEvent.pointerUp(window, { button: 0, pointerType: 'mouse' })
      exitPointerLock.mockClear()

      resolveLock()
      await Promise.resolve()
      await Promise.resolve()

      expect(exitPointerLock).toHaveBeenCalledTimes(1)
    } finally {
      Object.defineProperty(document, 'exitPointerLock', {
        configurable: true,
        value: origExit,
      })
      Object.defineProperty(document.body, 'requestPointerLock', {
        configurable: true,
        value: origRequest,
      })
    }
  })
})

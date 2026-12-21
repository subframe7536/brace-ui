import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush, Show } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Combobox } from '../index'

describe('<Combobox.Popup />', () => {
  it('exposes open state via data attributes mapping', () => {
    render(() => (
      <Combobox.Root items={['Apple']} open>
        <Combobox.Input />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup data-testid="popup">
              <Combobox.List>
                <Combobox.Item value="Apple">Apple</Combobox.Item>
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    const popup = screen.getByTestId('popup')
    expect(popup.hasAttribute('data-open')).toBe(true)
    expect(popup.getAttribute('data-side')).toBe('bottom')
    expect(popup.getAttribute('data-align')).toBe('center')
    expect(popup.hasAttribute('data-empty')).toBe(false)
  })

  it('sets data-empty when filtered items list is empty', () => {
    render(() => (
      <Combobox.Root items={[]} open>
        <Combobox.Input />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup data-testid="popup">
              <Combobox.Empty>Empty</Combobox.Empty>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    expect(screen.getByTestId('popup').hasAttribute('data-empty')).toBe(true)
  })

  it('does not set role="dialog" when input renders outside the popup', () => {
    render(() => (
      <Combobox.Root items={['Apple']} open>
        <Combobox.Input />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup data-testid="popup">
              <Combobox.List>
                <Combobox.Item value="Apple">Apple</Combobox.Item>
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    expect(screen.getByTestId('popup').getAttribute('role')).toBeNull()
  })

  it('sets role="dialog" and focuses popup input when input renders inside the popup', () => {
    render(() => (
      <Combobox.Root items={['Apple']} open>
        <Combobox.Trigger>Open</Combobox.Trigger>
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup data-testid="popup">
              <Combobox.Input data-testid="popup-input" />
              <Combobox.List>
                <Combobox.Item value="Apple">Apple</Combobox.Item>
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    expect(screen.getByTestId('popup').getAttribute('role')).toBe('dialog')
    expect(document.activeElement).toBe(screen.getByTestId('popup-input'))
  })

  it('honors initialFocus={false} when input is inside the popup', () => {
    render(() => (
      <Combobox.Root items={['Apple']} defaultOpen>
        <Combobox.Trigger data-testid="trigger">Open</Combobox.Trigger>
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup initialFocus={false} data-testid="popup">
              <Combobox.Input data-testid="popup-input" />
              <Combobox.List>
                <Combobox.Item value="Apple">Apple</Combobox.Item>
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    expect(document.activeElement).not.toBe(screen.getByTestId('popup-input'))
  })

  it('supports initialFocus as an element getter', () => {
    let customTarget: HTMLElement | null = null
    render(() => (
      <Combobox.Root items={['Apple']} defaultOpen>
        <Combobox.Trigger>Open</Combobox.Trigger>
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup initialFocus={() => customTarget} data-testid="popup">
              <button
                type="button"
                data-testid="custom-focus"
                ref={(el) => {
                  customTarget = el
                }}
              >
                Focus me
              </button>
              <Combobox.List>
                <Combobox.Item value="Apple">Apple</Combobox.Item>
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    expect(document.activeElement).toBe(screen.getByTestId('custom-focus'))
  })

  it('supports initialFocus as a function returning an element', () => {
    render(() => (
      <div>
        <button type="button" data-testid="external-focus">
          External
        </button>
        <Combobox.Root items={['Apple']} defaultOpen>
          <Combobox.Trigger>Open</Combobox.Trigger>
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup
                initialFocus={() =>
                  document.querySelector('[data-testid="external-focus"]') as HTMLElement
                }
                data-testid="popup"
              >
                <Combobox.List>
                  <Combobox.Item value="Apple">Apple</Combobox.Item>
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      </div>
    ))
    flush()

    expect(document.activeElement).toBe(screen.getByTestId('external-focus'))
  })

  it('calls finalFocus function when popup closes', () => {
    const finalFocus = vi.fn<() => HTMLElement | null>(() => null)
    render(() => (
      <Combobox.Root items={['Apple', 'Banana']} defaultOpen>
        <Combobox.Input />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup finalFocus={finalFocus} data-testid="popup">
              <Combobox.List>
                {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    fireEvent.click(screen.getByRole('option', { name: 'Apple' }))
    flush()

    expect(finalFocus).toHaveBeenCalledTimes(1)
  })

  it('returns focus to an explicitly provided element via finalFocus getter when popup closes', () => {
    let returnTarget: HTMLElement | null = null
    render(() => (
      <div>
        <button
          type="button"
          data-testid="return-target"
          ref={(el) => {
            returnTarget = el
          }}
        >
          Return target
        </button>
        <Combobox.Root items={['Apple', 'Banana']} defaultOpen>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup finalFocus={() => returnTarget} data-testid="popup">
                <Combobox.List>
                  {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      </div>
    ))
    flush()

    fireEvent.click(screen.getByRole('option', { name: 'Apple' }))
    flush()

    expect(document.activeElement).toBe(screen.getByTestId('return-target'))
  })

  it('honors finalFocus={false} and skips returning focus on close', () => {
    render(() => (
      <Combobox.Root items={['Apple', 'Banana']} defaultOpen>
        <Combobox.Input />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup finalFocus={false} data-testid="popup">
              <Combobox.List>
                {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    fireEvent.keyDown(document, { key: 'Escape' })
    flush()

    expect(screen.queryByTestId('popup')).toBeNull()
  })

  it('closes on Escape key with reason escape-key', () => {
    const onOpenChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <Combobox.Root items={['Apple']} defaultOpen onOpenChange={onOpenChange}>
        <Combobox.Input />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup data-testid="popup">
              <Combobox.List>
                <Combobox.Item value="Apple">Apple</Combobox.Item>
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    fireEvent.keyDown(document, { key: 'Escape' })
    flush()

    expect(screen.queryByTestId('popup')).toBeNull()
    expect(onOpenChange).toHaveBeenCalledWith(
      false,
      expect.objectContaining({ reason: 'escape-key' }),
    )
  })

  it('closes on outside pointer press with reason outside-press', () => {
    const onOpenChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <div>
        <button type="button" data-testid="outside">
          Outside
        </button>
        <Combobox.Root items={['Apple']} defaultOpen onOpenChange={onOpenChange}>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup data-testid="popup">
                <Combobox.List>
                  <Combobox.Item value="Apple">Apple</Combobox.Item>
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      </div>
    ))
    flush()

    const outside = screen.getByTestId('outside')
    fireEvent.pointerDown(outside)
    fireEvent.pointerUp(outside)
    flush()

    expect(screen.queryByTestId('popup')).toBeNull()
    expect(onOpenChange).toHaveBeenCalledWith(
      false,
      expect.objectContaining({ reason: 'outside-press' }),
    )
  })

  it('does not close on Escape or outside press when inline is true', () => {
    const onOpenChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <div>
        <button type="button" data-testid="outside">
          Outside
        </button>
        <Combobox.Root items={['Apple']} inline open onOpenChange={onOpenChange}>
          <Combobox.Input />
          <Combobox.Popup data-testid="popup">
            <Combobox.List>
              <Combobox.Item value="Apple">Apple</Combobox.Item>
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Root>
      </div>
    ))
    flush()

    fireEvent.keyDown(document, { key: 'Escape' })
    fireEvent.pointerDown(screen.getByTestId('outside'))
    fireEvent.pointerUp(screen.getByTestId('outside'))
    flush()

    expect(screen.getByTestId('popup')).toBeTruthy()
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('registers custom popup id onto context and element', () => {
    render(() => (
      <Combobox.Root items={['Apple']} open>
        <Combobox.Input />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup id="my-popup" data-testid="popup">
              <Combobox.List>
                <Combobox.Item value="Apple">Apple</Combobox.Item>
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    expect(screen.getByTestId('popup').id).toBe('my-popup')
  })

  it('sets data-instant="dismiss" when Escape closes a keepMounted popup', () => {
    render(() => (
      <Combobox.Root items={['Apple']} defaultOpen>
        <Combobox.Input />
        <Combobox.Portal keepMounted>
          <Combobox.Positioner>
            <Combobox.Popup data-testid="popup">
              <Combobox.List>
                <Combobox.Item value="Apple">Apple</Combobox.Item>
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    fireEvent.keyDown(document, { key: 'Escape' })
    flush()

    const popup = screen.getByTestId('popup')
    expect(popup.hasAttribute('data-closed')).toBe(true)
    expect(popup.getAttribute('data-instant')).toBe('dismiss')
  })

  it('clears data-instant when controlled open reopens the popup after dismissal', () => {
    const [open, setOpen] = createSignal(true)
    render(() => (
      <Combobox.Root items={['Apple']} open={open()} onOpenChange={setOpen}>
        <Combobox.Input />
        <Combobox.Portal keepMounted>
          <Combobox.Positioner>
            <Combobox.Popup data-testid="popup">
              <Combobox.List>
                <Combobox.Item value="Apple">Apple</Combobox.Item>
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    fireEvent.keyDown(document, { key: 'Escape' })
    flush()
    expect(open()).toBe(false)
    expect(screen.getByTestId('popup').getAttribute('data-instant')).toBe('dismiss')

    setOpen(true)
    flush()
    const popup = screen.getByTestId('popup')
    expect(popup.hasAttribute('data-open')).toBe(true)
    expect(popup.hasAttribute('data-instant')).toBe(false)
  })

  it('preserves data-instant="click" on keyboard open and does not mutate data-instant when controlled open rejects a transition', () => {
    const [open, setOpen] = createSignal(false)
    let allowOpenChange = true
    render(() => (
      <Combobox.Root
        items={['Apple', 'Banana']}
        open={open()}
        onOpenChange={(nextOpen) => {
          if (allowOpenChange) {
            setOpen(nextOpen)
          }
        }}
      >
        <Combobox.Input data-testid="input" />
        <Combobox.Portal keepMounted>
          <Combobox.Positioner>
            <Combobox.Popup data-testid="popup">
              <Combobox.List>
                {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    const input = screen.getByTestId('input')
    const popup = screen.getByTestId('popup')

    // Accepted keyboard open sets data-instant="click"
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    flush()
    expect(open()).toBe(true)
    expect(popup.getAttribute('data-instant')).toBe('click')

    // Rejected Escape close (controlled open stays true) preserves existing data-instant
    allowOpenChange = false
    fireEvent.keyDown(document, { key: 'Escape' })
    flush()
    expect(open()).toBe(true)
    expect(popup.getAttribute('data-instant')).toBe('click')

    // Accepted Escape close transitions to data-instant="dismiss"
    allowOpenChange = true
    fireEvent.keyDown(document, { key: 'Escape' })
    flush()
    expect(open()).toBe(false)
    expect(popup.getAttribute('data-instant')).toBe('dismiss')

    // Rejected keyboard reopen (controlled open stays false) preserves data-instant="dismiss"
    allowOpenChange = false
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    flush()
    expect(open()).toBe(false)
    expect(popup.getAttribute('data-instant')).toBe('dismiss')
  })

  it('does not leak stale data-instant into a separate-task external open/close after an ignored controlled request', async () => {
    const [open, setOpen] = createSignal(false)
    const onOpenChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <Combobox.Root items={['Apple', 'Banana']} open={open()} onOpenChange={onOpenChange}>
        <Combobox.Input data-testid="input" />
        <Combobox.Portal keepMounted>
          <Combobox.Positioner>
            <Combobox.Popup data-testid="popup">
              <Combobox.List>
                {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    const input = screen.getByTestId('input')
    const popup = screen.getByTestId('popup')

    // Ignored ArrowDown request (parent neither accepts nor cancels).
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    flush()
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(open()).toBe(false)

    // Independent external open in a separate task must not inherit data-instant="click".
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 0)
    })
    setOpen(true)
    flush()
    expect(popup.hasAttribute('data-open')).toBe(true)
    expect(popup.hasAttribute('data-instant')).toBe(false)

    // Ignored Escape request (parent neither accepts nor cancels).
    fireEvent.keyDown(document, { key: 'Escape' })
    flush()
    expect(onOpenChange).toHaveBeenCalledTimes(2)
    expect(open()).toBe(true)

    // Independent external close in a separate task must not inherit data-instant="dismiss".
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 0)
    })
    setOpen(false)
    flush()
    expect(popup.hasAttribute('data-closed')).toBe(true)
    expect(popup.hasAttribute('data-instant')).toBe(false)
  })

  it('preserves data-instant metadata when controlled onOpenChange synchronously accepts and calls flush()', () => {
    const [open, setOpen] = createSignal(false)
    render(() => (
      <Combobox.Root
        items={['Apple', 'Banana']}
        open={open()}
        onOpenChange={(nextOpen) => {
          setOpen(nextOpen)
          flush()
        }}
      >
        <Combobox.Input data-testid="input" />
        <Combobox.Portal keepMounted>
          <Combobox.Positioner>
            <Combobox.Popup data-testid="popup">
              <Combobox.List>
                {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    const input = screen.getByTestId('input')
    const popup = screen.getByTestId('popup')

    // Synchronous accept + flush() inside onOpenChange must preserve data-instant="click".
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    expect(open()).toBe(true)
    expect(popup.hasAttribute('data-open')).toBe(true)
    expect(popup.getAttribute('data-instant')).toBe('click')

    // Synchronous accept + flush() inside onOpenChange must preserve data-instant="dismiss".
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(open()).toBe(false)
    expect(popup.hasAttribute('data-closed')).toBe(true)
    expect(popup.getAttribute('data-instant')).toBe('dismiss')

    // External reopen clears prior dismiss marker.
    setOpen(true)
    flush()
    expect(popup.hasAttribute('data-open')).toBe(true)
    expect(popup.hasAttribute('data-instant')).toBe(false)
  })

  it('leaves no stale data-instant after canceled or no-op controlled open transitions', async () => {
    const [open, setOpen] = createSignal(false)
    let cancelNext = true
    render(() => (
      <Combobox.Root
        items={['Apple', 'Banana']}
        open={open()}
        onOpenChange={(nextOpen, details) => {
          if (cancelNext) {
            details.cancel()
            return
          }
          setOpen(nextOpen)
        }}
      >
        <Combobox.Input data-testid="input" />
        <Combobox.Portal keepMounted>
          <Combobox.Positioner>
            <Combobox.Popup data-testid="popup">
              <Combobox.List>
                {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    const input = screen.getByTestId('input')
    const popup = screen.getByTestId('popup')

    // Canceled ArrowDown leaves no stale click marker for later external open.
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    flush()
    expect(open()).toBe(false)
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 0)
    })
    setOpen(true)
    flush()
    expect(popup.hasAttribute('data-open')).toBe(true)
    expect(popup.hasAttribute('data-instant')).toBe(false)

    // Canceled Escape leaves no stale dismiss marker for later external close.
    fireEvent.keyDown(document, { key: 'Escape' })
    flush()
    expect(open()).toBe(true)
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 0)
    })
    setOpen(false)
    flush()
    expect(popup.hasAttribute('data-closed')).toBe(true)
    expect(popup.hasAttribute('data-instant')).toBe(false)

    // No-op Escape while already closed leaves no stale marker for subsequent external open.
    cancelNext = false
    fireEvent.keyDown(document, { key: 'Escape' })
    flush()
    setOpen(true)
    flush()
    expect(popup.hasAttribute('data-open')).toBe(true)
    expect(popup.hasAttribute('data-instant')).toBe(false)
  })

  it('does not set data-instant="click" when onOpenChange cancels ArrowDown before parent setOpen(true) and flush()', () => {
    const [open, setOpen] = createSignal(false)
    render(() => (
      <Combobox.Root
        items={['Apple', 'Banana']}
        open={open()}
        onOpenChange={(nextOpen, details) => {
          details.cancel()
          setOpen(nextOpen)
          flush()
        }}
      >
        <Combobox.Input data-testid="input" />
        <Combobox.Portal keepMounted>
          <Combobox.Positioner>
            <Combobox.Popup data-testid="popup">
              <Combobox.List>
                {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    const input = screen.getByTestId('input')
    const popup = screen.getByTestId('popup')

    fireEvent.keyDown(input, { key: 'ArrowDown' })
    flush()
    expect(open()).toBe(true)
    expect(popup.hasAttribute('data-open')).toBe(true)
    expect(popup.hasAttribute('data-instant')).toBe(false)
  })

  it('does not set data-instant="dismiss" when onOpenChange cancels Escape before parent setOpen(false) and flush()', () => {
    const [open, setOpen] = createSignal(true)
    render(() => (
      <Combobox.Root
        items={['Apple', 'Banana']}
        open={open()}
        onOpenChange={(nextOpen, details) => {
          details.cancel()
          setOpen(nextOpen)
          flush()
        }}
      >
        <Combobox.Input data-testid="input" />
        <Combobox.Portal keepMounted>
          <Combobox.Positioner>
            <Combobox.Popup data-testid="popup">
              <Combobox.List>
                {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    const popup = screen.getByTestId('popup')
    expect(popup.hasAttribute('data-open')).toBe(true)

    fireEvent.keyDown(document, { key: 'Escape' })
    flush()
    expect(open()).toBe(false)
    expect(popup.hasAttribute('data-closed')).toBe(true)
    expect(popup.hasAttribute('data-instant')).toBe(false)
  })

  it.each([
    [0, 'click'],
    [1, null],
  ] as const)('maps item click detail %s to instant %s', (detail, expected) => {
    render(() => (
      <Combobox.Root items={['Apple', 'Banana']} defaultOpen>
        <Combobox.Input />
        <Combobox.Portal keepMounted>
          <Combobox.Positioner>
            <Combobox.Popup data-testid="popup" class={(state) => state.instant ?? 'normal'}>
              <Combobox.List>
                {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    fireEvent.click(screen.getByRole('option', { name: 'Apple' }), { detail })
    flush()

    expect(screen.getByTestId('popup').getAttribute('data-instant')).toBe(expected)
    expect(screen.getByTestId('popup').className).toBe(expected ?? 'normal')
  })

  it('supports custom render prop, class function, and style function', () => {
    render(() => (
      <Combobox.Root items={['Apple']} open>
        <Combobox.Input />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup
              data-testid="popup"
              class={(state) => (state.open ? 'popup-open' : 'popup-closed')}
              style={(state) => ({ 'z-index': state.open ? '10' : '0' })}
              render={(props, state) => <section {...props} data-side-state={state.side} />}
            >
              <Combobox.List>
                <Combobox.Item value="Apple">Apple</Combobox.Item>
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    const popup = screen.getByTestId('popup')
    expect(popup.tagName).toBe('SECTION')
    expect(popup.className).toBe('popup-open')
    expect(popup.style.zIndex).toBe('10')
    expect(popup.getAttribute('data-side-state')).toBe('bottom')
  })
})

describe('interaction-aware nested input focus (D5)', () => {
  it('resolves initialFocus and finalFocus once with real interactionType, focuses popup on touch and input on mouse, and restores trigger on Escape', () => {
    const initialCalls: Array<string> = []
    const finalCalls: Array<string> = []
    render(() => (
      <Combobox.Root items={['Alpha', 'Beta']}>
        <Combobox.Trigger>Open Combobox</Combobox.Trigger>
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup
              data-testid="cb-popup"
              initialFocus={(type) => {
                initialCalls.push(type)
                return true
              }}
              finalFocus={(type) => {
                finalCalls.push(type)
                return true
              }}
            >
              <Combobox.Input aria-label="Nested search" />
              <Combobox.List>
                {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Open Combobox' })
    fireEvent.pointerDown(trigger, { pointerType: 'touch' })
    fireEvent.click(trigger)
    expect(initialCalls).toEqual(['touch'])
    expect(finalCalls).toEqual([])
    expect(document.activeElement).toBe(screen.getByTestId('cb-popup'))

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(finalCalls).toEqual(['keyboard'])
    expect(document.activeElement).toBe(trigger)

    fireEvent.pointerDown(trigger, { pointerType: 'mouse' })
    fireEvent.click(trigger)
    expect(initialCalls).toEqual(['touch', 'mouse'])
    expect(document.activeElement).toBe(screen.getByLabelText('Nested search'))
  })
})

describe('overlay review follow-up D5: canceled outside press then Escape restores trigger', () => {
  it('restores focus to trigger on Escape after an earlier outside press was canceled', () => {
    render(() => (
      <div>
        <button type="button" data-testid="outside-cb-btn">
          Outside
        </button>
        <Combobox.Root
          items={['Alpha', 'Beta']}
          onOpenChange={(nextOpen, details) => {
            if (!nextOpen && details.reason === 'outside-press') {
              details.cancel()
            }
          }}
        >
          <Combobox.Trigger>Open CB</Combobox.Trigger>
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup data-testid="cb-popup-d5">
                <Combobox.Input aria-label="Search D5" />
                <Combobox.List>
                  {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      </div>
    ))

    const trigger = screen.getByRole('button', { name: 'Open CB' })
    const outside = screen.getByTestId('outside-cb-btn')
    fireEvent.pointerDown(trigger, { pointerType: 'mouse' })
    fireEvent.click(trigger)
    expect(document.activeElement).toBe(screen.getByLabelText('Search D5'))

    // Canceled outside press must not poison subsequent Escape focus restoration
    fireEvent.pointerDown(outside, { button: 0, pointerType: 'mouse' })
    expect(screen.queryByTestId('cb-popup-d5')).not.toBeNull()

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByTestId('cb-popup-d5')).toBeNull()
    expect(document.activeElement).toBe(trigger)
  })
})

describe('overlay review follow-up: nested Combobox focus ownership and remount stability', () => {
  it('focuses nested Combobox Input only once on keyboard open', () => {
    let focusCount = 0
    render(() => (
      <Combobox.Root items={['Alpha', 'Beta']}>
        <Combobox.Trigger>Open Nested</Combobox.Trigger>
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup data-testid="nested-cb-popup">
              <Combobox.Input
                aria-label="Nested KB Search"
                onFocus={() => {
                  focusCount += 1
                }}
              />
              <Combobox.List>
                {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Open Nested' })
    trigger.focus()
    fireEvent.keyDown(trigger, { key: 'Enter' })
    fireEvent.click(trigger, { detail: 0 })
    flush()

    expect(document.activeElement).toBe(screen.getByLabelText('Nested KB Search'))
    expect(focusCount).toBe(1)
  })

  it('does not steal focus from Popup when nested Input remounts after touch open, and does not close on stale blur during keyboard/mouse replacement', async () => {
    const [variant, setVariant] = createSignal<'a' | 'b'>('a')
    render(() => (
      <Combobox.Root items={['Alpha', 'Beta']}>
        <Combobox.Trigger>Open Remount CB</Combobox.Trigger>
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup data-testid="remount-cb-popup">
              <Show
                when={variant() === 'a'}
                fallback={<Combobox.Input aria-label="Nested Input B" />}
              >
                <Combobox.Input aria-label="Nested Input A" />
              </Show>
              <Combobox.List>
                {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Open Remount CB' })
    // Touch open keeps focus on Popup
    fireEvent.pointerDown(trigger, { pointerType: 'touch' })
    fireEvent.click(trigger, { detail: 1 })
    flush()
    const popup = screen.getByTestId('remount-cb-popup')
    expect(document.activeElement).toBe(popup)

    // Keyed remount of nested Input under touch must NOT steal focus from Popup
    setVariant('b')
    flush()
    expect(document.activeElement).toBe(popup)

    // Close and re-open with mouse so Input B receives focus
    fireEvent.keyDown(document, { key: 'Escape' })
    flush()
    fireEvent.pointerDown(trigger, { pointerType: 'mouse' })
    fireEvent.click(trigger, { detail: 1 })
    flush()
    const inputB = screen.getByLabelText('Nested Input B')
    expect(document.activeElement).toBe(inputB)

    // Replace Input B -> Input A and dispatch a stale null-relatedTarget blur on retiring Input B
    fireEvent.blur(inputB, { relatedTarget: null })
    setVariant('a')
    flush()
    await Promise.resolve()
    flush()

    expect(screen.queryByTestId('remount-cb-popup')).not.toBeNull()
    expect(document.activeElement).toBe(screen.getByLabelText('Nested Input A'))
  })

  it('does not steal focus when replacing a keyed nested Input after focus moved to another button inside Popup', async () => {
    const [variant, setVariant] = createSignal<'a' | 'b'>('a')

    render(() => (
      <Combobox.Root items={['Alpha', 'Beta']} defaultOpen>
        <Combobox.Trigger>Open</Combobox.Trigger>
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup data-testid="replace-focus-popup">
              <Show
                when={variant() === 'a'}
                fallback={<Combobox.Input aria-label="Replaced Input B" />}
              >
                <Combobox.Input aria-label="Replaced Input A" />
              </Show>
              <button type="button" data-testid="inside-popup-btn">
                Inside Action
              </button>
              <Combobox.List>
                {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ))
    flush()

    const inputA = screen.getByLabelText('Replaced Input A')
    const insideBtn = screen.getByTestId('inside-popup-btn')
    expect(document.activeElement).toBe(inputA)

    insideBtn.focus()
    fireEvent.focusIn(insideBtn)
    expect(document.activeElement).toBe(insideBtn)

    setVariant('b')
    flush()
    await Promise.resolve()
    flush()

    expect(screen.getByLabelText('Replaced Input B')).toBeTruthy()
    expect(document.activeElement).toBe(insideBtn)
  })
})

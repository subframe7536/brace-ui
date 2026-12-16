import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library'
import { flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { REASONS } from '../../internals/reasons'
import { Popover } from '../index'

afterEach(cleanup)

describe('<Popover.Close />', () => {
  it('renders a button element even when popover is closed', () => {
    render(() => (
      <Popover.Root>
        <Popover.Close aria-label="Close popover" />
      </Popover.Root>
    ))

    const btn = screen.getByRole('button', { name: 'Close popover' })
    expect(btn.tagName).toBe('BUTTON')
    expect(btn.getAttribute('type')).toBe('button')
  })

  it('closes the popover on click and reports close-press reason', () => {
    const handleOpenChange = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <Popover.Root defaultOpen onOpenChange={handleOpenChange}>
        <Popover.Trigger>Trigger</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup>
              Content
              <Popover.Close data-testid="close">Close</Popover.Close>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    expect(screen.queryByText('Content')).not.toBeNull()

    fireEvent.click(screen.getByTestId('close'))
    flush()

    expect(screen.queryByText('Content')).toBeNull()
    expect(handleOpenChange).toHaveBeenCalledTimes(1)
    expect(handleOpenChange.mock.calls[0]?.[0]).toBe(false)
    expect(handleOpenChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.closePress)
  })

  it('does not call onOpenChange when clicked while popover is already closed', () => {
    const handleOpenChange = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <Popover.Root onOpenChange={handleOpenChange}>
        <Popover.Close data-testid="close">Close</Popover.Close>
      </Popover.Root>
    ))

    fireEvent.click(screen.getByTestId('close'))
    flush()

    expect(handleOpenChange).not.toHaveBeenCalled()
  })

  it('does not close when disabled and sets disabled / data-disabled attributes', () => {
    const handleOpenChange = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <Popover.Root defaultOpen onOpenChange={handleOpenChange}>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup>
              Content
              <Popover.Close data-testid="close" disabled>
                Close
              </Popover.Close>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    const closeBtn = screen.getByTestId('close') as HTMLButtonElement
    expect(closeBtn.disabled).toBe(true)
    expect(closeBtn.getAttribute('data-disabled')).toBe('')

    fireEvent.click(closeBtn)
    flush()

    expect(screen.queryByText('Content')).not.toBeNull()
    expect(handleOpenChange).not.toHaveBeenCalled()
  })

  it('supports render prop and Enter key activation on non-native button', () => {
    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup>
              Content
              <Popover.Close
                data-testid="close-span"
                nativeButton={false}
                render={(p) => <span {...p} />}
              >
                Close span
              </Popover.Close>
              <Popover.Close
                data-testid="close-fn"
                nativeButton={false}
                disabled
                render={(props) => <div {...props}>Disabled div</div>}
              />
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    const spanClose = screen.getByTestId('close-span')
    expect(spanClose.tagName).toBe('SPAN')
    expect(spanClose.getAttribute('role')).toBe('button')
    expect(spanClose.getAttribute('tabindex')).toBe('0')

    const fnClose = screen.getByTestId('close-fn')
    expect(fnClose.tagName).toBe('DIV')
    expect(fnClose.getAttribute('aria-disabled')).toBe('true')
    expect(fnClose.getAttribute('data-disabled')).toBe('')
    expect(fnClose.hasAttribute('tabindex')).toBe(false)

    fireEvent.keyDown(spanClose, { key: 'Enter' })
    flush()

    expect(screen.queryByText('Content')).toBeNull()
  })

  it('closes on Space key for non-native button and ignores keyboard when disabled', () => {
    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup>
              Content
              <Popover.Close
                data-testid="disabled-span"
                nativeButton={false}
                render={(p) => <span {...p} />}
                disabled
              >
                Disabled
              </Popover.Close>
              <Popover.Close
                data-testid="enabled-span"
                nativeButton={false}
                render={(p) => <span {...p} />}
              >
                Enabled
              </Popover.Close>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    fireEvent.keyDown(screen.getByTestId('disabled-span'), { key: ' ' })
    flush()
    expect(screen.queryByText('Content')).not.toBeNull()

    fireEvent.keyDown(screen.getByTestId('enabled-span'), { key: ' ' })
    flush()
    expect(screen.queryByText('Content')).toBeNull()
  })

  it('respects event.preventBaseUIHandler() on onClick and supports custom class/style', () => {
    const onClick = vi.fn<(event: MouseEvent & { preventBaseUIHandler: () => void }) => void>(
      (event) => {
        event.preventBaseUIHandler()
      },
    )

    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup>
              Content
              <Popover.Close
                data-testid="close"
                class={() => 'custom-close'}
                style={() => ({ 'font-weight': 'bold' })}
                onClick={onClick}
              >
                Close
              </Popover.Close>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    const closeBtn = screen.getByTestId('close')
    expect(closeBtn.classList.contains('custom-close')).toBe(true)
    expect(closeBtn.style.fontWeight).toBe('bold')

    fireEvent.click(closeBtn)
    flush()

    expect(onClick).toHaveBeenCalledTimes(1)
    expect(screen.queryByText('Content')).not.toBeNull()
  })

  it('throws when rendered outside Popover.Root', () => {
    expect(() => render(() => <Popover.Close>Close</Popover.Close>)).toThrow(
      /brace-ui: PopoverContext is missing/,
    )
  })
})

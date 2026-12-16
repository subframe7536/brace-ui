import { cleanup, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it } from 'vitest'

import { Popover } from '../index'

afterEach(cleanup)

describe('<Popover.Portal />', () => {
  it('mounts children into document.body only when open by default', () => {
    const [open, setOpen] = createSignal(false)

    render(() => (
      <Popover.Root open={open()}>
        <Popover.Trigger>Trigger</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup data-testid="popup">Portal Content</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    expect(screen.queryByTestId('popup')).toBeNull()

    setOpen(true)
    flush()

    const popup = screen.getByTestId('popup')
    expect(popup).toBeTruthy()
    expect(document.body.contains(popup)).toBe(true)

    setOpen(false)
    flush()

    expect(screen.queryByTestId('popup')).toBeNull()
  })

  it('keeps children mounted in the DOM when keepMounted is true', () => {
    const [open, setOpen] = createSignal(false)

    render(() => (
      <Popover.Root open={open()}>
        <Popover.Portal keepMounted>
          <Popover.Positioner>
            <Popover.Popup data-testid="popup">Kept Mounted</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    const popup = screen.getByTestId('popup')
    expect(popup.hasAttribute('hidden')).toBe(true)
    expect(popup.getAttribute('data-closed')).toBe('')

    setOpen(true)
    flush()

    expect(popup.hasAttribute('hidden')).toBe(false)
    expect(popup.getAttribute('data-open')).toBe('')
  })

  it('renders into a custom container element', () => {
    const customContainer = document.createElement('div')
    customContainer.id = 'custom-popover-portal'
    document.body.append(customContainer)

    try {
      render(() => (
        <Popover.Root open>
          <Popover.Portal container={customContainer}>
            <Popover.Positioner>
              <Popover.Popup data-testid="popup">Custom Container</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const popup = screen.getByTestId('popup')
      expect(customContainer.contains(popup)).toBe(true)
    } finally {
      customContainer.remove()
    }
  })

  it('throws when rendered outside Popover.Root', () => {
    expect(() =>
      render(() => (
        <Popover.Portal>
          <div>Orphan</div>
        </Popover.Portal>
      )),
    ).toThrow(/brace-ui: PopoverContext is missing/)
  })
})

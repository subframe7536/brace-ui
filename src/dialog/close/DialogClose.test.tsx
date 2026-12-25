import { fireEvent, render, screen } from '@solidjs/testing-library'
import { describe, expect, it, vi } from 'vitest'

import { Dialog } from '../index'

describe('Dialog.Close', () => {
  describe('prop: disabled', () => {
    it('disables the button', () => {
      const handleOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Dialog.Root onOpenChange={handleOpenChange}>
          <Dialog.Trigger>Open</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Popup>
              <Dialog.Close disabled>Close</Dialog.Close>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      expect(handleOpenChange).toHaveBeenCalledTimes(0)

      fireEvent.click(screen.getByText('Open'))
      expect(handleOpenChange).toHaveBeenCalledTimes(1)
      expect(handleOpenChange.mock.calls[0]?.[0]).toBe(true)

      const closeButton = screen.getByText('Close')
      expect(closeButton.hasAttribute('disabled')).toBe(true)
      expect(closeButton.hasAttribute('data-disabled')).toBe(true)
      fireEvent.click(closeButton)

      expect(handleOpenChange).toHaveBeenCalledTimes(1)
    })

    it('custom element', () => {
      const handleOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Dialog.Root onOpenChange={handleOpenChange}>
          <Dialog.Trigger>Open</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Popup>
              <Dialog.Close disabled render={(p) => <span {...p} />} nativeButton={false}>
                Close
              </Dialog.Close>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      expect(handleOpenChange).toHaveBeenCalledTimes(0)

      fireEvent.click(screen.getByText('Open'))
      expect(handleOpenChange).toHaveBeenCalledTimes(1)
      expect(handleOpenChange.mock.calls[0]?.[0]).toBe(true)

      const closeButton = screen.getByText('Close')
      expect(closeButton.hasAttribute('disabled')).toBe(false)
      expect(closeButton.hasAttribute('data-disabled')).toBe(true)
      expect(closeButton.getAttribute('aria-disabled')).toBe('true')
      fireEvent.click(closeButton)

      expect(handleOpenChange).toHaveBeenCalledTimes(1)
    })
  })

  it('closes the dialog when undefined is passed to the `onClick` prop', () => {
    const handleOpenChange = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <Dialog.Root onOpenChange={handleOpenChange}>
        <Dialog.Trigger>Open</Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Popup>
            <Dialog.Close onClick={undefined}>Close</Dialog.Close>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))

    expect(handleOpenChange).toHaveBeenCalledTimes(0)

    fireEvent.click(screen.getByText('Open'))
    expect(handleOpenChange).toHaveBeenCalledTimes(1)
    expect(handleOpenChange.mock.calls[0]?.[0]).toBe(true)

    fireEvent.click(screen.getByText('Close'))
    expect(handleOpenChange).toHaveBeenCalledTimes(2)
    expect(handleOpenChange.mock.calls[1]?.[0]).toBe(false)
  })

  it('does not close the dialog when the Base UI click handler is prevented', () => {
    const handleOpenChange = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <Dialog.Root defaultOpen modal={false} onOpenChange={handleOpenChange}>
        <Dialog.Portal>
          <Dialog.Popup>
            <Dialog.Close onClick={(event) => event.preventBaseUIHandler()}>Close</Dialog.Close>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))

    fireEvent.click(screen.getByRole('button', { name: 'Close' }))

    expect(screen.getByRole('dialog')).not.toBeNull()
    expect(handleOpenChange).toHaveBeenCalledTimes(0)
  })

  it('does not request another close when clicked after the dialog has closed', () => {
    const handleOpenChange = vi.fn<(...args: Array<any>) => any>()
    const handleClick = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <Dialog.Root open={false} modal={false} onOpenChange={handleOpenChange}>
        <Dialog.Portal keepMounted>
          <Dialog.Popup>
            <Dialog.Close onClick={handleClick}>Close</Dialog.Close>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))

    fireEvent.click(screen.getByRole('button', { name: 'Close', hidden: true }))

    expect(handleClick).toHaveBeenCalledTimes(1)
    expect(handleOpenChange).toHaveBeenCalledTimes(0)
  })
})

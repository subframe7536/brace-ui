import { fireEvent, render, screen } from '@solidjs/testing-library'
import { describe, expect, it, vi } from 'vitest'

import { Dialog } from '../index'

describe('dialog.Portal', () => {
  it('supports keepMounted and custom container', () => {
    const container = document.createElement('div')
    document.body.append(container)

    render(() => (
      <Dialog.Root defaultOpen={false} modal={false}>
        <Dialog.Portal keepMounted container={container}>
          <Dialog.Popup data-testid="kept-popup">Kept in DOM</Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))

    const popup = screen.getByTestId('kept-popup')
    expect(container.contains(popup)).toBe(true)
    expect(popup.hasAttribute('data-closed')).toBe(true)
    expect(popup.hasAttribute('hidden')).toBe(true)

    container.remove()
  })

  it('throws a descriptive error when a portaled part is rendered without <Dialog.Portal>', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    try {
      expect(() =>
        render(() => (
          <Dialog.Root open>
            <Dialog.Viewport />
          </Dialog.Root>
        )),
      ).toThrow(
        'brace-ui: DialogPortalContext is missing. Ensure it is rendered within <DialogPortalProvider>.',
      )
    } finally {
      errorSpy.mockRestore()
    }
  })
})

describe('dialog internal backdrop', () => {
  it('renders a backdrop as the first portal child when modal and closes the dialog on press', () => {
    const onOpenChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <Dialog.Root defaultOpen onOpenChange={onOpenChange}>
        <Dialog.Portal data-testid="portal">
          <Dialog.Popup>Content</Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))

    const backdrop = screen.getByTestId('portal').firstElementChild as HTMLElement
    expect(backdrop.hasAttribute('data-base-ui-inert')).toBe(true)

    fireEvent.pointerDown(backdrop, { button: 0, pointerType: 'mouse' })
    fireEvent.pointerUp(backdrop, { button: 0, pointerType: 'mouse' })
    fireEvent.click(backdrop, { button: 0 })

    expect(onOpenChange).toHaveBeenCalledWith(
      false,
      expect.objectContaining({ reason: 'outside-press' }),
    )
  })

  it('does not render a backdrop for a non-modal dialog', () => {
    render(() => (
      <Dialog.Root defaultOpen modal={false}>
        <Dialog.Portal data-testid="portal">
          <Dialog.Popup data-testid="popup">Content</Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))
    expect(screen.getByTestId('portal').firstElementChild).toBe(screen.getByTestId('popup'))
  })
})

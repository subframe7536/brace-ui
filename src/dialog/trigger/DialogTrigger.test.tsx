import { fireEvent, render, screen } from '@solidjs/testing-library'
import { flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Dialog } from '../index'

describe('Dialog.Trigger', () => {
  it('throws a descriptive error without a root or handle', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    try {
      expect(() => render(() => <Dialog.Trigger />)).toThrow(
        'Base UI: <Dialog.Trigger> must be used within <Dialog.Root> or provided with a handle.',
      )
    } finally {
      errorSpy.mockRestore()
    }
  })

  describe('prop: disabled', () => {
    it('disables the dialog', () => {
      render(() => (
        <Dialog.Root modal={false}>
          <Dialog.Trigger disabled>Open</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Backdrop />
            <Dialog.Popup>
              <Dialog.Title>title text</Dialog.Title>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      const trigger = screen.getByRole('button')
      expect(trigger.hasAttribute('disabled')).toBe(true)
      expect(trigger.hasAttribute('data-disabled')).toBe(true)

      fireEvent.click(trigger)
      expect(screen.queryByText('title text')).toBeNull()
    })

    it('custom element', () => {
      render(() => (
        <Dialog.Root modal={false}>
          <Dialog.Trigger disabled render={(p) => <span {...p} />} nativeButton={false}>
            Open
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Backdrop />
            <Dialog.Popup>
              <Dialog.Title>title text</Dialog.Title>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      const trigger = screen.getByRole('button')
      expect(trigger.hasAttribute('disabled')).toBe(false)
      expect(trigger.hasAttribute('data-disabled')).toBe(true)
      expect(trigger.getAttribute('aria-disabled')).toBe('true')
      expect(trigger.getAttribute('tabindex')).toBe('-1')

      fireEvent.click(trigger)
      expect(screen.queryByText('title text')).toBeNull()
    })
  })

  it('supports nativeButton={false} with keyboard activation', () => {
    render(() => (
      <Dialog.Root modal={false}>
        <Dialog.Trigger nativeButton={false} render={(props) => <span {...props} />}>
          Open Span
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Popup>Popup</Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Open Span' })
    expect(trigger.tagName).toBe('SPAN')
    expect(trigger.getAttribute('tabindex')).toBe('0')

    fireEvent.keyDown(trigger, { key: 'Enter' })
    expect(screen.getByRole('dialog')).toBeTruthy()
  })

  it('supports render prop as non-native element (e.g. <a>) and click activation', () => {
    render(() => (
      <Dialog.Root modal={false}>
        <Dialog.Trigger render={(p) => <a {...p} />} nativeButton={false}>
          Open Link
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Popup>Link Dialog</Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Open Link' })
    expect(trigger.tagName).toBe('A')
    expect(trigger.getAttribute('tabindex')).toBe('0')

    fireEvent.click(trigger)
    expect(screen.getByRole('dialog').textContent).toContain('Link Dialog')
  })

  it('keeps aria-controls on active trigger while popup remains mounted after close', () => {
    let actions: Dialog.Root.Actions | undefined
    render(() => (
      <Dialog.Root
        actionsRef={(a) => {
          actions = a
        }}
        onOpenChange={(nextOpen, details) => {
          if (!nextOpen) {
            details.preventUnmountOnClose()
          }
        }}
      >
        <Dialog.Trigger>Open</Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Popup>Body</Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Open' })
    fireEvent.click(trigger)
    const popup = screen.getByRole('dialog')
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(trigger.getAttribute('aria-controls')).toBe(popup.id)

    actions?.close()
    flush()
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(trigger.getAttribute('aria-controls')).toBe(popup.id)

    actions?.unmount()
    flush()
    expect(trigger.hasAttribute('aria-controls')).toBe(false)
  })
})

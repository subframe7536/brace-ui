import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library'
import { For, Show, createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { AlertDialog } from '../../alert-dialog'
import { REASONS } from '../../internals/reasons'
import { NumberField } from '../../number-field'
import { Popover } from '../../popover'
import { Select } from '../../select'
import { Dialog } from '../index'
import type { DialogRootActions } from '../index'

describe('dialog.Root', () => {
  it('opens and closes with aligned ARIA and data attributes', () => {
    render(() => (
      <Dialog.Root>
        <Dialog.Trigger>Open Dialog</Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Backdrop data-testid="backdrop" />
          <Dialog.Viewport>
            <Dialog.Popup>
              <Dialog.Title>Delete Item</Dialog.Title>
              <Dialog.Description>This action cannot be undone.</Dialog.Description>
              <Dialog.Close>Cancel</Dialog.Close>
            </Dialog.Popup>
          </Dialog.Viewport>
        </Dialog.Portal>
      </Dialog.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Open Dialog' })
    expect(trigger.getAttribute('aria-haspopup')).toBe('dialog')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('dialog')).toBeNull()

    fireEvent.click(trigger)

    const dialog = screen.getByRole('dialog')
    expect(dialog.getAttribute('aria-modal')).toBe('true')
    expect(dialog.hasAttribute('data-open')).toBe(true)
    expect(dialog.getAttribute('aria-labelledby')).toBe(
      screen.getByRole('heading', { name: 'Delete Item' }).id,
    )
    expect(dialog.getAttribute('aria-describedby')).toBe(
      screen.getByText('This action cannot be undone.').id,
    )
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(trigger.getAttribute('aria-controls')).toBe(dialog.id)
    expect(trigger.hasAttribute('data-popup-open')).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
  })

  it('keeps accessible names and descriptions in sync when label parts change', () => {
    const [showTitle, setShowTitle] = createSignal(true)
    const [showDesc, setShowDesc] = createSignal(true)

    render(() => (
      <Dialog.Root defaultOpen modal={false}>
        <Dialog.Portal>
          <Dialog.Popup>
            <Show when={showTitle()}>
              <Dialog.Title id="sync-title">Title</Dialog.Title>
            </Show>
            <Show when={showDesc()}>
              <Dialog.Description id="sync-desc">Description</Dialog.Description>
            </Show>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))

    const dialog = screen.getByRole('dialog')
    expect(dialog.getAttribute('aria-labelledby')).toBe('sync-title')
    expect(dialog.getAttribute('aria-describedby')).toBe('sync-desc')

    setShowTitle(false)
    flush()
    expect(dialog.hasAttribute('aria-labelledby')).toBe(false)

    setShowDesc(false)
    flush()
    expect(dialog.hasAttribute('aria-describedby')).toBe(false)

    setShowTitle(true)
    flush()
    expect(dialog.getAttribute('aria-labelledby')).toBe('sync-title')
  })

  it('rewires dismiss interactions after closing and reopening', () => {
    render(() => (
      <div>
        <button>Outside</button>
        <Dialog.Root modal={false}>
          <Dialog.Trigger>Open</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Popup>Content</Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
    ))

    const trigger = screen.getByRole('button', { name: 'Open' })
    fireEvent.click(trigger)
    expect(screen.getByRole('dialog')).toBeTruthy()

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()

    fireEvent.click(trigger)
    expect(screen.getByRole('dialog')).toBeTruthy()

    const outside = screen.getByRole('button', { name: 'Outside' })
    fireEvent.pointerDown(outside, { button: 0 })
    fireEvent.click(outside)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('keeps trigger ownership when another trigger mounts while open', () => {
    const [showSecondTrigger, setShowSecondTrigger] = createSignal(false)

    render(() => (
      <Dialog.Root modal={false}>
        <Dialog.Trigger id="trigger-1">Trigger 1</Dialog.Trigger>
        <Show when={showSecondTrigger()}>
          <Dialog.Trigger id="trigger-2">Trigger 2</Dialog.Trigger>
        </Show>
        <Dialog.Portal>
          <Dialog.Popup>
            <button onClick={() => setShowSecondTrigger(true)}>Mount trigger 2</button>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))

    const trigger1 = screen.getByRole('button', { name: 'Trigger 1' })
    fireEvent.click(trigger1)

    const popup = screen.getByRole('dialog')
    const trigger1Controls = trigger1.getAttribute('aria-controls')
    expect(trigger1Controls).toBe(popup.id)

    fireEvent.click(screen.getByRole('button', { name: 'Mount trigger 2' }))
    flush()

    const trigger2 = screen.getByRole('button', { name: 'Trigger 2' })
    expect(trigger1.getAttribute('aria-expanded')).toBe('true')
    expect(trigger1.getAttribute('aria-controls')).toBe(trigger1Controls)
    expect(trigger2.getAttribute('aria-expanded')).toBe('false')
    expect(trigger2.hasAttribute('aria-controls')).toBe(false)
  })

  it('is closed by default when neither open nor defaultOpen is provided', () => {
    render(() => (
      <Dialog.Root>
        <Dialog.Trigger>Open</Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Popup>Content</Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))

    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('opens immediately when defaultOpen={true}', () => {
    render(() => (
      <Dialog.Root defaultOpen modal={false}>
        <Dialog.Trigger>Open</Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Popup>Initially Open</Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))

    expect(screen.getByRole('dialog').textContent).toBe('Initially Open')
    expect(screen.getByRole('button', { name: 'Open' }).getAttribute('aria-expanded')).toBe('true')
  })

  it('supports controlled open state and updates when open prop changes', () => {
    const [open, setOpen] = createSignal(false)

    render(() => (
      <Dialog.Root open={open()} onOpenChange={(next) => setOpen(next)} modal={false}>
        <Dialog.Trigger>Open</Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Popup>Controlled Content</Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))

    expect(screen.queryByRole('dialog')).toBeNull()

    setOpen(true)
    flush()
    expect(screen.getByRole('dialog')).toBeTruthy()

    setOpen(false)
    flush()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('does not close when controlled open remains true despite close request', () => {
    const handleOpenChange = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <Dialog.Root open onOpenChange={handleOpenChange} modal={false}>
        <Dialog.Portal>
          <Dialog.Popup>
            <Dialog.Close>Close</Dialog.Close>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))

    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(handleOpenChange).toHaveBeenCalledTimes(1)
    expect(handleOpenChange.mock.calls[0]?.[0]).toBe(false)
    expect(screen.getByRole('dialog')).toBeTruthy()
  })

  it('does not open when controlled open remains false despite trigger click', () => {
    const handleOpenChange = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <Dialog.Root open={false} onOpenChange={handleOpenChange} modal={false}>
        <Dialog.Trigger>Open</Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Popup>Content</Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))

    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
    expect(handleOpenChange).toHaveBeenCalledTimes(1)
    expect(handleOpenChange.mock.calls[0]?.[0]).toBe(true)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('supports role="alertdialog" on the popup', () => {
    render(() => (
      <Dialog.Root defaultOpen role="alertdialog" modal={false}>
        <Dialog.Portal>
          <Dialog.Popup>Alert Body</Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))

    expect(screen.getByRole('alertdialog').textContent).toBe('Alert Body')
  })

  describe('prop: onOpenChange', () => {
    it('emits trigger-press with trigger element when opening via Dialog.Trigger', () => {
      const handleOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Dialog.Root modal={false} onOpenChange={handleOpenChange}>
          <Dialog.Trigger>Open</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Popup>Content</Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Open' })
      fireEvent.click(trigger)

      expect(handleOpenChange).toHaveBeenCalledTimes(1)
      expect(handleOpenChange.mock.calls[0]?.[0]).toBe(true)
      expect(handleOpenChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.triggerPress)
      expect(handleOpenChange.mock.calls[0]?.[1]?.trigger).toBe(trigger)
    })

    it('emits close-press when closing via Dialog.Close', () => {
      const handleOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Dialog.Root defaultOpen modal={false} onOpenChange={handleOpenChange}>
          <Dialog.Portal>
            <Dialog.Popup>
              <Dialog.Close>Dismiss</Dialog.Close>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }))
      expect(handleOpenChange).toHaveBeenCalledTimes(1)
      expect(handleOpenChange.mock.calls[0]?.[0]).toBe(false)
      expect(handleOpenChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.closePress)
    })

    it('cancels opening when eventDetails.cancel() is called on trigger press', () => {
      render(() => (
        <Dialog.Root
          modal={false}
          onOpenChange={(nextOpen, details) => {
            if (nextOpen) {
              details.cancel()
            }
          }}
        >
          <Dialog.Trigger>Open</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Popup>Content</Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Open' }))
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('cancels closing when eventDetails.cancel() is called on close button press', () => {
      render(() => (
        <Dialog.Root
          defaultOpen
          modal={false}
          onOpenChange={(nextOpen, details) => {
            if (!nextOpen) {
              details.cancel()
            }
          }}
        >
          <Dialog.Portal>
            <Dialog.Popup>
              <Dialog.Close>Close</Dialog.Close>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Close' }))
      expect(screen.getByRole('dialog')).toBeTruthy()
    })

    it('closes on Escape and emits Base UI eventDetails with cancel support', () => {
      const reasons: Array<string> = []
      let shouldCancel = true

      render(() => (
        <Dialog.Root
          defaultOpen
          onOpenChange={(_open, details) => {
            reasons.push(details.reason)
            if (shouldCancel) {
              details.cancel()
            }
          }}
        >
          <Dialog.Trigger>Open</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Popup>
              <Dialog.Title>Title</Dialog.Title>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(reasons).toEqual([REASONS.escapeKey])
      expect(screen.getByRole('dialog')).toBeTruthy()

      shouldCancel = false
      fireEvent.keyDown(document, { key: 'Escape' })
      expect(reasons).toEqual([REASONS.escapeKey, REASONS.escapeKey])
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('ignores Escape when defaultPrevented is true', () => {
      const handleOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Dialog.Root defaultOpen modal={false} onOpenChange={handleOpenChange}>
          <Dialog.Portal>
            <Dialog.Popup>Content</Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
      event.preventDefault()
      document.dispatchEvent(event)

      expect(handleOpenChange).not.toHaveBeenCalled()
      expect(screen.getByRole('dialog')).toBeTruthy()
    })

    it('reports no trigger when closing with an initial trigger id that is not mounted', () => {
      const handleOpenChange = vi.fn<(...args: Array<any>) => any>()
      let actions: DialogRootActions | undefined

      render(() => (
        <Dialog.Root
          actionsRef={(a) => {
            actions = a
          }}
          defaultOpen
          defaultTriggerId="missing-trigger"
          modal={false}
          onOpenChange={handleOpenChange}
        >
          <Dialog.Portal>
            <Dialog.Popup>Dialog</Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      actions?.close()
      flush()

      expect(handleOpenChange).toHaveBeenCalledTimes(1)
      expect(handleOpenChange.mock.calls[0]?.[0]).toBe(false)
      expect(handleOpenChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.imperativeAction)
      expect(handleOpenChange.mock.calls[0]?.[1]?.trigger).toBeUndefined()
    })

    it('calls onOpenChange with outside-press when user clicks backdrop while modal dialog is open', () => {
      const handleOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Dialog.Root defaultOpen onOpenChange={handleOpenChange}>
          <Dialog.Portal>
            <Dialog.Backdrop data-testid="backdrop" />
            <Dialog.Popup>Content</Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      const backdrop = screen.getByTestId('backdrop')
      fireEvent.pointerDown(backdrop, { button: 0 })
      expect(handleOpenChange).not.toHaveBeenCalled()
      expect(screen.getByRole('dialog')).toBeTruthy()

      fireEvent.click(backdrop)
      expect(handleOpenChange).toHaveBeenCalledTimes(1)
      expect(handleOpenChange.mock.calls[0]?.[0]).toBe(false)
      expect(handleOpenChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.outsidePress)
    })

    it('uses intentional outside press with user backdrop (modal={false}): closes on click, not on pointerDown/mouseDown', () => {
      const handleOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Dialog.Root defaultOpen modal={false} onOpenChange={handleOpenChange}>
          <Dialog.Portal>
            <Dialog.Backdrop data-testid="backdrop" />
            <Dialog.Popup>Content</Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      const backdrop = screen.getByTestId('backdrop')
      fireEvent.pointerDown(backdrop, { button: 0 })
      fireEvent.mouseDown(backdrop, { button: 0 })
      expect(handleOpenChange).not.toHaveBeenCalled()
      expect(screen.getByRole('dialog')).toBeTruthy()

      fireEvent.click(backdrop)
      expect(handleOpenChange).toHaveBeenCalledTimes(1)
      expect(handleOpenChange.mock.calls[0]?.[0]).toBe(false)
      expect(handleOpenChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.outsidePress)
    })

    it('does not close when dragging from inside the popup onto the backdrop and releasing', () => {
      const handleOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Dialog.Root defaultOpen onOpenChange={handleOpenChange}>
          <Dialog.Portal>
            <Dialog.Backdrop data-testid="backdrop" />
            <Dialog.Popup>
              <input aria-label="Search" />
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      const input = screen.getByRole('textbox', { name: 'Search' })
      const backdrop = screen.getByTestId('backdrop')

      fireEvent.pointerDown(input, { button: 0 })
      fireEvent.pointerUp(backdrop, { button: 0 })
      fireEvent.click(backdrop)

      expect(handleOpenChange).not.toHaveBeenCalled()
      expect(screen.getByRole('dialog')).toBeTruthy()
    })

    it('calls onOpenChange with outside-press when user clicks outside while non-modal dialog is open', () => {
      const handleOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <div>
          <button>Outside</button>
          <Dialog.Root defaultOpen modal={false} onOpenChange={handleOpenChange}>
            <Dialog.Portal>
              <Dialog.Popup>Content</Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      ))

      const outside = screen.getByRole('button', { name: 'Outside' })
      fireEvent.pointerDown(outside, { button: 0 })
      expect(handleOpenChange).not.toHaveBeenCalled()

      fireEvent.click(outside)
      expect(handleOpenChange).toHaveBeenCalledTimes(1)
      expect(handleOpenChange.mock.calls[0]?.[0]).toBe(false)
      expect(handleOpenChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.outsidePress)
    })

    it('cancels outside-press dismissal when eventDetails.cancel() is called', () => {
      render(() => (
        <div>
          <button>Outside</button>
          <Dialog.Root
            defaultOpen
            modal={false}
            onOpenChange={(_open, details) => {
              if (details.reason === REASONS.outsidePress) {
                details.cancel()
              }
            }}
          >
            <Dialog.Portal>
              <Dialog.Popup>Content</Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      ))

      const outside = screen.getByRole('button', { name: 'Outside' })
      fireEvent.pointerDown(outside, { button: 0 })
      fireEvent.click(outside)
      expect(screen.getByRole('dialog')).toBeTruthy()
    })

    it('does not change open state on non-main button clicks on trigger', () => {
      const handleOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Dialog.Root onOpenChange={handleOpenChange}>
          <Dialog.Trigger>Open</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Popup>Content</Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Open' }), { button: 2 })
      expect(handleOpenChange).not.toHaveBeenCalled()
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('does not close on a right-button outside press', () => {
      const handleOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <div>
          <button>Outside</button>
          <Dialog.Root defaultOpen modal={false} onOpenChange={handleOpenChange}>
            <Dialog.Portal>
              <Dialog.Popup>Content</Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      ))

      fireEvent.pointerDown(screen.getByRole('button', { name: 'Outside' }), { button: 2 })
      expect(handleOpenChange).not.toHaveBeenCalled()
      expect(screen.getByRole('dialog')).toBeTruthy()
    })

    it('supports details.allowPropagation() on Escape dismissal', () => {
      const outerKeyDown = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <div onKeyDown={outerKeyDown}>
          <Dialog.Root
            defaultOpen
            modal={false}
            onOpenChange={(_open, details) => {
              details.allowPropagation()
            }}
          >
            <Dialog.Portal>
              <Dialog.Popup>Propagate</Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      ))

      const popup = screen.getByRole('dialog')
      fireEvent.keyDown(popup, { key: 'Escape', bubbles: true })
      expect(outerKeyDown).toHaveBeenCalledTimes(1)
    })
  })

  describe('prop: disablePointerDismissal', () => {
    it('does not close the dialog when clicking outside if disablePointerDismissal={true}', () => {
      const handleOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <div data-testid="outside">
          <Dialog.Root
            defaultOpen
            modal={false}
            disablePointerDismissal
            onOpenChange={handleOpenChange}
          >
            <Dialog.Portal>
              <Dialog.Popup>Content</Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      ))

      fireEvent.pointerDown(screen.getByTestId('outside'), { button: 0 })
      expect(handleOpenChange).not.toHaveBeenCalled()
      expect(screen.getByRole('dialog')).toBeTruthy()
    })

    it('does not close a modal dialog when clicking the backdrop if disablePointerDismissal={true}', () => {
      const handleOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Dialog.Root defaultOpen disablePointerDismissal onOpenChange={handleOpenChange}>
          <Dialog.Portal>
            <Dialog.Backdrop data-testid="backdrop" />
            <Dialog.Popup>Content</Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      fireEvent.pointerDown(screen.getByTestId('backdrop'), { button: 0 })
      expect(handleOpenChange).not.toHaveBeenCalled()
      expect(screen.getByRole('dialog')).toBeTruthy()
    })

    it('closes the dialog when clicking outside if disablePointerDismissal={false}', () => {
      const handleOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <div data-testid="outside">
          <Dialog.Root
            defaultOpen
            modal={false}
            disablePointerDismissal={false}
            onOpenChange={handleOpenChange}
          >
            <Dialog.Portal>
              <Dialog.Popup>Content</Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      ))

      const outside = screen.getByTestId('outside')
      fireEvent.pointerDown(outside, { button: 0 })
      fireEvent.click(outside)
      expect(handleOpenChange).toHaveBeenCalledTimes(1)
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('closes the dialog when clicking outside if disablePointerDismissal is undefined', () => {
      const handleOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <div data-testid="outside">
          <Dialog.Root defaultOpen modal={false} onOpenChange={handleOpenChange}>
            <Dialog.Portal>
              <Dialog.Popup>Content</Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      ))

      const outside2 = screen.getByTestId('outside')
      fireEvent.pointerDown(outside2, { button: 0 })
      fireEvent.click(outside2)
      expect(handleOpenChange).toHaveBeenCalledTimes(1)
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('still allows Escape dismissal when disablePointerDismissal={true}', () => {
      render(() => (
        <Dialog.Root defaultOpen modal={false} disablePointerDismissal>
          <Dialog.Portal>
            <Dialog.Popup>Content</Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('respects reactive updates to disablePointerDismissal', () => {
      const [disabled, setDisabled] = createSignal(true)

      render(() => (
        <div>
          <button>Outside</button>
          <Dialog.Root defaultOpen modal={false} disablePointerDismissal={disabled()}>
            <Dialog.Portal>
              <Dialog.Popup>Content</Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      ))

      const outside = screen.getByRole('button', { name: 'Outside' })
      fireEvent.pointerDown(outside, { button: 0 })
      fireEvent.click(outside)
      expect(screen.getByRole('dialog')).toBeTruthy()

      setDisabled(false)
      flush()
      fireEvent.pointerDown(outside, { button: 0 })
      fireEvent.click(outside)
      expect(screen.queryByRole('dialog')).toBeNull()
    })
  })

  describe('prop: onOpenChangeComplete', () => {
    it('calls onOpenChangeComplete with true when opening and false when closing', async () => {
      const completeCalls: Array<boolean> = []

      render(() => (
        <Dialog.Root
          modal={false}
          onOpenChangeComplete={(next) => {
            completeCalls.push(next)
          }}
        >
          <Dialog.Trigger>Open</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Popup>
              <Dialog.Close>Close</Dialog.Close>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Open' }))
      flush()
      await waitFor(() => {
        expect(completeCalls).toEqual([true])
      })

      fireEvent.click(screen.getByRole('button', { name: 'Close' }))
      flush()
      expect(completeCalls).toEqual([true, false])
    })

    it('calls onOpenChangeComplete with false when closed via actionsRef.close()', () => {
      let actions: DialogRootActions | undefined
      const reasons: Array<string> = []
      const completeCalls: Array<boolean> = []

      render(() => (
        <Dialog.Root
          defaultOpen
          modal={false}
          actionsRef={(a) => {
            actions = a
          }}
          onOpenChange={(_open, details) => {
            reasons.push(details.reason)
          }}
          onOpenChangeComplete={(next) => {
            completeCalls.push(next)
          }}
        >
          <Dialog.Portal>
            <Dialog.Popup>Imperative Dialog</Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      expect(screen.getByRole('dialog')).toBeTruthy()
      actions?.close()
      flush()
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(reasons).toEqual([REASONS.imperativeAction])
      expect(completeCalls).toEqual([false])
    })

    it('calls onOpenChangeComplete when dismissed via Escape key', () => {
      const completeCalls: Array<boolean> = []

      render(() => (
        <Dialog.Root
          defaultOpen
          modal={false}
          onOpenChangeComplete={(next) => {
            completeCalls.push(next)
          }}
        >
          <Dialog.Portal>
            <Dialog.Popup>Content</Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      fireEvent.keyDown(document, { key: 'Escape' })
      flush()
      expect(completeCalls).toEqual([false])
    })

    it('calls onOpenChangeComplete when dismissed via outside press', () => {
      const completeCalls: Array<boolean> = []

      render(() => (
        <div>
          <button>Outside</button>
          <Dialog.Root
            defaultOpen
            modal={false}
            onOpenChangeComplete={(next) => {
              completeCalls.push(next)
            }}
          >
            <Dialog.Portal>
              <Dialog.Popup>Content</Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      ))

      const outside = screen.getByRole('button', { name: 'Outside' })
      fireEvent.pointerDown(outside, { button: 0 })
      fireEvent.click(outside)
      flush()
      expect(completeCalls).toEqual([false])
    })

    it('does not call onOpenChangeComplete when onOpenChange cancels the change', () => {
      const completeCalls: Array<boolean> = []

      render(() => (
        <Dialog.Root
          defaultOpen
          modal={false}
          onOpenChange={(_open, details) => details.cancel()}
          onOpenChangeComplete={(next) => {
            completeCalls.push(next)
          }}
        >
          <Dialog.Portal>
            <Dialog.Popup>
              <Dialog.Close>Close</Dialog.Close>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Close' }))
      flush()
      expect(completeCalls).toEqual([])
      expect(screen.getByRole('dialog')).toBeTruthy()
    })

    it('calls onOpenChangeComplete when controlled open prop toggles', async () => {
      const [open, setOpen] = createSignal(false)
      const completeCalls: Array<boolean> = []

      render(() => (
        <Dialog.Root
          open={open()}
          modal={false}
          onOpenChangeComplete={(next) => {
            completeCalls.push(next)
          }}
        >
          <Dialog.Portal>
            <Dialog.Popup>Content</Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      setOpen(true)
      flush()
      await waitFor(() => {
        expect(completeCalls).toEqual([true])
      })

      setOpen(false)
      flush()
      expect(completeCalls).toEqual([true, false])
    })
  })

  describe('prop: modal', () => {
    it('makes other interactive elements on the page aria-hidden when a modal dialog is open', () => {
      render(() => (
        <div>
          <button data-testid="outside-btn">Outside</button>
          <Dialog.Root defaultOpen modal>
            <Dialog.Portal>
              <Dialog.Popup>Modal Content</Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      ))

      expect(screen.getByRole('dialog').getAttribute('aria-modal')).toBe('true')
      expect(screen.getByTestId('outside-btn').closest('[aria-hidden="true"]')).not.toBeNull()
    })

    it('restores aria-hidden on outside elements after a modal dialog closes', () => {
      render(() => (
        <div>
          <button data-testid="outside-btn">Outside</button>
          <Dialog.Root defaultOpen modal>
            <Dialog.Portal>
              <Dialog.Popup>
                <Dialog.Close>Close</Dialog.Close>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      ))

      expect(screen.getByTestId('outside-btn').closest('[aria-hidden="true"]')).not.toBeNull()

      fireEvent.click(screen.getByRole('button', { name: 'Close' }))
      flush()

      expect(screen.getByTestId('outside-btn').closest('[aria-hidden="true"]')).toBeNull()
    })

    it('does not make other interactive elements aria-hidden when a non-modal dialog is open', () => {
      render(() => (
        <div>
          <button data-testid="outside-btn">Outside</button>
          <Dialog.Root defaultOpen modal={false}>
            <Dialog.Portal>
              <Dialog.Popup>Non-Modal Content</Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      ))

      expect(screen.getByRole('dialog').hasAttribute('aria-modal')).toBe(false)
      expect(screen.getByTestId('outside-btn').closest('[aria-hidden="true"]')).toBeNull()
    })

    it('supports trap-focus without aria-modal or aria-hidden on outside elements', () => {
      render(() => (
        <div>
          <button data-testid="outside-btn">Outside</button>
          <Dialog.Root defaultOpen modal="trap-focus" role="alertdialog" disablePointerDismissal>
            <Dialog.Portal>
              <Dialog.Popup>Alert Body</Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      ))

      const alertDialog = screen.getByRole('alertdialog')
      expect(alertDialog.getAttribute('aria-modal')).toBeNull()
      expect(screen.getByTestId('outside-btn').closest('[aria-hidden="true"]')).toBeNull()

      fireEvent.pointerDown(screen.getByTestId('outside-btn'), { button: 0 })
      expect(screen.getByRole('alertdialog')).toBeTruthy()
    })

    it('closes a trap-focus dialog without a backdrop on outside press', () => {
      render(() => (
        <div>
          <button>Outside</button>
          <Dialog.Root defaultOpen modal="trap-focus">
            <Dialog.Portal>
              <Dialog.Popup>Trap Focus Dialog</Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      ))

      const outside = screen.getByRole('button', { name: 'Outside' })
      fireEvent.pointerDown(outside, { button: 0 })
      fireEvent.click(outside)
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('closes a non-modal dialog without a backdrop on outside press', () => {
      render(() => (
        <div>
          <button>Outside</button>
          <Dialog.Root defaultOpen modal={false}>
            <Dialog.Portal>
              <Dialog.Popup>Non-Modal Dialog</Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      ))

      const outside = screen.getByRole('button', { name: 'Outside' })
      fireEvent.pointerDown(outside, { button: 0 })
      fireEvent.click(outside)
      expect(screen.queryByRole('dialog')).toBeNull()
    })
  })

  describe('outside press and shadow DOM', () => {
    it('suppresses only the click of a press that starts inside and ends on the document', async () => {
      const handleOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Dialog.Root defaultOpen modal onOpenChange={handleOpenChange}>
          <Dialog.Portal>
            <Dialog.Popup data-testid="dialog-popup">Content</Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      const popup = screen.getByTestId('dialog-popup')

      fireEvent.pointerDown(popup, { pointerType: 'mouse', button: 0 })
      fireEvent.mouseDown(popup, { button: 0 })
      fireEvent.pointerUp(document, { pointerType: 'mouse', button: 0 })
      fireEvent.mouseUp(document, { button: 0 })
      fireEvent.click(document)

      expect(screen.queryByRole('dialog')).not.toBeNull()
      expect(handleOpenChange).not.toHaveBeenCalled()

      fireEvent.pointerDown(document, { pointerType: 'mouse', button: 0 })
      fireEvent.mouseDown(document, { button: 0 })
      fireEvent.pointerUp(document, { pointerType: 'mouse', button: 0 })
      fireEvent.mouseUp(document, { button: 0 })
      fireEvent.click(document)

      await waitFor(() => {
        expect(screen.queryByRole('dialog')).toBeNull()
      })
      expect(handleOpenChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.outsidePress)
    })

    it('dismisses on first outside click after NumberField scrub interaction (pointer lock path)', async () => {
      const originalRequestPointerLock = Element.prototype.requestPointerLock
      const requestPointerLockSpy = vi.fn<() => Promise<void>>(() => Promise.resolve())

      try {
        Element.prototype.requestPointerLock =
          requestPointerLockSpy as unknown as typeof originalRequestPointerLock

        render(() => (
          <Dialog.Root defaultOpen modal={false}>
            <Dialog.Portal>
              <Dialog.Popup>
                <NumberField.Root defaultValue={100}>
                  <NumberField.ScrubArea data-testid="scrub-area">
                    <span>Amount</span>
                  </NumberField.ScrubArea>
                  <NumberField.Input aria-label="Amount" />
                </NumberField.Root>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        ))

        const scrubArea = screen.getByTestId('scrub-area')

        fireEvent.pointerDown(scrubArea, { pointerType: 'mouse', button: 0 })
        fireEvent.mouseDown(scrubArea, { button: 0 })
        fireEvent.pointerUp(document.body, { pointerType: 'mouse', button: 0 })
        fireEvent.mouseUp(document.body, { button: 0 })
        // The prevented press start suppresses only the synthetic click emitted in the same tick.
        await new Promise<void>((resolve) => {
          setTimeout(resolve, 0)
        })

        fireEvent.click(document.body)

        await waitFor(() => {
          expect(screen.queryByRole('dialog')).toBeNull()
        })
        expect(requestPointerLockSpy).toHaveBeenCalledTimes(1)
      } finally {
        Element.prototype.requestPointerLock = originalRequestPointerLock
      }
    })

    it('does not dismiss when pressing inside the popup', () => {
      const handleOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Dialog.Root defaultOpen modal={false} onOpenChange={handleOpenChange}>
          <Dialog.Portal>
            <Dialog.Popup>
              <button>Inside Button</button>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      fireEvent.pointerDown(screen.getByRole('button', { name: 'Inside Button' }), { button: 0 })
      expect(handleOpenChange).not.toHaveBeenCalled()
      expect(screen.getByRole('dialog')).toBeTruthy()
    })

    it('closes when the outside press targets document.body', () => {
      const handleOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Dialog.Root defaultOpen modal={false} onOpenChange={handleOpenChange}>
          <Dialog.Portal>
            <Dialog.Popup>Content</Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      fireEvent.pointerDown(document.body, { button: 0 })
      fireEvent.click(document.body)
      expect(handleOpenChange).toHaveBeenCalledTimes(1)
      expect(handleOpenChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.outsidePress)
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('closes via outside press when portaled into a shadow root and clicking backdrop', () => {
      const handleOpenChange = vi.fn<(...args: Array<any>) => any>()
      const host = document.createElement('div')
      document.body.append(host)
      const shadowRoot = host.attachShadow({ mode: 'open' })

      try {
        render(() => (
          <Dialog.Root defaultOpen modal onOpenChange={handleOpenChange}>
            <Dialog.Portal container={shadowRoot}>
              <Dialog.Backdrop data-testid="backdrop" />
              <Dialog.Popup>Shadow Content</Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        ))
        flush()

        const backdrop = shadowRoot.querySelector('[data-testid="backdrop"]') as HTMLElement
        expect(backdrop).not.toBeNull()

        fireEvent.pointerDown(backdrop, { button: 0 })
        expect(shadowRoot.querySelector('[role="dialog"]')).not.toBeNull()
        fireEvent.click(backdrop)
        flush()
        expect(shadowRoot.querySelector('[role="dialog"]')).toBeNull()
        expect(handleOpenChange).toHaveBeenCalledTimes(1)
        expect(handleOpenChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.outsidePress)
      } finally {
        host.remove()
      }
    })

    it('closes via outside press when portaled into a shadow root and pressing outside host', () => {
      const handleOpenChange = vi.fn<(...args: Array<any>) => any>()
      const host = document.createElement('div')
      document.body.append(host)
      const shadowRoot = host.attachShadow({ mode: 'open' })

      try {
        render(() => (
          <Dialog.Root defaultOpen modal={false} onOpenChange={handleOpenChange}>
            <Dialog.Portal container={shadowRoot}>
              <Dialog.Popup>Shadow Content</Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        ))
        flush()

        fireEvent.pointerDown(document.body, { button: 0 })
        fireEvent.click(document.body)
        flush()
        expect(shadowRoot.querySelector('[role="dialog"]')).toBeNull()
        expect(handleOpenChange).toHaveBeenCalledTimes(1)
      } finally {
        host.remove()
      }
    })
  })

  describe('nested and sibling dialogs', () => {
    it('closes the newest sibling dialog on Escape after an older one remounts its popup', async () => {
      const [popupKey, setPopupKey] = createSignal(0)
      render(() => (
        <>
          <Dialog.Root defaultOpen>
            <Dialog.Portal>
              <For each={[popupKey()]}>
                {() => <Dialog.Popup initialFocus={false} data-testid="a" />}
              </For>
            </Dialog.Portal>
          </Dialog.Root>
          <Dialog.Root defaultOpen>
            <Dialog.Portal>
              <Dialog.Popup initialFocus={false} data-testid="b" />
            </Dialog.Portal>
          </Dialog.Root>
        </>
      ))

      // Neither popup takes focus, so the remount can't move it and Escape reaches the document.
      const popupA = screen.getByTestId('a')
      setPopupKey(1)
      flush()
      expect(screen.getByTestId('a')).not.toBe(popupA)
      expect(document.activeElement).toBe(document.body)

      fireEvent.keyDown(document, { key: 'Escape' })

      await waitFor(() => {
        expect(screen.queryByTestId('b')).toBeNull()
      })
      expect(screen.queryByTestId('a')).not.toBeNull()
    })

    it('closes a popover opened during a nested dialog, not the parent, on Escape after the nested dialog closes', async () => {
      const onPopoverOpenChange = vi.fn<(...args: Array<any>) => any>()
      const [nestedOpen, setNestedOpen] = createSignal(true)
      const [popoverOpen, setPopoverOpen] = createSignal(false)

      // The parent dialog stops handling Escape while its nested dialog is open.
      render(() => (
        <>
          <Dialog.Root defaultOpen modal={false}>
            <Dialog.Portal>
              <Dialog.Popup initialFocus={false} data-testid="parent">
                <Dialog.Root open={nestedOpen()} modal={false}>
                  <Dialog.Portal>
                    <Dialog.Popup initialFocus={false} data-testid="nested" />
                  </Dialog.Portal>
                </Dialog.Root>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
          <Popover.Root open={popoverOpen()} onOpenChange={onPopoverOpenChange}>
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup initialFocus={false} data-testid="popover" />
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </>
      ))
      expect(screen.getByTestId('nested')).not.toBeNull()

      setPopoverOpen(true)
      flush()
      expect(screen.getByTestId('popover')).not.toBeNull()

      setNestedOpen(false)
      flush()
      await waitFor(() => {
        expect(screen.queryByTestId('nested')).toBeNull()
      })
      expect(document.activeElement).toBe(document.body)

      fireEvent.keyDown(document, { key: 'Escape' })

      expect(onPopoverOpenChange).toHaveBeenCalledTimes(1)
      expect(onPopoverOpenChange.mock.calls[0]?.[0]).toBe(false)
      expect(onPopoverOpenChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.escapeKey)
      expect(screen.queryByTestId('parent')).not.toBeNull()
    })

    it('tracks nested dialogs and closes only the top dialog on Escape', () => {
      render(() => (
        <Dialog.Root defaultOpen>
          <Dialog.Trigger>Outer</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Popup data-testid="outer-popup">
              <Dialog.Title>Outer Title</Dialog.Title>
              <Dialog.Root>
                <Dialog.Trigger>Open Inner</Dialog.Trigger>
                <Dialog.Portal>
                  <Dialog.Popup data-testid="inner-popup">
                    <Dialog.Title>Inner Title</Dialog.Title>
                  </Dialog.Popup>
                </Dialog.Portal>
              </Dialog.Root>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      const outerPopup = screen.getByTestId('outer-popup')
      expect(outerPopup.hasAttribute('data-nested-dialog-open')).toBe(false)

      fireEvent.click(screen.getByRole('button', { name: 'Open Inner' }))

      const innerPopup = screen.getByTestId('inner-popup')
      expect(innerPopup.hasAttribute('data-nested')).toBe(true)
      expect(outerPopup.hasAttribute('data-nested-dialog-open')).toBe(true)
      expect(outerPopup.style.getPropertyValue('--nested-dialogs')).toBe('1')

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByTestId('inner-popup')).toBeNull()
      expect(screen.getByTestId('outer-popup')).toBeTruthy()
      expect(outerPopup.hasAttribute('data-nested-dialog-open')).toBe(false)
    })

    it('tracks 3 levels of nested dialogs in --nested-dialogs', () => {
      render(() => (
        <Dialog.Root defaultOpen modal={false}>
          <Dialog.Portal>
            <Dialog.Popup data-testid="level-0">
              <Dialog.Root defaultOpen modal={false}>
                <Dialog.Portal>
                  <Dialog.Popup data-testid="level-1">
                    <Dialog.Root defaultOpen modal={false}>
                      <Dialog.Portal>
                        <Dialog.Popup data-testid="level-2">Level 2</Dialog.Popup>
                      </Dialog.Portal>
                    </Dialog.Root>
                  </Dialog.Popup>
                </Dialog.Portal>
              </Dialog.Root>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      expect(screen.getByTestId('level-0').style.getPropertyValue('--nested-dialogs')).toBe('1')
      expect(screen.getByTestId('level-1').style.getPropertyValue('--nested-dialogs')).toBe('1')
      expect(screen.getByTestId('level-2').style.getPropertyValue('--nested-dialogs')).toBe('')

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByTestId('level-2')).toBeNull()
      expect(screen.getByTestId('level-1')).toBeTruthy()
      expect(screen.getByTestId('level-1').style.getPropertyValue('--nested-dialogs')).toBe('')

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByTestId('level-1')).toBeNull()
      expect(screen.getByTestId('level-0')).toBeTruthy()
      expect(screen.getByTestId('level-0').style.getPropertyValue('--nested-dialogs')).toBe('')
    })

    it('does not dismiss outer modal dialog when pressing inside inner modal dialog', () => {
      const outerChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Dialog.Root defaultOpen onOpenChange={outerChange}>
          <Dialog.Portal>
            <Dialog.Popup data-testid="outer">
              <Dialog.Root>
                <Dialog.Trigger>Open Inner</Dialog.Trigger>
                <Dialog.Portal>
                  <Dialog.Popup data-testid="inner">
                    <button>Inner Action</button>
                  </Dialog.Popup>
                </Dialog.Portal>
              </Dialog.Root>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Open Inner' }))
      fireEvent.pointerDown(screen.getByRole('button', { name: 'Inner Action' }), { button: 0 })
      expect(outerChange).not.toHaveBeenCalled()
      expect(screen.getByTestId('outer')).toBeTruthy()
      expect(screen.getByTestId('inner')).toBeTruthy()
    })

    it('closes only the inner dialog when pressing outside while nested dialogs are open', () => {
      render(() => (
        <div>
          <button>Outside</button>
          <Dialog.Root defaultOpen modal={false}>
            <Dialog.Portal>
              <Dialog.Popup data-testid="outer">
                <Dialog.Root defaultOpen modal={false}>
                  <Dialog.Portal>
                    <Dialog.Popup data-testid="inner">Inner</Dialog.Popup>
                  </Dialog.Portal>
                </Dialog.Root>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      ))

      const outside = screen.getByRole('button', { name: 'Outside' })
      fireEvent.pointerDown(outside, { button: 0 })
      fireEvent.click(outside)
      expect(screen.queryByTestId('inner')).toBeNull()
      expect(screen.getByTestId('outer')).toBeTruthy()
    })

    it('closes one sibling dialog per Escape press when several open together', () => {
      render(() => (
        <div>
          <Dialog.Root defaultOpen modal={false}>
            <Dialog.Portal>
              <Dialog.Popup data-testid="dialog-1">First</Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
          <Dialog.Root defaultOpen modal={false}>
            <Dialog.Portal>
              <Dialog.Popup data-testid="dialog-2">Second</Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      ))

      expect(screen.getByTestId('dialog-1')).toBeTruthy()
      expect(screen.getByTestId('dialog-2')).toBeTruthy()

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByTestId('dialog-2')).toBeNull()
      expect(screen.getByTestId('dialog-1')).toBeTruthy()

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByTestId('dialog-1')).toBeNull()
    })

    it('dismisses non-nested sibling dialogs one by one on outside press', () => {
      render(() => (
        <div>
          <button>Outside</button>
          <Dialog.Root defaultOpen modal={false}>
            <Dialog.Portal>
              <Dialog.Popup data-testid="dialog-1">First</Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
          <Dialog.Root defaultOpen modal={false}>
            <Dialog.Portal>
              <Dialog.Popup data-testid="dialog-2">Second</Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      ))

      const outside = screen.getByRole('button', { name: 'Outside' })
      fireEvent.pointerDown(outside, { button: 0 })
      fireEvent.click(outside)
      expect(screen.queryByTestId('dialog-2')).toBeNull()
      expect(screen.getByTestId('dialog-1')).toBeTruthy()

      fireEvent.pointerDown(outside, { button: 0 })
      fireEvent.click(outside)
      expect(screen.queryByTestId('dialog-1')).toBeNull()
    })

    it('does not dismiss the dialog when dismissing outside a nested select popup', () => {
      render(() => (
        <Dialog.Root defaultOpen modal={false}>
          <Dialog.Portal>
            <Dialog.Popup data-testid="parent-dialog">
              <p>Dialog text</p>
              <Select.Root defaultOpen defaultValue="a">
                <Select.Trigger>
                  <Select.Value />
                </Select.Trigger>
                <Select.Portal>
                  <Select.Positioner>
                    <Select.Popup>
                      <Select.Item value="a">
                        <Select.ItemText>Alpha</Select.ItemText>
                      </Select.Item>
                    </Select.Popup>
                  </Select.Positioner>
                </Select.Portal>
              </Select.Root>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      expect(screen.getByRole('listbox')).toBeTruthy()
      fireEvent.pointerDown(screen.getByText('Dialog text'), { button: 0 })
      expect(screen.queryByRole('listbox')).toBeNull()
      expect(screen.getByTestId('parent-dialog')).toBeTruthy()
    })

    it('closes a nested popover on Escape without closing the parent dialog', () => {
      render(() => (
        <Dialog.Root defaultOpen modal={false}>
          <Dialog.Portal>
            <Dialog.Popup data-testid="parent-dialog">
              <Popover.Root defaultOpen>
                <Popover.Trigger>Open Popover</Popover.Trigger>
                <Popover.Portal>
                  <Popover.Positioner>
                    <Popover.Popup data-testid="nested-popover">Popover Body</Popover.Popup>
                  </Popover.Positioner>
                </Popover.Portal>
              </Popover.Root>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      expect(screen.getByTestId('nested-popover')).toBeTruthy()

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByTestId('nested-popover')).toBeNull()
      expect(screen.getByTestId('parent-dialog')).toBeTruthy()
    })

    it('supports nesting an AlertDialog inside a Dialog and closing inner first on Escape', () => {
      render(() => (
        <Dialog.Root defaultOpen modal={false}>
          <Dialog.Portal>
            <Dialog.Popup data-testid="parent-dialog">
              <AlertDialog.Root defaultOpen>
                <AlertDialog.Portal>
                  <AlertDialog.Popup data-testid="inner-alert">Confirm?</AlertDialog.Popup>
                </AlertDialog.Portal>
              </AlertDialog.Root>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      expect(screen.getByTestId('parent-dialog').hasAttribute('data-nested-dialog-open')).toBe(true)
      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByTestId('inner-alert')).toBeNull()
      expect(screen.getByTestId('parent-dialog')).toBeTruthy()
    })
  })

  describe('touch outside press', () => {
    it('closes on a single touch pointerdown and pointerup outside', () => {
      render(() => (
        <div>
          <button>Outside</button>
          <Dialog.Root defaultOpen modal={false}>
            <Dialog.Portal>
              <Dialog.Popup>Content</Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      ))

      const outside = screen.getByRole('button', { name: 'Outside' })
      const down = new Event('pointerdown', { bubbles: true })
      Object.assign(down, {
        button: 0,
        pointerType: 'touch',
        pointerId: 1,
        clientX: 0,
        clientY: 0,
      })
      const up = new Event('pointerup', { bubbles: true })
      Object.assign(up, { button: 0, pointerType: 'touch', pointerId: 1 })

      fireEvent(outside, down)
      fireEvent(outside, up)
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('does not close when another touch is still active on pointerup', () => {
      render(() => (
        <div>
          <button>Outside</button>
          <Dialog.Root defaultOpen modal={false}>
            <Dialog.Portal>
              <Dialog.Popup>Content</Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      ))

      const outside = screen.getByRole('button', { name: 'Outside' })
      const down1 = new Event('pointerdown', { bubbles: true })
      Object.assign(down1, {
        button: 0,
        pointerType: 'touch',
        pointerId: 1,
        clientX: 0,
        clientY: 0,
      })
      const down2 = new Event('pointerdown', { bubbles: true })
      Object.assign(down2, {
        button: 0,
        pointerType: 'touch',
        pointerId: 2,
        clientX: 10,
        clientY: 0,
      })
      const up1 = new Event('pointerup', { bubbles: true })
      Object.assign(up1, { button: 0, pointerType: 'touch', pointerId: 1 })
      const up2 = new Event('pointerup', { bubbles: true })
      Object.assign(up2, { button: 0, pointerType: 'touch', pointerId: 2 })

      fireEvent(outside, down1)
      fireEvent(outside, down2)
      fireEvent(outside, up1)
      expect(screen.getByRole('dialog')).toBeTruthy()

      fireEvent(outside, up2)
      expect(screen.getByRole('dialog')).toBeTruthy()
    })

    it('does not close when a touch is canceled before pointerup', () => {
      render(() => (
        <div>
          <button>Outside</button>
          <Dialog.Root defaultOpen modal={false}>
            <Dialog.Portal>
              <Dialog.Popup>Content</Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      ))

      const outside = screen.getByRole('button', { name: 'Outside' })
      const down = new Event('pointerdown', { bubbles: true })
      Object.assign(down, {
        button: 0,
        pointerType: 'touch',
        pointerId: 1,
        clientX: 0,
        clientY: 0,
      })
      const cancel = new Event('pointercancel', { bubbles: true })
      Object.assign(cancel, { pointerType: 'touch', pointerId: 1 })

      fireEvent(outside, down)
      fireEvent(outside, cancel)
      expect(screen.getByRole('dialog')).toBeTruthy()
    })
  })

  describe('prop: actionsRef and render customization', () => {
    it('supports controlled open, function class/style, ref composition, and render prop', () => {
      const [open, setOpen] = createSignal(false)
      let popupNode: HTMLElement | undefined

      render(() => (
        <Dialog.Root open={open()} onOpenChange={(next) => setOpen(next)} modal={false}>
          <Dialog.Trigger>Open</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Popup
              ref={(el) => {
                popupNode = el
              }}
              class={(state) => (state.open ? 'dialog-open' : 'dialog-closed')}
              style={(state) => ({ opacity: state.open ? '1' : '0' })}
              render={(props, state) => (
                <section {...props} data-custom-open={String(state.open)} />
              )}
            >
              Controlled Content
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Open' }))
      const dialog = screen.getByRole('dialog')
      expect(dialog.tagName).toBe('SECTION')
      expect(dialog).toBe(popupNode)
      expect(dialog.className).toContain('dialog-open')
      expect(dialog.style.opacity).toBe('1')
      expect(dialog.getAttribute('data-custom-open')).toBe('true')
    })

    it('calling actionsRef.close() when already closed is a safe no-op', () => {
      let actions: DialogRootActions | undefined
      const handleOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Dialog.Root
          modal={false}
          actionsRef={(a) => {
            actions = a
          }}
          onOpenChange={handleOpenChange}
        >
          <Dialog.Portal>
            <Dialog.Popup>Content</Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      actions?.close()
      flush()
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('renders children render function with payload=undefined when no handle is used', () => {
      render(() => (
        <Dialog.Root defaultOpen modal={false}>
          {({ payload }) => (
            <Dialog.Portal>
              <Dialog.Popup>
                <span data-testid="payload">
                  {payload === undefined ? 'none' : String(payload)}
                </span>
              </Dialog.Popup>
            </Dialog.Portal>
          )}
        </Dialog.Root>
      ))

      expect(screen.getByTestId('payload').textContent).toBe('none')
    })
  })
})

describe('audit regressions C3, C4, C5, C10', () => {
  it('c3: exempts Dialog.Viewport from scroll lock while still locking page and external scroll ancestors', () => {
    const externalScroller = document.createElement('div')
    externalScroller.style.overflowY = 'auto'
    document.body.append(externalScroller)
    const [open, setOpen] = createSignal(true)

    try {
      render(
        () => (
          <Dialog.Root open={open()} onOpenChange={setOpen}>
            <Dialog.Portal container={externalScroller}>
              <Dialog.Viewport data-testid="dialog-vp" style={{ 'overflow-y': 'auto' }}>
                <Dialog.Popup>Content</Dialog.Popup>
              </Dialog.Viewport>
            </Dialog.Portal>
          </Dialog.Root>
        ),
        { container: externalScroller },
      )
      flush()

      const vp = screen.getByTestId('dialog-vp')
      expect(vp.style.overflow).not.toBe('hidden')
      expect(vp.style.overflowY).toBe('auto')
      expect(externalScroller.style.overflow).toBe('hidden')

      setOpen(false)
      flush()
      expect(externalScroller.style.overflowY).toBe('auto')
    } finally {
      externalScroller.remove()
    }
  })

  it('c4: Dialog.Close emits close-press with preventUnmountOnClose and unmounts on actions.unmount()', () => {
    let actions: Dialog.Root.Actions | undefined
    const onOpenChangeComplete = vi.fn<(open: boolean) => void>()
    render(() => (
      <Dialog.Root
        defaultOpen
        actionsRef={(a) => {
          actions = a
        }}
        onOpenChange={(nextOpen, details) => {
          if (!nextOpen && details.reason === 'close-press') {
            details.preventUnmountOnClose()
          }
        }}
        onOpenChangeComplete={onOpenChangeComplete}
      >
        <Dialog.Portal>
          <Dialog.Popup data-testid="c4-popup">
            <Dialog.Close>Close</Dialog.Close>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))
    flush()

    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    flush()
    expect(screen.getByTestId('c4-popup')).toBeTruthy()
    expect(onOpenChangeComplete).not.toHaveBeenCalled()

    actions?.unmount()
    flush()
    expect(screen.queryByTestId('c4-popup')).toBeNull()
    expect(onOpenChangeComplete).toHaveBeenCalledTimes(1)
    expect(onOpenChangeComplete).toHaveBeenCalledWith(false)

    // Repeated unmount must not duplicate completion
    actions?.unmount()
    flush()
    expect(onOpenChangeComplete).toHaveBeenCalledTimes(1)
  })

  it('c5: closes modal=false Dialog with focus-out when focus moves outside, preserving external focus and respecting cancellation', () => {
    const onOpenChange = vi.fn<(...args: Array<any>) => any>()
    let cancelClose = true
    render(() => (
      <div>
        <button data-testid="outside-btn" type="button">
          Outside
        </button>
        <Dialog.Root
          defaultOpen
          modal={false}
          onOpenChange={(nextOpen, details) => {
            onOpenChange(nextOpen, details)
            if (!nextOpen && details.reason === 'focus-out' && cancelClose) {
              details.cancel()
            }
          }}
        >
          <Dialog.Portal>
            <Dialog.Popup data-testid="nonmodal-popup">
              <button type="button">Inside</button>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
    ))
    flush()

    const outside = screen.getByTestId('outside-btn')
    // Negative control: canceled focus-out keeps dialog open
    outside.focus()
    flush()
    expect(onOpenChange).toHaveBeenLastCalledWith(
      false,
      expect.objectContaining({ reason: 'focus-out' }),
    )
    expect(screen.getByTestId('nonmodal-popup')).toBeTruthy()

    // Accepted focus-out closes dialog and keeps focus on outside button
    cancelClose = false
    screen.getByRole('button', { name: 'Inside' }).focus()
    flush()
    outside.focus()
    flush()
    expect(screen.queryByTestId('nonmodal-popup')).toBeNull()
    expect(document.activeElement).toBe(outside)
  })

  it('c10: ignores infinite animations during exit teardown while waiting for finite exit animation', async () => {
    const [open, setOpen] = createSignal(true)
    const onOpenChangeComplete = vi.fn<(open: boolean) => void>()
    let resolveFinite!: () => void
    const finiteFinished = new Promise<void>((r) => {
      resolveFinite = r
    })
    const infiniteFinished = new Promise<void>(() => {})
    const originalGetAnimations = HTMLElement.prototype.getAnimations
    Object.defineProperty(HTMLElement.prototype, 'getAnimations', {
      configurable: true,
      writable: true,
      value(this: HTMLElement) {
        if (this.dataset.testid === 'c10-popup') {
          return [
            {
              effect: { getComputedTiming: () => ({ duration: 100, iterations: 1, endTime: 100 }) },
              finished: finiteFinished,
            },
            {
              effect: {
                getComputedTiming: () => ({
                  duration: 200,
                  iterations: Number.POSITIVE_INFINITY,
                  endTime: Number.POSITIVE_INFINITY,
                }),
              },
              finished: infiniteFinished,
            },
          ]
        }
        return []
      },
    })
    try {
      render(() => (
        <Dialog.Root
          open={open()}
          onOpenChange={setOpen}
          onOpenChangeComplete={onOpenChangeComplete}
        >
          <Dialog.Portal>
            <Dialog.Popup data-testid="c10-popup">Animated</Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))
      flush()

      setOpen(false)
      flush()
      // Wait for rAF exit frame
      await new Promise<void>((r) => {
        setTimeout(r, 40)
      })
      // Finite animation not yet resolved -> still mounted
      expect(screen.getByTestId('c10-popup')).toBeTruthy()

      // Resolve finite animation -> unmounts despite infinite background animation
      resolveFinite()
      await Promise.resolve()
      await new Promise<void>((r) => {
        setTimeout(r, 20)
      })
      flush()
      expect(screen.queryByTestId('c10-popup')).toBeNull()
      expect(onOpenChangeComplete).toHaveBeenCalledWith(false)
    } finally {
      if (originalGetAnimations === undefined) {
        delete (HTMLElement.prototype as { getAnimations?: unknown }).getAnimations
      } else {
        Object.defineProperty(HTMLElement.prototype, 'getAnimations', {
          configurable: true,
          writable: true,
          value: originalGetAnimations,
        })
      }
    }
  })
})

describe('interaction-aware initialFocus and finalFocus (C2)', () => {
  it('passes real interactionType to initialFocus/finalFocus and honors false return', () => {
    const seenInitial: Array<string> = []
    const seenFinal: Array<string> = []
    render(() => (
      <Dialog.Root>
        <Dialog.Trigger>Open</Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Popup
            initialFocus={(type) => {
              seenInitial.push(type)
              return false
            }}
            finalFocus={(type) => {
              seenFinal.push(type)
              return false
            }}
          >
            <input aria-label="Name" />
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Open' })
    trigger.focus()
    fireEvent.keyDown(trigger, { key: 'Enter' })
    fireEvent.click(trigger, { detail: 0 })

    expect(seenInitial).toEqual(['keyboard'])
    expect(document.activeElement).toBe(trigger)

    const outside = document.createElement('button')
    document.body.append(outside)
    outside.focus()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(seenFinal).toEqual(['keyboard'])
    expect(document.activeElement).toBe(outside)
    outside.remove()
  })

  it('defaults initial focus to popup on touch tap instead of first input, but focuses input on mouse click', () => {
    render(() => (
      <Dialog.Root>
        <Dialog.Trigger>Touch Open</Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Popup data-testid="dialog-popup">
            <input aria-label="First field" />
            <Dialog.Close>Close</Dialog.Close>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Touch Open' })
    fireEvent.pointerDown(trigger, { pointerType: 'touch' })
    fireEvent.click(trigger)
    expect(document.activeElement).toBe(screen.getByTestId('dialog-popup'))

    fireEvent.pointerDown(screen.getByRole('button', { name: 'Close' }), { pointerType: 'mouse' })
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))

    fireEvent.pointerDown(trigger, { pointerType: 'mouse' })
    fireEvent.click(trigger)
    expect(document.activeElement).toBe(screen.getByLabelText('First field'))
  })
})

describe('overlay review follow-ups (Dialog)', () => {
  it('coalesces nonmodal outside pointer press + focusin so canceling outside-press does not bypass via focus-out', () => {
    const reasons: Array<string> = []
    render(() => (
      <div>
        <button type="button" data-testid="outside-btn">
          Outside
        </button>
        <Dialog.Root
          modal={false}
          defaultOpen
          onOpenChange={(nextOpen, details) => {
            if (!nextOpen) {
              reasons.push(details.reason)
              if (details.reason === 'outside-press') {
                details.cancel()
              }
            }
          }}
        >
          <Dialog.Portal>
            <Dialog.Popup data-testid="nonmodal-popup">
              <button type="button">Inside</button>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
    ))

    const outside = screen.getByTestId('outside-btn')
    fireEvent.pointerDown(outside, { button: 0, pointerType: 'mouse' })
    outside.focus()
    fireEvent.focusIn(outside)
    fireEvent.pointerUp(outside, { button: 0, pointerType: 'mouse' })
    fireEvent.click(outside, { button: 0 })

    expect(reasons).toEqual(['outside-press'])
    expect(screen.queryByTestId('nonmodal-popup')).not.toBeNull()

    // Keyboard Tab outside still fires focus-out
    fireEvent.keyDown(document, { key: 'Tab' })
    fireEvent.focusIn(outside)
    expect(reasons).toEqual(['outside-press', 'focus-out'])
  })

  it('preserves pen modality across compatibility mousedown, yields empty modality on controlled open after Shift, and applies null=default / undefined=none for interaction callbacks', () => {
    const types: Array<string> = []
    render(() => (
      <Dialog.Root>
        <Dialog.Trigger>Pen Open</Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Popup
            data-testid="pen-popup"
            initialFocus={(type) => {
              types.push(type)
              return null
            }}
            finalFocus={(type) => {
              types.push(`close:${type}`)
              return undefined
            }}
          >
            <input aria-label="Pen field" />
            <Dialog.Close>Done</Dialog.Close>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Pen Open' })
    fireEvent.pointerDown(trigger, { pointerType: 'pen' })
    fireEvent.mouseDown(trigger)
    fireEvent.click(trigger)
    expect(types).toEqual(['pen'])
    // null returned from interaction callback uses default focus (first focusable input)
    expect(document.activeElement).toBe(screen.getByLabelText('Pen field'))

    // undefined returned from interaction callback suppresses finalFocus move
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(types).toEqual(['pen', 'close:keyboard'])
    expect(document.activeElement).not.toBe(trigger)
  })
})

describe('audit regression F12: modal Dialog ignores single-finger touch outside drag', () => {
  it('stays open on single-finger touch outside drag > 10px', () => {
    render(() => (
      <div>
        <button>Outside</button>
        <Dialog.Root defaultOpen modal>
          <Dialog.Portal>
            <Dialog.Backdrop data-testid="backdrop" />
            <Dialog.Popup data-testid="popup">Modal Dialog</Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
    ))

    const backdrop = screen.getByTestId('backdrop')
    fireEvent.pointerDown(backdrop, {
      button: 0,
      pointerId: 1,
      pointerType: 'touch',
      clientX: 10,
      clientY: 10,
    })
    fireEvent.pointerMove(backdrop, {
      pointerId: 1,
      pointerType: 'touch',
      clientX: 80,
      clientY: 80,
    })
    fireEvent.pointerUp(backdrop, {
      pointerId: 1,
      pointerType: 'touch',
      clientX: 80,
      clientY: 80,
    })
    expect(screen.queryByTestId('popup')).not.toBeNull()
  })

  it('f12: non-modal Dialog stays open when holding one finger inside and dragging a second finger outside', () => {
    render(() => (
      <div>
        <button data-testid="outside">Outside</button>
        <Dialog.Root defaultOpen modal={false}>
          <Dialog.Portal>
            <Dialog.Popup data-testid="popup">Non-modal Dialog</Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
    ))

    const popup = screen.getByTestId('popup')
    const outside = screen.getByTestId('outside')

    // Finger 1 holds inside popup
    fireEvent.pointerDown(popup, {
      button: 0,
      pointerId: 1,
      pointerType: 'touch',
      clientX: 100,
      clientY: 100,
    })
    // Finger 2 touches outside and drags 34px
    fireEvent.pointerDown(outside, {
      button: 0,
      pointerId: 2,
      pointerType: 'touch',
      clientX: 10,
      clientY: 10,
    })
    fireEvent.pointerMove(outside, {
      pointerId: 2,
      pointerType: 'touch',
      clientX: 44,
      clientY: 10,
    })
    fireEvent.pointerUp(outside, {
      pointerId: 2,
      pointerType: 'touch',
      clientX: 44,
      clientY: 10,
    })
    fireEvent.pointerUp(popup, {
      pointerId: 1,
      pointerType: 'touch',
      clientX: 100,
      clientY: 100,
    })
    expect(screen.queryByTestId('popup')).not.toBeNull()

    // Subsequent single-finger outside drag > 10px still dismisses non-modal Dialog
    fireEvent.pointerDown(outside, {
      button: 0,
      pointerId: 3,
      pointerType: 'touch',
      clientX: 10,
      clientY: 10,
    })
    fireEvent.pointerMove(outside, {
      pointerId: 3,
      pointerType: 'touch',
      clientX: 44,
      clientY: 10,
    })
    expect(screen.queryByTestId('popup')).toBeNull()
  })
})

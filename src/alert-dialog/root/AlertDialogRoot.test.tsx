import { fireEvent, render, screen } from '@solidjs/testing-library'
import { Show, createSignal, flush } from 'solid-js'
import { describe, expect, expectTypeOf, it, vi } from 'vitest'

import { Dialog } from '../../dialog'
import { useDialogContext } from '../../dialog/root/DialogRootContext'
import { REASONS } from '../../internals/reasons'
import {
  AlertDialog,
  AlertDialogBackdropDataAttributes,
  AlertDialogCloseDataAttributes,
  AlertDialogPopupCssVariables,
  AlertDialogPopupDataAttributes,
  AlertDialogTriggerDataAttributes,
  AlertDialogViewportDataAttributes,
} from '../index'
import type { AlertDialogRootActions } from '../index'

function AlertDialogStateProbe(props: { 'data-testid'?: string }) {
  const ctx = useDialogContext()
  return (
    <div
      data-testid={props['data-testid']}
      data-modal={String(ctx.modal())}
      data-disable-pointer-dismissal={String(ctx.disablePointerDismissal())}
      data-role={ctx.role()}
    />
  )
}

describe('alertDialog.Root', () => {
  it('renders ARIA attributes with role="alertdialog", aria-labelledby, and aria-describedby', () => {
    render(() => (
      <AlertDialog.Root open>
        <AlertDialog.Trigger>Open</AlertDialog.Trigger>
        <AlertDialog.Portal>
          <AlertDialog.Backdrop />
          <AlertDialog.Popup>
            <AlertDialog.Title>title text</AlertDialog.Title>
            <AlertDialog.Description>description text</AlertDialog.Description>
          </AlertDialog.Popup>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    ))

    const popup = screen.getByRole('alertdialog')
    expect(popup.getAttribute('aria-modal')).toBe('true')
    expect(popup.hasAttribute('data-open')).toBe(true)
    expect(screen.getByText('title text').getAttribute('id')).toBe(
      popup.getAttribute('aria-labelledby'),
    )
    expect(screen.getByText('description text').getAttribute('id')).toBe(
      popup.getAttribute('aria-describedby'),
    )

    const trigger = screen.getByRole('button', { name: 'Open', hidden: true })
    expect(trigger.getAttribute('aria-haspopup')).toBe('dialog')
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(trigger.getAttribute('aria-controls')).toBe(popup.id)
    expect(trigger.hasAttribute('data-popup-open')).toBe(true)
  })

  it('opens on trigger click and closes on Close button click', () => {
    const onOpenChange = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <AlertDialog.Root onOpenChange={onOpenChange}>
        <AlertDialog.Trigger>Discard draft</AlertDialog.Trigger>
        <AlertDialog.Portal>
          <AlertDialog.Backdrop data-testid="backdrop" />
          <AlertDialog.Viewport data-testid="viewport">
            <AlertDialog.Popup>
              <AlertDialog.Title>Discard draft?</AlertDialog.Title>
              <AlertDialog.Description>You cannot undo this action.</AlertDialog.Description>
              <AlertDialog.Close>Cancel</AlertDialog.Close>
            </AlertDialog.Popup>
          </AlertDialog.Viewport>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Discard draft' })
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(trigger.getAttribute('aria-expanded')).toBe('false')

    fireEvent.click(trigger)
    const popup = screen.getByRole('alertdialog')
    expect(screen.getByTestId('viewport').contains(popup)).toBe(true)
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(onOpenChange.mock.calls[0]?.[0]).toBe(true)
    expect(onOpenChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.triggerPress)

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(onOpenChange).toHaveBeenCalledTimes(2)
    expect(onOpenChange.mock.calls[1]?.[0]).toBe(false)
    expect(onOpenChange.mock.calls[1]?.[1]?.reason).toBe(REASONS.closePress)
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
  })

  describe('prop: onOpenChange', () => {
    it('ignores outside pointer presses and backdrop clicks', () => {
      const handleOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <div>
          <button type="button">Outside</button>
          <AlertDialog.Root defaultOpen onOpenChange={handleOpenChange}>
            <AlertDialog.Trigger>Open</AlertDialog.Trigger>
            <AlertDialog.Portal>
              <AlertDialog.Backdrop data-testid="backdrop" />
              <AlertDialog.Popup>
                <AlertDialog.Title>Confirm</AlertDialog.Title>
                <AlertDialog.Close>Close</AlertDialog.Close>
              </AlertDialog.Popup>
            </AlertDialog.Portal>
          </AlertDialog.Root>
        </div>
      ))

      const backdrop = screen.getByTestId('backdrop')
      fireEvent.pointerDown(backdrop, { button: 0 })
      fireEvent.pointerUp(backdrop, { button: 0 })
      fireEvent.click(backdrop)

      const outside = screen.getByRole('button', { name: 'Outside', hidden: true })
      fireEvent.pointerDown(outside, { button: 0 })
      fireEvent.pointerUp(outside, { button: 0 })
      fireEvent.click(outside)

      expect(handleOpenChange).not.toHaveBeenCalled()
      expect(screen.queryByRole('alertdialog')).not.toBeNull()
    })

    it('closes on Escape and supports cancelable onOpenChange', () => {
      const reasons: Array<string> = []
      let shouldCancel = true

      render(() => (
        <AlertDialog.Root
          defaultOpen
          onOpenChange={(_nextOpen, details) => {
            reasons.push(details.reason)
            if (shouldCancel) {
              details.cancel()
            }
          }}
        >
          <AlertDialog.Portal>
            <AlertDialog.Popup>
              <AlertDialog.Title>Confirm</AlertDialog.Title>
            </AlertDialog.Popup>
          </AlertDialog.Portal>
        </AlertDialog.Root>
      ))

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(reasons).toEqual([REASONS.escapeKey])
      expect(screen.queryByRole('alertdialog')).not.toBeNull()

      shouldCancel = false
      fireEvent.keyDown(document, { key: 'Escape' })
      expect(reasons).toEqual([REASONS.escapeKey, REASONS.escapeKey])
      expect(screen.queryByRole('alertdialog')).toBeNull()
    })

    it('supports controlled mode and keeps data-popup-open and handle.isOpen when close is vetoed', () => {
      const handle = AlertDialog.createHandle()
      const [open, setOpen] = createSignal(false)

      render(() => (
        <AlertDialog.Root
          handle={handle}
          open={open()}
          onOpenChange={(nextOpen) => {
            if (nextOpen) {
              setOpen(true)
            }
          }}
        >
          <AlertDialog.Trigger>Open</AlertDialog.Trigger>
          <AlertDialog.Portal>
            <AlertDialog.Popup>
              <AlertDialog.Title>Confirm</AlertDialog.Title>
              <AlertDialog.Close>Cancel</AlertDialog.Close>
            </AlertDialog.Popup>
          </AlertDialog.Portal>
        </AlertDialog.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Open' })
      fireEvent.click(trigger)

      const popup = screen.getByRole('alertdialog')
      expect(trigger.hasAttribute('data-popup-open')).toBe(true)
      expect(handle.isOpen).toBe(true)

      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))

      expect(popup.hasAttribute('data-open')).toBe(true)
      expect(trigger.hasAttribute('data-popup-open')).toBe(true)
      expect(handle.isOpen).toBe(true)
    })
  })

  it('supports imperative close via actionsRef', () => {
    let actions: AlertDialogRootActions | undefined

    render(() => (
      <AlertDialog.Root
        defaultOpen
        actionsRef={(a) => {
          actions = a
        }}
      >
        <AlertDialog.Portal>
          <AlertDialog.Popup>Content</AlertDialog.Popup>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    ))

    expect(screen.queryByRole('alertdialog')).not.toBeNull()
    actions?.close()
    flush()
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })

  it('renders a viewport containing the alertdialog popup', () => {
    render(() => (
      <AlertDialog.Root open>
        <AlertDialog.Portal>
          <AlertDialog.Viewport data-testid="viewport">
            <AlertDialog.Popup>Dialog</AlertDialog.Popup>
          </AlertDialog.Viewport>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    ))

    expect(screen.getByTestId('viewport').contains(screen.getByRole('alertdialog'))).toBe(true)
  })

  describe('nesting', () => {
    it('coordinates nesting when AlertDialog is nested inside Dialog', () => {
      render(() => (
        <Dialog.Root defaultOpen>
          <Dialog.Portal>
            <Dialog.Popup data-testid="parent-dialog">
              <Dialog.Title>Parent Dialog</Dialog.Title>
              <AlertDialog.Root>
                <AlertDialog.Trigger>Delete item</AlertDialog.Trigger>
                <AlertDialog.Portal>
                  <AlertDialog.Backdrop data-testid="child-backdrop" forceRender />
                  <AlertDialog.Popup data-testid="child-alert">
                    <AlertDialog.Title>Are you sure?</AlertDialog.Title>
                    <AlertDialog.Close>Cancel</AlertDialog.Close>
                  </AlertDialog.Popup>
                </AlertDialog.Portal>
              </AlertDialog.Root>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      const parentDialog = screen.getByTestId('parent-dialog')
      expect(parentDialog.getAttribute('role')).toBe('dialog')
      expect(parentDialog.hasAttribute('data-nested-dialog-open')).toBe(false)

      fireEvent.click(screen.getByRole('button', { name: 'Delete item' }))

      const childAlert = screen.getByTestId('child-alert')
      expect(childAlert.getAttribute('role')).toBe('alertdialog')
      expect(childAlert.hasAttribute('data-nested')).toBe(true)
      expect(parentDialog.hasAttribute('data-nested-dialog-open')).toBe(true)
      expect(parentDialog.style.getPropertyValue('--nested-dialogs')).toBe('1')

      // Clicking child backdrop does NOT dismiss the nested AlertDialog.
      fireEvent.pointerDown(screen.getByTestId('child-backdrop'), { button: 0 })
      expect(screen.queryByTestId('child-alert')).not.toBeNull()

      // Escape dismisses only the top AlertDialog first.
      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByTestId('child-alert')).toBeNull()
      expect(screen.queryByTestId('parent-dialog')).not.toBeNull()
      expect(parentDialog.hasAttribute('data-nested-dialog-open')).toBe(false)

      // Next Escape dismisses the parent Dialog.
      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByTestId('parent-dialog')).toBeNull()
    })

    it('coordinates nesting when AlertDialog is nested inside another AlertDialog', () => {
      render(() => (
        <AlertDialog.Root defaultOpen>
          <AlertDialog.Portal>
            <AlertDialog.Popup data-testid="outer-alert">
              <AlertDialog.Title>Outer Alert</AlertDialog.Title>
              <AlertDialog.Root>
                <AlertDialog.Trigger>Open Inner</AlertDialog.Trigger>
                <AlertDialog.Portal>
                  <AlertDialog.Popup data-testid="inner-alert">
                    <AlertDialog.Title>Inner Alert</AlertDialog.Title>
                  </AlertDialog.Popup>
                </AlertDialog.Portal>
              </AlertDialog.Root>
            </AlertDialog.Popup>
          </AlertDialog.Portal>
        </AlertDialog.Root>
      ))

      const outer = screen.getByTestId('outer-alert')
      fireEvent.click(screen.getByRole('button', { name: 'Open Inner' }))

      const inner = screen.getByTestId('inner-alert')
      expect(inner.hasAttribute('data-nested')).toBe(true)
      expect(outer.hasAttribute('data-nested-dialog-open')).toBe(true)
      expect(outer.style.getPropertyValue('--nested-dialogs')).toBe('1')

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByTestId('inner-alert')).toBeNull()
      expect(screen.queryByTestId('outer-alert')).not.toBeNull()
      expect(outer.hasAttribute('data-nested-dialog-open')).toBe(false)
    })
  })

  describe('detached triggers and handle', () => {
    it('synchronizes trigger ARIA attributes when initially open with a handle', () => {
      const handle = AlertDialog.createHandle()

      render(() => (
        <AlertDialog.Root handle={handle} defaultOpen defaultTriggerId="trigger">
          <AlertDialog.Trigger id="trigger">Open</AlertDialog.Trigger>
          <AlertDialog.Portal>
            <AlertDialog.Popup>Dialog</AlertDialog.Popup>
          </AlertDialog.Portal>
        </AlertDialog.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Open', hidden: true })
      const popup = screen.getByRole('alertdialog')

      expect(trigger.getAttribute('aria-expanded')).toBe('true')
      expect(trigger.getAttribute('aria-controls')).toBe(popup.getAttribute('id'))
    })

    it('synchronizes detached trigger ARIA attributes when initially open with a handle', () => {
      const handle = AlertDialog.createHandle()

      render(() => (
        <>
          <AlertDialog.Trigger handle={handle} id="trigger">
            Open
          </AlertDialog.Trigger>
          <AlertDialog.Root handle={handle} defaultOpen defaultTriggerId="trigger">
            <AlertDialog.Portal>
              <AlertDialog.Popup>Dialog</AlertDialog.Popup>
            </AlertDialog.Portal>
          </AlertDialog.Root>
        </>
      ))

      const trigger = screen.getByRole('button', { name: 'Open', hidden: true })
      const popup = screen.getByRole('alertdialog')

      expect(trigger.getAttribute('aria-expanded')).toBe('true')
      expect(trigger.getAttribute('aria-controls')).toBe(popup.getAttribute('id'))
      expect(handle.isOpen).toBe(true)
    })

    it('opens with distinct typed payloads from detached triggers and supports imperative handle methods', () => {
      const handle = AlertDialog.createHandle<{ item: string }>()

      render(() => (
        <div>
          <AlertDialog.Trigger handle={handle} id="t1" payload={{ item: 'Draft A' }}>
            Delete A
          </AlertDialog.Trigger>
          <AlertDialog.Trigger handle={handle} id="t2" payload={{ item: 'Draft B' }}>
            Delete B
          </AlertDialog.Trigger>
          <AlertDialog.Root handle={handle}>
            {({ payload }) => (
              <AlertDialog.Portal>
                <AlertDialog.Popup>
                  <AlertDialog.Title data-testid="title">
                    {payload ? `Delete ${payload.item}?` : 'Delete?'}
                  </AlertDialog.Title>
                  <AlertDialog.Close>Cancel</AlertDialog.Close>
                </AlertDialog.Popup>
              </AlertDialog.Portal>
            )}
          </AlertDialog.Root>
        </div>
      ))

      const t1 = screen.getByRole('button', { name: 'Delete A' })
      const t2 = screen.getByRole('button', { name: 'Delete B' })

      fireEvent.click(t1)
      expect(handle.isOpen).toBe(true)
      expect(t1.getAttribute('aria-expanded')).toBe('true')
      expect(t2.getAttribute('aria-expanded')).toBe('false')
      expect(screen.getByTestId('title').textContent).toBe('Delete Draft A?')

      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
      expect(handle.isOpen).toBe(false)

      handle.open('t2')
      flush()
      expect(handle.isOpen).toBe(true)
      expect(t2.getAttribute('aria-expanded')).toBe('true')
      expect(screen.getByTestId('title').textContent).toBe('Delete Draft B?')

      handle.close()
      flush()
      expect(handle.isOpen).toBe(false)

      handle.openWithPayload({ item: 'Programmatic' })
      flush()
      expect(handle.isOpen).toBe(true)
      expect(screen.getByTestId('title').textContent).toBe('Delete Programmatic?')
    })

    it('does not re-render inactive detached triggers when the popup opens and closes', () => {
      const handle = AlertDialog.createHandle()
      const bystander = { renders: 0 }

      render(() => (
        <div>
          <AlertDialog.Trigger handle={handle} id="trigger-1">
            Trigger 1
          </AlertDialog.Trigger>
          <AlertDialog.Trigger
            handle={handle}
            id="trigger-2"
            render={(props) => {
              bystander.renders += 1
              return <button {...props} />
            }}
          >
            Trigger 2
          </AlertDialog.Trigger>
          <AlertDialog.Root handle={handle}>
            <AlertDialog.Portal>
              <AlertDialog.Popup data-testid="popup">
                <AlertDialog.Close>Close</AlertDialog.Close>
              </AlertDialog.Popup>
            </AlertDialog.Portal>
          </AlertDialog.Root>
        </div>
      ))

      const trigger = screen.getByRole('button', { name: 'Trigger 1' })

      bystander.renders = 0
      fireEvent.click(trigger)
      expect(screen.getByTestId('popup')).toBeTruthy()
      expect(trigger.getAttribute('aria-expanded')).toBe('true')
      fireEvent.click(screen.getByRole('button', { name: 'Close' }))
      expect(screen.queryByTestId('popup')).toBeNull()
      expect(trigger.getAttribute('aria-expanded')).toBe('false')

      fireEvent.click(trigger)
      expect(screen.getByTestId('popup')).toBeTruthy()
      fireEvent.click(screen.getByRole('button', { name: 'Close' }))
      expect(screen.queryByTestId('popup')).toBeNull()

      expect(bystander.renders).toBe(0)
    })

    it('rewires the trigger and keeps pointer dismissal disabled after the root remounts while open', () => {
      const testDialog = AlertDialog.createHandle()
      const [mounted, setMounted] = createSignal(true)

      render(() => (
        <div>
          <AlertDialog.Trigger handle={testDialog} id="trigger">
            Trigger
          </AlertDialog.Trigger>
          <Show when={!mounted()}>
            <button type="button" onClick={() => setMounted(true)}>
              Remount root
            </button>
          </Show>
          <Show when={mounted()}>
            <AlertDialog.Root handle={testDialog}>
              <AlertDialog.Portal>
                <AlertDialog.Backdrop data-testid="backdrop" />
                <AlertDialog.Popup>
                  Alert dialog content
                  <button type="button" onClick={() => setMounted(false)}>
                    Unmount root
                  </button>
                </AlertDialog.Popup>
              </AlertDialog.Portal>
            </AlertDialog.Root>
          </Show>
        </div>
      ))

      const trigger = screen.getByRole('button', { name: 'Trigger' })
      fireEvent.click(trigger)

      let popup = screen.getByRole('alertdialog')
      expect(trigger.getAttribute('aria-controls')).toBe(popup.getAttribute('id'))

      fireEvent.click(screen.getByRole('button', { name: 'Unmount root' }))
      expect(screen.queryByRole('alertdialog')).toBeNull()

      fireEvent.click(screen.getByRole('button', { name: 'Remount root' }))
      expect(screen.queryByRole('alertdialog')).toBeNull()

      fireEvent.click(trigger)
      popup = screen.getByRole('alertdialog')
      expect(trigger.getAttribute('aria-controls')).toBe(popup.getAttribute('id'))

      fireEvent.pointerDown(screen.getByTestId('backdrop'), { button: 0 })
      expect(screen.queryByRole('alertdialog')).not.toBeNull()
      expect(testDialog.isOpen).toBe(true)
    })

    it('enforces alert dialog state for handle-backed roots', () => {
      const handle = AlertDialog.createHandle()

      render(() => (
        <>
          <AlertDialog.Trigger handle={handle}>Open</AlertDialog.Trigger>
          <AlertDialog.Root handle={handle}>
            <AlertDialogStateProbe data-testid="alert-dialog-state" />
            <AlertDialog.Portal>
              <AlertDialog.Backdrop data-testid="backdrop" />
              <AlertDialog.Popup>Content</AlertDialog.Popup>
            </AlertDialog.Portal>
          </AlertDialog.Root>
        </>
      ))

      const probe = screen.getByTestId('alert-dialog-state')
      expect(probe.getAttribute('data-modal')).toBe('true')
      expect(probe.getAttribute('data-disable-pointer-dismissal')).toBe('true')
      expect(probe.getAttribute('data-role')).toBe('alertdialog')

      fireEvent.click(screen.getByRole('button', { name: 'Open' }))
      expect(screen.queryByRole('alertdialog')).not.toBeNull()
      expect(handle.isOpen).toBe(true)

      fireEvent.pointerDown(screen.getByTestId('backdrop'), { button: 0 })
      expect(screen.queryByRole('alertdialog')).not.toBeNull()
      expect(handle.isOpen).toBe(true)
    })
  })

  it('exports matching data attribute and CSS variable namespaces', () => {
    expect(AlertDialogTriggerDataAttributes.popupOpen).toBe('data-popup-open')
    expect(AlertDialogTriggerDataAttributes.disabled).toBe('data-disabled')
    expect(AlertDialogPopupDataAttributes.open).toBe('data-open')
    expect(AlertDialogPopupDataAttributes.closed).toBe('data-closed')
    expect(AlertDialogPopupDataAttributes.nested).toBe('data-nested')
    expect(AlertDialogPopupDataAttributes.nestedDialogOpen).toBe('data-nested-dialog-open')
    expect(AlertDialogPopupCssVariables.nestedDialogs).toBe('--nested-dialogs')
    expect(AlertDialogBackdropDataAttributes.open).toBe('data-open')
    expect(AlertDialogViewportDataAttributes.nested).toBe('data-nested')
    expect(AlertDialogCloseDataAttributes.disabled).toBe('data-disabled')
  })

  it('enforces nominal handle typing between DialogHandle and AlertDialogHandle', () => {
    const alertHandle = AlertDialog.createHandle<number>()
    const dialogHandle = Dialog.createHandle<number>()

    // Valid typed usage
    const valid = () => (
      <>
        <AlertDialog.Trigger handle={alertHandle} payload={42}>
          Open
        </AlertDialog.Trigger>
        <AlertDialog.Root handle={alertHandle}>
          {({ payload }) => {
            expectTypeOf(payload).toEqualTypeOf<number | undefined>()
            return null
          }}
        </AlertDialog.Root>
      </>
    )

    // Invalid cross-handle & payload usage (type-checked at compile time)
    const invalid = () => (
      <>
        {/* @ts-expect-error The handle requires a number payload, not a string. */}
        <AlertDialog.Trigger handle={alertHandle} payload="invalid" />
        {/* @ts-expect-error Dialog handles cannot be used for alert dialogs. */}
        <AlertDialog.Root handle={dialogHandle} />
        {/* @ts-expect-error Dialog handles cannot be used for alert dialog triggers. */}
        <AlertDialog.Trigger handle={dialogHandle} />
      </>
    )

    expect(typeof valid).toBe('function')
    expect(typeof invalid).toBe('function')
  })
})

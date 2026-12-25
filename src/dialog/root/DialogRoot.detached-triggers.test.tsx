import { fireEvent, render, screen } from '@solidjs/testing-library'
import { Show, createEffect, createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { REASONS } from '../../internals/reasons'
import { Popover } from '../../popover'
import { Dialog } from '../index'

describe('dialog.Root detached triggers and handle', () => {
  it('opens and closes a dialog from detached triggers with distinct payloads', () => {
    const handle = Dialog.createHandle<string>()

    render(() => (
      <div>
        <Dialog.Trigger handle={handle} id="t1" payload="First Payload">
          Open 1
        </Dialog.Trigger>
        <Dialog.Trigger handle={handle} id="t2" payload="Second Payload">
          Open 2
        </Dialog.Trigger>
        <Dialog.Root handle={handle} modal={false}>
          {({ payload }) => (
            <Dialog.Portal>
              <Dialog.Popup>
                <span data-testid="payload">{payload}</span>
                <Dialog.Close>Close</Dialog.Close>
              </Dialog.Popup>
            </Dialog.Portal>
          )}
        </Dialog.Root>
      </div>
    ))

    const t1 = screen.getByRole('button', { name: 'Open 1' })
    const t2 = screen.getByRole('button', { name: 'Open 2' })

    expect(handle.isOpen).toBe(false)
    expect(t1.getAttribute('aria-expanded')).toBe('false')
    expect(t2.getAttribute('aria-expanded')).toBe('false')

    fireEvent.click(t1)
    expect(handle.isOpen).toBe(true)
    expect(t1.getAttribute('aria-expanded')).toBe('true')
    expect(t2.getAttribute('aria-expanded')).toBe('false')
    expect(screen.getByTestId('payload').textContent).toBe('First Payload')

    fireEvent.click(t2)
    expect(handle.isOpen).toBe(true)
    expect(t1.getAttribute('aria-expanded')).toBe('false')
    expect(t2.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByTestId('payload').textContent).toBe('Second Payload')

    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(handle.isOpen).toBe(false)
    expect(t2.getAttribute('aria-expanded')).toBe('false')
  })

  it('toggles closed when clicking the currently active detached trigger again', () => {
    const handle = Dialog.createHandle<string>()

    render(() => (
      <div>
        <Dialog.Trigger handle={handle} id="t1" payload="One">
          Open 1
        </Dialog.Trigger>
        <Dialog.Root handle={handle} modal={false} disablePointerDismissal>
          <Dialog.Portal>
            <Dialog.Popup>Content</Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
    ))

    const t1 = screen.getByRole('button', { name: 'Open 1' })
    fireEvent.click(t1)
    expect(handle.isOpen).toBe(true)
    expect(screen.getByRole('dialog')).toBeTruthy()

    fireEvent.click(t1)
    expect(handle.isOpen).toBe(false)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('sets aria-controls and data-popup-open only on the active detached trigger', () => {
    const handle = Dialog.createHandle<string>()

    render(() => (
      <div>
        <Dialog.Trigger handle={handle} id="t1">
          Trigger 1
        </Dialog.Trigger>
        <Dialog.Trigger handle={handle} id="t2">
          Trigger 2
        </Dialog.Trigger>
        <Dialog.Root handle={handle} modal={false}>
          <Dialog.Portal>
            <Dialog.Popup id="detached-popup">Content</Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
    ))

    const t1 = screen.getByRole('button', { name: 'Trigger 1' })
    const t2 = screen.getByRole('button', { name: 'Trigger 2' })

    expect(t1.hasAttribute('aria-controls')).toBe(false)
    expect(t2.hasAttribute('aria-controls')).toBe(false)

    fireEvent.click(t1)
    expect(t1.getAttribute('aria-controls')).toBe('detached-popup')
    expect(t1.hasAttribute('data-popup-open')).toBe(true)
    expect(t2.hasAttribute('aria-controls')).toBe(false)
    expect(t2.hasAttribute('data-popup-open')).toBe(false)

    fireEvent.click(t2)
    expect(t1.hasAttribute('aria-controls')).toBe(false)
    expect(t1.hasAttribute('data-popup-open')).toBe(false)
    expect(t2.getAttribute('aria-controls')).toBe('detached-popup')
    expect(t2.hasAttribute('data-popup-open')).toBe(true)
  })

  it('ignores clicks on a disabled detached trigger', () => {
    const handle = Dialog.createHandle<string>()

    render(() => (
      <div>
        <Dialog.Trigger handle={handle} id="t1" disabled payload="Blocked">
          Disabled Trigger
        </Dialog.Trigger>
        <Dialog.Root handle={handle} modal={false}>
          <Dialog.Portal>
            <Dialog.Popup>Content</Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
    ))

    const t1 = screen.getByRole<HTMLButtonElement>('button', { name: 'Disabled Trigger' })
    expect(t1.disabled).toBe(true)
    expect(t1.hasAttribute('data-disabled')).toBe(true)

    fireEvent.click(t1)
    expect(handle.isOpen).toBe(false)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('supports non-native detached trigger with Enter and Space keyboard activation', () => {
    const handle = Dialog.createHandle<string>()

    render(() => (
      <div>
        <Dialog.Trigger
          handle={handle}
          id="t1"
          render={(p) => <span {...p} />}
          nativeButton={false}
          payload="Keyboard"
        >
          Custom Trigger
        </Dialog.Trigger>
        <Dialog.Root handle={handle} modal={false} disablePointerDismissal>
          {({ payload }) => (
            <Dialog.Portal>
              <Dialog.Popup>
                <span data-testid="payload">{payload}</span>
              </Dialog.Popup>
            </Dialog.Portal>
          )}
        </Dialog.Root>
      </div>
    ))

    const trigger = screen.getByRole('button', { name: 'Custom Trigger' })
    expect(trigger.tagName).toBe('SPAN')
    expect(trigger.getAttribute('tabindex')).toBe('0')

    fireEvent.keyDown(trigger, { key: 'Enter' })
    expect(handle.isOpen).toBe(true)
    expect(screen.getByTestId('payload').textContent).toBe('Keyboard')

    fireEvent.keyDown(trigger, { key: ' ' })
    expect(handle.isOpen).toBe(false)
  })

  it('keeps the payload reactive while open', () => {
    const handle = Dialog.createHandle<number>()
    const [count, setCount] = createSignal(1)

    render(() => (
      <div>
        <Dialog.Trigger handle={handle} id="counter" payload={count()}>
          Open
        </Dialog.Trigger>
        <Dialog.Root handle={handle} modal={false}>
          {({ payload }) => (
            <Dialog.Portal>
              <Dialog.Popup>
                <span data-testid="payload">{payload}</span>
              </Dialog.Popup>
            </Dialog.Portal>
          )}
        </Dialog.Root>
      </div>
    ))

    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
    expect(screen.getByTestId('payload').textContent).toBe('1')

    setCount(2)
    flush()
    expect(screen.getByTestId('payload').textContent).toBe('2')
  })

  it('keeps object payloads reactive while open', () => {
    const handle = Dialog.createHandle<{ label: string }>()
    const [label, setLabel] = createSignal('Initial')

    render(() => (
      <div>
        <Dialog.Trigger handle={handle} id="obj" payload={{ label: label() }}>
          Open
        </Dialog.Trigger>
        <Dialog.Root handle={handle} modal={false}>
          {({ payload }) => (
            <Dialog.Portal>
              <Dialog.Popup>
                <span data-testid="payload">{payload?.label}</span>
              </Dialog.Popup>
            </Dialog.Portal>
          )}
        </Dialog.Root>
      </div>
    ))

    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
    expect(screen.getByTestId('payload').textContent).toBe('Initial')

    setLabel('Updated')
    flush()
    expect(screen.getByTestId('payload').textContent).toBe('Updated')
  })

  it('does not let an inactive detached trigger payload update overwrite the active payload', () => {
    const handle = Dialog.createHandle<string>()
    const [inactivePayload, setInactivePayload] = createSignal('B1')

    render(() => (
      <div>
        <Dialog.Trigger handle={handle} id="t1" payload="A1">
          Open A
        </Dialog.Trigger>
        <Dialog.Trigger handle={handle} id="t2" payload={inactivePayload()}>
          Open B
        </Dialog.Trigger>
        <Dialog.Root handle={handle} modal={false}>
          {({ payload }) => (
            <Dialog.Portal>
              <Dialog.Popup>
                <span data-testid="payload">{payload}</span>
              </Dialog.Popup>
            </Dialog.Portal>
          )}
        </Dialog.Root>
      </div>
    ))

    fireEvent.click(screen.getByRole('button', { name: 'Open A' }))
    expect(screen.getByTestId('payload').textContent).toBe('A1')

    setInactivePayload('B2')
    flush()
    expect(screen.getByTestId('payload').textContent).toBe('A1')
  })

  describe('inactive trigger stability', () => {
    it('keeps bystander triggers inactive when opening and closing via another trigger', () => {
      const handle = Dialog.createHandle<void>()

      render(() => (
        <div>
          <Dialog.Trigger handle={handle} id="t1">
            Trigger 1
          </Dialog.Trigger>
          <Dialog.Trigger handle={handle} id="t2">
            Trigger 2
          </Dialog.Trigger>
          <Dialog.Trigger handle={handle} id="t3">
            Trigger 3
          </Dialog.Trigger>
          <Dialog.Root handle={handle} modal={false}>
            <Dialog.Portal>
              <Dialog.Popup data-testid="popup">Content</Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      ))

      const t1 = screen.getByRole('button', { name: 'Trigger 1' })
      const t3 = screen.getByRole('button', { name: 'Trigger 3' })

      fireEvent.click(t1)
      expect(t1.getAttribute('aria-expanded')).toBe('true')
      expect(t3.getAttribute('aria-expanded')).toBe('false')
      expect(t3.hasAttribute('data-popup-open')).toBe(false)

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByTestId('popup')).toBeNull()
      expect(t1.getAttribute('aria-expanded')).toBe('false')
      expect(t3.getAttribute('aria-expanded')).toBe('false')
    })

    it('keeps bystander triggers inactive when moving popup between trigger 1 and trigger 2', () => {
      const handle = Dialog.createHandle<void>()

      render(() => (
        <div>
          <Dialog.Trigger handle={handle} id="t1">
            Trigger 1
          </Dialog.Trigger>
          <Dialog.Trigger handle={handle} id="t2">
            Trigger 2
          </Dialog.Trigger>
          <Dialog.Trigger handle={handle} id="t3">
            Trigger 3
          </Dialog.Trigger>
          <Dialog.Root handle={handle} modal={false}>
            <Dialog.Portal>
              <Dialog.Popup data-testid="popup">Content</Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      ))

      const t1 = screen.getByRole('button', { name: 'Trigger 1' })
      const t2 = screen.getByRole('button', { name: 'Trigger 2' })
      const t3 = screen.getByRole('button', { name: 'Trigger 3' })

      handle.open('t1')
      flush()
      expect(t1.getAttribute('aria-expanded')).toBe('true')
      expect(t3.getAttribute('aria-expanded')).toBe('false')

      handle.open('t2')
      flush()
      expect(t1.getAttribute('aria-expanded')).toBe('false')
      expect(t2.getAttribute('aria-expanded')).toBe('true')
      expect(t3.getAttribute('aria-expanded')).toBe('false')

      handle.close()
      flush()
      expect(t2.getAttribute('aria-expanded')).toBe('false')
      expect(t3.getAttribute('aria-expanded')).toBe('false')
    })
  })

  it('closes a non-modal dialog on Escape from an inactive detached trigger', () => {
    const handle = Dialog.createHandle<void>()

    render(() => (
      <div>
        <Dialog.Trigger handle={handle} id="t1">
          Trigger 1
        </Dialog.Trigger>
        <Dialog.Trigger handle={handle} id="t2">
          Trigger 2
        </Dialog.Trigger>
        <Dialog.Root handle={handle} modal={false}>
          <Dialog.Portal>
            <Dialog.Popup data-testid="dialog">Dialog</Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
    ))

    fireEvent.click(screen.getByRole('button', { name: 'Trigger 1' }))
    expect(screen.getByTestId('dialog')).toBeTruthy()

    const t2 = screen.getByRole('button', { name: 'Trigger 2' })
    t2.focus()
    fireEvent.keyDown(t2, { key: 'Escape', bubbles: true })
    expect(screen.queryByTestId('dialog')).toBeNull()
  })

  it('closes a nonmodal dialog on Escape from an inactive trigger inside a popover on every open', () => {
    const dialog = Dialog.createHandle<void>()

    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Trigger>Popover trigger</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup data-testid="popover">
              <Dialog.Root handle={dialog} modal={false}>
                <Dialog.Trigger handle={dialog} id="dt1">
                  Dialog trigger 1
                </Dialog.Trigger>
                <Dialog.Trigger handle={dialog} id="dt2">
                  Dialog trigger 2
                </Dialog.Trigger>
                <Dialog.Portal>
                  <Dialog.Popup data-testid="dialog">Dialog</Dialog.Popup>
                </Dialog.Portal>
              </Dialog.Root>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    for (let i = 0; i < 2; i += 1) {
      fireEvent.click(screen.getByRole('button', { name: 'Dialog trigger 1' }))
      expect(screen.getByTestId('dialog')).toBeTruthy()

      const t2 = screen.getByRole('button', { name: 'Dialog trigger 2' })
      t2.focus()
      fireEvent.keyDown(t2, { key: 'Escape', bubbles: true })

      expect(screen.queryByTestId('dialog')).toBeNull()
      expect(screen.getByTestId('popover')).toBeTruthy()
    }
  })

  it('opens a handle-backed dialog as topmost over a dialog that opened while it was closed', () => {
    const help = Dialog.createHandle<void>()

    render(() => (
      <Dialog.Root handle={help} modal={false}>
        <Dialog.Portal>
          <Dialog.Backdrop data-testid="help-backdrop" />
          <Dialog.Popup data-testid="help">Help</Dialog.Popup>
        </Dialog.Portal>
        <Dialog.Root modal={false}>
          <Dialog.Trigger>Open section</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Popup data-testid="section">
              <Dialog.Trigger handle={help}>Open help</Dialog.Trigger>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      </Dialog.Root>
    ))

    fireEvent.click(screen.getByRole('button', { name: 'Open section' }))
    expect(screen.getByTestId('section')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Open help' }))
    expect(screen.getByTestId('help')).toBeTruthy()

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByTestId('help')).toBeNull()
    expect(screen.getByTestId('section')).toBeTruthy()
  })

  it('updates parent nested state each time a handle-backed nested dialog opens and closes', () => {
    const handle = Dialog.createHandle<void>()

    render(() => (
      <div>
        <Dialog.Trigger handle={handle} id="nested-trigger">
          Open Nested
        </Dialog.Trigger>
        <Dialog.Root defaultOpen modal={false}>
          <Dialog.Portal>
            <Dialog.Popup data-testid="parent-popup">
              Parent
              <Dialog.Root handle={handle} modal={false}>
                <Dialog.Portal>
                  <Dialog.Popup data-testid="nested-popup">
                    Nested
                    <Dialog.Close>Close Nested</Dialog.Close>
                  </Dialog.Popup>
                </Dialog.Portal>
              </Dialog.Root>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
    ))

    const parent = screen.getByTestId('parent-popup')
    expect(parent.hasAttribute('data-nested-dialog-open')).toBe(false)

    for (let i = 0; i < 2; i += 1) {
      fireEvent.click(screen.getByRole('button', { name: 'Open Nested' }))
      expect(parent.hasAttribute('data-nested-dialog-open')).toBe(true)
      expect(parent.style.getPropertyValue('--nested-dialogs')).toBe('1')

      fireEvent.click(screen.getByRole('button', { name: 'Close Nested' }))
      expect(parent.hasAttribute('data-nested-dialog-open')).toBe(false)
      expect(parent.style.getPropertyValue('--nested-dialogs')).toBe('')
    }
  })

  it('keeps parent nested state when a closed handle-backed nested dialog mounts alongside an open nested dialog', () => {
    const handle = Dialog.createHandle<void>()

    render(() => (
      <Dialog.Root defaultOpen modal={false}>
        <Dialog.Portal>
          <Dialog.Popup data-testid="parent">
            <Dialog.Root defaultOpen modal={false}>
              <Dialog.Portal>
                <Dialog.Popup data-testid="nested">Nested</Dialog.Popup>
              </Dialog.Portal>
            </Dialog.Root>
            <Dialog.Root handle={handle} modal={false}>
              <Dialog.Portal>
                <Dialog.Popup>Closed</Dialog.Popup>
              </Dialog.Portal>
            </Dialog.Root>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))

    expect(screen.getByTestId('nested')).toBeTruthy()
    expect(screen.getByTestId('parent').hasAttribute('data-nested-dialog-open')).toBe(true)
    expect(screen.getByTestId('parent').style.getPropertyValue('--nested-dialogs')).toBe('1')
  })

  describe('prop: defaultTriggerId and triggerId', () => {
    it('opens paired with defaultTriggerId when defaultOpen is true', () => {
      const handle = Dialog.createHandle<string>()

      render(() => (
        <div>
          <Dialog.Trigger handle={handle} id="t1" payload="Payload 1">
            Trigger 1
          </Dialog.Trigger>
          <Dialog.Trigger handle={handle} id="t2" payload="Payload 2">
            Trigger 2
          </Dialog.Trigger>
          <Dialog.Root handle={handle} defaultOpen defaultTriggerId="t2" modal={false}>
            {({ payload }) => (
              <Dialog.Portal>
                <Dialog.Popup>
                  <span data-testid="payload">{payload}</span>
                </Dialog.Popup>
              </Dialog.Portal>
            )}
          </Dialog.Root>
        </div>
      ))
      flush()

      expect(screen.getByRole('button', { name: 'Trigger 1' }).getAttribute('aria-expanded')).toBe(
        'false',
      )
      expect(screen.getByRole('button', { name: 'Trigger 2' }).getAttribute('aria-expanded')).toBe(
        'true',
      )
      expect(screen.getByTestId('payload').textContent).toBe('Payload 2')
    })

    it('supports controlled triggerId switching between detached triggers', () => {
      const handle = Dialog.createHandle<string>()
      const [triggerId, setTriggerId] = createSignal<string | null>('t1')

      render(() => (
        <div>
          <Dialog.Trigger handle={handle} id="t1" payload="First">
            Trigger 1
          </Dialog.Trigger>
          <Dialog.Trigger handle={handle} id="t2" payload="Second">
            Trigger 2
          </Dialog.Trigger>
          <Dialog.Root handle={handle} open triggerId={triggerId()} modal={false}>
            {({ payload }) => (
              <Dialog.Portal>
                <Dialog.Popup>
                  <span data-testid="payload">{payload}</span>
                </Dialog.Popup>
              </Dialog.Portal>
            )}
          </Dialog.Root>
        </div>
      ))
      flush()

      expect(screen.getByRole('button', { name: 'Trigger 1' }).getAttribute('aria-expanded')).toBe(
        'true',
      )
      expect(screen.getByTestId('payload').textContent).toBe('First')

      setTriggerId('t2')
      flush()
      expect(screen.getByRole('button', { name: 'Trigger 1' }).getAttribute('aria-expanded')).toBe(
        'false',
      )
      expect(screen.getByRole('button', { name: 'Trigger 2' }).getAttribute('aria-expanded')).toBe(
        'true',
      )
      expect(screen.getByTestId('payload').textContent).toBe('Second')
    })
  })

  describe('imperative actions on the handle', () => {
    it('supports imperative open(triggerId), open(null), openWithPayload(), and close()', () => {
      const handle = Dialog.createHandle<string>()

      render(() => (
        <div>
          <Dialog.Trigger handle={handle} id="t1" payload="Trigger 1">
            Open 1
          </Dialog.Trigger>
          <Dialog.Root handle={handle} modal={false}>
            {({ payload }) => (
              <Dialog.Portal>
                <Dialog.Popup>
                  <span data-testid="payload">{payload ?? 'none'}</span>
                </Dialog.Popup>
              </Dialog.Portal>
            )}
          </Dialog.Root>
        </div>
      ))

      const t1 = screen.getByRole('button', { name: 'Open 1' })

      handle.open('t1')
      flush()
      expect(handle.isOpen).toBe(true)
      expect(t1.getAttribute('aria-expanded')).toBe('true')
      expect(screen.getByTestId('payload').textContent).toBe('Trigger 1')

      handle.close()
      flush()
      expect(handle.isOpen).toBe(false)

      handle.openWithPayload('Programmatic')
      flush()
      expect(handle.isOpen).toBe(true)
      expect(t1.getAttribute('aria-expanded')).toBe('false')
      expect(screen.getByTestId('payload').textContent).toBe('Programmatic')

      handle.close()
      flush()
      expect(handle.isOpen).toBe(false)
    })

    it('opens without associating any trigger when handle.open(null) is called', () => {
      const handle = Dialog.createHandle<string>()
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <div>
          <Dialog.Trigger handle={handle} id="t1" payload="Trigger 1">
            Open 1
          </Dialog.Trigger>
          <Dialog.Root handle={handle} modal={false} onOpenChange={onOpenChange}>
            <Dialog.Portal>
              <Dialog.Popup>Content</Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      ))

      handle.open(null)
      flush()

      expect(handle.isOpen).toBe(true)
      expect(screen.getByRole('button', { name: 'Open 1' }).getAttribute('aria-expanded')).toBe(
        'false',
      )
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(onOpenChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.imperativeAction)
      expect(onOpenChange.mock.calls[0]?.[1]?.trigger).toBeUndefined()
    })

    it('opens without associating a trigger when handle.open() is called with an unknown trigger id', () => {
      const handle = Dialog.createHandle<string>()

      render(() => (
        <div>
          <Dialog.Trigger handle={handle} id="t1">
            Open 1
          </Dialog.Trigger>
          <Dialog.Root handle={handle} modal={false}>
            <Dialog.Portal>
              <Dialog.Popup>Content</Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      ))

      handle.open('non-existent')
      flush()

      expect(handle.isOpen).toBe(true)
      expect(screen.getByRole('dialog')).toBeTruthy()
      expect(screen.getByRole('button', { name: 'Open 1' }).getAttribute('aria-expanded')).toBe(
        'false',
      )
    })

    it('reports the trigger element in onOpenChange when opened via handle.open(triggerId)', () => {
      const handle = Dialog.createHandle<string>()
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <div>
          <Dialog.Trigger handle={handle} id="t1" payload="One">
            Open 1
          </Dialog.Trigger>
          <Dialog.Root handle={handle} modal={false} onOpenChange={onOpenChange}>
            <Dialog.Portal>
              <Dialog.Popup>Content</Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      ))

      const t1 = screen.getByRole('button', { name: 'Open 1' })
      handle.open('t1')
      flush()

      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(onOpenChange.mock.calls[0]?.[0]).toBe(true)
      expect(onOpenChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.imperativeAction)
      expect(onOpenChange.mock.calls[0]?.[1]?.trigger).toBe(t1)
    })

    it('does not associate the only rendered trigger when opened with openWithPayload', () => {
      const handle = Dialog.createHandle<number>()

      render(() => (
        <div>
          <Dialog.Trigger handle={handle} id="only-trigger" payload={1}>
            Only Trigger
          </Dialog.Trigger>
          <Dialog.Root handle={handle} modal={false}>
            {({ payload }) => (
              <Dialog.Portal>
                <Dialog.Popup>
                  <span data-testid="payload">{payload}</span>
                </Dialog.Popup>
              </Dialog.Portal>
            )}
          </Dialog.Root>
        </div>
      ))

      const trigger = screen.getByRole('button', { name: 'Only Trigger' })
      handle.openWithPayload(42)
      flush()

      expect(screen.getByTestId('payload').textContent).toBe('42')
      expect(trigger.getAttribute('aria-expanded')).toBe('false')
      expect(trigger.hasAttribute('data-popup-open')).toBe(false)
    })

    it('does not let a trigger that mounts while open replace the programmatic payload', () => {
      const handle = Dialog.createHandle<number>()
      const [showTrigger, setShowTrigger] = createSignal(false)

      render(() => (
        <div>
          <Show when={showTrigger()}>
            <Dialog.Trigger handle={handle} id="late-trigger" payload={99}>
              Late Trigger
            </Dialog.Trigger>
          </Show>
          <Dialog.Root handle={handle} modal={false}>
            {({ payload }) => (
              <Dialog.Portal>
                <Dialog.Popup>
                  <span data-testid="payload">{payload}</span>
                </Dialog.Popup>
              </Dialog.Portal>
            )}
          </Dialog.Root>
        </div>
      ))

      handle.openWithPayload(7)
      flush()
      expect(screen.getByTestId('payload').textContent).toBe('7')

      setShowTrigger(true)
      flush()
      expect(screen.getByTestId('payload').textContent).toBe('7')
      expect(
        screen.getByRole('button', { name: 'Late Trigger' }).getAttribute('aria-expanded'),
      ).toBe('false')
    })

    it('keeps the programmatic payload when a controlled dialog declines a close request', () => {
      const handle = Dialog.createHandle<string>()
      const [open, setOpen] = createSignal(false)

      render(() => (
        <Dialog.Root
          handle={handle}
          open={open()}
          onOpenChange={(nextOpen) => {
            if (nextOpen) {
              setOpen(true)
            }
          }}
          modal={false}
        >
          {({ payload }) => (
            <Dialog.Portal>
              <Dialog.Popup>
                <span data-testid="payload">{payload}</span>
                <Dialog.Close>Close</Dialog.Close>
              </Dialog.Popup>
            </Dialog.Portal>
          )}
        </Dialog.Root>
      ))

      handle.openWithPayload('Preserved')
      flush()
      expect(screen.getByTestId('payload').textContent).toBe('Preserved')

      fireEvent.click(screen.getByRole('button', { name: 'Close' }))
      flush()
      expect(screen.getByRole('dialog')).toBeTruthy()
      expect(screen.getByTestId('payload').textContent).toBe('Preserved')
    })

    it('stops resolving handle-A triggers after the root switches to handle B', () => {
      const handleA = Dialog.createHandle<string>()
      const handleB = Dialog.createHandle<string>()
      const [activeHandle, setActiveHandle] = createSignal(handleA)

      render(() => (
        <div>
          <Dialog.Trigger handle={handleA} id="t-a" payload="A">
            Trigger A
          </Dialog.Trigger>
          <Dialog.Trigger handle={handleB} id="t-b" payload="B">
            Trigger B
          </Dialog.Trigger>
          <Dialog.Root handle={activeHandle()} modal={false}>
            {({ payload }) => (
              <Dialog.Portal>
                <Dialog.Popup>
                  <span data-testid="payload">{payload}</span>
                </Dialog.Popup>
              </Dialog.Portal>
            )}
          </Dialog.Root>
        </div>
      ))

      setActiveHandle(handleB)
      flush()

      handleA.open('t-a')
      flush()
      expect(screen.queryByRole('dialog')).toBeNull()

      handleB.open('t-b')
      flush()
      expect(screen.getByTestId('payload').textContent).toBe('B')
    })

    it('associates an imperative open-by-id with a persistent detached trigger after the root remounts', () => {
      const handle = Dialog.createHandle<string>()
      const [mounted, setMounted] = createSignal(true)

      render(() => (
        <div>
          <Dialog.Trigger handle={handle} id="persistent" payload="Persistent Payload">
            Persistent Trigger
          </Dialog.Trigger>
          <Show when={mounted()}>
            <Dialog.Root handle={handle} modal={false}>
              {({ payload }) => (
                <Dialog.Portal>
                  <Dialog.Popup>
                    <span data-testid="payload">{payload}</span>
                  </Dialog.Popup>
                </Dialog.Portal>
              )}
            </Dialog.Root>
          </Show>
        </div>
      ))

      setMounted(false)
      flush()
      setMounted(true)
      flush()

      handle.open('persistent')
      flush()

      expect(handle.isOpen).toBe(true)
      expect(screen.getByTestId('payload').textContent).toBe('Persistent Payload')
      expect(
        screen.getByRole('button', { name: 'Persistent Trigger' }).getAttribute('aria-expanded'),
      ).toBe('true')
    })

    it('respects onOpenChange cancellation on imperative handle.open() and handle.close()', () => {
      const handle = Dialog.createHandle<string>()
      let blockChanges = true

      render(() => (
        <Dialog.Root
          handle={handle}
          modal={false}
          onOpenChange={(_open, details) => {
            if (blockChanges) {
              details.cancel()
            }
          }}
        >
          <Dialog.Portal>
            <Dialog.Popup>Content</Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      handle.open(null)
      flush()
      expect(handle.isOpen).toBe(false)

      blockChanges = false
      handle.open(null)
      flush()
      expect(handle.isOpen).toBe(true)

      blockChanges = true
      handle.close()
      flush()
      expect(handle.isOpen).toBe(true)
    })
  })

  describe('handle-backed root ownership', () => {
    it('ignores openWithPayload() after the root unmounts and keeps the remounted root without payload', () => {
      const handle = Dialog.createHandle<string>()
      const [mounted, setMounted] = createSignal(true)

      render(() => (
        <Show when={mounted()}>
          <Dialog.Root handle={handle} modal={false}>
            {({ payload }) => (
              <Dialog.Portal>
                <Dialog.Popup>
                  <span data-testid="payload">{payload ?? 'empty'}</span>
                </Dialog.Popup>
              </Dialog.Portal>
            )}
          </Dialog.Root>
        </Show>
      ))

      setMounted(false)
      flush()
      handle.openWithPayload('Stale')
      expect(handle.isOpen).toBe(false)

      setMounted(true)
      flush()
      expect(handle.isOpen).toBe(false)
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('supports opening with payload from a descendant effect on initial mount', () => {
      const handle = Dialog.createHandle<string>()

      function AutoOpener() {
        createEffect(
          () => true,
          () => {
            handle.openWithPayload('Auto Opened')
          },
        )
        return null
      }

      render(() => (
        <Dialog.Root handle={handle} modal={false}>
          {({ payload }) => (
            <>
              <AutoOpener />
              <Dialog.Portal>
                <Dialog.Popup>
                  <span data-testid="payload">{payload}</span>
                </Dialog.Popup>
              </Dialog.Portal>
            </>
          )}
        </Dialog.Root>
      ))

      expect(handle.isOpen).toBe(true)
      expect(screen.getByTestId('payload').textContent).toBe('Auto Opened')
    })

    it('supports opening with open(null) from a descendant effect on initial mount', () => {
      const handle = Dialog.createHandle<void>()

      function AutoOpener() {
        createEffect(
          () => true,
          () => {
            handle.open(null)
          },
        )
        return null
      }

      render(() => (
        <Dialog.Root handle={handle} modal={false}>
          <AutoOpener />
          <Dialog.Portal>
            <Dialog.Popup>Auto Dialog</Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      expect(handle.isOpen).toBe(true)
      expect(screen.getByRole('dialog').textContent).toBe('Auto Dialog')
    })

    it('supports closing from a descendant effect on an initially open root', () => {
      const handle = Dialog.createHandle<void>()

      function AutoCloser() {
        createEffect(
          () => true,
          () => {
            handle.close()
          },
        )
        return null
      }

      render(() => (
        <Dialog.Root handle={handle} defaultOpen modal={false}>
          <AutoCloser />
          <Dialog.Portal>
            <Dialog.Popup>Should Close</Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      expect(handle.isOpen).toBe(false)
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('hands off control between multiple roots sharing one handle and restores on unmount', () => {
      const handle = Dialog.createHandle<string>()
      const [showSecond, setShowSecond] = createSignal(false)
      const [showFirst, setShowFirst] = createSignal(true)

      render(() => (
        <div>
          <Show when={showFirst()}>
            <Dialog.Root handle={handle} modal={false}>
              <Dialog.Portal>
                <Dialog.Popup data-testid="root-1">Root 1</Dialog.Popup>
              </Dialog.Portal>
            </Dialog.Root>
          </Show>
          <Show when={showSecond()}>
            <Dialog.Root handle={handle} modal={false}>
              <Dialog.Portal>
                <Dialog.Popup data-testid="root-2">Root 2</Dialog.Popup>
              </Dialog.Portal>
            </Dialog.Root>
          </Show>
        </div>
      ))

      setShowSecond(true)
      flush()

      handle.open(null)
      flush()
      expect(screen.getByTestId('root-2')).toBeTruthy()
      expect(screen.queryByTestId('root-1')).toBeNull()

      setShowFirst(false)
      flush()
      expect(handle.isOpen).toBe(true)

      handle.close()
      flush()
      expect(handle.isOpen).toBe(false)

      setShowFirst(true)
      flush()
      setShowSecond(false)
      flush()
      handle.open(null)
      flush()
      expect(screen.getByTestId('root-1')).toBeTruthy()
    })

    it('keeps a handle-backed dialog open and controllable across handle swaps on a live root', () => {
      const handleA = Dialog.createHandle<void>()
      const handleB = Dialog.createHandle<void>()
      const [activeHandle, setActiveHandle] = createSignal(handleA)

      render(() => (
        <div>
          <Dialog.Trigger handle={activeHandle()} id="trigger">
            Trigger
          </Dialog.Trigger>
          <Dialog.Root handle={activeHandle()} modal={false} disablePointerDismissal>
            <Dialog.Portal>
              <Dialog.Popup>Dialog Content</Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Trigger' }))
      expect(screen.getByRole('dialog')).toBeTruthy()
      expect(handleA.isOpen).toBe(true)

      setActiveHandle(handleB)
      flush()
      expect(screen.getByRole('dialog')).toBeTruthy()
      expect(handleB.isOpen).toBe(true)
      expect(handleA.isOpen).toBe(false)

      setActiveHandle(handleA)
      flush()
      expect(screen.getByRole('dialog')).toBeTruthy()
      expect(handleA.isOpen).toBe(true)
      expect(handleB.isOpen).toBe(false)

      handleA.close()
      flush()
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('attaches and detaches a handle when the prop toggles on a live root', () => {
      const handle = Dialog.createHandle<void>()
      const [attached, setAttached] = createSignal(false)

      render(() => (
        <div>
          <Dialog.Trigger handle={handle} id="trigger">
            Trigger
          </Dialog.Trigger>
          <Dialog.Root
            handle={attached() ? handle : undefined}
            modal={false}
            disablePointerDismissal
          >
            <Dialog.Portal>
              <Dialog.Popup>Dialog Content</Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      ))

      handle.open('trigger')
      flush()
      expect(handle.isOpen).toBe(false)
      expect(screen.queryByRole('dialog')).toBeNull()

      setAttached(true)
      flush()
      handle.open('trigger')
      flush()
      expect(handle.isOpen).toBe(true)
      expect(screen.getByRole('dialog')).toBeTruthy()

      setAttached(false)
      flush()
      expect(handle.isOpen).toBe(false)
      expect(screen.getByRole('dialog')).toBeTruthy()
    })

    it('attaches fresh root state when the root remounts after being unmounted while open', () => {
      const handle = Dialog.createHandle<string>()
      const [mounted, setMounted] = createSignal(true)

      render(() => (
        <div>
          <Dialog.Trigger handle={handle} id="t1" payload="Fresh">
            Trigger
          </Dialog.Trigger>
          <Show when={mounted()}>
            <Dialog.Root handle={handle} modal={false}>
              {({ payload }) => (
                <Dialog.Portal>
                  <Dialog.Popup>
                    <span data-testid="payload">{payload ?? 'none'}</span>
                  </Dialog.Popup>
                </Dialog.Portal>
              )}
            </Dialog.Root>
          </Show>
        </div>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Trigger' }))
      expect(handle.isOpen).toBe(true)

      setMounted(false)
      flush()
      expect(handle.isOpen).toBe(false)

      setMounted(true)
      flush()
      expect(handle.isOpen).toBe(false)
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(screen.getByRole('button', { name: 'Trigger' }).getAttribute('aria-expanded')).toBe(
        'false',
      )
    })

    it('notifies persistent detached triggers after attaching fresh root state on remount', () => {
      const handle = Dialog.createHandle<string>()
      const [mounted, setMounted] = createSignal(true)

      render(() => (
        <div>
          <Dialog.Trigger handle={handle} id="t1" payload="Click Payload">
            Trigger
          </Dialog.Trigger>
          <Show when={mounted()}>
            <Dialog.Root handle={handle} modal={false}>
              {({ payload }) => (
                <Dialog.Portal>
                  <Dialog.Popup>
                    <span data-testid="payload">{payload}</span>
                  </Dialog.Popup>
                </Dialog.Portal>
              )}
            </Dialog.Root>
          </Show>
        </div>
      ))

      setMounted(false)
      flush()
      setMounted(true)
      flush()

      const trigger = screen.getByRole('button', { name: 'Trigger' })
      fireEvent.click(trigger)
      flush()

      expect(handle.isOpen).toBe(true)
      expect(trigger.getAttribute('aria-expanded')).toBe('true')
      expect(screen.getByTestId('payload').textContent).toBe('Click Payload')
    })

    it('resets stale payload when a handle-backed root remounts', () => {
      const handle = Dialog.createHandle<number>()
      const [mounted, setMounted] = createSignal(true)

      render(() => (
        <Show when={mounted()}>
          <Dialog.Root handle={handle} modal={false}>
            {({ payload }) => (
              <>
                <span data-testid="payload">{payload ?? 'No payload'}</span>
                <Dialog.Portal>
                  <Dialog.Popup>Content</Dialog.Popup>
                </Dialog.Portal>
              </>
            )}
          </Dialog.Root>
        </Show>
      ))

      handle.openWithPayload(42)
      flush()
      expect(screen.getByTestId('payload').textContent).toBe('42')

      setMounted(false)
      flush()
      setMounted(true)
      flush()

      expect(handle.isOpen).toBe(false)
      expect(screen.getByTestId('payload').textContent).toBe('No payload')
    })

    it('attaches a fresh root store when the handle prop changes to a previously dirtied handle', () => {
      const handleA = Dialog.createHandle<number>()
      const handleB = Dialog.createHandle<number>()
      const [phase, setPhase] = createSignal<'dirty' | 'main'>('dirty')
      const [activeHandle, setActiveHandle] = createSignal(handleA)

      render(() => (
        <Show
          when={phase() === 'dirty'}
          fallback={
            <div>
              <Dialog.Trigger handle={activeHandle()} id="trigger" payload={1}>
                Trigger
              </Dialog.Trigger>
              <Dialog.Root handle={activeHandle()} modal={false}>
                {({ payload }) => (
                  <>
                    <span data-testid="payload">{payload ?? 'No payload'}</span>
                    <Dialog.Portal>
                      <Dialog.Popup>Main Dialog</Dialog.Popup>
                    </Dialog.Portal>
                  </>
                )}
              </Dialog.Root>
            </div>
          }
        >
          <Dialog.Root handle={handleB} modal={false}>
            {({ payload }) => (
              <>
                <span data-testid="dirty-payload">{payload ?? 'No payload'}</span>
                <Dialog.Portal>
                  <Dialog.Popup>Dirty Dialog</Dialog.Popup>
                </Dialog.Portal>
              </>
            )}
          </Dialog.Root>
        </Show>
      ))

      handleB.openWithPayload(8)
      flush()
      expect(screen.getByTestId('dirty-payload').textContent).toBe('8')

      setPhase('main')
      flush()
      expect(handleB.isOpen).toBe(false)

      setActiveHandle(handleB)
      flush()
      expect(handleB.isOpen).toBe(false)
      expect(screen.getByTestId('payload').textContent).toBe('No payload')

      fireEvent.click(screen.getByRole('button', { name: 'Trigger' }))
      flush()
      expect(screen.getByRole('dialog').textContent).toBe('Main Dialog')
      expect(screen.getByTestId('payload').textContent).toBe('1')
    })

    it('updates handle.isOpen when closed via outside press', () => {
      const handle = Dialog.createHandle<void>()

      render(() => (
        <div>
          <button>Outside</button>
          <Dialog.Trigger handle={handle} id="t1">
            Open
          </Dialog.Trigger>
          <Dialog.Root handle={handle} modal={false}>
            <Dialog.Portal>
              <Dialog.Popup>Content</Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Open' }))
      expect(handle.isOpen).toBe(true)

      const outside = screen.getByRole('button', { name: 'Outside' })
      fireEvent.pointerDown(outside, { button: 0 })
      fireEvent.click(outside)
      expect(handle.isOpen).toBe(false)
      expect(screen.getByRole('button', { name: 'Open' }).getAttribute('aria-expanded')).toBe(
        'false',
      )
    })
  })
})

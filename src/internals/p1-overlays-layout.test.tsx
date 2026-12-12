import { fireEvent, render, screen } from '@solidjs/testing-library'
import { flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { AlertDialog } from '../alert-dialog'
import { Dialog } from '../dialog'
import { Popover } from '../popover'
import { PreviewCard } from '../preview-card'
import { Resizable } from '../resizable'
import { ScrollArea } from '../scroll-area'

describe('p1 Overlays & Layout', () => {
  describe('dialog & AlertDialog overlay policy', () => {
    it('supports independent closeOnEscape, closeOnOutsidePress, and preventScroll on Dialog', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => void>()
      render(() => (
        <Dialog.Root
          defaultOpen
          modal={false}
          preventScroll
          closeOnEscape={false}
          closeOnOutsidePress={false}
          onOpenChange={onOpenChange}
        >
          <Dialog.Portal>
            <Dialog.Popup data-testid="dialog-popup">
              <button type="button">Inside</button>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      expect(screen.getByTestId('dialog-popup')).toBeTruthy()
      fireEvent.keyDown(document, { key: 'Escape' })
      flush()
      expect(onOpenChange).not.toHaveBeenCalled()

      fireEvent.pointerDown(document.body)
      fireEvent.pointerUp(document.body)
      fireEvent.click(document.body)
      flush()
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('keeps AlertDialog modal and non-dismissible by outside press', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => void>()
      render(() => (
        <AlertDialog.Root defaultOpen onOpenChange={onOpenChange}>
          <AlertDialog.Portal>
            <AlertDialog.Popup data-testid="alert-popup">
              <AlertDialog.Title>Confirm</AlertDialog.Title>
            </AlertDialog.Popup>
          </AlertDialog.Portal>
        </AlertDialog.Root>
      ))

      const popup = screen.getByTestId('alert-popup')
      expect(popup.getAttribute('role')).toBe('alertdialog')
      expect(popup.getAttribute('aria-modal')).toBe('true')

      fireEvent.pointerDown(document.body)
      fireEvent.pointerUp(document.body)
      fireEvent.click(document.body)
      flush()
      expect(onOpenChange).not.toHaveBeenCalled()
    })
  })

  describe('popover policy & disabled', () => {
    it('respects root disabled, closeOnEscape={false}, and closeOnOutsidePress={false}', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => void>()
      const first = render(() => (
        <Popover.Root disabled onOpenChange={onOpenChange}>
          <Popover.Trigger data-testid="disabled-trigger">Open</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const trigger = screen.getByTestId('disabled-trigger') as HTMLButtonElement
      expect(trigger.disabled).toBe(true)
      fireEvent.click(trigger)
      flush()
      expect(onOpenChange).not.toHaveBeenCalled()
      first.unmount()

      const onPolicyChange = vi.fn<(...args: Array<any>) => void>()
      render(() => (
        <Popover.Root
          defaultOpen
          closeOnEscape={false}
          closeOnOutsidePress={false}
          onOpenChange={onPolicyChange}
        >
          <Popover.Trigger>Open</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup data-testid="policy-popover">Body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      expect(screen.getByTestId('policy-popover')).toBeTruthy()
      fireEvent.keyDown(document, { key: 'Escape' })
      flush()
      fireEvent.pointerDown(document.body)
      fireEvent.pointerUp(document.body)
      fireEvent.click(document.body)
      flush()
      expect(onPolicyChange).not.toHaveBeenCalled()
    })
  })

  describe('previewCard disabled & nested hover/leave', () => {
    it('ignores hover and focus when disabled on root', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => void>()
      render(() => (
        <PreviewCard.Root disabled onOpenChange={onOpenChange}>
          <PreviewCard.Trigger href="#a" delay={0} data-testid="pc-trigger">
            Link
          </PreviewCard.Trigger>
          <PreviewCard.Portal>
            <PreviewCard.Positioner>
              <PreviewCard.Popup>Card</PreviewCard.Popup>
            </PreviewCard.Positioner>
          </PreviewCard.Portal>
        </PreviewCard.Root>
      ))

      const trigger = screen.getByTestId('pc-trigger')
      expect(trigger.hasAttribute('data-disabled')).toBe(true)
      fireEvent.mouseEnter(trigger)
      fireEvent.focus(trigger)
      flush()
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('closes both nested child and parent PreviewCard when leaving nested child popup to outside', () => {
      const onParentOpen = vi.fn<(...args: Array<any>) => void>()
      const onChildOpen = vi.fn<(...args: Array<any>) => void>()

      render(() => (
        <PreviewCard.Root onOpenChange={onParentOpen}>
          <PreviewCard.Trigger href="#p" delay={0} closeDelay={0} data-testid="parent-trigger">
            Parent
          </PreviewCard.Trigger>
          <PreviewCard.Portal>
            <PreviewCard.Positioner data-testid="parent-pos">
              <PreviewCard.Popup data-testid="parent-popup">
                <PreviewCard.Root onOpenChange={onChildOpen}>
                  <PreviewCard.Trigger
                    href="#c"
                    delay={0}
                    closeDelay={0}
                    data-testid="child-trigger"
                  >
                    Child
                  </PreviewCard.Trigger>
                  <PreviewCard.Portal>
                    <PreviewCard.Positioner data-testid="child-pos">
                      <PreviewCard.Popup data-testid="child-popup">Nested</PreviewCard.Popup>
                    </PreviewCard.Positioner>
                  </PreviewCard.Portal>
                </PreviewCard.Root>
              </PreviewCard.Popup>
            </PreviewCard.Positioner>
          </PreviewCard.Portal>
        </PreviewCard.Root>
      ))

      const parentTrigger = screen.getByTestId('parent-trigger')
      fireEvent.mouseEnter(parentTrigger)
      flush()
      expect(onParentOpen).toHaveBeenLastCalledWith(true, expect.anything())

      const parentPos = screen.getByTestId('parent-pos')
      fireEvent.mouseEnter(parentPos)
      const childTrigger = screen.getByTestId('child-trigger')
      fireEvent.mouseEnter(childTrigger)
      flush()
      expect(onChildOpen).toHaveBeenLastCalledWith(true, expect.anything())

      const childPos = screen.getByTestId('child-pos')
      fireEvent.mouseEnter(childPos)
      // Leave nested child popup directly to document.body without separately leaving parentPos
      fireEvent.mouseLeave(childPos, { relatedTarget: document.body })
      flush()

      expect(onChildOpen).toHaveBeenLastCalledWith(false, expect.anything())
      expect(onParentOpen).toHaveBeenLastCalledWith(false, expect.anything())
    })
  })

  describe('scrollArea extensions', () => {
    it('supports native scrollbarMode, corner keepMounted hidden, and custom scrollHideDelay', () => {
      render(() => (
        <ScrollArea.Root scrollbarMode="native" scrollHideDelay={50} data-testid="sa-root">
          <ScrollArea.Viewport data-testid="sa-viewport">
            <ScrollArea.Content>Hello</ScrollArea.Content>
          </ScrollArea.Viewport>
          <ScrollArea.Scrollbar orientation="vertical" keepMounted data-testid="sa-bar">
            <ScrollArea.Thumb />
          </ScrollArea.Scrollbar>
          <ScrollArea.Corner keepMounted data-testid="sa-corner" />
        </ScrollArea.Root>
      ))

      const root = screen.getByTestId('sa-root')
      const viewport = screen.getByTestId('sa-viewport')
      const bar = screen.getByTestId('sa-bar')
      const corner = screen.getByTestId('sa-corner')

      expect(root.getAttribute('data-scrollbar-mode')).toBe('native')
      expect(viewport.style.overflow).toBe('auto')
      expect(bar.hidden).toBe(true)
      expect(corner.hidden).toBe(true)
    })
  })

  describe('resizable Handle extensions', () => {
    it('supports Handle children render-function receiving live state', () => {
      render(() => (
        <Resizable.Root orientation="horizontal">
          <Resizable.Panel>Left</Resizable.Panel>
          <Resizable.Handle data-testid="rz-handle">
            {(state) => <span data-testid="rz-label">{state.orientation}</span>}
          </Resizable.Handle>
          <Resizable.Panel>Right</Resizable.Panel>
        </Resizable.Root>
      ))

      expect(screen.getByTestId('rz-label').textContent).toBe('horizontal')
    })
  })
})

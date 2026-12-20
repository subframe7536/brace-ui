import { fireEvent, render, screen } from '@solidjs/testing-library'
import { Show, createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { AlertDialog } from '../alert-dialog'
import { Dialog } from '../dialog'
import { Popover } from '../popover'
import { PreviewCard } from '../preview-card'
import { ScrollArea } from '../scroll-area'

describe('p1 Overlays & Layout', () => {
  describe('dialog & AlertDialog overlay policy', () => {
    it('supports independent preventScroll and trapFocus overrides on Dialog', () => {
      render(() => (
        <Dialog.Root defaultOpen modal={false} preventScroll trapFocus>
          <Dialog.Portal>
            <Dialog.Popup data-testid="dialog-popup">
              <button type="button" data-testid="dlg-first">
                First
              </button>
              <button type="button" data-testid="dlg-last">
                Last
              </button>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))
      flush()

      expect(screen.getByTestId('dialog-popup')).toBeTruthy()
      expect(document.body.style.overflow).toBe('hidden')

      const last = screen.getByTestId('dlg-last')
      last.focus()
      fireEvent.keyDown(last, { key: 'Tab' })
      expect(document.activeElement).toBe(screen.getByTestId('dlg-first'))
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

  describe('popover disabled, preventScroll, and trapFocus', () => {
    it('respects root disabled and supports preventScroll on Popover', () => {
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

      render(() => (
        <Popover.Root defaultOpen preventScroll>
          <Popover.Trigger>Open</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup data-testid="policy-popover">Body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))
      flush()

      expect(screen.getByTestId('policy-popover')).toBeTruthy()
      expect(document.body.style.overflow).toBe('hidden')
    })

    it('unifies trapFocus override across Popup Tab trapping and Trigger focus guards while preserving hover-open exception', () => {
      // 1. modal={false} with explicit trapFocus={true}: traps Tab in Popup and omits Trigger focus guards.
      const m1 = render(() => (
        <div data-testid="wrap-1">
          <Popover.Root modal={false} trapFocus>
            <Popover.Trigger data-testid="trig-1">Open</Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup data-testid="pop-1">
                  <button type="button" data-testid="pop-1-first">
                    First
                  </button>
                  <button type="button" data-testid="pop-1-last">
                    Last
                  </button>
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </div>
      ))

      fireEvent.click(screen.getByTestId('trig-1'))
      flush()
      expect(
        screen.getByTestId('wrap-1').querySelectorAll('[data-base-ui-focus-guard]'),
      ).toHaveLength(0)
      const pop1Last = screen.getByTestId('pop-1-last')
      pop1Last.focus()
      fireEvent.keyDown(pop1Last, { key: 'Tab' })
      expect(document.activeElement).toBe(screen.getByTestId('pop-1-first'))
      m1.unmount()

      // 2. modal="trap-focus" with explicit trapFocus={false}: renders Trigger focus guards and does not trap Tab.
      const m2 = render(() => (
        <div data-testid="wrap-2">
          <Popover.Root modal="trap-focus" trapFocus={false}>
            <Popover.Trigger data-testid="trig-2">Open</Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup data-testid="pop-2">
                  <button type="button" data-testid="pop-2-first">
                    First
                  </button>
                  <button type="button" data-testid="pop-2-last">
                    Last
                  </button>
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </div>
      ))

      fireEvent.click(screen.getByTestId('trig-2'))
      flush()
      expect(
        screen.getByTestId('wrap-2').querySelectorAll('[data-base-ui-focus-guard]'),
      ).toHaveLength(2)
      const pop2Last = screen.getByTestId('pop-2-last')
      pop2Last.focus()
      const tabEv2 = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
      pop2Last.dispatchEvent(tabEv2)
      expect(tabEv2.defaultPrevented).toBe(false)
      m2.unmount()

      // 3. modal={true} with Close part and explicit trapFocus={false}: renders Trigger focus guards and does not trap Tab.
      const m3 = render(() => (
        <div data-testid="wrap-3">
          <Popover.Root modal trapFocus={false}>
            <Popover.Trigger data-testid="trig-3">Open</Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup data-testid="pop-3">
                  <Popover.Close data-testid="pop-3-close">Close</Popover.Close>
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </div>
      ))

      fireEvent.click(screen.getByTestId('trig-3'))
      flush()
      expect(
        screen.getByTestId('wrap-3').querySelectorAll('[data-base-ui-focus-guard]'),
      ).toHaveLength(2)
      const pop3Close = screen.getByTestId('pop-3-close')
      pop3Close.focus()
      const tabEv3 = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
      pop3Close.dispatchEvent(tabEv3)
      expect(tabEv3.defaultPrevented).toBe(false)
      m3.unmount()

      // 4. Hover-open with trapFocus={true} preserves the hover-open exception (no focus guards, no Tab trap).
      const m4 = render(() => (
        <div data-testid="wrap-4">
          <Popover.Root modal={false} trapFocus>
            <Popover.Trigger openOnHover delay={0} data-testid="trig-4">
              Hover
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup data-testid="pop-4">
                  <button type="button" data-testid="pop-4-btn">
                    Inside
                  </button>
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </div>
      ))

      fireEvent.mouseEnter(screen.getByTestId('trig-4'))
      flush()
      expect(screen.getByTestId('pop-4')).toBeTruthy()
      expect(
        screen.getByTestId('wrap-4').querySelectorAll('[data-base-ui-focus-guard]'),
      ).toHaveLength(0)
      const pop4Btn = screen.getByTestId('pop-4-btn')
      pop4Btn.focus()
      const tabEv4 = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
      pop4Btn.dispatchEvent(tabEv4)
      expect(tabEv4.defaultPrevented).toBe(false)
      m4.unmount()
    })

    it('cancels pending delayed hover open when Popover root or trigger becomes disabled or unmounts', () => {
      vi.useFakeTimers()
      try {
        const [rootDisabled, setRootDisabled] = createSignal(false)
        const [triggerDisabled, setTriggerDisabled] = createSignal(false)
        const [showTrigger, setShowTrigger] = createSignal(true)
        const onOpenChange = vi.fn<(...args: Array<any>) => void>()

        render(() => (
          <Popover.Root disabled={rootDisabled()} onOpenChange={onOpenChange}>
            <Show when={showTrigger()}>
              <Popover.Trigger
                openOnHover
                delay={100}
                disabled={triggerDisabled()}
                data-testid="pop-hover-trig"
              >
                Hover
              </Popover.Trigger>
            </Show>
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup data-testid="pop-hover-body">Body</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        ))

        const trig = screen.getByTestId('pop-hover-trig')

        // Root becomes disabled mid-delay
        fireEvent.mouseEnter(trig)
        setRootDisabled(true)
        flush()
        vi.advanceTimersByTime(150)
        flush()
        expect(onOpenChange).not.toHaveBeenCalled()

        // Re-enabling root does not fire stale timer
        setRootDisabled(false)
        flush()
        vi.advanceTimersByTime(150)
        flush()
        expect(onOpenChange).not.toHaveBeenCalled()

        // Trigger becomes disabled mid-delay
        fireEvent.mouseEnter(trig)
        setTriggerDisabled(true)
        flush()
        vi.advanceTimersByTime(150)
        flush()
        expect(onOpenChange).not.toHaveBeenCalled()

        // Re-enabling trigger and unmounting mid-delay
        setTriggerDisabled(false)
        flush()
        fireEvent.mouseEnter(trig)
        setShowTrigger(false)
        flush()
        vi.advanceTimersByTime(150)
        flush()
        expect(onOpenChange).not.toHaveBeenCalled()
      } finally {
        vi.useRealTimers()
      }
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

    it('cancels pending delayed hover open when PreviewCard root or trigger becomes disabled or unmounts without cancelling another trigger', () => {
      vi.useFakeTimers()
      try {
        const [rootDisabled, setRootDisabled] = createSignal(false)
        const [trig1Disabled, setTrig1Disabled] = createSignal(false)
        const [trig2Disabled, setTrig2Disabled] = createSignal(false)
        const [showTrig1, setShowTrig1] = createSignal(true)
        const onOpenChange = vi.fn<(...args: Array<any>) => void>()

        render(() => (
          <PreviewCard.Root disabled={rootDisabled()} onOpenChange={onOpenChange}>
            <Show when={showTrig1()}>
              <PreviewCard.Trigger
                href="#1"
                delay={100}
                disabled={trig1Disabled()}
                data-testid="pc-trig-1"
              >
                One
              </PreviewCard.Trigger>
            </Show>
            <PreviewCard.Trigger
              href="#2"
              delay={100}
              disabled={trig2Disabled()}
              data-testid="pc-trig-2"
            >
              Two
            </PreviewCard.Trigger>
            <PreviewCard.Portal>
              <PreviewCard.Positioner>
                <PreviewCard.Popup>Card</PreviewCard.Popup>
              </PreviewCard.Positioner>
            </PreviewCard.Portal>
          </PreviewCard.Root>
        ))

        const trig1 = screen.getByTestId('pc-trig-1')

        // Root becomes disabled mid-delay
        fireEvent.mouseEnter(trig1)
        setRootDisabled(true)
        flush()
        vi.advanceTimersByTime(150)
        flush()
        expect(onOpenChange).not.toHaveBeenCalled()

        // Re-enabling root does not open from stale timer
        setRootDisabled(false)
        flush()
        vi.advanceTimersByTime(150)
        flush()
        expect(onOpenChange).not.toHaveBeenCalled()

        // Trigger 1 becomes disabled mid-delay
        fireEvent.mouseEnter(trig1)
        setTrig1Disabled(true)
        flush()
        vi.advanceTimersByTime(150)
        flush()
        expect(onOpenChange).not.toHaveBeenCalled()
        setTrig1Disabled(false)
        flush()

        // Unrelated trigger 2 becoming disabled must NOT cancel trigger 1's pending open
        fireEvent.mouseEnter(trig1)
        setTrig2Disabled(true)
        flush()
        vi.advanceTimersByTime(100)
        flush()
        expect(onOpenChange).toHaveBeenCalledWith(true, expect.anything())

        // Reset via leave + unmount while pending
        fireEvent.mouseLeave(trig1, { relatedTarget: document.body })
        vi.advanceTimersByTime(400)
        flush()
        const countBeforeUnmount = onOpenChange.mock.calls.length
        fireEvent.mouseEnter(trig1)
        setShowTrig1(false)
        flush()
        vi.advanceTimersByTime(150)
        flush()
        expect(onOpenChange).toHaveBeenCalledTimes(countBeforeUnmount)
      } finally {
        vi.useRealTimers()
      }
    })
  })

  describe('scrollArea extensions', () => {
    it('supports native scrollbarMode and custom scrollHideDelay while hiding custom corner', () => {
      render(() => (
        <ScrollArea.Root scrollbarMode="native" scrollHideDelay={50} data-testid="sa-root">
          <ScrollArea.Viewport data-testid="sa-viewport">
            <ScrollArea.Content>Hello</ScrollArea.Content>
          </ScrollArea.Viewport>
          <ScrollArea.Scrollbar orientation="vertical" keepMounted data-testid="sa-bar">
            <ScrollArea.Thumb />
          </ScrollArea.Scrollbar>
          <ScrollArea.Corner data-testid="sa-corner" />
        </ScrollArea.Root>
      ))

      const root = screen.getByTestId('sa-root')
      const viewport = screen.getByTestId('sa-viewport')
      const bar = screen.getByTestId('sa-bar')

      expect(root.getAttribute('data-scrollbar-mode')).toBe('native')
      expect(viewport.style.overflow).toBe('auto')
      expect(bar.hidden).toBe(true)
      expect(screen.queryByTestId('sa-corner')).toBeNull()
    })
  })

  describe('popover outside-press finalFocus pointer timing', () => {
    it('re-applies explicit finalFocus after outside-press on a non-focusable element blurs back to body', () => {
      vi.useFakeTimers()
      try {
        let finalTarget: HTMLButtonElement | undefined
        render(() => (
          <div>
            <div data-testid="outside-div">Outside</div>
            <button
              type="button"
              data-testid="final-target"
              ref={(el) => {
                finalTarget = el
              }}
            >
              Final Target
            </button>
            <Popover.Root modal={false}>
              <Popover.Trigger data-testid="pop-timing-trigger">Open</Popover.Trigger>
              <Popover.Portal>
                <Popover.Positioner>
                  <Popover.Popup data-testid="pop-timing-popup" finalFocus={() => finalTarget}>
                    <button type="button">Inside</button>
                  </Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            </Popover.Root>
          </div>
        ))
        flush()

        fireEvent.click(screen.getByTestId('pop-timing-trigger'))
        flush()
        expect(screen.getByTestId('pop-timing-popup')).toBeTruthy()

        // Simulate browser pointerdown dismissal followed by native mousedown blur back to body
        const outsideDiv = screen.getByTestId('outside-div')
        fireEvent.pointerDown(outsideDiv, { button: 0, pointerType: 'mouse' })
        fireEvent.pointerUp(outsideDiv, { button: 0, pointerType: 'mouse' })
        fireEvent.click(outsideDiv, { button: 0, detail: 1 })
        flush()
        expect(document.activeElement).toBe(finalTarget)
        finalTarget!.blur()
        expect(document.activeElement).toBe(document.body)

        vi.advanceTimersByTime(0)
        expect(document.activeElement).toBe(finalTarget)
      } finally {
        vi.useRealTimers()
      }
    })

    it('clears outside-press dismissal flags when close is canceled so a later programmatic close still restores focus', () => {
      const [open, setOpen] = createSignal(false)
      let cancelNextOutsidePress = true
      render(() => (
        <div>
          <button type="button" data-testid="outside-focusable">
            Outside Button
          </button>
          <Popover.Root
            modal={false}
            open={open()}
            onOpenChange={(nextOpen, details) => {
              if (!nextOpen && details.reason === 'outside-press' && cancelNextOutsidePress) {
                details.cancel()
                return
              }
              setOpen(nextOpen)
            }}
          >
            <Popover.Trigger data-testid="pop-cancel-trigger">Open</Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup data-testid="pop-cancel-popup">
                  <button type="button">Inside</button>
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </div>
      ))
      flush()

      const trigger = screen.getByTestId('pop-cancel-trigger')
      fireEvent.click(trigger)
      flush()
      expect(screen.getByTestId('pop-cancel-popup')).toBeTruthy()

      // Outside press on a focusable button is canceled; popup stays open and stale flags must reset.
      fireEvent.pointerDown(screen.getByTestId('outside-focusable'))
      flush()
      expect(screen.getByTestId('pop-cancel-popup')).toBeTruthy()

      // Subsequent programmatic close should restore focus to trigger rather than treating it as outside-press.
      cancelNextOutsidePress = false
      setOpen(false)
      flush()
      expect(screen.queryByTestId('pop-cancel-popup')).toBeNull()
      expect(document.activeElement).toBe(trigger)
    })

    it('clears outside-press dismissal flags when controlled open stays true without cancel()', () => {
      const [open, setOpen] = createSignal(false)
      let rejectOutsidePress = true
      render(() => (
        <div>
          <button type="button" data-testid="outside-focusable-ctrl">
            Outside Button
          </button>
          <Popover.Root
            modal={false}
            open={open()}
            onOpenChange={(nextOpen, details) => {
              if (!nextOpen && details.reason === 'outside-press' && rejectOutsidePress) {
                return
              }
              setOpen(nextOpen)
            }}
          >
            <Popover.Trigger data-testid="pop-ctrl-stay-trigger">Open</Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup data-testid="pop-ctrl-stay-popup">
                  <button type="button">Inside</button>
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </div>
      ))
      flush()

      const trigger = screen.getByTestId('pop-ctrl-stay-trigger')
      fireEvent.click(trigger)
      flush()
      expect(screen.getByTestId('pop-ctrl-stay-popup')).toBeTruthy()

      // Controlled onOpenChange ignores close without calling cancel(); flags must still reset.
      fireEvent.pointerDown(screen.getByTestId('outside-focusable-ctrl'))
      flush()
      expect(screen.getByTestId('pop-ctrl-stay-popup')).toBeTruthy()

      rejectOutsidePress = false
      setOpen(false)
      flush()
      expect(screen.queryByTestId('pop-ctrl-stay-popup')).toBeNull()
      expect(document.activeElement).toBe(trigger)
    })

    it('re-applies explicit finalFocus when outside-press lands on the dismissed target, but does not steal focus from a later third-element focus', () => {
      vi.useFakeTimers()
      try {
        let finalTarget!: HTMLButtonElement
        let laterTarget!: HTMLButtonElement
        render(() => (
          <div>
            <button type="button" data-testid="outside-dismiss-btn">
              Outside Dismiss
            </button>
            <button type="button" ref={finalTarget} data-testid="explicit-final-btn">
              Explicit Final
            </button>
            <button type="button" ref={laterTarget} data-testid="later-focus-btn">
              Later Focus
            </button>
            <Popover.Root modal={false}>
              <Popover.Trigger data-testid="pop-final-trigger">Open</Popover.Trigger>
              <Popover.Portal>
                <Popover.Positioner>
                  <Popover.Popup data-testid="pop-final-popup" finalFocus={() => finalTarget}>
                    <button type="button">Inside</button>
                  </Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            </Popover.Root>
          </div>
        ))
        flush()

        const trigger = screen.getByTestId('pop-final-trigger')
        const outsideBtn = screen.getByTestId('outside-dismiss-btn')

        // Case 1: outside press on outsideBtn, then native mousedown focuses outsideBtn -> explicit finalFocus wins.
        fireEvent.click(trigger)
        flush()
        fireEvent.pointerDown(outsideBtn, { button: 0, pointerType: 'mouse' })
        fireEvent.pointerUp(outsideBtn, { button: 0, pointerType: 'mouse' })
        fireEvent.click(outsideBtn, { button: 0, detail: 1 })
        flush()
        outsideBtn.focus()
        expect(document.activeElement).toBe(outsideBtn)
        vi.advanceTimersByTime(10)
        expect(document.activeElement).toBe(finalTarget)

        // Case 2: outside press closes popover, then a later interaction focuses laterTarget before 0ms task -> do NOT steal focus.
        fireEvent.click(trigger)
        flush()
        fireEvent.pointerDown(outsideBtn, { button: 0, pointerType: 'mouse' })
        fireEvent.pointerUp(outsideBtn, { button: 0, pointerType: 'mouse' })
        fireEvent.click(outsideBtn, { button: 0, detail: 1 })
        flush()
        laterTarget.focus()
        expect(document.activeElement).toBe(laterTarget)
        vi.advanceTimersByTime(10)
        expect(document.activeElement).toBe(laterTarget)

        // Case 3: outside press on an ancestor container (e.g. document.body), then a later interaction focuses a descendant element -> do NOT steal focus.
        fireEvent.click(trigger)
        flush()
        fireEvent.pointerDown(document.body, { button: 0, pointerType: 'mouse' })
        fireEvent.pointerUp(document.body, { button: 0, pointerType: 'mouse' })
        fireEvent.click(document.body, { button: 0, detail: 1 })
        flush()
        laterTarget.focus()
        expect(document.activeElement).toBe(laterTarget)
        vi.advanceTimersByTime(10)
        expect(document.activeElement).toBe(laterTarget)
      } finally {
        vi.useRealTimers()
      }
    })

    it('suppresses PreviewCard pen-tap focus without :focus-visible and resets touch pointer state on blur for subsequent keyboard focus', () => {
      render(() => (
        <PreviewCard.Root>
          <PreviewCard.Trigger href="#pc" delay={0} closeDelay={0} data-testid="pc-mod-trigger">
            Hover or Focus
          </PreviewCard.Trigger>
          <PreviewCard.Portal>
            <PreviewCard.Positioner>
              <PreviewCard.Popup data-testid="pc-mod-popup">Preview Content</PreviewCard.Popup>
            </PreviewCard.Positioner>
          </PreviewCard.Portal>
        </PreviewCard.Root>
      ))
      flush()

      const trigger = screen.getByTestId('pc-mod-trigger')
      const origMatches = trigger.matches.bind(trigger)
      let focusVisible = false
      vi.spyOn(trigger, 'matches').mockImplementation((sel: string) =>
        sel === ':focus-visible' ? focusVisible : origMatches(sel),
      )

      // Pen tap without :focus-visible should not open.
      fireEvent.pointerDown(trigger, { pointerType: 'pen' })
      fireEvent.focus(trigger)
      flush()
      expect(screen.queryByTestId('pc-mod-popup')).toBeNull()

      // Touch tap followed by blur must clear touch pointer state so subsequent keyboard focus opens.
      fireEvent.pointerDown(trigger, { pointerType: 'touch' })
      fireEvent.focus(trigger)
      flush()
      expect(screen.queryByTestId('pc-mod-popup')).toBeNull()

      fireEvent.blur(trigger)
      flush()
      focusVisible = true
      fireEvent.focus(trigger)
      flush()
      expect(screen.getByTestId('pc-mod-popup')).toBeTruthy()

      // Close and simulate a touch tap that never produces focus/blur; subsequent keyboard Tab must still open.
      fireEvent.blur(trigger)
      flush()
      expect(screen.queryByTestId('pc-mod-popup')).toBeNull()

      fireEvent.pointerDown(trigger, { pointerType: 'touch' })
      fireEvent.keyDown(document, { key: 'Tab' })
      focusVisible = true
      fireEvent.focus(trigger)
      flush()
      expect(screen.getByTestId('pc-mod-popup')).toBeTruthy()
    })

    it('re-applies Dialog trigger focus after sloppy trap-focus pointerdown dismissal blurs to body', () => {
      vi.useFakeTimers()
      try {
        render(() => (
          <div>
            <div data-testid="dlg-outside-div">Outside</div>
            <Dialog.Root modal="trap-focus">
              <Dialog.Trigger data-testid="dlg-trap-trigger">Open</Dialog.Trigger>
              <Dialog.Portal>
                <Dialog.Popup data-testid="dlg-trap-popup">
                  <button type="button">Inside</button>
                </Dialog.Popup>
              </Dialog.Portal>
            </Dialog.Root>
          </div>
        ))
        flush()

        const trigger = screen.getByTestId('dlg-trap-trigger')
        fireEvent.click(trigger)
        flush()
        expect(screen.getByTestId('dlg-trap-popup')).toBeTruthy()

        fireEvent.pointerDown(screen.getByTestId('dlg-outside-div'), { button: 0 })
        flush()
        expect(screen.queryByTestId('dlg-trap-popup')).toBeNull()
        expect(document.activeElement).toBe(trigger)

        trigger.blur()
        expect(document.activeElement).toBe(document.body)
        vi.advanceTimersByTime(0)
        expect(document.activeElement).toBe(trigger)
      } finally {
        vi.useRealTimers()
      }
    })
  })
})

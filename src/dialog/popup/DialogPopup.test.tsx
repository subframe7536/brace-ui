import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library'
import { Show, createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { AlertDialog } from '../../alert-dialog'
import { Drawer } from '../../drawer'
import { Dialog } from '../index'

describe('Dialog.Popup', () => {
  it('lets portaled popup navigation keys reach document listeners', () => {
    render(() => (
      <Dialog.Root defaultOpen>
        <Dialog.Portal>
          <Dialog.Popup>Content</Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))
    const keydown = vi.fn<() => void>()
    document.addEventListener('keydown', keydown, { once: true })
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'ArrowDown' })
    expect(keydown).toHaveBeenCalledOnce()
  })
  it('throws a descriptive error when rendered outside <Dialog.Root>', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    try {
      expect(() => render(() => <Dialog.Popup />)).toThrow(/brace-ui: DialogContext is missing/)
    } finally {
      errorSpy.mockRestore()
    }
  })

  describe('prop: keepMounted', () => {
    it('keeps the dialog mounted when keepMounted=true', () => {
      const [open, setOpen] = createSignal(false)

      render(() => (
        <Dialog.Root open={open()} modal={false}>
          <Dialog.Portal keepMounted>
            <Dialog.Popup data-testid="popup">Content</Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      const popup = screen.getByTestId('popup')
      expect(popup).not.toBeNull()
      expect(popup.hasAttribute('hidden')).toBe(true)

      setOpen(true)
      flush()
      expect(popup.hasAttribute('hidden')).toBe(false)
      expect(popup.hasAttribute('data-open')).toBe(true)

      setOpen(false)
      flush()
      expect(popup.hasAttribute('hidden')).toBe(true)
      expect(popup.hasAttribute('data-closed')).toBe(true)
    })

    it('does not keep the dialog mounted when keepMounted=false or undefined', () => {
      const { unmount } = render(() => (
        <Dialog.Root open={false} modal={false}>
          <Dialog.Portal keepMounted={false}>
            <Dialog.Popup data-testid="popup">Content</Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))
      expect(screen.queryByTestId('popup')).toBeNull()
      unmount()

      render(() => (
        <Dialog.Root open={false} modal={false}>
          <Dialog.Portal>
            <Dialog.Popup data-testid="popup">Content</Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))
      expect(screen.queryByTestId('popup')).toBeNull()
    })
  })

  describe('prop: id', () => {
    it('applies custom id and wires trigger aria-controls to it', () => {
      render(() => (
        <Dialog.Root defaultOpen modal={false}>
          <Dialog.Trigger>Open</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Popup id="custom-popup-id">Content</Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      const dialog = screen.getByRole('dialog')
      const trigger = screen.getByRole('button', { name: 'Open' })
      expect(dialog.id).toBe('custom-popup-id')
      expect(trigger.getAttribute('aria-controls')).toBe('custom-popup-id')
    })

    it('keeps the generated id when id is undefined', () => {
      render(() => (
        <Dialog.Root modal={false}>
          <Dialog.Trigger>Open</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Popup id={undefined}>Content</Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Open' })
      fireEvent.click(trigger)

      const dialog = screen.getByRole('dialog')
      expect(dialog.id).not.toBe('')
      expect(trigger.getAttribute('aria-controls')).toBe(dialog.id)
    })
  })

  describe('prop: initialFocus', () => {
    it('focuses the custom initialFocus target and wires custom title/description IDs', () => {
      let inputRef: HTMLInputElement | undefined

      render(() => (
        <Dialog.Root modal={false}>
          <Dialog.Trigger>Open</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Popup initialFocus={() => inputRef}>
              <Dialog.Title id="my-title">Custom Title</Dialog.Title>
              <Dialog.Description id="my-desc">Custom Desc</Dialog.Description>
              <button>First Button</button>
              <input ref={(el) => (inputRef = el)} aria-label="First Input" />
              <Dialog.Close>Done</Dialog.Close>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Open' }))
      const dialog = screen.getByRole('dialog')
      expect(dialog.getAttribute('aria-labelledby')).toBe('my-title')
      expect(dialog.getAttribute('aria-describedby')).toBe('my-desc')
      expect(document.activeElement).toBe(inputRef)
    })

    it('does not move focus when initialFocus={false}', () => {
      render(() => (
        <div>
          <button>Before</button>
          <Dialog.Root modal={false}>
            <Dialog.Trigger>Open</Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Popup initialFocus={false}>
                <input aria-label="Inside" />
                <Dialog.Close>Close</Dialog.Close>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      ))

      const before = screen.getByRole('button', { name: 'Before' })
      before.focus()
      fireEvent.click(screen.getByRole('button', { name: 'Open' }))
      expect(document.activeElement).toBe(before)
    })

    it.each(['target', 'skip', 'return-false'] as const)(
      'resolves each nested initialFocus outside-in before moving focus (%s)',
      async (innerMode) => {
        const events: Array<string> = []
        const readOuter = () => {
          events.push('read outer')
          return screen.getByTestId('outer-target')
        }
        const readInner = () => {
          events.push('read inner')
          return innerMode === 'return-false' ? false : screen.getByTestId('inner-target')
        }

        render(() => (
          <Dialog.Root defaultOpen>
            <Dialog.Portal container={document.body}>
              <Dialog.Popup initialFocus={readOuter}>
                <button data-testid="outer-target" onFocus={() => events.push('focus outer')}>
                  Outer
                </button>
                <Drawer.Root defaultOpen>
                  <Drawer.Portal container={document.body}>
                    <Drawer.Viewport>
                      <Drawer.Popup initialFocus={innerMode === 'skip' ? false : readInner}>
                        <button
                          data-testid="inner-target"
                          onFocus={() => events.push('focus inner')}
                        >
                          Inner
                        </button>
                      </Drawer.Popup>
                    </Drawer.Viewport>
                  </Drawer.Portal>
                </Drawer.Root>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        ))

        const target = innerMode === 'target' ? 'inner' : 'outer'
        await waitFor(() => {
          expect(events).toEqual([
            'read outer',
            ...(innerMode === 'skip' ? [] : ['read inner']),
            `focus ${target}`,
          ])
          expect(document.activeElement).toBe(screen.getByTestId(`${target}-target`))
        })
      },
    )

    it('does not focus a nested popup that was unmounted before pending autofocus', async () => {
      const [visible, setVisible] = createSignal(true)
      const readFocus = vi.fn<() => HTMLElement>(() => screen.getByText('Inner'))

      render(() => (
        <Show when={visible()}>
          <Dialog.Root defaultOpen>
            <Dialog.Portal>
              <Dialog.Popup initialFocus={false} finalFocus={false}>
                <Dialog.Root defaultOpen>
                  <Dialog.Portal>
                    <Dialog.Popup initialFocus={readFocus} finalFocus={false}>
                      <button>Inner</button>
                    </Dialog.Popup>
                  </Dialog.Portal>
                </Dialog.Root>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </Show>
      ))

      flush(() => setVisible(false))
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 0)
      })
      expect(readFocus).not.toHaveBeenCalled()
      expect(screen.queryByText('Inner')).toBeNull()
    })

    it('keeps initial focus and trap-focus tab cycling inside the popup when wrapped by a display: contents ancestor', () => {
      render(() => (
        <Dialog.Root defaultOpen modal="trap-focus">
          <Dialog.Portal>
            <div style={{ display: 'contents' }}>
              <Dialog.Popup>
                <button>First</button>
                <button>Second</button>
              </Dialog.Popup>
            </div>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      const first = screen.getByRole('button', { name: 'First' })
      const second = screen.getByRole('button', { name: 'Second' })
      expect(document.activeElement).toBe(first)

      second.focus()
      fireEvent.keyDown(second, { key: 'Tab' })
      expect(document.activeElement).toBe(first)

      fireEvent.keyDown(first, { key: 'Tab', shiftKey: true })
      expect(document.activeElement).toBe(second)
    })
  })

  describe('prop: finalFocus', () => {
    it('moves focus to the custom finalFocus getter target on close', () => {
      let returnRef: HTMLButtonElement | undefined

      render(() => (
        <div>
          <button ref={(el) => (returnRef = el)}>Return Target</button>
          <Dialog.Root modal={false}>
            <Dialog.Trigger>Open</Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Popup finalFocus={() => returnRef}>
                <Dialog.Close>Done</Dialog.Close>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Open' }))
      fireEvent.click(screen.getByRole('button', { name: 'Done' }))
      expect(document.activeElement).toBe(returnRef)
    })

    it('does not return focus to the trigger when finalFocus={false}', () => {
      render(() => (
        <div>
          <button>Before</button>
          <Dialog.Root modal={false}>
            <Dialog.Trigger>Open</Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Popup finalFocus={false}>
                <input aria-label="Inside" />
                <Dialog.Close>Close</Dialog.Close>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Open' }))
      const inside = screen.getByLabelText('Inside')
      inside.focus()
      fireEvent.click(screen.getByRole('button', { name: 'Close' }))
      expect(document.activeElement).not.toBe(screen.getByRole('button', { name: 'Open' }))
    })

    it('respects finalFocus when initialFocus points outside the popup', () => {
      let outsideInput: HTMLInputElement | undefined
      let finalTarget: HTMLButtonElement | undefined

      render(() => (
        <div>
          <input ref={(el) => (outsideInput = el)} aria-label="Outside" />
          <button ref={(el) => (finalTarget = el)}>Final Target</button>
          <Dialog.Root modal={false}>
            <Dialog.Trigger>Open</Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Popup initialFocus={() => outsideInput} finalFocus={() => finalTarget}>
                <Dialog.Close>Close</Dialog.Close>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Open' }))
      expect(document.activeElement).toBe(outsideInput)

      fireEvent.click(screen.getByRole('button', { name: 'Close' }))
      expect(document.activeElement).toBe(finalTarget)
    })

    it('moves final focus to trigger if initialFocus points outside the popup and finalFocus is not specified', () => {
      let outsideInput: HTMLInputElement | undefined

      render(() => (
        <div>
          <input ref={(el) => (outsideInput = el)} aria-label="Outside" />
          <Dialog.Root modal={false}>
            <Dialog.Trigger>Open</Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Popup initialFocus={() => outsideInput}>
                <Dialog.Close>Close</Dialog.Close>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      ))

      const trigger = screen.getByRole('button', { name: 'Open' })
      fireEvent.click(trigger)
      expect(document.activeElement).toBe(outsideInput)

      fireEvent.click(screen.getByRole('button', { name: 'Close' }))
      expect(document.activeElement).toBe(trigger)
    })
  })

  it('traps Tab and Shift+Tab focus within modal popup and dismisses on outside press', () => {
    render(() => (
      <div>
        <button>Outside</button>
        <Dialog.Root defaultOpen>
          <Dialog.Trigger>Open</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Popup>
              <button>First</button>
              <button>Last</button>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
    ))

    const first = screen.getByRole('button', { name: 'First' })
    const last = screen.getByRole('button', { name: 'Last' })

    last.focus()
    fireEvent.keyDown(last, { key: 'Tab' })
    expect(document.activeElement).toBe(first)

    first.focus()
    fireEvent.keyDown(first, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(last)

    const outside = screen.getByRole('button', { name: 'Outside', hidden: true })
    fireEvent.pointerDown(outside, { button: 0 })
    fireEvent.click(outside)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  describe('nested dialogs and style hooks', () => {
    it('provides the number of open nested dialogs as a CSS variable', () => {
      render(() => (
        <Dialog.Root defaultOpen modal={false}>
          <Dialog.Portal>
            <Dialog.Popup data-testid="parent-popup">
              Parent
              <Dialog.Root modal={false}>
                <Dialog.Trigger>Open Child</Dialog.Trigger>
                <Dialog.Portal>
                  <Dialog.Popup data-testid="child-popup">
                    Child
                    <Dialog.Close>Close Child</Dialog.Close>
                  </Dialog.Popup>
                </Dialog.Portal>
              </Dialog.Root>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      const parentPopup = screen.getByTestId('parent-popup')
      expect(parentPopup.style.getPropertyValue('--nested-dialogs')).toBe('')

      fireEvent.click(screen.getByRole('button', { name: 'Open Child' }))
      expect(parentPopup.style.getPropertyValue('--nested-dialogs')).toBe('1')

      fireEvent.click(screen.getByRole('button', { name: 'Close Child' }))
      expect(parentPopup.style.getPropertyValue('--nested-dialogs')).toBe('')
    })

    it('decrements the count when an open nested dialog is unmounted', () => {
      const [showChild, setShowChild] = createSignal(true)

      render(() => (
        <Dialog.Root defaultOpen modal={false}>
          <Dialog.Portal>
            <Dialog.Popup data-testid="parent-popup">
              Parent
              <Show when={showChild()}>
                <Dialog.Root defaultOpen modal={false}>
                  <Dialog.Portal>
                    <Dialog.Popup>Child</Dialog.Popup>
                  </Dialog.Portal>
                </Dialog.Root>
              </Show>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      const parentPopup = screen.getByTestId('parent-popup')
      expect(parentPopup.style.getPropertyValue('--nested-dialogs')).toBe('1')
      expect(parentPopup.hasAttribute('data-nested-dialog-open')).toBe(true)

      setShowChild(false)
      flush()
      expect(parentPopup.style.getPropertyValue('--nested-dialogs')).toBe('')
      expect(parentPopup.hasAttribute('data-nested-dialog-open')).toBe(false)
    })

    it('does not change the count when a closed nested dialog is unmounted', () => {
      const [showClosedChild, setShowClosedChild] = createSignal(true)

      render(() => (
        <Dialog.Root defaultOpen modal={false}>
          <Dialog.Portal>
            <Dialog.Popup data-testid="parent-popup">
              Parent
              <Dialog.Root defaultOpen modal={false}>
                <Dialog.Portal>
                  <Dialog.Popup>Open Child</Dialog.Popup>
                </Dialog.Portal>
              </Dialog.Root>
              <Show when={showClosedChild()}>
                <Dialog.Root open={false} modal={false}>
                  <Dialog.Portal>
                    <Dialog.Popup>Closed Child</Dialog.Popup>
                  </Dialog.Portal>
                </Dialog.Root>
              </Show>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      const parentPopup = screen.getByTestId('parent-popup')
      expect(parentPopup.style.getPropertyValue('--nested-dialogs')).toBe('1')

      setShowClosedChild(false)
      flush()
      expect(parentPopup.style.getPropertyValue('--nested-dialogs')).toBe('1')
    })

    it('adds the nested and nested-dialog-open style hooks if a dialog has a parent dialog', () => {
      render(() => (
        <Dialog.Root defaultOpen modal={false}>
          <Dialog.Portal>
            <Dialog.Popup data-testid="parent-popup">
              Parent
              <Dialog.Root defaultOpen modal={false}>
                <Dialog.Portal>
                  <Dialog.Popup data-testid="child-popup">Child</Dialog.Popup>
                </Dialog.Portal>
              </Dialog.Root>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      const parentPopup = screen.getByTestId('parent-popup')
      const childPopup = screen.getByTestId('child-popup')

      expect(parentPopup.hasAttribute('data-nested')).toBe(false)
      expect(parentPopup.hasAttribute('data-nested-dialog-open')).toBe(true)
      expect(childPopup.hasAttribute('data-nested')).toBe(true)
      expect(childPopup.hasAttribute('data-nested-dialog-open')).toBe(false)
    })

    it('adds the nested and nested-dialog-open style hooks if a dialog has a parent AlertDialog', () => {
      render(() => (
        <AlertDialog.Root defaultOpen>
          <AlertDialog.Portal>
            <AlertDialog.Popup data-testid="parent-alert">
              Parent Alert
              <Dialog.Root defaultOpen modal={false}>
                <Dialog.Portal>
                  <Dialog.Popup data-testid="child-dialog">Child Dialog</Dialog.Popup>
                </Dialog.Portal>
              </Dialog.Root>
            </AlertDialog.Popup>
          </AlertDialog.Portal>
        </AlertDialog.Root>
      ))

      const parentAlert = screen.getByTestId('parent-alert')
      const childDialog = screen.getByTestId('child-dialog')

      expect(parentAlert.hasAttribute('data-nested')).toBe(false)
      expect(parentAlert.hasAttribute('data-nested-dialog-open')).toBe(true)
      expect(childDialog.hasAttribute('data-nested')).toBe(true)
      expect(childDialog.hasAttribute('data-nested-dialog-open')).toBe(false)
    })

    it('increments for nested alertdialog and decrements on close', () => {
      render(() => (
        <Dialog.Root defaultOpen modal={false}>
          <Dialog.Portal>
            <Dialog.Popup data-testid="parent-popup">
              Parent
              <Dialog.Root role="alertdialog" modal={false}>
                <Dialog.Trigger>Open Alert</Dialog.Trigger>
                <Dialog.Portal>
                  <Dialog.Popup data-testid="alert-popup">
                    Alert
                    <Dialog.Close>Confirm</Dialog.Close>
                  </Dialog.Popup>
                </Dialog.Portal>
              </Dialog.Root>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      const parentPopup = screen.getByTestId('parent-popup')
      expect(parentPopup.hasAttribute('data-nested-dialog-open')).toBe(false)

      fireEvent.click(screen.getByRole('button', { name: 'Open Alert' }))
      expect(parentPopup.style.getPropertyValue('--nested-dialogs')).toBe('1')
      expect(parentPopup.hasAttribute('data-nested-dialog-open')).toBe(true)
      expect(screen.getByTestId('alert-popup').getAttribute('role')).toBe('alertdialog')
      expect(screen.getByTestId('alert-popup').hasAttribute('data-nested')).toBe(true)

      fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
      expect(parentPopup.style.getPropertyValue('--nested-dialogs')).toBe('')
      expect(parentPopup.hasAttribute('data-nested-dialog-open')).toBe(false)
    })

    it('passes open, nested, and nestedDialogOpen to class and style state callbacks', () => {
      render(() => (
        <Dialog.Root defaultOpen modal={false}>
          <Dialog.Portal>
            <Dialog.Popup
              data-testid="parent-popup"
              class={(s) => (s.nestedDialogOpen ? 'has-nested' : 'no-nested')}
              style={(s) => ({ opacity: s.nestedDialogOpen ? '0.8' : '1' })}
            >
              <Dialog.Root defaultOpen modal={false}>
                <Dialog.Portal>
                  <Dialog.Popup
                    data-testid="child-popup"
                    class={(s) => (s.nested ? 'is-nested' : 'not-nested')}
                  >
                    Child
                  </Dialog.Popup>
                </Dialog.Portal>
              </Dialog.Root>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      const parentPopup = screen.getByTestId('parent-popup')
      const childPopup = screen.getByTestId('child-popup')

      expect(parentPopup.classList.contains('has-nested')).toBe(true)
      expect(parentPopup.style.opacity).toBe('0.8')
      expect(childPopup.classList.contains('is-nested')).toBe(true)
    })
  })

  describe('non-modal external gesture veto, mouse focus, and accepted modality', () => {
    it('does not bypass vetoed outside-press on modal=false Dialog via delayed compat focusin, while Tab focus-out still dismisses', () => {
      vi.useFakeTimers()
      try {
        const reasons: Array<string> = []
        render(() => (
          <div>
            <button type="button" data-testid="outside-btn">
              Outside
            </button>
            <Dialog.Root
              defaultOpen
              modal={false}
              onOpenChange={(nextOpen, details) => {
                if (!nextOpen) {
                  reasons.push(details.reason)
                  if (details.reason === 'outside-press') {
                    details.cancel()
                  }
                }
              }}
            >
              <Dialog.Trigger>Open</Dialog.Trigger>
              <Dialog.Portal>
                <Dialog.Popup data-testid="nonmodal-popup">
                  <button type="button">Inside</button>
                </Dialog.Popup>
              </Dialog.Portal>
            </Dialog.Root>
          </div>
        ))

        const outside = screen.getByTestId('outside-btn')
        // Simulated real touch tap outside: pointerdown -> pointerup -> delayed compat focusin (50ms)
        fireEvent.pointerDown(outside, { button: 0, pointerType: 'touch' })
        fireEvent.pointerUp(outside, { button: 0, pointerType: 'touch' })
        expect(reasons).toEqual(['outside-press'])
        expect(screen.queryByTestId('nonmodal-popup')).not.toBeNull()

        vi.advanceTimersByTime(50)
        fireEvent.focusIn(outside)
        expect(reasons).toEqual(['outside-press'])
        expect(screen.queryByTestId('nonmodal-popup')).not.toBeNull()

        // Independent Tab keydown clears gesture suppression and allows focus-out dismissal
        fireEvent.keyDown(document, { key: 'Tab' })
        fireEvent.focusIn(outside)
        expect(reasons).toEqual(['outside-press', 'focus-out'])
        expect(screen.queryByTestId('nonmodal-popup')).toBeNull()
      } finally {
        vi.useRealTimers()
      }
    })

    it('keeps focus on external clicked button on modal=false Dialog mouse close instead of restoring trigger', () => {
      render(() => (
        <div>
          <button type="button" data-testid="ext-focusable">
            External Action
          </button>
          <div data-testid="ext-nonfocusable">Plain area</div>
          <Dialog.Root modal={false}>
            <Dialog.Trigger>Open Nonmodal</Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Popup data-testid="nonmodal-mouse-popup">
                <button type="button">Inside</button>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      ))

      const trigger = screen.getByRole('button', { name: 'Open Nonmodal' })
      const extBtn = screen.getByTestId('ext-focusable')
      const extPlain = screen.getByTestId('ext-nonfocusable')

      fireEvent.click(trigger)
      expect(screen.queryByTestId('nonmodal-mouse-popup')).not.toBeNull()

      // Clicking external focusable button dismisses without stealing focus back to trigger
      fireEvent.pointerDown(extBtn, { button: 0, pointerType: 'mouse' })
      extBtn.focus()
      fireEvent.pointerUp(extBtn, { button: 0, pointerType: 'mouse' })
      fireEvent.click(extBtn, { detail: 1 })
      expect(screen.queryByTestId('nonmodal-mouse-popup')).toBeNull()
      expect(document.activeElement).toBe(extBtn)

      // Clicking non-focusable external element still restores focus to trigger
      fireEvent.click(trigger)
      fireEvent.pointerDown(extPlain, { button: 0, pointerType: 'mouse' })
      fireEvent.pointerUp(extPlain, { button: 0, pointerType: 'mouse' })
      fireEvent.click(extPlain, { detail: 1 })
      expect(screen.queryByTestId('nonmodal-mouse-popup')).toBeNull()
      expect(document.activeElement).toBe(trigger)
    })

    it('preserves accepted touch modality across delayed controlled open + intervening Shift and clears modality on programmatic close', () => {
      const [open, setOpen] = createSignal(false)
      const initialTypes: Array<string> = []
      const finalTypes: Array<string> = []

      render(() => (
        <Dialog.Root
          open={open()}
          onOpenChange={() => {
            // Delayed controlled open handled externally
          }}
        >
          <Dialog.Trigger>Touch Open</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Popup
              data-testid="delayed-touch-dialog"
              initialFocus={(interactionType) => {
                initialTypes.push(interactionType)
                return true
              }}
              finalFocus={(interactionType) => {
                finalTypes.push(interactionType)
                return true
              }}
            >
              <button type="button">Inside</button>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Touch Open' })
      fireEvent.pointerDown(trigger, { pointerType: 'touch' })
      fireEvent.click(trigger, { detail: 1 })

      // Intervening unrelated Shift keydown before controlled open commits
      fireEvent.keyDown(document, { key: 'Shift' })
      setOpen(true)
      flush()
      expect(initialTypes).toEqual(['touch'])

      // Programmatic close must report '' and NOT reuse 'touch'
      setOpen(false)
      flush()
      expect(finalTypes).toEqual([''])
    })

    it('does not confuse independent focus on a distinct external button within 450ms with compat focus after vetoed touch tap', () => {
      const reasons: Array<string> = []
      const [open, setOpen] = createSignal(true)

      render(() => (
        <div>
          <button type="button" data-testid="ext-btn-a">
            External A
          </button>
          <button type="button" data-testid="ext-btn-b">
            External B
          </button>
          <Dialog.Root
            open={open()}
            modal={false}
            onOpenChange={(next, details) => {
              reasons.push(details.reason)
              if (!next && details.reason === 'outside-press') {
                details.cancel()
                return
              }
              setOpen(next)
            }}
          >
            <Dialog.Portal>
              <Dialog.Popup data-testid="veto-distinct-popup">
                <button type="button">Inside</button>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      ))
      flush()

      const extA = screen.getByTestId('ext-btn-a')
      const extB = screen.getByTestId('ext-btn-b')

      // Vetoed touch tap on External A
      fireEvent.pointerDown(extA, { pointerType: 'touch' })
      fireEvent.pointerUp(extA, { pointerType: 'touch' })
      // Delayed compatibility focusin on External A must stay suppressed
      extA.focus()
      flush()
      expect(open()).toBe(true)
      expect(reasons).toEqual(['outside-press'])

      // Independent focus on distinct External B within 450ms must trigger focus-out
      extB.focus()
      flush()
      expect(open()).toBe(false)
      expect(reasons).toEqual(['outside-press', 'focus-out'])
    })
  })
})

describe('popup focus restoration when the focused element is removed', () => {
  async function removeFocusedButton(popup: HTMLElement) {
    const button = popup.querySelector('button') as HTMLButtonElement
    button.focus()
    expect(document.activeElement).toBe(button)
    // Browsers fire `focusout` while the focused element is removed; jsdom does not.
    button.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null }))
    button.remove()
    await Promise.resolve()
  }

  it('returns focus to the Dialog popup', async () => {
    render(() => (
      <Dialog.Root defaultOpen>
        <Dialog.Portal>
          <Dialog.Popup data-testid="popup">
            <button type="button">Remove me</button>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))
    const popup = screen.getByTestId('popup')
    await removeFocusedButton(popup)
    expect(document.activeElement).toBe(popup)
  })

  it('returns focus to the Drawer popup', async () => {
    render(() => (
      <Drawer.Root defaultOpen>
        <Drawer.Portal>
          <Drawer.Popup data-testid="popup">
            <button type="button">Remove me</button>
          </Drawer.Popup>
        </Drawer.Portal>
      </Drawer.Root>
    ))
    const popup = screen.getByTestId('popup')
    await removeFocusedButton(popup)
    expect(document.activeElement).toBe(popup)
  })

  it('does not steal focus that moved to another element', async () => {
    render(() => (
      <div>
        <button type="button" data-testid="outside">
          Outside
        </button>
        <Dialog.Root defaultOpen modal={false}>
          <Dialog.Portal>
            <Dialog.Popup data-testid="popup">
              <button type="button">Remove me</button>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
    ))
    const popup = screen.getByTestId('popup')
    const button = popup.querySelector('button') as HTMLButtonElement
    const outside = screen.getByTestId('outside')
    button.focus()
    button.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: outside }))
    outside.focus()
    button.remove()
    await Promise.resolve()
    expect(document.activeElement).toBe(outside)
  })

  it('restores focus to trigger when Close is used after controlled outsidePress is ignored', () => {
    const [open, setOpen] = createSignal(true)

    render(() => (
      <div>
        <button type="button" data-testid="outside">
          Outside
        </button>
        <Dialog.Root open={open()} modal={false}>
          <Dialog.Trigger>Open</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Popup data-testid="popup">
              <Dialog.Close onClick={() => setOpen(false)}>Close</Dialog.Close>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
    ))

    const trigger = screen.getByRole('button', { name: 'Open' })
    const outside = screen.getByTestId('outside')

    fireEvent.pointerDown(outside)
    fireEvent.click(outside)
    expect(screen.getByTestId('popup')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(document.activeElement).toBe(trigger)
  })

  it('does not report keyboard interaction for finalFocus after controlled Escape is ignored', () => {
    const [open, setOpen] = createSignal(true)
    const interactions: Array<string> = []

    render(() => (
      <Dialog.Root open={open()} modal={false}>
        <Dialog.Trigger>Open</Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Popup
            data-testid="popup"
            finalFocus={(interactionType) => {
              interactions.push(interactionType)
              return true
            }}
          >
            <Dialog.Close onClick={() => setOpen(false)}>Close</Dialog.Close>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.getByTestId('popup')).toBeTruthy()

    const closeBtn = screen.getByRole('button', { name: 'Close' })
    fireEvent.pointerDown(closeBtn, { pointerType: 'mouse' })
    fireEvent.click(closeBtn)
    expect(interactions.at(-1)).not.toBe('keyboard')
  })

  it('preserves --nested-dialogs when parent popup uses a string style prop', () => {
    const [childOpen, setChildOpen] = createSignal(false)
    render(() => (
      <Dialog.Root defaultOpen>
        <Dialog.Portal>
          <Dialog.Popup data-testid="parent" style="background: red;">
            Parent
            <Dialog.Root open={childOpen()}>
              <Dialog.Portal>
                <Dialog.Popup>Child</Dialog.Popup>
              </Dialog.Portal>
            </Dialog.Root>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))
    flush()

    const parent = screen.getByTestId('parent')
    expect(parent.style.getPropertyValue('--nested-dialogs')).toBe('')
    expect(parent.style.background).toBe('red')

    setChildOpen(true)
    flush()
    expect(parent.style.getPropertyValue('--nested-dialogs')).toBe('1')
    expect(parent.style.background).toBe('red')

    setChildOpen(false)
    flush()
    expect(parent.style.getPropertyValue('--nested-dialogs')).toBe('')
  })
})

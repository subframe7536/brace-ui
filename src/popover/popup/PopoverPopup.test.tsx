import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it } from 'vitest'

import { Popover } from '../index'

afterEach(cleanup)

describe('<Popover.Popup />', () => {
  describe('prop: id', () => {
    it('generates a default id and connects trigger aria-controls', () => {
      render(() => (
        <Popover.Root defaultOpen>
          <Popover.Trigger>Toggle</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>Body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const popup = screen.getByRole('dialog')
      const trigger = screen.getByRole('button', { name: 'Toggle' })
      expect(popup.id).not.toBe('')
      expect(trigger.getAttribute('aria-controls')).toBe(popup.id)
    })

    it('uses a custom id and updates trigger aria-controls reactively', () => {
      const [popupId, setPopupId] = createSignal('custom-popup-1')

      render(() => (
        <Popover.Root defaultOpen>
          <Popover.Trigger>Toggle</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup id={popupId()}>Body</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ))

      const popup = screen.getByRole('dialog')
      const trigger = screen.getByRole('button', { name: 'Toggle' })
      expect(popup.id).toBe('custom-popup-1')
      expect(trigger.getAttribute('aria-controls')).toBe('custom-popup-1')

      setPopupId('custom-popup-2')
      flush()
      expect(popup.id).toBe('custom-popup-2')
      expect(trigger.getAttribute('aria-controls')).toBe('custom-popup-2')
    })
  })

  it('supports Portal keepMounted and custom container', () => {
    const container = document.createElement('div')
    document.body.append(container)

    render(() => (
      <Popover.Root>
        <Popover.Trigger>Toggle</Popover.Trigger>
        <Popover.Portal container={container} keepMounted>
          <Popover.Backdrop data-testid="backdrop" />
          <Popover.Positioner data-testid="positioner">
            <Popover.Popup data-testid="popup">Kept mounted</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    const popup = screen.getByTestId('popup')
    const backdrop = screen.getByTestId('backdrop')
    expect(container.contains(popup)).toBe(true)
    expect(popup.hasAttribute('hidden')).toBe(true)
    expect(popup.hasAttribute('data-closed')).toBe(true)
    expect(backdrop.hasAttribute('hidden')).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: 'Toggle' }))
    expect(popup.hasAttribute('hidden')).toBe(false)
    expect(popup.hasAttribute('data-open')).toBe(true)
    expect(backdrop.hasAttribute('hidden')).toBe(false)

    container.remove()
  })

  it('traps Tab focus inside popup when modal="trap-focus"', () => {
    render(() => (
      <Popover.Root defaultOpen modal="trap-focus">
        <Popover.Trigger>Open</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup>
              <button>First</button>
              <Popover.Close>Last</Popover.Close>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    const first = screen.getByRole('button', { name: 'First' })
    const last = screen.getByRole('button', { name: 'Last' })

    expect(document.activeElement).toBe(first)

    last.focus()
    fireEvent.keyDown(last, { key: 'Tab' })
    expect(document.activeElement).toBe(first)

    fireEvent.keyDown(first, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(last)
  })

  it('supports initialFocus and finalFocus targets', () => {
    let secondInput: HTMLInputElement | undefined
    let outsideTarget: HTMLButtonElement | undefined

    render(() => (
      <div>
        <button
          ref={(el) => {
            outsideTarget = el
          }}
        >
          Return Target
        </button>
        <Popover.Root>
          <Popover.Trigger>Open</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup initialFocus={() => secondInput} finalFocus={() => outsideTarget}>
                <input aria-label="First" />
                <input
                  aria-label="Second"
                  ref={(el) => {
                    secondInput = el
                  }}
                />
                <Popover.Close>Close</Popover.Close>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      </div>
    ))

    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
    expect(document.activeElement).toBe(secondInput)

    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(document.activeElement).toBe(outsideTarget)
  })

  it('does not move focus when initialFocus={false} and finalFocus={false}', () => {
    render(() => (
      <div>
        <button>External Focus</button>
        <Popover.Root>
          <Popover.Trigger>Open</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup initialFocus={false} finalFocus={false}>
                <input aria-label="Inside" />
                <Popover.Close>Close</Popover.Close>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      </div>
    ))

    const external = screen.getByRole('button', { name: 'External Focus' })
    external.focus()
    expect(document.activeElement).toBe(external)

    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
    expect(document.activeElement).toBe(external)

    const inside = screen.getByLabelText('Inside')
    inside.focus()
    expect(document.activeElement).toBe(inside)

    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(document.activeElement).not.toBe(screen.getByRole('button', { name: 'Open' }))
  })

  it('sets --popup-width and --popup-height CSS variables when mounted', () => {
    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup data-testid="popup">Sized content</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    const popup = screen.getByTestId('popup')
    expect(popup.style.getPropertyValue('--popup-width')).toMatch(/px$/)
    expect(popup.style.getPropertyValue('--popup-height')).toMatch(/px$/)
  })

  it('supports Popover.Close disabled and non-native button props', () => {
    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup>
              <Popover.Close disabled>Disabled Close</Popover.Close>
              <Popover.Close render={(p) => <span {...p} />} nativeButton={false}>
                Span Close
              </Popover.Close>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    const disabledClose = screen.getByRole('button', { name: 'Disabled Close' })
    fireEvent.click(disabledClose)
    expect(screen.getByRole('dialog')).toBeTruthy()

    const spanClose = screen.getByRole('button', { name: 'Span Close' })
    expect(spanClose.tagName).toBe('SPAN')
    fireEvent.keyDown(spanClose, { key: 'Enter' })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('supports render prop and transition data attributes on Popup and Backdrop', () => {
    render(() => (
      <Popover.Root>
        <Popover.Trigger>Open</Popover.Trigger>
        <Popover.Portal>
          <Popover.Backdrop
            data-testid="backdrop"
            class={(s) => (s.open ? 'bd-open' : 'bd-closed')}
          />
          <Popover.Positioner>
            <Popover.Popup
              class={(s) => (s.open ? 'pop-open' : 'pop-closed')}
              render={(props, state) => (
                <section {...props} data-side-state={state.side}>
                  Custom Section Popup
                </section>
              )}
            />
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
    const popup = screen.getByRole('dialog')
    expect(popup.tagName).toBe('SECTION')
    expect(popup.classList.contains('pop-open')).toBe(true)
    expect(popup.getAttribute('data-side-state')).toBe('bottom')
    expect(popup.hasAttribute('data-open')).toBe(true)

    const backdrop = screen.getByTestId('backdrop')
    expect(backdrop.classList.contains('bd-open')).toBe(true)
    expect(backdrop.hasAttribute('data-open')).toBe(true)
  })

  it('preserves auto-generated popup id and aria-controls when id={undefined} is passed explicitly', () => {
    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Trigger>Trigger</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup id={undefined}>Body</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))
    flush()

    const trigger = screen.getByRole('button', { name: 'Trigger' })
    const popup = screen.getByRole('dialog')
    expect(popup.id).toBeTruthy()
    expect(trigger.getAttribute('aria-controls')).toBe(popup.id)
  })

  it('does not steal focus back to trigger when dismissed by outside press on another focusable element', () => {
    render(() => (
      <div>
        <Popover.Root>
          <Popover.Trigger>Open</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>
                <button type="button">Inside</button>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
        <button type="button">Outside Button</button>
      </div>
    ))

    const trigger = screen.getByRole('button', { name: 'Open' })
    const outsideButton = screen.getByRole('button', { name: 'Outside Button' })

    fireEvent.click(trigger)
    flush()
    expect(screen.getByRole('dialog')).toBeTruthy()

    // Simulate clicking outside focusable button: pointerdown dismisses and outsideButton receives focus.
    fireEvent.pointerDown(outsideButton, { button: 0, pointerType: 'mouse' })
    outsideButton.focus()
    fireEvent.pointerUp(outsideButton, { button: 0, pointerType: 'mouse' })
    fireEvent.click(outsideButton, { button: 0, detail: 1 })
    flush()

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(outsideButton)
  })

  it('restores focus to trigger for non-focusable, inert, and disabled-fieldset outside targets, while respecting summary, tabindex=-1, shadow DOM, and finalFocus', () => {
    let customFinalFocusEl: HTMLButtonElement | undefined

    render(() => (
      <div>
        <Popover.Root>
          <Popover.Trigger>Open A</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>
                <button type="button">Inside A</button>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
        <div data-testid="non-focusable">Plain text</div>
        <fieldset disabled>
          <button type="button" data-testid="disabled-fieldset-btn">
            Disabled via fieldset
          </button>
        </fieldset>
        <div inert>
          <button type="button" data-testid="inert-btn">
            Inert button
          </button>
        </div>
        <details>
          <summary data-testid="outside-summary">Summary target</summary>
        </details>
        <div tabindex={-1} data-testid="programmatic-focusable">
          Focusable panel
        </div>
        <div data-testid="shadow-host" />
        <button type="button" ref={customFinalFocusEl}>
          Explicit Final
        </button>
      </div>
    ))

    const trigger = screen.getByRole('button', { name: 'Open A' })

    // 1. Non-focusable outside target -> restores focus to trigger.
    fireEvent.click(trigger)
    flush()
    const nonFocusable = screen.getByTestId('non-focusable')
    fireEvent.pointerDown(nonFocusable, { button: 0, pointerType: 'mouse' })
    fireEvent.pointerUp(nonFocusable, { button: 0, pointerType: 'mouse' })
    fireEvent.click(nonFocusable, { button: 0, detail: 1 })
    flush()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(trigger)

    // 2. Button inside <fieldset disabled> -> not focusable -> restores focus to trigger.
    fireEvent.click(trigger)
    flush()
    const disabledFieldsetBtn = screen.getByTestId('disabled-fieldset-btn')
    fireEvent.pointerDown(disabledFieldsetBtn, {
      button: 0,
      pointerType: 'mouse',
    })
    fireEvent.pointerUp(disabledFieldsetBtn, {
      button: 0,
      pointerType: 'mouse',
    })
    fireEvent.click(disabledFieldsetBtn, { button: 0, detail: 1 })
    flush()
    expect(document.activeElement).toBe(trigger)

    // 3. Button inside [inert] -> not focusable -> restores focus to trigger.
    fireEvent.click(trigger)
    flush()
    const inertBtn = screen.getByTestId('inert-btn')
    fireEvent.pointerDown(inertBtn, { button: 0, pointerType: 'mouse' })
    fireEvent.pointerUp(inertBtn, { button: 0, pointerType: 'mouse' })
    fireEvent.click(inertBtn, { button: 0, detail: 1 })
    flush()
    expect(document.activeElement).toBe(trigger)

    // 4. <summary> -> focusable -> does not steal focus back to trigger.
    fireEvent.click(trigger)
    flush()
    const summary = screen.getByTestId('outside-summary')
    fireEvent.pointerDown(summary, { button: 0, pointerType: 'mouse' })
    fireEvent.pointerUp(summary, { button: 0, pointerType: 'mouse' })
    fireEvent.click(summary, { button: 0, detail: 1 })
    flush()
    expect(document.activeElement).not.toBe(trigger)

    // 5. tabindex="-1" -> pointer-focusable -> does not steal focus back to trigger.
    fireEvent.click(trigger)
    flush()
    const programmatic = screen.getByTestId('programmatic-focusable')
    fireEvent.pointerDown(programmatic, { button: 0, pointerType: 'mouse' })
    fireEvent.pointerUp(programmatic, { button: 0, pointerType: 'mouse' })
    fireEvent.click(programmatic, { button: 0, detail: 1 })
    flush()
    expect(document.activeElement).not.toBe(trigger)

    // 6. Focusable button inside Shadow DOM (event retargeted at shadow host) -> does not steal focus.
    const shadowHost = screen.getByTestId('shadow-host')
    const shadowRoot = shadowHost.attachShadow({ mode: 'open' })
    const shadowBtn = document.createElement('button')
    shadowBtn.textContent = 'Shadow Action'
    shadowRoot.append(shadowBtn)

    fireEvent.click(trigger)
    flush()
    shadowBtn.dispatchEvent(
      new MouseEvent('pointerdown', { bubbles: true, composed: true, cancelable: true, button: 0 }),
    )
    shadowBtn.dispatchEvent(
      new MouseEvent('pointerup', { bubbles: true, composed: true, cancelable: true, button: 0 }),
    )
    shadowBtn.dispatchEvent(
      new MouseEvent('click', {
        bubbles: true,
        composed: true,
        cancelable: true,
        button: 0,
        detail: 1,
      }),
    )
    flush()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).not.toBe(trigger)

    // 7. Explicit finalFocus still takes precedence over outside-press.
    render(() => (
      <Popover.Root>
        <Popover.Trigger>Open B</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup finalFocus={() => customFinalFocusEl}>
              <button type="button">Inside B</button>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))
    fireEvent.click(screen.getByRole('button', { name: 'Open B' }))
    flush()
    fireEvent.pointerDown(summary, { button: 0, pointerType: 'mouse' })
    fireEvent.pointerUp(summary, { button: 0, pointerType: 'mouse' })
    fireEvent.click(summary, { button: 0, detail: 1 })
    flush()
    expect(document.activeElement).toBe(customFinalFocusEl)
  })

  it('supports explicit initialFocus and finalFocus targets (direct and getter) inside an iframe realm', () => {
    const iframe = document.createElement('iframe')
    document.body.append(iframe)
    const doc = iframe.contentDocument!
    const host = doc.createElement('div')
    doc.body.append(host)

    const directFinal = doc.createElement('button')
    directFinal.type = 'button'
    directFinal.textContent = 'Iframe Direct Final'
    doc.body.append(directFinal)

    let iframeInitialBtn: HTMLButtonElement | undefined

    render(
      () => (
        <Popover.Root>
          <Popover.Trigger data-testid="iframe-trigger">Open Iframe</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup initialFocus={() => iframeInitialBtn} finalFocus={directFinal}>
                <button type="button">First Button</button>
                <button type="button" ref={iframeInitialBtn}>
                  Target Initial
                </button>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ),
      { container: host },
    )
    flush()

    const trigger = host.querySelector('[data-testid="iframe-trigger"]') as HTMLButtonElement
    fireEvent.click(trigger)
    flush()
    expect(doc.activeElement).toBe(iframeInitialBtn)

    fireEvent.keyDown(doc, { key: 'Escape' })
    flush()
    expect(doc.activeElement).toBe(directFinal)

    iframe.remove()
  })

  it('preserves accepted touch modality on delayed controlled open + intervening Shift and reports empty on programmatic close', () => {
    const [open, setOpen] = createSignal(false)
    const initialTypes: Array<string> = []
    const finalTypes: Array<string> = []

    render(() => (
      <Popover.Root
        open={open()}
        onOpenChange={() => {
          // Delayed controlled open handled externally
        }}
      >
        <Popover.Trigger>Touch Popover</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup
              data-testid="delayed-touch-popover"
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
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Touch Popover' })
    fireEvent.pointerDown(trigger, { pointerType: 'touch' })
    fireEvent.click(trigger, { detail: 1 })

    fireEvent.keyDown(document, { key: 'Shift' })
    setOpen(true)
    flush()
    expect(initialTypes).toEqual(['touch'])

    setOpen(false)
    flush()
    expect(finalTypes).toEqual([''])
  })
})

describe('Popover.Popup focus restoration when the focused element is removed', () => {
  it('returns focus to the popup', async () => {
    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Trigger>Open</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup data-testid="popup">
              <button type="button">Remove me</button>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))
    const popup = screen.getByTestId('popup')
    const button = popup.querySelector('button') as HTMLButtonElement
    button.focus()
    expect(document.activeElement).toBe(button)
    // Browsers fire `focusout` while the focused element is removed; jsdom does not.
    button.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null }))
    button.remove()
    await Promise.resolve()
    expect(document.activeElement).toBe(popup)
  })

  it('re-applies focus in the new document when Popover.Portal migrates from iframe A to iframe B', async () => {
    const frameA = document.createElement('iframe')
    const frameB = document.createElement('iframe')
    document.body.append(frameA, frameB)
    const docA = frameA.contentDocument!
    const docB = frameB.contentDocument!
    const containerA = docA.createElement('div')
    const containerB = docB.createElement('div')
    docA.body.append(containerA)
    docB.body.append(containerB)

    const [container, setContainer] = createSignal<HTMLElement>(containerA)
    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Trigger>Open</Popover.Trigger>
        <Popover.Portal container={container()}>
          <Popover.Positioner>
            <Popover.Popup data-testid="popup">
              <button type="button" data-testid="inner">
                Action
              </button>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ))
    flush()
    await Promise.resolve()

    const innerA = docA.querySelector('[data-testid="inner"]') as HTMLButtonElement
    expect(docA.activeElement).toBe(innerA)

    setContainer(containerB)
    flush()
    await Promise.resolve()

    const innerB = docB.querySelector('[data-testid="inner"]') as HTMLButtonElement
    expect(innerB.ownerDocument).toBe(docB)
    expect(docB.activeElement).toBe(innerB)

    frameA.remove()
    frameB.remove()
  })
})

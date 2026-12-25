import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { REASONS } from '../../internals/reasons'
import { Select } from '../index'

describe('Select.Popup', () => {
  it.each(['Enter', 'ArrowDown'])(
    'marks %s opens on both parts and Escape closes on exit',
    (key) => {
      render(() => (
        <Select.Root>
          <Select.Trigger data-testid="trigger" />
          <Select.Portal keepMounted>
            <Select.Positioner data-testid="positioner">
              <Select.Popup data-testid="popup">
                <Select.Item value="a">A</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))
      fireEvent.keyDown(screen.getByTestId('trigger'), { key })
      const popup = screen.getByTestId('popup')
      expect(popup.getAttribute('data-instant')).toBe('click')
      expect(screen.getByTestId('positioner').getAttribute('data-instant')).toBe('click')
      fireEvent.keyDown(popup, { key: 'Escape' })
      expect(popup.getAttribute('data-instant')).toBe('dismiss')
    },
  )

  it.each([true, false])(
    'expires ignored controlled keyboard requests (cancel=%s)',
    async (cancel) => {
      const [open, setOpen] = createSignal(false)
      render(() => (
        <Select.Root
          open={open()}
          onOpenChange={(_, details) => {
            if (cancel) {
              details.cancel()
            }
          }}
        >
          <Select.Trigger data-testid="trigger" />
          <Select.Portal keepMounted>
            <Select.Positioner>
              <Select.Popup data-testid="popup" />
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))
      fireEvent.keyDown(screen.getByTestId('trigger'), { key: 'ArrowDown' })
      await Promise.resolve()
      setOpen(true)
      flush()
      expect(screen.getByTestId('popup').hasAttribute('data-instant')).toBe(false)
    },
  )

  it.each(['mouse', 'keyboard'])(
    'maps %s selection and clears the marker on external reopen',
    (method) => {
      const [open, setOpen] = createSignal(false)
      render(() => (
        <Select.Root open={open()} onOpenChange={setOpen}>
          <Select.Trigger data-testid="trigger" />
          <Select.Portal keepMounted>
            <Select.Positioner>
              <Select.Popup data-testid="popup">
                <Select.Item value="a">A</Select.Item>
                <Select.Item value="b">B</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))
      fireEvent.mouseDown(screen.getByTestId('trigger'), { detail: 1 })
      const popup = screen.getByTestId('popup')
      expect(open()).toBe(true)
      expect(popup.hasAttribute('data-instant')).toBe(false)
      if (method === 'mouse') {
        const option = screen.getByRole('option', { name: 'B' })
        fireEvent.pointerDown(option, { pointerType: 'mouse' })
        fireEvent.mouseDown(option, { detail: 1 })
        fireEvent.click(option, { detail: 1 })
      } else {
        fireEvent.keyDown(popup, { key: 'ArrowDown' })
        fireEvent.keyDown(popup, { key: 'Enter' })
      }
      expect(open()).toBe(false)
      expect(popup.getAttribute('data-instant')).toBe(method === 'keyboard' ? 'click' : null)
      setOpen(true)
      flush()
      expect(popup.hasAttribute('data-instant')).toBe(false)
    },
  )

  it('returns to the trigger on Shift+Tab during exit', () => {
    const [open, setOpen] = createSignal(true)
    render(() => (
      <Select.Root open={open()}>
        <Select.Trigger data-testid="trigger" />
        <Select.Portal keepMounted>
          <Select.Positioner>
            <Select.Popup data-testid="popup" finalFocus={false}>
              <Select.Item value="a">A</Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))
    const popup = screen.getByTestId('popup')
    setOpen(false)
    flush()
    fireEvent.keyDown(popup, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(screen.getByTestId('trigger'))
  })
  describe('ARIA attributes and roles', () => {
    it('has listbox aria attributes when no Select.List is present', () => {
      render(() => (
        <Select.Root defaultOpen multiple readOnly>
          <Select.Label id="my-label">Label</Select.Label>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup data-testid="popup">
                <Select.Item value="a">
                  <Select.ItemText>Alpha</Select.ItemText>
                </Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const popup = screen.getByTestId('popup')
      expect(popup.getAttribute('role')).toBe('listbox')
      expect(popup.getAttribute('aria-multiselectable')).toBe('true')
      expect(popup.getAttribute('aria-readonly')).toBe('true')
      expect(popup.getAttribute('aria-labelledby')).toBe('my-label')
    })

    it('places listbox aria attributes on Select.List instead if it is present', () => {
      render(() => (
        <Select.Root defaultOpen multiple readOnly>
          <Select.Label id="my-label">Label</Select.Label>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup data-testid="popup">
                <Select.List data-testid="list">
                  <Select.Item value="a">
                    <Select.ItemText>Alpha</Select.ItemText>
                  </Select.Item>
                </Select.List>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const popup = screen.getByTestId('popup')
      const list = screen.getByTestId('list')
      expect(popup.getAttribute('role')).toBe('presentation')
      expect(popup.hasAttribute('aria-multiselectable')).toBe(false)
      expect(list.getAttribute('role')).toBe('listbox')
      expect(list.getAttribute('aria-multiselectable')).toBe('true')
      expect(list.getAttribute('aria-readonly')).toBe('true')
      expect(list.getAttribute('aria-labelledby')).toBe('my-label')
    })

    it('renders role="dialog" when wrapped in Select.FilterProvider', () => {
      render(() => (
        <Select.FilterProvider>
          <Select.Root defaultOpen>
            <Select.Label id="filter-label">Countries</Select.Label>
            <Select.Trigger>
              <Select.Value />
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup data-testid="popup">
                  <Select.Input aria-label="Search" />
                  <Select.List>
                    <Select.Item value="a">Alpha</Select.Item>
                  </Select.List>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </Select.FilterProvider>
      ))

      const popup = screen.getByTestId('popup')
      expect(popup.getAttribute('role')).toBe('dialog')
      expect(popup.getAttribute('aria-labelledby')).toBe('filter-label')
    })

    it('allows overriding aria-labelledby on popup', () => {
      render(() => (
        <Select.Root defaultOpen>
          <Select.Label id="root-label">Root</Select.Label>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup data-testid="popup" aria-labelledby="custom-popup-label">
                <Select.Item value="a">Alpha</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      expect(screen.getByTestId('popup').getAttribute('aria-labelledby')).toBe('custom-popup-label')
    })

    it('uses explicit popup id and wires trigger aria-controls to it when no Select.List exists', () => {
      render(() => (
        <Select.Root defaultOpen>
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup id="custom-popup-list" data-testid="popup">
                <Select.Item value="a">Alpha</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      expect(screen.getByTestId('popup').id).toBe('custom-popup-list')
      expect(screen.getByTestId('trigger').getAttribute('aria-controls')).toBe('custom-popup-list')
    })

    it('omits aria-multiselectable in single mode and aria-readonly when not readOnly', () => {
      render(() => (
        <Select.Root defaultOpen>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup data-testid="popup">
                <Select.Item value="a">Alpha</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const popup = screen.getByTestId('popup')
      expect(popup.hasAttribute('aria-multiselectable')).toBe(false)
      expect(popup.hasAttribute('aria-readonly')).toBe(false)
    })

    it('sets tabindex="-1" on popup', () => {
      render(() => (
        <Select.Root defaultOpen>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup data-testid="popup">
                <Select.Item value="a">Alpha</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      expect(screen.getByTestId('popup').getAttribute('tabindex')).toBe('-1')
    })
  })

  describe('data attributes, state callbacks, and render prop', () => {
    it('sets data-open when open', () => {
      render(() => (
        <Select.Root defaultOpen>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup data-testid="popup">
                <Select.Item value="a">Alpha</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      expect(screen.getByTestId('popup').hasAttribute('data-open')).toBe(true)
    })

    it('sets data-side="none" when alignItemWithTrigger is active by default', () => {
      render(() => (
        <Select.Root defaultOpen>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup data-testid="popup">
                <Select.Item value="a">Alpha</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      expect(screen.getByTestId('popup').getAttribute('data-side')).toBe('none')
    })

    it('sets data-side to positioner side when alignItemWithTrigger is false', () => {
      render(() => (
        <Select.Root defaultOpen>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner alignItemWithTrigger={false} side="top" align="start">
              <Select.Popup data-testid="popup">
                <Select.Item value="a">Alpha</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const popup = screen.getByTestId('popup')
      expect(popup.getAttribute('data-side')).toBe('top')
      expect(popup.getAttribute('data-align')).toBe('start')
    })

    it('sets data-align matching positioner align', () => {
      render(() => (
        <Select.Root defaultOpen>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner align="end">
              <Select.Popup data-testid="popup">
                <Select.Item value="a">Alpha</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      expect(screen.getByTestId('popup').getAttribute('data-align')).toBe('end')
    })

    it('passes state to class and style functions', () => {
      render(() => (
        <Select.Root defaultOpen>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner alignItemWithTrigger={false} side="bottom" align="start">
              <Select.Popup
                data-testid="popup"
                class={(s) => `${s.open ? 'open' : 'closed'}-${s.side}-${s.align}`}
                style={(s) => ({ 'z-index': s.open ? '10' : '1' })}
              >
                <Select.Item value="a">Alpha</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const popup = screen.getByTestId('popup')
      expect(popup.className).toBe('open-bottom-start')
      expect(popup.style.zIndex).toBe('10')
    })

    it('supports function render prop and ref forwarding', () => {
      let popupEl: HTMLDivElement | undefined

      render(() => (
        <Select.Root defaultOpen>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup
                data-testid="fn-popup"
                ref={(el) => (popupEl = el)}
                render={(props, s) => <section {...props} data-is-open={String(s.open)} />}
              >
                <Select.Item value="a">Alpha</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const fnPopup = screen.getByTestId('fn-popup')
      expect(fnPopup.tagName).toBe('SECTION')
      expect(fnPopup.getAttribute('data-is-open')).toBe('true')
      expect(popupEl).toBe(fnPopup)
    })
  })

  describe('initial focus and highlight on open', () => {
    it('highlights and focuses the first enabled item when no value is selected', () => {
      render(() => (
        <Select.Root defaultOpen>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">Alpha</Select.Item>
                <Select.Item value="b">Beta</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const alpha = screen.getByRole('option', { name: 'Alpha' })
      expect(alpha.hasAttribute('data-highlighted')).toBe(true)
      expect(document.activeElement).toBe(alpha)
    })

    it('highlights and focuses the first item on open even when it is disabled', () => {
      render(() => (
        <Select.Root defaultOpen>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a" disabled>
                  Alpha
                </Select.Item>
                <Select.Item value="b">Beta</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const alpha = screen.getByRole('option', { name: 'Alpha' })
      expect(alpha.hasAttribute('data-highlighted')).toBe(true)
      expect(document.activeElement).toBe(alpha)
    })

    it('highlights and focuses the currently selected item on open', () => {
      render(() => (
        <Select.Root defaultOpen defaultValue="b">
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">Alpha</Select.Item>
                <Select.Item value="b">Beta</Select.Item>
                <Select.Item value="c">Gamma</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const beta = screen.getByRole('option', { name: 'Beta' })
      expect(beta.hasAttribute('data-highlighted')).toBe(true)
      expect(document.activeElement).toBe(beta)
    })

    it('falls back to first enabled item when the selected item is disabled', () => {
      render(() => (
        <Select.Root defaultOpen defaultValue="b">
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">Alpha</Select.Item>
                <Select.Item value="b" disabled>
                  Beta
                </Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const alpha = screen.getByRole('option', { name: 'Alpha' })
      expect(alpha.hasAttribute('data-highlighted')).toBe(true)
      expect(document.activeElement).toBe(alpha)
    })

    it('focuses the popup itself when there are no items', () => {
      render(() => (
        <Select.Root defaultOpen>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup data-testid="popup" />
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      expect(document.activeElement).toBe(screen.getByTestId('popup'))
    })

    it('focuses a disabled item on open when all items are disabled', () => {
      render(() => (
        <Select.Root defaultOpen>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup data-testid="popup">
                <Select.Item value="a" disabled>
                  Alpha
                </Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      expect(document.activeElement).toBe(screen.getByRole('option', { name: 'Alpha' }))
    })

    it('focuses Select.Input on open inside Select.FilterProvider', () => {
      render(() => (
        <Select.FilterProvider>
          <Select.Root defaultOpen>
            <Select.Trigger>
              <Select.Value />
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup>
                  <Select.Input aria-label="Search" />
                  <Select.List>
                    <Select.Item value="a">Alpha</Select.Item>
                  </Select.List>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </Select.FilterProvider>
      ))
      flush()

      expect(document.activeElement).toBe(screen.getByRole('searchbox', { name: 'Search' }))
    })
  })

  describe('keyboard navigation', () => {
    it('moves highlight forward with ArrowDown and wraps around to first item', () => {
      render(() => (
        <Select.Root defaultOpen>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">Alpha</Select.Item>
                <Select.Item value="b">Beta</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const listbox = screen.getByRole('listbox')
      const alpha = screen.getByRole('option', { name: 'Alpha' })
      const beta = screen.getByRole('option', { name: 'Beta' })

      expect(alpha.hasAttribute('data-highlighted')).toBe(true)
      fireEvent.keyDown(listbox, { key: 'ArrowDown' })
      expect(beta.hasAttribute('data-highlighted')).toBe(true)
      fireEvent.keyDown(listbox, { key: 'ArrowDown' })
      expect(alpha.hasAttribute('data-highlighted')).toBe(true)
    })

    it('moves highlight backward with ArrowUp and wraps around to last item', () => {
      render(() => (
        <Select.Root defaultOpen>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">Alpha</Select.Item>
                <Select.Item value="b">Beta</Select.Item>
                <Select.Item value="c">Gamma</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const listbox = screen.getByRole('listbox')
      const alpha = screen.getByRole('option', { name: 'Alpha' })
      const gamma = screen.getByRole('option', { name: 'Gamma' })

      expect(alpha.hasAttribute('data-highlighted')).toBe(true)
      fireEvent.keyDown(listbox, { key: 'ArrowUp' })
      expect(gamma.hasAttribute('data-highlighted')).toBe(true)
    })

    it('focuses disabled items when navigating with ArrowDown and ArrowUp', () => {
      render(() => (
        <Select.Root defaultOpen>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">Alpha</Select.Item>
                <Select.Item value="b" disabled>
                  Beta
                </Select.Item>
                <Select.Item value="c">Gamma</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const listbox = screen.getByRole('listbox')
      const alpha = screen.getByRole('option', { name: 'Alpha' })
      const beta = screen.getByRole('option', { name: 'Beta' })
      const gamma = screen.getByRole('option', { name: 'Gamma' })

      fireEvent.keyDown(listbox, { key: 'ArrowDown' })
      expect(beta.hasAttribute('data-highlighted')).toBe(true)
      expect(document.activeElement).toBe(beta)

      fireEvent.keyDown(listbox, { key: 'ArrowDown' })
      expect(gamma.hasAttribute('data-highlighted')).toBe(true)

      fireEvent.keyDown(listbox, { key: 'ArrowUp' })
      fireEvent.keyDown(listbox, { key: 'ArrowUp' })
      expect(alpha.hasAttribute('data-highlighted')).toBe(true)
    })

    it('jumps to the first and last items on Home and End, including disabled ones', () => {
      render(() => (
        <Select.Root defaultOpen defaultValue="c">
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a" disabled>
                  Alpha
                </Select.Item>
                <Select.Item value="b">Beta</Select.Item>
                <Select.Item value="c">Gamma</Select.Item>
                <Select.Item value="d" disabled>
                  Delta
                </Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const listbox = screen.getByRole('listbox')
      const alpha = screen.getByRole('option', { name: 'Alpha' })
      const delta = screen.getByRole('option', { name: 'Delta' })

      fireEvent.keyDown(listbox, { key: 'Home' })
      expect(alpha.hasAttribute('data-highlighted')).toBe(true)

      fireEvent.keyDown(listbox, { key: 'End' })
      expect(delta.hasAttribute('data-highlighted')).toBe(true)
    })

    it('supports Home, End, ArrowUp, Escape, and Tab keyboard interactions', () => {
      render(() => (
        <Select.Root>
          <Select.Trigger>
            <Select.Value placeholder="Pick" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">
                  <Select.ItemText>Alpha</Select.ItemText>
                </Select.Item>
                <Select.Item value="b">
                  <Select.ItemText>Beta</Select.ItemText>
                </Select.Item>
                <Select.Item value="c">
                  <Select.ItemText>Gamma</Select.ItemText>
                </Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const trigger = screen.getByRole('combobox')
      fireEvent.click(trigger)

      const listbox = screen.getByRole('listbox')
      const alpha = screen.getByRole('option', { name: 'Alpha' })
      const beta = screen.getByRole('option', { name: 'Beta' })
      const gamma = screen.getByRole('option', { name: 'Gamma' })

      expect(alpha.hasAttribute('data-highlighted')).toBe(true)

      fireEvent.keyDown(listbox, { key: 'End' })
      expect(gamma.hasAttribute('data-highlighted')).toBe(true)

      fireEvent.keyDown(listbox, { key: 'ArrowUp' })
      expect(beta.hasAttribute('data-highlighted')).toBe(true)

      fireEvent.keyDown(listbox, { key: 'Home' })
      expect(alpha.hasAttribute('data-highlighted')).toBe(true)

      fireEvent.keyDown(listbox, { key: 'Tab' })
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('navigates across groups without stopping on labels or separators', () => {
      render(() => (
        <Select.Root defaultOpen>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Group>
                  <Select.GroupLabel>Group 1</Select.GroupLabel>
                  <Select.Item value="a">
                    <Select.ItemText>Alpha</Select.ItemText>
                  </Select.Item>
                </Select.Group>
                <Select.Separator />
                <Select.Group>
                  <Select.GroupLabel>Group 2</Select.GroupLabel>
                  <Select.Item value="b">
                    <Select.ItemText>Beta</Select.ItemText>
                  </Select.Item>
                </Select.Group>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const listbox = screen.getByRole('listbox')
      const alpha = screen.getByRole('option', { name: 'Alpha' })
      const beta = screen.getByRole('option', { name: 'Beta' })

      expect(alpha.hasAttribute('data-highlighted')).toBe(true)
      fireEvent.keyDown(listbox, { key: 'ArrowDown' })
      expect(beta.hasAttribute('data-highlighted')).toBe(true)
      fireEvent.keyDown(listbox, { key: 'ArrowUp' })
      expect(alpha.hasAttribute('data-highlighted')).toBe(true)
    })

    it('selects highlighted item on Enter and closes in single mode', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Select.Root defaultOpen onValueChange={onValueChange}>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">Alpha</Select.Item>
                <Select.Item value="b">Beta</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const listbox = screen.getByRole('listbox')
      fireEvent.keyDown(listbox, { key: 'ArrowDown' })
      fireEvent.keyDown(listbox, { key: 'Enter' })

      expect(onValueChange.mock.calls[0]?.[0]).toBe('b')
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('selects highlighted item on Space and closes in single mode', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Select.Root defaultOpen onValueChange={onValueChange}>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">Alpha</Select.Item>
                <Select.Item value="b">Beta</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const listbox = screen.getByRole('listbox')
      fireEvent.keyDown(listbox, { key: 'ArrowDown' })
      fireEvent.keyDown(listbox, { key: ' ' })

      expect(onValueChange.mock.calls[0]?.[0]).toBe('b')
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('toggles highlighted item on Enter and Space without closing in multiple mode', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Select.Root defaultOpen multiple onValueChange={onValueChange}>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">Alpha</Select.Item>
                <Select.Item value="b">Beta</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const listbox = screen.getByRole('listbox')
      fireEvent.keyDown(listbox, { key: 'Enter' })
      expect(onValueChange.mock.calls[0]?.[0]).toEqual(['a'])
      expect(screen.getByRole('listbox')).toBeTruthy()

      fireEvent.keyDown(listbox, { key: 'ArrowDown' })
      fireEvent.keyDown(listbox, { key: ' ' })
      expect(onValueChange.mock.calls[1]?.[0]).toEqual(['a', 'b'])
      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    it('does not commit selection on Enter when readOnly', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Select.Root defaultOpen readOnly onValueChange={onValueChange}>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">Alpha</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Enter' })
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('reports focus-out reason when closing with Tab', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Select.Root defaultOpen onOpenChange={onOpenChange}>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">Alpha</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Tab' })
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(onOpenChange.mock.calls[0]?.[0]).toBe(false)
      expect(onOpenChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.focusOut)
    })
  })

  describe('open typeahead', () => {
    it('highlights matching item by single character', () => {
      render(() => (
        <Select.Root defaultOpen>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="apple">Apple</Select.Item>
                <Select.Item value="banana">Banana</Select.Item>
                <Select.Item value="cherry">Cherry</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const listbox = screen.getByRole('listbox')
      fireEvent.keyDown(listbox, { key: 'c' })
      expect(screen.getByRole('option', { name: 'Cherry' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })

    it('highlights matching item by multi-character sequence', () => {
      render(() => (
        <Select.Root defaultOpen>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="apricot">Apricot</Select.Item>
                <Select.Item value="apple">Apple</Select.Item>
                <Select.Item value="avocado">Avocado</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const listbox = screen.getByRole('listbox')
      fireEvent.keyDown(listbox, { key: 'a' })
      fireEvent.keyDown(listbox, { key: 'v' })
      expect(screen.getByRole('option', { name: 'Avocado' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })

    it('skips disabled items during open typeahead', () => {
      render(() => (
        <Select.Root defaultOpen>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="apple">Apple</Select.Item>
                <Select.Item value="banana" disabled>
                  Banana
                </Select.Item>
                <Select.Item value="blueberry">Blueberry</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const listbox = screen.getByRole('listbox')
      fireEvent.keyDown(listbox, { key: 'b' })
      expect(
        screen.getByRole('option', { name: 'Blueberry' }).hasAttribute('data-highlighted'),
      ).toBe(true)
    })

    it('does not run popup typeahead inside Select.FilterProvider', () => {
      render(() => (
        <Select.FilterProvider>
          <Select.Root defaultOpen>
            <Select.Trigger>
              <Select.Value />
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup data-testid="popup">
                  <Select.Input aria-label="Search" />
                  <Select.List>
                    <Select.Item value="apple">Apple</Select.Item>
                    <Select.Item value="mango">Mango</Select.Item>
                  </Select.List>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </Select.FilterProvider>
      ))

      fireEvent.keyDown(screen.getByTestId('popup'), { key: 'm' })
      expect(screen.getByRole('option', { name: 'Mango' }).hasAttribute('data-highlighted')).toBe(
        false,
      )
    })
  })

  describe('dismissal', () => {
    it('supports open typeahead, Space selection, and Escape dismissal with cancel', () => {
      let blockEscape = true

      render(() => (
        <Select.Root
          onOpenChange={(_open, details) => {
            if (details.reason === 'escape-key' && blockEscape) {
              details.cancel()
            }
          }}
        >
          <Select.Trigger>
            <Select.Value placeholder="Pick" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="apple">
                  <Select.ItemText>Apple</Select.ItemText>
                </Select.Item>
                <Select.Item value="mango">
                  <Select.ItemText>Mango</Select.ItemText>
                </Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const trigger = screen.getByRole('combobox')
      fireEvent.click(trigger)

      const listbox = screen.getByRole('listbox')
      fireEvent.keyDown(listbox, { key: 'm' })
      expect(screen.getByRole('option', { name: 'Mango' }).hasAttribute('data-highlighted')).toBe(
        true,
      )

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.getByRole('listbox')).toBeTruthy()

      blockEscape = false
      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('does not dismiss on Escape when event.defaultPrevented is true', () => {
      render(() => (
        <Select.Root defaultOpen>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">Alpha</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
      event.preventDefault()
      document.dispatchEvent(event)
      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    it('dismisses on outside pointer press with outside-press reason', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <div>
          <button type="button" data-testid="outside">
            Outside
          </button>
          <Select.Root defaultOpen onOpenChange={onOpenChange}>
            <Select.Trigger>
              <Select.Value />
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup>
                  <Select.Item value="a">Alpha</Select.Item>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </div>
      ))

      const outside = screen.getByTestId('outside')
      fireEvent.pointerDown(outside)
      fireEvent.pointerUp(outside)

      expect(screen.queryByRole('listbox')).toBeNull()
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(onOpenChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.outsidePress)
    })

    it('does not dismiss on pointer press inside the popup', () => {
      render(() => (
        <Select.Root defaultOpen>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup data-testid="popup">
                <div data-testid="header">Header</div>
                <Select.Item value="a">Alpha</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const header = screen.getByTestId('header')
      fireEvent.pointerDown(header)
      fireEvent.pointerUp(header)

      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    it('closes on window resize with window-resize reason when alignItemWithTrigger is active', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Select.Root defaultOpen onOpenChange={onOpenChange}>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner alignItemWithTrigger>
              <Select.Popup>
                <Select.Item value="a">Alpha</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      fireEvent(window, new Event('resize'))
      expect(screen.queryByRole('listbox')).toBeNull()
      expect(onOpenChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.windowResize)
    })

    it('does not close on window resize when alignItemWithTrigger is false', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Select.Root defaultOpen onOpenChange={onOpenChange}>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner alignItemWithTrigger={false}>
              <Select.Popup>
                <Select.Item value="a">Alpha</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      fireEvent(window, new Event('resize'))
      expect(screen.getByRole('listbox')).toBeTruthy()
      expect(onOpenChange).not.toHaveBeenCalled()
    })
  })

  describe('prop: finalFocus', () => {
    it('focuses the trigger by default when closing', () => {
      render(() => (
        <Select.Root defaultOpen>
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">Alpha</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(document.activeElement).toBe(screen.getByTestId('trigger'))
    })

    it('respects finalFocus={false} when closing', () => {
      render(() => (
        <div>
          <button type="button" data-testid="outside">
            Outside
          </button>
          <Select.Root defaultOpen>
            <Select.Trigger data-testid="trigger">
              <Select.Value placeholder="Pick" />
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup finalFocus={false}>
                  <Select.Item value="a">A</Select.Item>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </div>
      ))
      const trigger = screen.getByTestId('trigger')
      const outside = screen.getByTestId('outside')
      outside.focus()
      fireEvent.keyDown(document, { key: 'Escape' })
      expect(document.activeElement).not.toBe(trigger)
    })

    it('focuses an explicit HTMLElement passed to finalFocus', () => {
      const [target, setTarget] = createSignal<HTMLButtonElement | undefined>()

      render(() => (
        <div>
          <button type="button" data-testid="custom-focus" ref={setTarget}>
            Custom
          </button>
          <Select.Root defaultOpen>
            <Select.Trigger data-testid="trigger">
              <Select.Value />
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup finalFocus={target()}>
                  <Select.Item value="a">Alpha</Select.Item>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </div>
      ))
      flush()

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(document.activeElement).toBe(screen.getByTestId('custom-focus'))
    })

    it('focuses the element returned by a finalFocus callback function', () => {
      let customEl: HTMLButtonElement | undefined

      render(() => (
        <div>
          <button type="button" data-testid="fn-focus" ref={(el) => (customEl = el)}>
            Custom
          </button>
          <Select.Root defaultOpen>
            <Select.Trigger data-testid="trigger">
              <Select.Value />
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup finalFocus={() => customEl}>
                  <Select.Item value="a">Alpha</Select.Item>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </div>
      ))

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(document.activeElement).toBe(screen.getByTestId('fn-focus'))
    })

    it('handles finalFocus callback returning null without throwing', () => {
      render(() => (
        <Select.Root defaultOpen>
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup finalFocus={() => null}>
                <Select.Item value="a">Alpha</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      expect(() => fireEvent.keyDown(document, { key: 'Escape' })).not.toThrow()
      expect(screen.queryByRole('listbox')).toBeNull()
    })
  })

  describe('handler composition', () => {
    it('composes user onKeyDown and supports event.preventBaseUIHandler()', () => {
      const onKeyDown = vi.fn<
        (event: KeyboardEvent & { preventBaseUIHandler: () => void }) => void
      >((event) => {
        if (event.key === 'ArrowDown') {
          event.preventBaseUIHandler()
        }
      })

      render(() => (
        <Select.Root defaultOpen>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup onKeyDown={onKeyDown}>
                <Select.Item value="a">Alpha</Select.Item>
                <Select.Item value="b">Beta</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const listbox = screen.getByRole('listbox')
      fireEvent.keyDown(listbox, { key: 'ArrowDown' })
      expect(onKeyDown).toHaveBeenCalledTimes(1)
      expect(screen.getByRole('option', { name: 'Alpha' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
      expect(screen.getByRole('option', { name: 'Beta' }).hasAttribute('data-highlighted')).toBe(
        false,
      )
    })
  })
})

describe('interaction-aware finalFocus (D5)', () => {
  it('passes real interactionType to finalFocus and restores trigger when returning true', () => {
    const seen: Array<string> = []
    render(() => (
      <Select.Root>
        <Select.Trigger>Choose</Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup
              finalFocus={(type) => {
                seen.push(type)
                return true
              }}
            >
              <Select.Item value="a">A</Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))

    const trigger = screen.getByRole('combobox')
    fireEvent.pointerDown(trigger, { pointerType: 'mouse' })
    fireEvent.click(trigger)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(seen).toEqual(['keyboard'])
    expect(document.activeElement).toBe(trigger)
  })

  it('opts out of restoring focus when finalFocus callback returns false', () => {
    render(() => (
      <Select.Root>
        <Select.Trigger>Choose</Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup finalFocus={() => false}>
              <Select.Item value="a">A</Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ))

    const trigger = screen.getByRole('combobox')
    fireEvent.pointerDown(trigger, { pointerType: 'mouse' })
    fireEvent.click(trigger)
    const outside = document.createElement('button')
    document.body.append(outside)
    outside.focus()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(document.activeElement).toBe(outside)
    outside.remove()
  })

  it('passes mouse interaction type to finalFocus on standalone defaultOpen non-modal outside mouse close', () => {
    const finalFocusTypes: Array<string> = []
    render(() => (
      <div>
        <button type="button" data-testid="standalone-sel-outside">
          Outside
        </button>
        <Select.Root defaultOpen modal={false} defaultValue="a">
          <Select.Trigger>Choose</Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup
                finalFocus={(type) => {
                  finalFocusTypes.push(type)
                  return true
                }}
              >
                <Select.Item value="a">A</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      </div>
    ))
    flush()

    const outside = screen.getByTestId('standalone-sel-outside')
    fireEvent.pointerDown(outside, { button: 0, pointerType: 'mouse' })
    fireEvent.pointerUp(outside, { button: 0, pointerType: 'mouse' })
    flush()

    expect(finalFocusTypes).toEqual(['mouse'])
  })

  describe('readOnly keyboard selection guard (F07)', () => {
    it('does not change value or close on Enter or Space when readOnly while keeping arrow cycling and Escape', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Select.Root
          readOnly
          defaultOpen
          defaultValue="a"
          onValueChange={onValueChange}
          onOpenChange={onOpenChange}
        >
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup data-testid="popup">
                <Select.Item value="a">Apple</Select.Item>
                <Select.Item value="b">Banana</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))
      flush()

      const popup = screen.getByTestId('popup')
      fireEvent.keyDown(popup, { key: 'ArrowDown' })
      flush()
      fireEvent.keyDown(popup, { key: 'Enter' })
      flush()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onOpenChange).not.toHaveBeenCalled()
      expect(popup.hasAttribute('data-open')).toBe(true)

      fireEvent.keyDown(popup, { key: ' ' })
      flush()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onOpenChange).not.toHaveBeenCalled()
      expect(popup.hasAttribute('data-open')).toBe(true)

      fireEvent.keyDown(popup, { key: 'Escape' })
      flush()
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(onOpenChange.mock.calls[0]![0]).toBe(false)
    })
  })

  describe('prop: skipDisabled', () => {
    it('skips disabled options on initial highlight, ArrowDown/Up, Home, and End', () => {
      render(() => (
        <Select.Root defaultOpen skipDisabled>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a" disabled>
                  Alpha
                </Select.Item>
                <Select.Item value="b">Beta</Select.Item>
                <Select.Item value="c" disabled>
                  Gamma
                </Select.Item>
                <Select.Item value="d">Delta</Select.Item>
                <Select.Item value="e" disabled>
                  Epsilon
                </Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const popup = screen.getByRole('listbox')
      const beta = screen.getByRole('option', { name: 'Beta' })
      const delta = screen.getByRole('option', { name: 'Delta' })

      expect(beta.hasAttribute('data-highlighted')).toBe(true)

      fireEvent.keyDown(popup, { key: 'ArrowDown' })
      flush()
      expect(delta.hasAttribute('data-highlighted')).toBe(true)

      fireEvent.keyDown(popup, { key: 'ArrowUp' })
      flush()
      expect(beta.hasAttribute('data-highlighted')).toBe(true)

      fireEvent.keyDown(popup, { key: 'End' })
      flush()
      expect(delta.hasAttribute('data-highlighted')).toBe(true)

      fireEvent.keyDown(popup, { key: 'Home' })
      flush()
      expect(beta.hasAttribute('data-highlighted')).toBe(true)
    })
  })
})

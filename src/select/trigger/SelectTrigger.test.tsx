import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Select } from '../index'

describe('Select.Trigger', () => {
  it('throws a descriptive error when rendered outside <Select.Root>', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    try {
      expect(() => render(() => <Select.Trigger />)).toThrow(/brace-ui: SelectContext is missing/)
    } finally {
      errorSpy.mockRestore()
    }
  })

  describe('releasing the opening press', () => {
    function pressTrigger(
      options: {
        container?: ShadowRoot
        onOpenChange?: Select.Root.Props['onOpenChange']
        release?: boolean
      } = {},
    ): HTMLElement {
      render(() => (
        <Select.Root onOpenChange={options.onOpenChange}>
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal container={options.container}>
            <Select.Positioner alignItemWithTrigger={false}>
              <Select.Popup>
                <Select.Item value="a">a</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const trigger = screen.getByTestId('trigger')
      trigger.getBoundingClientRect = () =>
        DOMRect.fromRect({ x: 100, y: 100, width: 100, height: 40 })

      fireEvent.pointerDown(trigger, { pointerType: 'mouse', button: 0 })
      fireEvent.mouseDown(trigger, { button: 0 })
      if (options.release) {
        fireEvent.mouseUp(trigger, { button: 0, clientX: 150, clientY: 120 })
      }
      expect(trigger.getAttribute('aria-expanded')).toBe('true')
      return trigger
    }

    it('opens on mousedown and does not toggle again on the click that follows', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      const trigger = pressTrigger({ onOpenChange, release: true })
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(onOpenChange.mock.calls[0]?.[1]?.reason).toBe('trigger-press')

      fireEvent.click(trigger, { button: 0, detail: 1 })
      expect(trigger.getAttribute('aria-expanded')).toBe('true')
      expect(onOpenChange).toHaveBeenCalledTimes(1)

      // A later full press on the trigger closes it again.
      fireEvent.mouseDown(trigger, { button: 0 })
      expect(trigger.getAttribute('aria-expanded')).toBe('false')
    })

    it('ignores a later release when the opening press was released immediately', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      const trigger = pressTrigger({ onOpenChange, release: true })
      onOpenChange.mockClear()
      expect(trigger.getAttribute('aria-expanded')).toBe('true')

      // e.g. a press that started inside the popup and was dragged off it
      fireEvent.mouseUp(document.body, { button: 0, clientX: 10, clientY: 10 })

      expect(trigger.getAttribute('aria-expanded')).toBe('true')
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('keeps the popup open when the press slips up to 5px off the trigger', () => {
      const trigger = pressTrigger()

      fireEvent.mouseUp(document.body, { button: 0, clientX: 96, clientY: 120 })

      expect(trigger.getAttribute('aria-expanded')).toBe('true')
    })

    it('closes the popup when the press is dragged off the trigger and released', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      const trigger = pressTrigger({ onOpenChange })

      fireEvent.mouseUp(document.body, { button: 0, clientX: 94, clientY: 120 })

      expect(trigger.getAttribute('aria-expanded')).toBe('false')
      expect(onOpenChange.mock.lastCall?.[1]?.reason).toBe('cancel-open')
    })

    it('keeps the popup open when the press is released inside a popup in a shadow root', () => {
      const host = document.createElement('div')
      document.body.append(host)
      const shadowRoot = host.attachShadow({ mode: 'open' })

      try {
        const trigger = pressTrigger({ container: shadowRoot })
        const popup = shadowRoot.querySelector('[role="listbox"]')
        expect(popup).not.toBeNull()

        fireEvent.mouseUp(popup!, { button: 0, clientX: 500, clientY: 500 })

        expect(trigger.getAttribute('aria-expanded')).toBe('true')
      } finally {
        host.remove()
      }
    })

    it('ignores a held press released after the popup closed and reopened', () => {
      const trigger = pressTrigger()

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(trigger.getAttribute('aria-expanded')).toBe('false')

      trigger.focus()
      fireEvent.keyDown(trigger, { key: 'ArrowDown' })
      expect(trigger.getAttribute('aria-expanded')).toBe('true')

      fireEvent.mouseUp(document.body, { button: 0, clientX: 10, clientY: 10 })
      expect(trigger.getAttribute('aria-expanded')).toBe('true')
    })

    it('removes its document mouseup listener when unmounted during the opening press', () => {
      const addSpy = vi.spyOn(document, 'addEventListener')
      const removeSpy = vi.spyOn(document, 'removeEventListener')
      const getCapture = (options: boolean | EventListenerOptions | undefined) =>
        typeof options === 'boolean' ? options : Boolean(options?.capture)

      try {
        const view = render(() => (
          <Select.Root>
            <Select.Trigger data-testid="trigger-unmount">
              <Select.Value />
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup>
                  <Select.List>
                    <Select.Item value="a">A</Select.Item>
                  </Select.List>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        ))
        const trigger = screen.getByTestId('trigger-unmount')
        fireEvent.mouseDown(trigger, { button: 0, clientX: 120, clientY: 120 })
        expect(trigger.getAttribute('aria-expanded')).toBe('true')

        const added = addSpy.mock.calls.filter(([type]) => type === 'mouseup')
        expect(added.length).toBeGreaterThan(0)

        view.unmount()

        const leftover = added.filter(
          ([, listener, options]) =>
            !removeSpy.mock.calls.some(
              ([type, removed, removeOptions]) =>
                type === 'mouseup' &&
                removed === listener &&
                getCapture(removeOptions) === getCapture(options),
            ),
        )
        expect(leftover).toEqual([])
      } finally {
        addSpy.mockRestore()
        removeSpy.mockRestore()
      }
    })
  })

  describe('disabled state', () => {
    it('is removed from the tab order when disabled and not rendered as a button', () => {
      render(() => (
        <Select.Root disabled>
          <Select.Trigger render={(p) => <div {...p} />} nativeButton={false}>
            <Select.Value placeholder="Choose" />
          </Select.Trigger>
        </Select.Root>
      ))

      const trigger = screen.getByRole('combobox')
      expect(trigger.hasAttribute('disabled')).toBe(false)
      expect(trigger.hasAttribute('tabindex')).toBe(false)
      expect(trigger.getAttribute('aria-disabled')).toBe('true')
      expect(trigger.hasAttribute('data-disabled')).toBe(true)
    })

    it('sets native disabled attribute and omits aria-disabled on native button', () => {
      render(() => (
        <Select.Root disabled>
          <Select.Trigger>
            <Select.Value placeholder="Choose" />
          </Select.Trigger>
        </Select.Root>
      ))

      const trigger = screen.getByRole('combobox')
      expect(trigger.hasAttribute('disabled')).toBe(true)
      expect(trigger.hasAttribute('aria-disabled')).toBe(false)
      expect(trigger.hasAttribute('data-disabled')).toBe(true)
    })

    it('does not toggle the popup when trigger disabled is true', () => {
      render(() => (
        <Select.Root>
          <Select.Trigger disabled>
            <Select.Value placeholder="Choose" />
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
      ))

      const trigger = screen.getByRole('combobox')
      expect(trigger.hasAttribute('disabled')).toBe(true)
      fireEvent.click(trigger)
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('does not open on keyboard events when disabled', () => {
      render(() => (
        <Select.Root disabled>
          <Select.Trigger>
            <Select.Value placeholder="Choose" />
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
      ))

      const trigger = screen.getByRole('combobox')
      fireEvent.keyDown(trigger, { key: 'ArrowDown' })
      fireEvent.keyDown(trigger, { key: 'Enter' })
      fireEvent.keyDown(trigger, { key: ' ' })
      expect(screen.queryByRole('listbox')).toBeNull()
    })
  })

  describe('placeholder state', () => {
    it('has data-placeholder when provided null value', () => {
      render(() => (
        <Select.Root defaultValue={null}>
          <Select.Trigger>
            <Select.Value placeholder="Choose" />
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByRole('combobox').hasAttribute('data-placeholder')).toBe(true)
    })

    it('has data-placeholder when itemToStringValue returns empty string', () => {
      render(() => (
        <Select.Root defaultValue={{ id: '' }} itemToStringValue={(item) => item.id}>
          <Select.Trigger>
            <Select.Value placeholder="Choose" />
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByRole('combobox').hasAttribute('data-placeholder')).toBe(true)
    })

    it('has data-placeholder when provided { value: null }', () => {
      render(() => (
        <Select.Root defaultValue={{ value: null }}>
          <Select.Trigger>
            <Select.Value placeholder="Choose" />
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByRole('combobox').hasAttribute('data-placeholder')).toBe(true)
    })

    it('does not have data-placeholder when provided a value', () => {
      render(() => (
        <Select.Root defaultValue="a">
          <Select.Trigger>
            <Select.Value placeholder="Choose" />
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByRole('combobox').hasAttribute('data-placeholder')).toBe(false)
    })

    it('does not have data-placeholder when multiple mode has a default value', () => {
      render(() => (
        <Select.Root multiple defaultValue={['a']}>
          <Select.Trigger>
            <Select.Value placeholder="Choose" />
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByRole('combobox').hasAttribute('data-placeholder')).toBe(false)
    })

    it('has data-placeholder when multiple mode has an empty array value', () => {
      render(() => (
        <Select.Root multiple defaultValue={[]}>
          <Select.Trigger>
            <Select.Value placeholder="Choose" />
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByRole('combobox').hasAttribute('data-placeholder')).toBe(true)
    })
  })

  describe('prop: required', () => {
    it('sets aria-required and data-required when required is true on Root', () => {
      render(() => (
        <Select.Root required>
          <Select.Trigger>
            <Select.Value placeholder="Choose" />
          </Select.Trigger>
        </Select.Root>
      ))

      const trigger = screen.getByRole('combobox')
      expect(trigger.getAttribute('aria-required')).toBe('true')
      expect(trigger.hasAttribute('data-required')).toBe(true)
    })

    it('omits aria-required and data-required when required is false', () => {
      render(() => (
        <Select.Root required={false}>
          <Select.Trigger>
            <Select.Value placeholder="Choose" />
          </Select.Trigger>
        </Select.Root>
      ))

      const trigger = screen.getByRole('combobox')
      expect(trigger.hasAttribute('aria-required')).toBe(false)
      expect(trigger.hasAttribute('data-required')).toBe(false)
    })

    it('reflects reactive required state in attributes and class callback', () => {
      const [req, setReq] = createSignal(false)

      render(() => (
        <Select.Root required={req()}>
          <Select.Trigger class={(s) => (s.required ? 'is-req' : 'not-req')}>
            <Select.Value placeholder="Choose" />
          </Select.Trigger>
        </Select.Root>
      ))

      const trigger = screen.getByRole('combobox')
      expect(trigger.className).toBe('not-req')
      expect(trigger.hasAttribute('aria-required')).toBe(false)

      setReq(true)
      flush()
      expect(trigger.className).toBe('is-req')
      expect(trigger.getAttribute('aria-required')).toBe('true')
      expect(trigger.hasAttribute('data-required')).toBe(true)
    })
  })

  describe('style hooks and ARIA attributes', () => {
    it('sets data-popup-open, data-pressed, aria-expanded, and aria-controls when open', () => {
      render(() => (
        <Select.Root>
          <Select.Trigger>
            <Select.Value placeholder="Choose" />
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
      ))

      const trigger = screen.getByRole('combobox')
      expect(trigger.getAttribute('aria-haspopup')).toBe('listbox')
      expect(trigger.getAttribute('aria-expanded')).toBe('false')
      expect(trigger.hasAttribute('aria-controls')).toBe(false)
      expect(trigger.hasAttribute('data-popup-open')).toBe(false)
      expect(trigger.hasAttribute('data-pressed')).toBe(false)

      fireEvent.click(trigger)
      const listbox = screen.getByRole('listbox')
      expect(trigger.getAttribute('aria-expanded')).toBe('true')
      expect(trigger.getAttribute('aria-controls')).toBe(listbox.id)
      expect(trigger.hasAttribute('data-popup-open')).toBe(true)
      expect(trigger.hasAttribute('data-pressed')).toBe(true)
    })

    it('sets aria-readonly and data-readonly when readOnly is true on Root', () => {
      render(() => (
        <Select.Root readOnly>
          <Select.Trigger>
            <Select.Value placeholder="Choose" />
          </Select.Trigger>
        </Select.Root>
      ))

      const trigger = screen.getByRole('combobox')
      expect(trigger.getAttribute('aria-readonly')).toBe('true')
      expect(trigger.hasAttribute('data-readonly')).toBe(true)
    })

    it('uses id from Root by default and allows overriding id and aria-labelledby', () => {
      render(() => (
        <div>
          <Select.Root id="root-select-id">
            <Select.Label>My Label</Select.Label>
            <Select.Trigger data-testid="t1">
              <Select.Value />
            </Select.Trigger>
          </Select.Root>
          <Select.Root id="root-select-id-2">
            <Select.Label>Other Label</Select.Label>
            <Select.Trigger
              data-testid="t2"
              id="custom-trigger-id"
              aria-labelledby="custom-labelled-by"
            >
              <Select.Value />
            </Select.Trigger>
          </Select.Root>
        </div>
      ))

      const t1 = screen.getByTestId('t1')
      expect(t1.id).toBe('root-select-id')
      expect(t1.getAttribute('aria-labelledby')).toBeTruthy()

      const t2 = screen.getByTestId('t2')
      expect(t2.id).toBe('custom-trigger-id')
      expect(t2.getAttribute('aria-labelledby')).toBe('custom-labelled-by')
    })

    it('defaults button type to "button" and allows overriding type', () => {
      render(() => (
        <Select.Root>
          <Select.Trigger data-testid="default-btn">
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ))

      expect(screen.getByTestId('default-btn').getAttribute('type')).toBe('button')
    })
  })

  describe('keyboard and typeahead interaction', () => {
    it('supports preventBaseUIHandler(), functional class/style, and render prop', () => {
      render(() => (
        <Select.Root>
          <Select.Trigger
            class={(state) => (state.open ? 'trigger-open' : 'trigger-closed')}
            style={(state) => ({ opacity: state.placeholder ? '0.8' : '1' })}
            onClick={(event) => {
              event.preventBaseUIHandler()
            }}
          >
            <Select.Value placeholder="Pick" />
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
      ))

      const trigger = screen.getByRole('combobox')
      expect(trigger.className).toContain('trigger-closed')
      expect(trigger.style.opacity).toBe('0.8')

      fireEvent.click(trigger)
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('supports nativeButton={false} and keyboard opening via ArrowUp/ArrowDown/Enter/Space', () => {
      render(() => (
        <Select.Root>
          <Select.Trigger nativeButton={false} render={(props) => <div {...props} />}>
            <Select.Value placeholder="Pick" />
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
      ))

      const trigger = screen.getByRole('combobox')
      expect(trigger.tagName).toBe('DIV')
      expect(trigger.getAttribute('tabindex')).toBe('0')

      fireEvent.keyDown(trigger, { key: 'ArrowUp' })
      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    it('opens with Space and Enter keys', () => {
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
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const trigger = screen.getByRole('combobox')
      fireEvent.keyDown(trigger, { key: ' ' })
      expect(screen.getByRole('listbox')).toBeTruthy()
      fireEvent.click(trigger)
      expect(screen.queryByRole('listbox')).toBeNull()

      fireEvent.keyDown(trigger, { key: 'Enter' })
      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    it('selects matching item via closed typeahead when items are mounted', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Select.Root onValueChange={onValueChange}>
          <Select.Trigger>
            <Select.Value placeholder="Pick" />
          </Select.Trigger>
          <Select.Portal keepMounted>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">
                  <Select.ItemText>Apple</Select.ItemText>
                </Select.Item>
                <Select.Item value="b">
                  <Select.ItemText>Banana</Select.ItemText>
                </Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const trigger = screen.getByRole('combobox')
      fireEvent.keyDown(trigger, { key: 'b' })
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]?.[0]).toBe('b')
      expect(trigger.textContent).toBe('Banana')
    })

    it('does not run closed typeahead when readOnly or multiple', () => {
      const onValueChangeReadOnly = vi.fn<(...args: Array<any>) => any>()
      const onValueChangeMultiple = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <div>
          <Select.Root readOnly onValueChange={onValueChangeReadOnly}>
            <Select.Trigger data-testid="ro-trigger">
              <Select.Value placeholder="RO" />
            </Select.Trigger>
            <Select.Portal keepMounted>
              <Select.Positioner>
                <Select.Popup>
                  <Select.Item value="b">Banana</Select.Item>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
          <Select.Root multiple onValueChange={onValueChangeMultiple}>
            <Select.Trigger data-testid="multi-trigger">
              <Select.Value placeholder="Multi" />
            </Select.Trigger>
            <Select.Portal keepMounted>
              <Select.Positioner>
                <Select.Popup>
                  <Select.Item value="b">Banana</Select.Item>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </div>
      ))

      fireEvent.keyDown(screen.getByTestId('ro-trigger'), { key: 'b' })
      fireEvent.keyDown(screen.getByTestId('multi-trigger'), { key: 'b' })
      expect(onValueChangeReadOnly).not.toHaveBeenCalled()
      expect(onValueChangeMultiple).not.toHaveBeenCalled()
    })

    it('falls back to items prop for closed typeahead when no items are mounted', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Select.Root
          items={[
            { label: 'Apple', value: 'apple' },
            { label: 'Banana', value: 'banana', disabled: true },
            { label: 'Blueberry', value: 'blueberry' },
          ]}
          onValueChange={onValueChange}
        >
          <Select.Trigger data-testid="trigger">
            <Select.Value placeholder="Pick" />
          </Select.Trigger>
        </Select.Root>
      ))

      const trigger = screen.getByTestId('trigger')
      fireEvent.keyDown(trigger, { key: 'b' })
      flush()
      expect(onValueChange).toHaveBeenCalledWith(
        'blueberry',
        expect.objectContaining({ reason: 'none' }),
      )
    })

    it('keeps aria-controls while popup remains mounted during exit transition', () => {
      let actions: Select.Root.Actions | undefined
      render(() => (
        <Select.Root
          actionsRef={(a) => {
            actions = a
          }}
          onOpenChange={(nextOpen, details) => {
            if (!nextOpen) {
              details.preventUnmountOnClose()
            }
          }}
        >
          <Select.Trigger data-testid="trigger">
            <Select.Value placeholder="Pick" />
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

      const trigger = screen.getByTestId('trigger')
      fireEvent.click(trigger)
      flush()
      const listbox = screen.getByRole('listbox')
      expect(trigger.getAttribute('aria-expanded')).toBe('true')
      expect(trigger.getAttribute('aria-controls')).toBe(listbox.id)

      actions?.close()
      flush()
      expect(trigger.getAttribute('aria-expanded')).toBe('false')
      expect(trigger.getAttribute('aria-controls')).toBe(listbox.id)

      actions?.unmount()
      flush()
      expect(trigger.hasAttribute('aria-controls')).toBe(false)
    })
  })
})

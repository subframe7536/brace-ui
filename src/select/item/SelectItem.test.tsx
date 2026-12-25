import { fireEvent, render, screen } from '@solidjs/testing-library'
import { flush, For } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { userClick } from '../../test-util/user-click'
import { Select } from '../index'

describe('Select.Item', () => {
  describe('rendering and ARIA attributes', () => {
    it('renders role="option" with aria-selected reflecting selection state', () => {
      render(() => (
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
                <Select.Item value="b">
                  <Select.ItemText>Beta</Select.ItemText>
                </Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const alpha = screen.getByRole('option', { name: 'Alpha' })
      const beta = screen.getByRole('option', { name: 'Beta' })
      expect(alpha.getAttribute('aria-selected')).toBe('true')
      expect(beta.getAttribute('aria-selected')).toBe('false')
      expect(alpha.hasAttribute('data-selected')).toBe(true)
      expect(beta.hasAttribute('data-selected')).toBe(false)
    })

    it('auto-generates unique ids and respects explicit id prop', () => {
      render(() => (
        <Select.Root defaultOpen>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">Alpha</Select.Item>
                <Select.Item value="b" id="custom-beta-id">
                  Beta
                </Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const alpha = screen.getByRole('option', { name: 'Alpha' })
      const beta = screen.getByRole('option', { name: 'Beta' })
      expect(alpha.id).toBeTruthy()
      expect(beta.id).toBe('custom-beta-id')
      expect(alpha.id).not.toBe(beta.id)
    })

    it('sets tabindex="0" on highlighted item and "-1" on other items', () => {
      render(() => (
        <Select.Root defaultOpen defaultValue="a">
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
      const beta = screen.getByRole('option', { name: 'Beta' })
      expect(alpha.getAttribute('tabindex')).toBe('0')
      expect(beta.getAttribute('tabindex')).toBe('-1')
    })

    it('keeps tabindex="-1" in filterable select even when highlighted', () => {
      render(() => (
        <Select.FilterProvider>
          <Select.Root defaultOpen defaultValue="a">
            <Select.Trigger>
              <Select.Value />
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup>
                  <Select.Input aria-label="Search" />
                  <Select.Item value="a">Alpha</Select.Item>
                  <Select.Item value="b">Beta</Select.Item>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </Select.FilterProvider>
      ))

      const alpha = screen.getByRole('option', { name: 'Alpha' })
      expect(alpha.getAttribute('tabindex')).toBe('-1')
    })

    it('sets aria-disabled and data-disabled when item disabled is true', () => {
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
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const alpha = screen.getByRole('option', { name: 'Alpha' })
      const beta = screen.getByRole('option', { name: 'Beta' })
      expect(alpha.hasAttribute('aria-disabled')).toBe(false)
      expect(alpha.hasAttribute('data-disabled')).toBe(false)
      expect(beta.getAttribute('aria-disabled')).toBe('true')
      expect(beta.hasAttribute('data-disabled')).toBe(true)
    })
  })

  describe('selection and click behavior', () => {
    it('selects the item, calls onClick exactly once, and closes popup in single mode', () => {
      const onClick = vi.fn<(...args: Array<any>) => any>()
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Select.Root defaultOpen defaultValue="a" onValueChange={onValueChange}>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">
                  <Select.ItemText>Alpha</Select.ItemText>
                </Select.Item>
                <Select.Item value="b" onClick={onClick}>
                  <Select.ItemText>Beta</Select.ItemText>
                </Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const alpha = screen.getByRole('option', { name: 'Alpha' })
      const beta = screen.getByRole('option', { name: 'Beta' })

      expect(alpha.hasAttribute('data-selected')).toBe(true)
      expect(alpha.hasAttribute('data-highlighted')).toBe(true)
      expect(document.activeElement).toBe(alpha)

      userClick(beta)
      expect(onClick).toHaveBeenCalledTimes(1)
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]?.[0]).toBe('b')
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('reports item-press reason in onValueChange and onOpenChange', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Select.Root defaultOpen onValueChange={onValueChange} onOpenChange={onOpenChange}>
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

      userClick(screen.getByRole('option', { name: 'Alpha' }))
      expect(onValueChange.mock.calls[0]?.[1]?.reason).toBe('item-press')
      expect(onOpenChange.mock.calls[0]?.[1]?.reason).toBe('item-press')
    })

    it('toggles selection and keeps popup open in multiple mode', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Select.Root defaultOpen multiple defaultValue={['a']} onValueChange={onValueChange}>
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
      const beta = screen.getByRole('option', { name: 'Beta' })

      userClick(beta)
      expect(screen.getByRole('listbox')).toBeTruthy()
      expect(onValueChange.mock.calls[0]?.[0]).toEqual(['a', 'b'])
      expect(beta.getAttribute('aria-selected')).toBe('true')

      userClick(alpha)
      expect(onValueChange.mock.calls[1]?.[0]).toEqual(['b'])
      expect(alpha.getAttribute('aria-selected')).toBe('false')
    })

    it('closes popup when clicking the already selected item in single mode', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Select.Root defaultOpen defaultValue="a" onValueChange={onValueChange}>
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

      userClick(screen.getByRole('option', { name: 'Alpha' }))
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('does not close popup if onValueChange cancels the change event', () => {
      render(() => (
        <Select.Root
          defaultOpen
          defaultValue="a"
          onValueChange={(_val, details) => {
            details.cancel()
          }}
        >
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

      userClick(screen.getByRole('option', { name: 'Beta' }))
      expect(screen.getByRole('listbox')).toBeTruthy()
      expect(screen.getByRole('option', { name: 'Alpha' }).getAttribute('aria-selected')).toBe(
        'true',
      )
    })

    it('inherits disabled state from root and does not select disabled items on click or Enter', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Select.Root defaultOpen disabled onValueChange={onValueChange}>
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
      ))

      const alpha = screen.getByRole('option', { name: 'Alpha' })
      expect(alpha.getAttribute('aria-disabled')).toBe('true')
      expect(alpha.hasAttribute('data-disabled')).toBe(true)

      userClick(alpha)
      fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Enter' })
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('does not select items when root is readOnly', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Select.Root defaultOpen readOnly defaultValue="a" onValueChange={onValueChange}>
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

      userClick(screen.getByRole('option', { name: 'Beta' }))
      expect(onValueChange).not.toHaveBeenCalled()
      expect(screen.getByRole('listbox')).toBeTruthy()
    })

    it('selects null value item when clicked', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Select.Root defaultOpen defaultValue="a" onValueChange={onValueChange}>
          <Select.Trigger>
            <Select.Value placeholder="None" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value={null}>None</Select.Item>
                <Select.Item value="a">Alpha</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      userClick(screen.getByRole('option', { name: 'None' }))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]?.[0]).toBeNull()
    })

    it('selects object value items using isItemEqualToValue', () => {
      const itemA = { id: 1, name: 'Alpha' }
      const itemB = { id: 2, name: 'Beta' }
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Select.Root
          defaultOpen
          defaultValue={{ id: 1, name: 'Alpha' }}
          isItemEqualToValue={(a, b) => a?.id === b?.id}
          itemToStringLabel={(item) => item?.name ?? ''}
          onValueChange={onValueChange}
        >
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value={itemA}>Alpha</Select.Item>
                <Select.Item value={itemB}>Beta</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      expect(screen.getByRole('option', { name: 'Alpha' }).getAttribute('aria-selected')).toBe(
        'true',
      )
      userClick(screen.getByRole('option', { name: 'Beta' }))
      expect(onValueChange.mock.calls[0]?.[0]).toEqual(itemB)
    })

    it('treats a null value as an empty selection in multiple mode', () => {
      const handleValueChange = vi.fn<(...args: Array<any>) => any>()

      // A controlled multiple select can legitimately be handed `null` (for example while its
      // value is still loading) instead of an array.
      render(() => (
        <Select.Root multiple value={null} onValueChange={handleValueChange}>
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="one">one</Select.Item>
                <Select.Item value="two">two</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      fireEvent.click(screen.getByTestId('trigger'))

      const option = screen.getByRole('option', { name: 'one' })
      expect(option.getAttribute('aria-selected')).toBe('false')

      fireEvent.click(option)

      expect(handleValueChange).toHaveBeenCalledWith(['one'], expect.anything())
    })

    it('should select an unhighlighted item with the mouse', () => {
      render(() => (
        <Select.Root defaultOpen highlightItemOnHover={false}>
          <Select.Trigger data-testid="trigger">
            <Select.Value data-testid="value" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="one">one</Select.Item>
                <Select.Item value="two">two</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const option = screen.getByRole('option', { name: 'two' })
      expect(option.hasAttribute('data-highlighted')).toBe(false)

      fireEvent.pointerDown(option, { pointerType: 'mouse' })
      fireEvent.mouseDown(option)
      fireEvent.mouseUp(option)
      fireEvent.click(option, { detail: 1 })

      expect(screen.getByTestId('value').textContent).toBe('two')
    })

    it('should ignore an unhighlighted item with a generic virtual click', () => {
      render(() => (
        <Select.Root defaultOpen highlightItemOnHover={false}>
          <Select.Trigger data-testid="trigger">
            <Select.Value data-testid="value" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="one">one</Select.Item>
                <Select.Item value="two">two</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const option = screen.getByRole('option', { name: 'two' })
      expect(option.hasAttribute('data-highlighted')).toBe(false)

      fireEvent.click(option, { detail: 0 })
      expect(screen.getByTestId('value').textContent).toBe('')

      // The same generic click on the highlighted item is a keyboard/AT activation and selects it.
      fireEvent.keyDown(screen.getByRole('listbox'), { key: 'ArrowDown' })
      expect(option.hasAttribute('data-highlighted')).toBe(true)
      fireEvent.click(option, { detail: 0 })
      expect(screen.getByTestId('value').textContent).toBe('two')
    })

    it('should focus disabled items', () => {
      render(() => (
        <Select.Root>
          <Select.Trigger data-testid="trigger">
            <Select.Value data-testid="value" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="one">one</Select.Item>
                <Select.Item value="two" disabled>
                  two
                </Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const trigger = screen.getByTestId('trigger')
      trigger.focus()
      fireEvent.keyDown(trigger, { key: 'ArrowDown' })

      const one = screen.getByRole('option', { name: 'one' })
      expect(document.activeElement).toBe(one)

      fireEvent.keyDown(screen.getByRole('listbox'), { key: 'ArrowDown' })
      const two = screen.getByRole('option', { name: 'two' })
      expect(document.activeElement).toBe(two)

      // Focusable, but still not selectable.
      fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Enter' })
      expect(screen.getByTestId('value').textContent).toBe('')
    })

    it('should focus the selected item upon opening the popup', () => {
      render(() => (
        <Select.Root>
          <Select.Trigger data-testid="trigger">
            <Select.Value data-testid="value" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="one">one</Select.Item>
                <Select.Item value="two">two</Select.Item>
                <Select.Item value="three">three</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const trigger = screen.getByTestId('trigger')

      fireEvent.click(trigger)
      userClick(screen.getByRole('option', { name: 'three' }))
      expect(screen.getByTestId('value').textContent).toBe('three')

      fireEvent.click(trigger)

      expect(document.activeElement).toBe(screen.getByRole('option', { name: 'three' }))
    })
  })

  describe('pointer, hover, and touch interactions', () => {
    it('supports pointer hover highlight and ItemIndicator keepMounted', () => {
      render(() => (
        <Select.Root defaultValue="a">
          <Select.Trigger>
            <Select.Value>{(value) => `Selected: ${String(value)}`}</Select.Value>
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">
                  <Select.ItemText>Alpha</Select.ItemText>
                  <Select.ItemIndicator keepMounted data-testid="ind-a" />
                </Select.Item>
                <Select.Item value="b">
                  <Select.ItemText>Beta</Select.ItemText>
                  <Select.ItemIndicator keepMounted data-testid="ind-b" />
                </Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const trigger = screen.getByRole('combobox')
      expect(trigger.textContent).toContain('Selected: a')

      fireEvent.click(trigger)
      expect(screen.getByTestId('ind-a').hasAttribute('data-selected')).toBe(true)
      expect(screen.getByTestId('ind-b').hasAttribute('data-selected')).toBe(false)

      const beta = screen.getByRole('option', { name: 'Beta' })
      fireEvent.pointerMove(beta)
      expect(beta.hasAttribute('data-highlighted')).toBe(true)

      fireEvent.pointerLeave(beta)
      expect(beta.hasAttribute('data-highlighted')).toBe(false)
    })

    it('highlights tapped item on touch and ignores touch pointerLeave and pointerMove', () => {
      render(() => (
        <Select.Root defaultOpen defaultValue={['a']} multiple>
          <Select.Trigger>
            <Select.Value />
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
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const alpha = screen.getByRole('option', { name: 'Alpha' })
      const beta = screen.getByRole('option', { name: 'Beta' })
      expect(alpha.hasAttribute('data-highlighted')).toBe(true)

      const touchMove = new Event('pointermove', { bubbles: true })
      Object.defineProperty(touchMove, 'pointerType', { value: 'touch' })
      fireEvent(beta, touchMove)
      expect(alpha.hasAttribute('data-highlighted')).toBe(true)
      expect(beta.hasAttribute('data-highlighted')).toBe(false)

      const touchDown = new Event('pointerdown', { bubbles: true })
      Object.defineProperty(touchDown, 'pointerType', { value: 'touch' })
      fireEvent(beta, touchDown)
      expect(beta.hasAttribute('data-highlighted')).toBe(true)
      expect(alpha.hasAttribute('data-highlighted')).toBe(false)

      const touchLeave = new Event('pointerleave', { bubbles: true })
      Object.defineProperty(touchLeave, 'pointerType', { value: 'touch' })
      fireEvent(beta, touchLeave)
      expect(beta.hasAttribute('data-highlighted')).toBe(true)

      fireEvent.click(beta)
      expect(beta.hasAttribute('data-highlighted')).toBe(true)
    })

    it('highlights focused item and preserves highlight when moving between items', () => {
      render(() => (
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
                <Select.Item value="b">
                  <Select.ItemText>Beta</Select.ItemText>
                </Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const alpha = screen.getByRole('option', { name: 'Alpha' })
      const beta = screen.getByRole('option', { name: 'Beta' })

      fireEvent.focus(beta)
      expect(beta.hasAttribute('data-highlighted')).toBe(true)

      const leaveToAlpha = new MouseEvent('pointerleave', { bubbles: true, relatedTarget: alpha })
      fireEvent(beta, leaveToAlpha)
      expect(beta.hasAttribute('data-highlighted')).toBe(true)
    })

    it('respects highlightItemOnHover={false}, disabled, and preventBaseUIHandler()', () => {
      render(() => (
        <Select.Root defaultOpen highlightItemOnHover={false} defaultValue="a">
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">
                  <Select.ItemText>Alpha</Select.ItemText>
                </Select.Item>
                <Select.Item value="b" disabled>
                  <Select.ItemText>Beta</Select.ItemText>
                </Select.Item>
                <Select.Item
                  value="c"
                  onClick={(event) => {
                    event.preventBaseUIHandler()
                  }}
                >
                  <Select.ItemText>Gamma</Select.ItemText>
                </Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const beta = screen.getByRole('option', { name: 'Beta' })
      const gamma = screen.getByRole('option', { name: 'Gamma' })

      fireEvent.pointerMove(gamma)
      expect(gamma.hasAttribute('data-highlighted')).toBe(false)

      userClick(beta)
      expect(screen.getByRole('listbox')).toBeTruthy()

      userClick(gamma)
      expect(screen.getByRole('listbox')).toBeTruthy()
      expect(screen.getByRole('option', { name: 'Alpha' }).getAttribute('aria-selected')).toBe(
        'true',
      )
    })

    it('does not highlight disabled item on focus or pointerMove', () => {
      render(() => (
        <Select.Root defaultOpen defaultValue="a">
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

      const beta = screen.getByRole('option', { name: 'Beta' })
      fireEvent.focus(beta)
      expect(beta.hasAttribute('data-highlighted')).toBe(false)

      fireEvent.pointerMove(beta)
      expect(beta.hasAttribute('data-highlighted')).toBe(false)
    })

    it('prevents default on mouseDown inside FilterRoot to keep input focus', () => {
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
                  <Select.Item value="a">Alpha</Select.Item>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </Select.FilterProvider>
      ))

      const alpha = screen.getByRole('option', { name: 'Alpha' })
      const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
      alpha.dispatchEvent(event)
      expect(event.defaultPrevented).toBe(true)
    })

    it('does not prevent default on mouseDown in plain Select.Root', () => {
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

      const alpha = screen.getByRole('option', { name: 'Alpha' })
      const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
      alpha.dispatchEvent(event)
      expect(event.defaultPrevented).toBe(false)
    })

    it('preserves highlight on pointerLeave when FilterRoot has autoHighlight="always"', () => {
      render(() => (
        <Select.FilterProvider autoHighlight="always">
          <Select.Root defaultOpen>
            <Select.Trigger>
              <Select.Value />
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup>
                  <Select.Input aria-label="Search" />
                  <Select.Item value="a">Alpha</Select.Item>
                  <Select.Item value="b">Beta</Select.Item>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </Select.FilterProvider>
      ))

      const beta = screen.getByRole('option', { name: 'Beta' })
      fireEvent.pointerMove(beta)
      expect(beta.hasAttribute('data-highlighted')).toBe(true)

      fireEvent.pointerLeave(beta)
      expect(beta.hasAttribute('data-highlighted')).toBe(true)
    })

    it('does not clear highlight on pointerLeave when highlightItemOnHover is false', () => {
      render(() => (
        <Select.Root defaultOpen defaultValue="a" highlightItemOnHover={false}>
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
      fireEvent.pointerLeave(alpha)
      expect(alpha.hasAttribute('data-highlighted')).toBe(true)
    })

    it('composes user onFocus, onPointerDown, onPointerMove, onPointerLeave, and onMouseDown handlers', () => {
      const onFocus = vi.fn<() => void>()
      const onPointerDown = vi.fn<() => void>()
      const onPointerMove = vi.fn<() => void>()
      const onPointerLeave = vi.fn<() => void>()
      const onMouseDown = vi.fn<() => void>()

      render(() => (
        <Select.Root defaultOpen>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item
                  value="a"
                  onFocus={onFocus}
                  onPointerDown={onPointerDown}
                  onPointerMove={onPointerMove}
                  onPointerLeave={onPointerLeave}
                  onMouseDown={onMouseDown}
                >
                  Alpha
                </Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const alpha = screen.getByRole('option', { name: 'Alpha' })
      fireEvent.mouseDown(alpha)
      fireEvent.pointerDown(alpha)
      fireEvent.pointerMove(alpha)
      fireEvent.focus(alpha)
      fireEvent.pointerLeave(alpha)

      expect(onMouseDown).toHaveBeenCalledTimes(1)
      expect(onPointerDown).toHaveBeenCalledTimes(1)
      expect(onPointerMove).toHaveBeenCalledTimes(1)
      expect(onFocus).toHaveBeenCalled()
      expect(onPointerLeave).toHaveBeenCalledTimes(1)
    })
  })

  describe('quick selection', () => {
    beforeEach(() => {
      vi.useFakeTimers()
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    function dragOver(option: HTMLElement, movementY: number, pointerType = 'mouse'): void {
      fireEvent.pointerEnter(option, { pointerType })
      fireEvent.pointerMove(option, { pointerType, buttons: 1, movementY })
    }

    it('calls onClick once for a click made after the opening delay', () => {
      // Past the delay, a release over an item can select it on its own, so a regular click must
      // still only activate the item through its click event.
      const onClick = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Select.Root>
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner alignItemWithTrigger={false}>
              <Select.Popup>
                <Select.Item value="a">a</Select.Item>
                <Select.Item value="b" onClick={onClick}>
                  b
                </Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const trigger = screen.getByTestId('trigger')
      userClick(trigger)
      expect(trigger.getAttribute('aria-expanded')).toBe('true')

      vi.advanceTimersByTime(500)
      userClick(screen.getByRole('option', { name: 'b' }))

      expect(trigger.getAttribute('aria-expanded')).toBe('false')
      expect(onClick).toHaveBeenCalledTimes(1)
    })

    it('should not select an item on quick mouseup when showing a placeholder (no null item)', () => {
      const fonts = [
        { label: 'Sans-serif', value: 'sans' },
        { label: 'Serif', value: 'serif' },
        { label: 'Monospace', value: 'mono' },
        { label: 'Cursive', value: 'cursive' },
      ]

      render(() => (
        <Select.Root items={fonts}>
          <Select.Trigger data-testid="trigger">
            <Select.Value data-testid="value" placeholder="Select font" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <For each={fonts}>
                  {({ label, value }) => <Select.Item value={value}>{label}</Select.Item>}
                </For>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const value = screen.getByTestId('value')
      expect(value.textContent).toBe('Select font')

      // Open on mousedown and keep the mouse button "held" (no mouseup yet).
      fireEvent.mouseDown(screen.getByTestId('trigger'))
      expect(screen.queryByRole('listbox')).not.toBeNull()

      const option = screen.getByRole('option', { name: 'Sans-serif' })
      fireEvent.mouseMove(option)

      // Release quickly over an unselected option.
      vi.advanceTimersByTime(250)
      fireEvent.mouseUp(option)

      expect(value.textContent).toBe('Select font')
      expect(screen.queryByRole('listbox')).not.toBeNull()
    })

    it('should not select an unselected item within the selected delay when aligned with the trigger', () => {
      render(() => (
        <Select.Root defaultValue="one">
          <Select.Trigger data-testid="trigger">
            <Select.Value data-testid="value" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner alignItemWithTrigger>
              <Select.Popup>
                <Select.Item value="one">one</Select.Item>
                <Select.Item value="two">two</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const value = screen.getByTestId('value')
      expect(value.textContent).toBe('one')

      fireEvent.mouseDown(screen.getByTestId('trigger'))
      expect(screen.queryByRole('listbox')).not.toBeNull()

      vi.advanceTimersByTime(250)
      fireEvent.mouseUp(screen.getByRole('option', { name: 'two' }))

      expect(value.textContent).toBe('one')
    })

    it('should call onClick when selecting via drag-to-select (mousedown on trigger, mouseup on item)', () => {
      const handleClick = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Select.Root>
          <Select.Trigger data-testid="trigger">
            <Select.Value data-testid="value" placeholder="Select font" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="one" onClick={handleClick}>
                  one
                </Select.Item>
                <Select.Item value="two">two</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      fireEvent.mouseDown(screen.getByTestId('trigger'))
      expect(screen.queryByRole('listbox')).not.toBeNull()

      const option = screen.getByRole('option', { name: 'one' })
      fireEvent.pointerEnter(option, { pointerType: 'mouse' })
      for (let i = 0; i < 4; i += 1) {
        fireEvent.pointerMove(option, { pointerType: 'mouse', buttons: 1, movementY: 2 })
      }

      // Real pointer movement over the item allows drag-to-select before the opening delay elapses.
      vi.advanceTimersByTime(100)
      fireEvent.mouseUp(option)

      expect(screen.getByTestId('value').textContent).toBe('one')
      expect(handleClick).toHaveBeenCalledTimes(1)
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('does not fire click handlers on a disabled item during drag-to-select', () => {
      const handleClick = vi.fn<(...args: Array<any>) => any>()
      const handleValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Select.Root onValueChange={handleValueChange}>
          <Select.Trigger data-testid="trigger">
            <Select.Value data-testid="value" placeholder="Select font" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="one" disabled onClick={handleClick}>
                  one
                </Select.Item>
                <Select.Item value="two">two</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      fireEvent.mouseDown(screen.getByTestId('trigger'))
      expect(screen.queryByRole('listbox')).not.toBeNull()

      const option = screen.getByRole('option', { name: 'one' })
      fireEvent.pointerEnter(option, { pointerType: 'mouse' })
      for (let i = 0; i < 4; i += 1) {
        fireEvent.pointerMove(option, { pointerType: 'mouse', buttons: 1, movementY: 2 })
      }

      vi.advanceTimersByTime(100)
      fireEvent.mouseUp(option)

      // Releasing over a disabled item must not synthesize a click on it at all.
      expect(handleClick).not.toHaveBeenCalled()
      expect(handleValueChange).not.toHaveBeenCalled()
      expect(screen.getByTestId('value').textContent).toBe('Select font')
    })

    it('should not select on mouseup that follows a touch interaction', () => {
      const handleValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Select.Root onValueChange={handleValueChange}>
          <Select.Trigger data-testid="trigger">
            <Select.Value data-testid="value" placeholder="Select font" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="one">one</Select.Item>
                <Select.Item value="two">two</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      fireEvent.mouseDown(screen.getByTestId('trigger'))
      expect(screen.queryByRole('listbox')).not.toBeNull()

      const option = screen.getByRole('option', { name: 'one' })
      // A touch drag over the item: the synthesized mouseup must not commit a selection,
      // otherwise scrolling the popup with a finger would pick whatever is released over.
      fireEvent.pointerEnter(option, { pointerType: 'touch' })

      vi.advanceTimersByTime(500)
      fireEvent.mouseUp(option)

      expect(handleValueChange).not.toHaveBeenCalled()
      expect(screen.getByTestId('value').textContent).toBe('Select font')
    })

    it('should accumulate drag-to-select movement across items', () => {
      render(() => (
        <Select.Root defaultValue="one">
          <Select.Trigger data-testid="trigger">
            <Select.Value data-testid="value" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner alignItemWithTrigger>
              <Select.Popup>
                <Select.Item value="one">one</Select.Item>
                <Select.Item value="two">two</Select.Item>
                <Select.Item value="three">three</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      fireEvent.mouseDown(screen.getByTestId('trigger'))
      expect(screen.queryByRole('listbox')).not.toBeNull()

      // Each move alone stays under the drag threshold; together they cross it.
      dragOver(screen.getByRole('option', { name: 'two' }), 4)
      const optionThree = screen.getByRole('option', { name: 'three' })
      dragOver(optionThree, 4)

      vi.advanceTimersByTime(100)
      fireEvent.mouseUp(optionThree)

      expect(screen.getByTestId('value').textContent).toBe('three')
    })

    it('should select via drag-to-select when hover highlighting is disabled', () => {
      render(() => (
        <Select.Root highlightItemOnHover={false}>
          <Select.Trigger data-testid="trigger">
            <Select.Value data-testid="value" placeholder="Select font" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="one">one</Select.Item>
                <Select.Item value="two">two</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      fireEvent.mouseDown(screen.getByTestId('trigger'))
      expect(screen.queryByRole('listbox')).not.toBeNull()

      const option = screen.getByRole('option', { name: 'two' })
      dragOver(option, 8)
      expect(option.hasAttribute('data-highlighted')).toBe(false)

      vi.advanceTimersByTime(500)
      fireEvent.mouseUp(option)

      expect(screen.getByTestId('value').textContent).toBe('two')
    })

    it('focuses the selected item after drag-to-select so arrow navigation continues from it', () => {
      render(() => (
        <Select.Root multiple highlightItemOnHover={false}>
          <Select.Trigger data-testid="trigger">
            <Select.Value>
              {(value) => {
                const items = value as Array<string>
                return items.length ? items.join(', ') : 'Select items'
              }}
            </Select.Value>
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="one">one</Select.Item>
                <Select.Item value="two">two</Select.Item>
                <Select.Item value="three">three</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      fireEvent.mouseDown(screen.getByTestId('trigger'))
      expect(screen.queryByRole('listbox')).not.toBeNull()

      const option = screen.getByRole('option', { name: 'two' })
      dragOver(option, 8)
      expect(document.activeElement).not.toBe(option)

      vi.advanceTimersByTime(500)
      fireEvent.mouseUp(option)

      expect(option.getAttribute('aria-selected')).toBe('true')
      expect(document.activeElement).toBe(option)

      fireEvent.keyDown(option, { key: 'ArrowDown' })
      expect(document.activeElement).toBe(screen.getByRole('option', { name: 'three' }))
    })

    it('should not treat small pointer movement as drag-to-select', () => {
      render(() => (
        <Select.Root defaultValue="one">
          <Select.Trigger data-testid="trigger">
            <Select.Value data-testid="value" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner alignItemWithTrigger>
              <Select.Popup>
                <Select.Item value="one">one</Select.Item>
                <Select.Item value="two">two</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const value = screen.getByTestId('value')
      expect(value.textContent).toBe('one')

      fireEvent.mouseDown(screen.getByTestId('trigger'))
      expect(screen.queryByRole('listbox')).not.toBeNull()

      const option = screen.getByRole('option', { name: 'two' })
      dragOver(option, 2)

      vi.advanceTimersByTime(100)
      fireEvent.mouseUp(option)

      expect(value.textContent).toBe('one')
    })

    it('should allow small pointer movement to select after the opening delay', () => {
      render(() => (
        <Select.Root defaultValue="one">
          <Select.Trigger data-testid="trigger">
            <Select.Value data-testid="value" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner alignItemWithTrigger>
              <Select.Popup>
                <Select.Item value="one">one</Select.Item>
                <Select.Item value="two">two</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      fireEvent.mouseDown(screen.getByTestId('trigger'))
      expect(screen.queryByRole('listbox')).not.toBeNull()

      const option = screen.getByRole('option', { name: 'two' })
      dragOver(option, 2)

      vi.advanceTimersByTime(500)
      fireEvent.mouseUp(option)

      expect(screen.getByTestId('value').textContent).toBe('two')
    })

    it('should ignore an opening click that did not start on the item', () => {
      render(() => (
        <Select.Root highlightItemOnHover={false}>
          <Select.Trigger data-testid="trigger">
            <Select.Value data-testid="value" placeholder="Select font" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner alignItemWithTrigger>
              <Select.Popup>
                <Select.Item value="one">one</Select.Item>
                <Select.Item value="two">two</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const trigger = screen.getByTestId('trigger')
      fireEvent.pointerDown(trigger, { pointerType: 'mouse' })
      fireEvent.mouseDown(trigger)
      expect(screen.queryByRole('listbox')).not.toBeNull()

      const option = screen.getByRole('option', { name: 'one' })
      fireEvent.mouseUp(option)
      fireEvent.click(option, { detail: 1 })

      expect(screen.getByTestId('value').textContent).toBe('Select font')
      expect(screen.queryByRole('listbox')).not.toBeNull()
    })

    it('should not select item when onClick calls preventBaseUIHandler during drag-to-select', () => {
      const handleClick = vi.fn<(event: { preventBaseUIHandler: () => void }) => void>((event) => {
        event.preventBaseUIHandler()
      })

      render(() => (
        <Select.Root>
          <Select.Trigger data-testid="trigger">
            <Select.Value data-testid="value" placeholder="Select font" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="one" onClick={handleClick}>
                  one
                </Select.Item>
                <Select.Item value="two">two</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      fireEvent.mouseDown(screen.getByTestId('trigger'))
      expect(screen.queryByRole('listbox')).not.toBeNull()

      const option = screen.getByRole('option', { name: 'one' })
      dragOver(option, 8)

      // Wait past the delay gates and release the mouse over the option
      vi.advanceTimersByTime(500)
      fireEvent.mouseUp(option)

      expect(handleClick).toHaveBeenCalledTimes(1)
      expect(screen.getByTestId('value').textContent).toBe('Select font')
      expect(screen.queryByRole('listbox')).not.toBeNull()
    })
  })

  describe('labels, styling, and render prop', () => {
    it('uses explicit label prop for typeahead matching', () => {
      render(() => (
        <Select.Root defaultOpen>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="1" label="Zebra">
                  First
                </Select.Item>
                <Select.Item value="2" label="Apple">
                  Second
                </Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const listbox = screen.getByRole('listbox')
      fireEvent.keyDown(listbox, { key: 'a' })
      expect(screen.getByRole('option', { name: 'Second' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })

    it('uses Select.ItemText text for typeahead matching', () => {
      render(() => (
        <Select.Root defaultOpen>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="1">
                  <Select.ItemText>Orange</Select.ItemText>
                </Select.Item>
                <Select.Item value="2">
                  <Select.ItemText>Mango</Select.ItemText>
                </Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const listbox = screen.getByRole('listbox')
      fireEvent.keyDown(listbox, { key: 'm' })
      expect(screen.getByRole('option', { name: 'Mango' }).hasAttribute('data-highlighted')).toBe(
        true,
      )
    })

    it('passes selected, highlighted, and disabled state to class function', () => {
      render(() => (
        <Select.Root defaultOpen defaultValue="a">
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item
                  value="a"
                  class={(s) =>
                    `${s.selected ? 'sel' : 'unsel'} ${s.highlighted ? 'hi' : 'nohi'} ${s.disabled ? 'dis' : 'en'}`
                  }
                >
                  Alpha
                </Select.Item>
                <Select.Item
                  value="b"
                  disabled
                  class={(s) =>
                    `${s.selected ? 'sel' : 'unsel'} ${s.highlighted ? 'hi' : 'nohi'} ${s.disabled ? 'dis' : 'en'}`
                  }
                >
                  Beta
                </Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      expect(screen.getByRole('option', { name: 'Alpha' }).className).toBe('sel hi en')
      expect(screen.getByRole('option', { name: 'Beta' }).className).toBe('unsel nohi dis')
    })

    it('passes state to style function', () => {
      render(() => (
        <Select.Root defaultOpen defaultValue="a">
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item
                  value="a"
                  style={(s) => ({ 'font-weight': s.selected ? 'bold' : 'normal' })}
                >
                  Alpha
                </Select.Item>
                <Select.Item
                  value="b"
                  style={(s) => ({ 'font-weight': s.selected ? 'bold' : 'normal' })}
                >
                  Beta
                </Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      expect(screen.getByRole('option', { name: 'Alpha' }).style.fontWeight).toBe('bold')
      expect(screen.getByRole('option', { name: 'Beta' }).style.fontWeight).toBe('normal')
    })

    it('supports function render prop receiving props and state', () => {
      render(() => (
        <Select.Root defaultOpen defaultValue="a">
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item
                  value="a"
                  render={(props, s) => <li {...props} data-custom-sel={String(s.selected)} />}
                >
                  Alpha
                </Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      const alpha = screen.getByRole('option', { name: 'Alpha' })
      expect(alpha.tagName).toBe('LI')
      expect(alpha.getAttribute('data-custom-sel')).toBe('true')
    })

    it('forwards ref to the rendered item element', () => {
      let itemEl: HTMLDivElement | undefined

      render(() => (
        <Select.Root defaultOpen>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a" ref={(el) => (itemEl = el)}>
                  Alpha
                </Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ))

      expect(itemEl).toBe(screen.getByRole('option', { name: 'Alpha' }))
    })
  })
})

describe('audit D10: Select.Item nativeButton', () => {
  it('defaults nativeButton items to type="button" and prevents unintended form submit', () => {
    const onSubmit = vi.fn<(e: SubmitEvent) => void>((e) => e.preventDefault())
    const { getByText } = render(() => (
      <form onSubmit={onSubmit}>
        <Select.Root multiple defaultOpen>
          <Select.Trigger>
            <Select.Value placeholder="Choose" />
          </Select.Trigger>
          <Select.Positioner>
            <Select.Popup>
              <Select.List>
                <Select.Item value="apple" nativeButton render={(p) => <button {...p} />}>
                  apple
                </Select.Item>
                <Select.Item value="banana">banana</Select.Item>
              </Select.List>
            </Select.Popup>
          </Select.Positioner>
        </Select.Root>
      </form>
    ))
    flush()

    const nativeItem = getByText('apple')
    const divItem = getByText('banana')
    expect(nativeItem.tagName).toBe('BUTTON')
    expect(nativeItem.getAttribute('type')).toBe('button')
    expect(nativeItem.getAttribute('role')).toBe('option')
    expect(divItem.getAttribute('type')).toBeNull()

    fireEvent.click(nativeItem)
    flush()
    expect(onSubmit).not.toHaveBeenCalled()
  })
})

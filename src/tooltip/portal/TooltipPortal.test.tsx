import { fireEvent, render, screen } from '@solidjs/testing-library'
import { describe, expect, it, vi } from 'vitest'

import { Tooltip } from '../index'

describe('<Tooltip.Portal />', () => {
  it('renders popup into a custom container and unmounts when closed', () => {
    const container = document.createElement('div')
    document.body.append(container)

    render(() => (
      <Tooltip.Root>
        <Tooltip.Trigger delay={0}>Trigger</Tooltip.Trigger>
        <Tooltip.Portal container={container}>
          <Tooltip.Positioner>
            <Tooltip.Popup data-testid="popup">Content</Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      </Tooltip.Root>
    ))

    expect(container.querySelector('[data-testid="popup"]')).toBeNull()

    const trigger = screen.getByRole('button', { name: 'Trigger' })
    fireEvent.mouseEnter(trigger)
    expect(container.querySelector('[data-testid="popup"]')).not.toBeNull()

    fireEvent.mouseLeave(trigger)
    expect(container.querySelector('[data-testid="popup"]')).toBeNull()

    container.remove()
  })

  describe('prop: keepMounted', () => {
    it('keeps popup mounted with hidden attribute when keepMounted is true', () => {
      render(() => (
        <Tooltip.Root>
          <Tooltip.Trigger delay={0}>Trigger</Tooltip.Trigger>
          <Tooltip.Portal keepMounted>
            <Tooltip.Positioner data-testid="positioner">
              <Tooltip.Popup data-testid="popup">Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      const positioner = screen.getByTestId('positioner')
      const popup = screen.getByTestId('popup')
      expect(positioner.hasAttribute('hidden')).toBe(true)
      expect(popup.hasAttribute('hidden')).toBe(true)
      expect(popup.hasAttribute('data-closed')).toBe(true)

      const trigger = screen.getByRole('button', { name: 'Trigger' })
      fireEvent.mouseEnter(trigger)
      expect(positioner.hasAttribute('hidden')).toBe(false)
      expect(popup.hasAttribute('hidden')).toBe(false)
      expect(popup.hasAttribute('data-open')).toBe(true)

      fireEvent.mouseLeave(trigger)
      expect(positioner.hasAttribute('hidden')).toBe(true)
      expect(popup.hasAttribute('hidden')).toBe(true)
      expect(popup.hasAttribute('data-closed')).toBe(true)
    })

    it('unmounts popup when closed if keepMounted is false', () => {
      render(() => (
        <Tooltip.Root>
          <Tooltip.Trigger delay={0}>Trigger</Tooltip.Trigger>
          <Tooltip.Portal keepMounted={false}>
            <Tooltip.Positioner data-testid="positioner">
              <Tooltip.Popup data-testid="popup">Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))

      expect(screen.queryByTestId('popup')).toBeNull()
      const trigger = screen.getByRole('button', { name: 'Trigger' })
      fireEvent.mouseEnter(trigger)
      expect(screen.getByTestId('popup')).not.toBeNull()

      fireEvent.mouseLeave(trigger)
      expect(screen.queryByTestId('popup')).toBeNull()
    })
  })

  it('throws when Tooltip.Positioner is rendered outside Tooltip.Portal', () => {
    const spyErr = vi.spyOn(console, 'error').mockImplementation(() => {})
    const spyWarn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      expect(() =>
        render(() => (
          <Tooltip.Root defaultOpen>
            <Tooltip.Positioner>
              <Tooltip.Popup>Content</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Root>
        )),
      ).toThrow(
        'brace-ui: TooltipPortalContext is missing. Ensure it is rendered within <TooltipPortalProvider>.',
      )
    } finally {
      spyErr.mockRestore()
      spyWarn.mockRestore()
    }
  })
})

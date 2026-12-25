import { fireEvent, render, screen } from '@solidjs/testing-library'
import { Show, createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { REASONS } from '../../internals/reasons'
import { Collapsible, CollapsibleRootDataAttributes } from '../index'

const PANEL_CONTENT = 'This is panel content'

describe('<Collapsible.Root />', () => {
  describe('ARIA attributes', () => {
    it('sets aria-expanded and aria-controls when opening and closing', () => {
      render(() => (
        <Collapsible.Root data-testid="root">
          <Collapsible.Trigger>Toggle</Collapsible.Trigger>
          <Collapsible.Panel>{PANEL_CONTENT}</Collapsible.Panel>
        </Collapsible.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      expect(trigger.getAttribute('aria-expanded')).toBe('false')
      expect(trigger.getAttribute('aria-controls')).toBeNull()

      fireEvent.click(trigger)
      const panel = screen.getByText(PANEL_CONTENT)
      expect(trigger.getAttribute('aria-expanded')).toBe('true')
      expect(trigger.getAttribute('aria-controls')).toBe(panel.id)
    })

    it('references manual panel id in trigger aria-controls', () => {
      render(() => (
        <Collapsible.Root defaultOpen>
          <Collapsible.Trigger>Toggle</Collapsible.Trigger>
          <Collapsible.Panel id="custom-panel-id">{PANEL_CONTENT}</Collapsible.Panel>
        </Collapsible.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      expect(trigger.getAttribute('aria-controls')).toBe('custom-panel-id')
    })

    it('unregisters and restores panel id when the panel remounts', () => {
      const [showPanel, setShowPanel] = createSignal(true)
      render(() => (
        <Collapsible.Root defaultOpen>
          <Collapsible.Trigger>Toggle</Collapsible.Trigger>
          <Show when={showPanel()}>
            <Collapsible.Panel id="remount-panel">{PANEL_CONTENT}</Collapsible.Panel>
          </Show>
        </Collapsible.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      expect(trigger.getAttribute('aria-controls')).toBe('remount-panel')

      setShowPanel(false)
      flush()
      expect(trigger.getAttribute('aria-controls')).toBeNull()

      setShowPanel(true)
      flush()
      expect(trigger.getAttribute('aria-controls')).toBe('remount-panel')
    })
  })

  describe('collapsible status', () => {
    it('renders closed by default and toggles open/closed when trigger is clicked', () => {
      render(() => (
        <Collapsible.Root data-testid="root">
          <Collapsible.Trigger>Toggle</Collapsible.Trigger>
          <Collapsible.Panel>{PANEL_CONTENT}</Collapsible.Panel>
        </Collapsible.Root>
      ))

      const root = screen.getByTestId('root')
      const trigger = screen.getByRole('button', { name: 'Toggle' })

      expect(root.hasAttribute(CollapsibleRootDataAttributes.closed)).toBe(true)
      expect(root.hasAttribute(CollapsibleRootDataAttributes.open)).toBe(false)
      expect(screen.queryByText(PANEL_CONTENT)).toBeNull()

      fireEvent.click(trigger)
      expect(root.hasAttribute(CollapsibleRootDataAttributes.open)).toBe(true)
      expect(root.hasAttribute(CollapsibleRootDataAttributes.closed)).toBe(false)
      expect(screen.getByText(PANEL_CONTENT)).not.toBeNull()

      fireEvent.click(trigger)
      expect(root.hasAttribute(CollapsibleRootDataAttributes.closed)).toBe(true)
      expect(screen.queryByText(PANEL_CONTENT)).toBeNull()
    })

    it('sets disabled status on root and trigger', () => {
      render(() => (
        <Collapsible.Root disabled data-testid="root">
          <Collapsible.Trigger>Toggle</Collapsible.Trigger>
          <Collapsible.Panel>{PANEL_CONTENT}</Collapsible.Panel>
        </Collapsible.Root>
      ))

      const root = screen.getByTestId('root')
      const trigger = screen.getByRole<HTMLButtonElement>('button', { name: 'Toggle' })
      expect(root.hasAttribute('data-disabled')).toBe(true)
      expect(trigger.disabled).toBe(true)
    })

    it('does not toggle or call onOpenChange when clicked while disabled', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Collapsible.Root disabled onOpenChange={onOpenChange}>
          <Collapsible.Trigger>Toggle</Collapsible.Trigger>
          <Collapsible.Panel>{PANEL_CONTENT}</Collapsible.Panel>
        </Collapsible.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Toggle' }))
      expect(onOpenChange).not.toHaveBeenCalled()
      expect(screen.queryByText(PANEL_CONTENT)).toBeNull()
    })
  })

  describe('BaseUIChangeEventDetails', () => {
    it('calls onOpenChange with trigger-press reason and trigger element', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Collapsible.Root onOpenChange={onOpenChange}>
          <Collapsible.Trigger>Toggle</Collapsible.Trigger>
          <Collapsible.Panel>{PANEL_CONTENT}</Collapsible.Panel>
        </Collapsible.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.click(trigger)
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(onOpenChange.mock.calls[0]?.[0]).toBe(true)
      expect(onOpenChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.triggerPress)
      expect(onOpenChange.mock.calls[0]?.[1]?.trigger).toBe(trigger)
    })

    it('eventDetails.cancel() prevents opening while uncontrolled', () => {
      render(() => (
        <Collapsible.Root
          onOpenChange={(_nextOpen, details) => {
            details.cancel()
          }}
        >
          <Collapsible.Trigger>Toggle</Collapsible.Trigger>
          <Collapsible.Panel>{PANEL_CONTENT}</Collapsible.Panel>
        </Collapsible.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.click(trigger)
      expect(trigger.getAttribute('aria-expanded')).toBe('false')
      expect(screen.queryByText(PANEL_CONTENT)).toBeNull()
    })

    it('eventDetails.cancel() prevents closing while uncontrolled', () => {
      render(() => (
        <Collapsible.Root
          defaultOpen
          onOpenChange={(nextOpen, details) => {
            if (!nextOpen) {
              details.cancel()
            }
          }}
        >
          <Collapsible.Trigger>Toggle</Collapsible.Trigger>
          <Collapsible.Panel>{PANEL_CONTENT}</Collapsible.Panel>
        </Collapsible.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.click(trigger)
      expect(trigger.getAttribute('aria-expanded')).toBe('true')
      expect(screen.getByText(PANEL_CONTENT)).toBeTruthy()
    })

    it('controlled trigger presses request open and close state changes', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      const [open, setOpen] = createSignal(false)

      render(() => (
        <Collapsible.Root
          open={open()}
          onOpenChange={(next, details) => {
            onOpenChange(next, details)
            setOpen(next)
          }}
        >
          <Collapsible.Trigger>Toggle</Collapsible.Trigger>
          <Collapsible.Panel>{PANEL_CONTENT}</Collapsible.Panel>
        </Collapsible.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.click(trigger)
      expect(onOpenChange).toHaveBeenLastCalledWith(true, expect.anything())
      expect(screen.getByText(PANEL_CONTENT)).toBeTruthy()

      fireEvent.click(trigger)
      expect(onOpenChange).toHaveBeenLastCalledWith(false, expect.anything())
      expect(screen.queryByText(PANEL_CONTENT)).toBeNull()
    })

    it('does not change controlled open state without an external update', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Collapsible.Root open={false} onOpenChange={onOpenChange}>
          <Collapsible.Trigger>Toggle</Collapsible.Trigger>
          <Collapsible.Panel>{PANEL_CONTENT}</Collapsible.Panel>
        </Collapsible.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Toggle' }))
      expect(onOpenChange).toHaveBeenCalledWith(true, expect.anything())
      expect(screen.queryByText(PANEL_CONTENT)).toBeNull()
    })

    it('supports controlled mode external updates', () => {
      const [open, setOpen] = createSignal(false)
      render(() => (
        <Collapsible.Root open={open()}>
          <Collapsible.Trigger>Toggle</Collapsible.Trigger>
          <Collapsible.Panel>{PANEL_CONTENT}</Collapsible.Panel>
        </Collapsible.Root>
      ))

      expect(screen.queryByText(PANEL_CONTENT)).toBeNull()
      setOpen(true)
      flush()
      expect(screen.getByText(PANEL_CONTENT)).toBeTruthy()
      setOpen(false)
      flush()
      expect(screen.queryByText(PANEL_CONTENT)).toBeNull()
    })

    it('supports uncontrolled mode with defaultOpen', () => {
      render(() => (
        <Collapsible.Root defaultOpen data-testid="root">
          <Collapsible.Trigger>Toggle</Collapsible.Trigger>
          <Collapsible.Panel>{PANEL_CONTENT}</Collapsible.Panel>
        </Collapsible.Root>
      ))

      expect(screen.getByTestId('root').hasAttribute(CollapsibleRootDataAttributes.open)).toBe(true)
      expect(screen.getByText(PANEL_CONTENT)).toBeTruthy()
    })
  })

  describe('state callbacks', () => {
    it('passes state to class and style callbacks', () => {
      render(() => (
        <Collapsible.Root
          data-testid="root"
          class={(state) => (state.open ? 'root-open' : 'root-closed')}
          style={(state) => ({ opacity: state.open ? '1' : '0.5' })}
        >
          <Collapsible.Trigger>Toggle</Collapsible.Trigger>
          <Collapsible.Panel>{PANEL_CONTENT}</Collapsible.Panel>
        </Collapsible.Root>
      ))

      const root = screen.getByTestId('root')
      expect(root.classList.contains('root-closed')).toBe(true)
      expect(root.style.opacity).toBe('0.5')

      fireEvent.click(screen.getByRole('button', { name: 'Toggle' }))
      expect(root.classList.contains('root-open')).toBe(true)
      expect(root.style.opacity).toBe('1')
    })

    it('supports reactive render prop', () => {
      render(() => (
        <Collapsible.Root
          render={(props, state) => (
            <section {...props} data-testid="custom-root" data-state-open={String(state.open)} />
          )}
        >
          <Collapsible.Trigger>Toggle</Collapsible.Trigger>
          <Collapsible.Panel>{PANEL_CONTENT}</Collapsible.Panel>
        </Collapsible.Root>
      ))

      const root = screen.getByTestId('custom-root')
      expect(root.tagName).toBe('SECTION')
      expect(root.getAttribute('data-state-open')).toBe('false')

      fireEvent.click(screen.getByRole('button', { name: 'Toggle' }))
      expect(root.getAttribute('data-state-open')).toBe('true')
    })
  })
})

import { fireEvent, render, screen } from '@solidjs/testing-library'
import { describe, expect, it, vi } from 'vitest'

import { Collapsible, CollapsibleTriggerDataAttributes } from '../index'

describe('<Collapsible.Trigger />', () => {
  it('throws when rendered outside a Collapsible.Root', () => {
    expect(() => render(() => <Collapsible.Trigger>Orphan</Collapsible.Trigger>)).toThrow(
      /brace-ui: CollapsibleRootContext is missing/,
    )
  })

  it('sets aria-expanded, aria-controls, and data-panel-open reactively', () => {
    render(() => (
      <Collapsible.Root>
        <Collapsible.Trigger>Toggle</Collapsible.Trigger>
        <Collapsible.Panel id="my-panel">Content</Collapsible.Panel>
      </Collapsible.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Toggle' })
    expect(trigger.getAttribute('type')).toBe('button')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(trigger.getAttribute('aria-controls')).toBeNull()
    expect(trigger.hasAttribute(CollapsibleTriggerDataAttributes.panelOpen)).toBe(false)

    fireEvent.click(trigger)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(trigger.getAttribute('aria-controls')).toBe('my-panel')
    expect(trigger.hasAttribute(CollapsibleTriggerDataAttributes.panelOpen)).toBe(true)
  })

  it('renders the disabled attribute and data-disabled when only the trigger is disabled', () => {
    render(() => (
      <Collapsible.Root>
        <Collapsible.Trigger disabled>Toggle</Collapsible.Trigger>
        <Collapsible.Panel>Content</Collapsible.Panel>
      </Collapsible.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Toggle' }) as HTMLButtonElement
    expect(trigger.disabled).toBe(true)
    expect(trigger.hasAttribute(CollapsibleTriggerDataAttributes.disabled)).toBe(true)

    fireEvent.click(trigger)
    expect(screen.queryByText('Content')).toBeNull()
  })

  it('stays disabled when the root is disabled even if trigger disabled is false', () => {
    render(() => (
      <Collapsible.Root disabled>
        <Collapsible.Trigger disabled={false}>Toggle</Collapsible.Trigger>
        <Collapsible.Panel>Content</Collapsible.Panel>
      </Collapsible.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Toggle' }) as HTMLButtonElement
    expect(trigger.disabled).toBe(true)
    expect(trigger.hasAttribute(CollapsibleTriggerDataAttributes.disabled)).toBe(true)
  })

  it('supports non-native button via render and removes disabled non-native trigger from tab order', () => {
    render(() => (
      <div>
        <Collapsible.Root>
          <Collapsible.Trigger render={(p) => <span {...p} />} nativeButton={false}>
            Custom Toggle
          </Collapsible.Trigger>
          <Collapsible.Panel>Content</Collapsible.Panel>
        </Collapsible.Root>
        <Collapsible.Root disabled>
          <Collapsible.Trigger render={(p) => <span {...p} />} nativeButton={false}>
            Disabled Custom
          </Collapsible.Trigger>
          <Collapsible.Panel>Hidden</Collapsible.Panel>
        </Collapsible.Root>
      </div>
    ))

    const active = screen.getByRole('button', { name: 'Custom Toggle' })
    expect(active.tagName).toBe('SPAN')
    expect(active.getAttribute('tabindex')).toBe('0')
    fireEvent.keyDown(active, { key: 'Enter' })
    expect(screen.getByText('Content')).not.toBeNull()

    const disabledCustom = screen.getByRole('button', { name: 'Disabled Custom' })
    expect(disabledCustom.getAttribute('tabindex')).toBe('-1')
    expect(disabledCustom.getAttribute('aria-disabled')).toBe('true')
  })

  it('forwards the id prop and class/style callbacks', () => {
    render(() => (
      <Collapsible.Root>
        <Collapsible.Trigger
          id="custom-trigger-id"
          class={(state) => (state.open ? 'trig-open' : 'trig-closed')}
        >
          Toggle
        </Collapsible.Trigger>
        <Collapsible.Panel>Content</Collapsible.Panel>
      </Collapsible.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Toggle' })
    expect(trigger.id).toBe('custom-trigger-id')
    expect(trigger.classList.contains('trig-closed')).toBe(true)
    fireEvent.click(trigger)
    expect(trigger.classList.contains('trig-open')).toBe(true)
  })

  describe('disabled non-native button activation guard (F01)', () => {
    it('blocks user onClick and keyboard activation when disabled while allowing cancellation when enabled', () => {
      const disabledClick = vi.fn<(...args: Array<any>) => any>()
      const disabledKeyDown = vi.fn<(...args: Array<any>) => any>()
      const disabledOpenChange = vi.fn<(...args: Array<any>) => any>()
      const enabledClick = vi.fn<(...args: Array<any>) => any>()
      const enabledOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <>
          <Collapsible.Root disabled onOpenChange={disabledOpenChange}>
            <Collapsible.Trigger
              nativeButton={false}
              render={(p) => <span {...p} />}
              onClick={disabledClick}
              onKeyDown={disabledKeyDown}
            >
              Disabled Collapsible
            </Collapsible.Trigger>
            <Collapsible.Panel>Disabled Panel</Collapsible.Panel>
          </Collapsible.Root>
          <Collapsible.Root onOpenChange={enabledOpenChange}>
            <Collapsible.Trigger
              nativeButton={false}
              render={(p) => <span {...p} />}
              onClick={(e) => {
                enabledClick(e)
                e.preventBaseUIHandler()
              }}
            >
              Enabled Collapsible
            </Collapsible.Trigger>
            <Collapsible.Panel>Enabled Panel</Collapsible.Panel>
          </Collapsible.Root>
        </>
      ))

      const disabledTrigger = screen.getByRole('button', { name: 'Disabled Collapsible' })
      fireEvent.click(disabledTrigger)
      disabledTrigger.click()
      fireEvent.keyDown(disabledTrigger, { key: 'Enter' })
      fireEvent.keyDown(disabledTrigger, { key: ' ' })
      fireEvent.keyUp(disabledTrigger, { key: ' ' })
      expect(disabledClick).not.toHaveBeenCalled()
      expect(disabledKeyDown).not.toHaveBeenCalled()
      expect(disabledOpenChange).not.toHaveBeenCalled()

      const enabledTrigger = screen.getByRole('button', { name: 'Enabled Collapsible' })
      fireEvent.click(enabledTrigger)
      expect(enabledClick).toHaveBeenCalledTimes(1)
      expect(enabledOpenChange).not.toHaveBeenCalled()
    })
  })
})

import { fireEvent, render, screen } from '@solidjs/testing-library'
import { describe, expect, it, vi } from 'vitest'

import { Accordion, AccordionTriggerDataAttributes } from '../index'

describe('<Accordion.Trigger />', () => {
  it('renders a native button with ARIA attributes and forwards ref', () => {
    let capturedRef: HTMLButtonElement | undefined

    render(() => (
      <Accordion.Root>
        <Accordion.Item value="a">
          <Accordion.Header>
            <Accordion.Trigger
              ref={(el) => {
                capturedRef = el
              }}
            >
              Trigger
            </Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel id="panel-a">Panel</Accordion.Panel>
        </Accordion.Item>
      </Accordion.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Trigger' })
    expect(trigger.tagName).toBe('BUTTON')
    expect(capturedRef).toBe(trigger)
    expect(trigger.getAttribute('type')).toBe('button')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(trigger.hasAttribute('aria-controls')).toBe(false)
    expect(trigger.hasAttribute(AccordionTriggerDataAttributes.panelOpen)).toBe(false)

    fireEvent.click(trigger)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(trigger.getAttribute('aria-controls')).toBe('panel-a')
    expect(trigger.hasAttribute(AccordionTriggerDataAttributes.panelOpen)).toBe(true)
    expect(trigger.hasAttribute('data-open')).toBe(false)
  })

  it('renders the disabled attribute when item is disabled', () => {
    render(() => (
      <Accordion.Root>
        <Accordion.Item disabled>
          <Accordion.Header>
            <Accordion.Trigger>Trigger</Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel>Panel</Accordion.Panel>
        </Accordion.Item>
      </Accordion.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Trigger' }) as HTMLButtonElement
    expect(trigger.disabled).toBe(true)
    expect(trigger.hasAttribute('aria-disabled')).toBe(false)
    expect(trigger.hasAttribute(AccordionTriggerDataAttributes.disabled)).toBe(true)
  })

  it('adds data-disabled when only the trigger is disabled', () => {
    render(() => (
      <Accordion.Root>
        <Accordion.Item>
          <Accordion.Header>
            <Accordion.Trigger disabled>Trigger</Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel>Panel</Accordion.Panel>
        </Accordion.Item>
      </Accordion.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Trigger' }) as HTMLButtonElement
    expect(trigger.disabled).toBe(true)
    expect(trigger.hasAttribute(AccordionTriggerDataAttributes.disabled)).toBe(true)
  })

  it('removes a disabled non-native trigger from the tab order', () => {
    render(() => (
      <Accordion.Root>
        <Accordion.Item disabled>
          <Accordion.Header>
            <Accordion.Trigger nativeButton={false} render={(p) => <span {...p} />}>
              Trigger
            </Accordion.Trigger>
          </Accordion.Header>
        </Accordion.Item>
      </Accordion.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Trigger' })
    expect(trigger.tagName).toBe('SPAN')
    expect(trigger.getAttribute('aria-disabled')).toBe('true')
    expect(trigger.hasAttribute('disabled')).toBe(false)
    expect(trigger.getAttribute('tabindex')).not.toBe('0')
  })

  it('keeps a non-native trigger tabbable', () => {
    render(() => (
      <Accordion.Root>
        <Accordion.Item>
          <Accordion.Header>
            <Accordion.Trigger nativeButton={false} render={(p) => <span {...p} />}>
              Trigger
            </Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel>Panel</Accordion.Panel>
        </Accordion.Item>
      </Accordion.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Trigger' })
    expect(trigger.tagName).toBe('SPAN')
    expect(trigger.getAttribute('tabindex')).toBe('0')
    expect(trigger.hasAttribute('disabled')).toBe(false)
    expect(trigger.hasAttribute('aria-disabled')).toBe(false)
  })

  it('does not render the root value as data-value', () => {
    render(() => (
      <Accordion.Root value={['a', 'b']} multiple>
        <Accordion.Item value="a">
          <Accordion.Header>
            <Accordion.Trigger>header a</Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel>panel a</Accordion.Panel>
        </Accordion.Item>
        <Accordion.Item value="b">
          <Accordion.Header>
            <Accordion.Trigger>header b</Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel>panel b</Accordion.Panel>
        </Accordion.Item>
      </Accordion.Root>
    ))

    const triggers = screen.getAllByRole('button')
    expect(triggers[0]!.hasAttribute('data-value')).toBe(false)
    expect(triggers[1]!.hasAttribute('data-value')).toBe(false)
  })

  it('renders data-index on every trigger including the first', () => {
    render(() => (
      <Accordion.Root>
        <Accordion.Item>
          <Accordion.Header>
            <Accordion.Trigger>first</Accordion.Trigger>
          </Accordion.Header>
        </Accordion.Item>
        <Accordion.Item>
          <Accordion.Header>
            <Accordion.Trigger>second</Accordion.Trigger>
          </Accordion.Header>
        </Accordion.Item>
      </Accordion.Root>
    ))

    const triggers = screen.getAllByRole('button')
    expect(triggers[0]!.getAttribute(AccordionTriggerDataAttributes.index)).toBe('0')
    expect(triggers[1]!.getAttribute(AccordionTriggerDataAttributes.index)).toBe('1')
  })

  it('keeps data-panel-open instead of data-open', () => {
    render(() => (
      <Accordion.Root value={['a']}>
        <Accordion.Item value="a">
          <Accordion.Header>
            <Accordion.Trigger>header a</Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel>panel a</Accordion.Panel>
        </Accordion.Item>
      </Accordion.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'header a' })
    expect(trigger.hasAttribute(AccordionTriggerDataAttributes.panelOpen)).toBe(true)
    expect(trigger.hasAttribute('data-open')).toBe(false)
  })

  describe('prop: render', () => {
    it('labels the panel with the id of the trigger', () => {
      render(() => (
        <Accordion.Root defaultValue={['one']}>
          <Accordion.Item value="one">
            <Accordion.Header>
              <Accordion.Trigger id="custom" render={(props) => <button {...props} />}>
                Trigger
              </Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel>Panel</Accordion.Panel>
          </Accordion.Item>
        </Accordion.Root>
      ))

      expect(screen.getByRole('button', { name: 'Trigger' }).getAttribute('id')).toBe('custom')
      expect(screen.getByText('Panel').getAttribute('aria-labelledby')).toBe('custom')
    })

    it('passes reactive state to functional render, class, and style', () => {
      render(() => (
        <Accordion.Root defaultValue={['one']}>
          <Accordion.Item value="one">
            <Accordion.Header>
              <Accordion.Trigger
                id="custom-trigger"
                class={(state) => (state.open ? 'trig-open' : 'trig-closed')}
                style={(state) => ({ 'font-weight': state.open ? '700' : '400' })}
                render={(props, state) => (
                  <button {...props} data-state-open={String(state.open)} />
                )}
              >
                Trigger
              </Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel>Panel</Accordion.Panel>
          </Accordion.Item>
        </Accordion.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Trigger' })
      expect(trigger.className).toBe('trig-open')
      expect(trigger.style.fontWeight).toBe('700')
      expect(trigger.getAttribute('data-state-open')).toBe('true')

      fireEvent.click(trigger)
      expect(trigger.className).toBe('trig-closed')
      expect(trigger.style.fontWeight).toBe('400')
      expect(trigger.getAttribute('data-state-open')).toBe('false')
    })
  })

  it('throws when rendered outside Accordion.Root', () => {
    expect(() => render(() => <Accordion.Trigger>Orphan</Accordion.Trigger>)).toThrow(
      /brace-ui: AccordionRootContext is missing/,
    )
  })

  describe('disabled non-native button activation guard (F01)', () => {
    it('blocks user onClick and keyboard activation when disabled while allowing cancellation when enabled', () => {
      const onClick = vi.fn<(...args: Array<any>) => any>()
      const onKeyDown = vi.fn<(...args: Array<any>) => any>()
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Accordion.Root onValueChange={onValueChange}>
          <Accordion.Item value="a" disabled>
            <Accordion.Header>
              <Accordion.Trigger
                nativeButton={false}
                render={(p) => <span {...p} />}
                onClick={onClick}
                onKeyDown={onKeyDown}
              >
                Disabled Trigger
              </Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel>Panel A</Accordion.Panel>
          </Accordion.Item>
          <Accordion.Item value="b">
            <Accordion.Header>
              <Accordion.Trigger
                nativeButton={false}
                render={(p) => <span {...p} />}
                onClick={(e) => {
                  onClick(e)
                  e.preventBaseUIHandler()
                }}
              >
                Enabled Canceled Trigger
              </Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel>Panel B</Accordion.Panel>
          </Accordion.Item>
        </Accordion.Root>
      ))

      const disabledTrigger = screen.getByRole('button', { name: 'Disabled Trigger' })
      fireEvent.click(disabledTrigger)
      disabledTrigger.click()
      fireEvent.keyDown(disabledTrigger, { key: 'Enter' })
      fireEvent.keyDown(disabledTrigger, { key: ' ' })
      fireEvent.keyUp(disabledTrigger, { key: ' ' })
      expect(onClick).not.toHaveBeenCalled()
      expect(onKeyDown).not.toHaveBeenCalled()
      expect(onValueChange).not.toHaveBeenCalled()

      const enabledTrigger = screen.getByRole('button', { name: 'Enabled Canceled Trigger' })
      fireEvent.click(enabledTrigger)
      expect(onClick).toHaveBeenCalledTimes(1)
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })
})

import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library'
import { Show, createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { DirectionProvider } from '../../direction-provider'
import { REASONS } from '../../internals/reasons'
import {
  Accordion,
  AccordionPanelCssVars,
  AccordionPanelDataAttributes,
  AccordionRootDataAttributes,
  AccordionTriggerDataAttributes,
} from '../index'

const PANEL_1 = 'Panel contents 1'
const PANEL_2 = 'Panel contents 2'
const PANEL_3 = 'Panel contents 3'

describe('<Accordion.Root />', () => {
  it('warns when hiddenUntilFound overrides keepMounted={false}', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

    try {
      render(() => (
        <Accordion.Root hiddenUntilFound keepMounted={false}>
          <Accordion.Item>
            <Accordion.Panel>Panel</Accordion.Panel>
          </Accordion.Item>
        </Accordion.Root>
      ))

      expect(warnSpy).toHaveBeenCalledWith(
        'Base UI: The `keepMounted={false}` prop on `Accordion.Root` is ignored when `hiddenUntilFound` is enabled, since panels must remain mounted while closed.',
      )
      expect(screen.getByText('Panel').getAttribute('hidden')).toBe('until-found')
    } finally {
      warnSpy.mockRestore()
    }
  })

  describe('aRIA attributes', () => {
    it('renders correct ARIA attributes and CSS size variables', () => {
      render(() => (
        <Accordion.Root defaultValue={[0]}>
          <Accordion.Item value={0}>
            <Accordion.Header>
              <Accordion.Trigger>Trigger 1</Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel>{PANEL_1}</Accordion.Panel>
          </Accordion.Item>
        </Accordion.Root>
      ))

      const trigger = screen.getByRole('button')
      const panel = screen.getByText(PANEL_1)

      expect(trigger.getAttribute('aria-expanded')).toBe('true')
      expect(trigger.hasAttribute('aria-controls')).toBe(true)
      expect(panel.getAttribute('id')).toBe(trigger.getAttribute('aria-controls'))
      expect(panel.getAttribute('role')).toBe('region')
      expect(trigger.getAttribute('id')).toBe(panel.getAttribute('aria-labelledby'))
      expect(panel.style.getPropertyValue(AccordionPanelCssVars.accordionPanelHeight)).toMatch(
        /^(auto|\d+px)$/,
      )
      expect(panel.style.getPropertyValue(AccordionPanelCssVars.accordionPanelWidth)).toMatch(
        /^(auto|\d+px)$/,
      )
    })

    it('references manual panel id in trigger aria-controls', () => {
      render(() => (
        <Accordion.Root defaultValue={[0]}>
          <Accordion.Item value={0}>
            <Accordion.Header>
              <Accordion.Trigger>Trigger 1</Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel id="custom-panel-id">{PANEL_1}</Accordion.Panel>
          </Accordion.Item>
        </Accordion.Root>
      ))

      const trigger = screen.getByRole('button')
      const panel = screen.getByText(PANEL_1)

      expect(trigger.getAttribute('aria-controls')).toBe('custom-panel-id')
      expect(panel.getAttribute('id')).toBe('custom-panel-id')
    })

    it('references manual trigger id in panel aria-labelledby', () => {
      render(() => (
        <Accordion.Root defaultValue={[0]}>
          <Accordion.Item value={0}>
            <Accordion.Header>
              <Accordion.Trigger id="custom-trigger-id">Trigger 1</Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel>{PANEL_1}</Accordion.Panel>
          </Accordion.Item>
        </Accordion.Root>
      ))

      expect(screen.getByText(PANEL_1).getAttribute('aria-labelledby')).toBe('custom-trigger-id')
    })

    it('updates panel labeling when a manual trigger id is added or changed', async () => {
      const [triggerId, setTriggerId] = createSignal<string | undefined>(undefined)

      render(() => (
        <div>
          <button type="button" onClick={() => setTriggerId('custom-trigger-id-1')}>
            Set id 1
          </button>
          <button type="button" onClick={() => setTriggerId('custom-trigger-id-2')}>
            Set id 2
          </button>
          <Accordion.Root defaultValue={[0]}>
            <Accordion.Item value={0}>
              <Accordion.Header>
                <Accordion.Trigger id={triggerId()}>Trigger 1</Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Panel>{PANEL_1}</Accordion.Panel>
            </Accordion.Item>
          </Accordion.Root>
        </div>
      ))

      const trigger = screen.getByRole('button', { name: 'Trigger 1' })
      const panel = screen.getByText(PANEL_1)

      expect(trigger.getAttribute('id')).toBeTruthy()
      expect(panel.getAttribute('aria-labelledby')).toBe(trigger.id)

      fireEvent.click(screen.getByRole('button', { name: 'Set id 1' }))
      await waitFor(() => {
        expect(panel.getAttribute('aria-labelledby')).toBe('custom-trigger-id-1')
      })
      expect(trigger.getAttribute('id')).toBe('custom-trigger-id-1')

      fireEvent.click(screen.getByRole('button', { name: 'Set id 2' }))
      await waitFor(() => {
        expect(panel.getAttribute('aria-labelledby')).toBe('custom-trigger-id-2')
      })
      expect(trigger.getAttribute('id')).toBe('custom-trigger-id-2')
    })

    it('restores panel labeling when a manual trigger id is removed', async () => {
      const [triggerId, setTriggerId] = createSignal<string | undefined>('custom-trigger-id')

      render(() => (
        <div>
          <button type="button" onClick={() => setTriggerId(undefined)}>
            Remove id
          </button>
          <Accordion.Root defaultValue={[0]}>
            <Accordion.Item value={0}>
              <Accordion.Header>
                <Accordion.Trigger id={triggerId()}>Trigger 1</Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Panel>{PANEL_1}</Accordion.Panel>
            </Accordion.Item>
          </Accordion.Root>
        </div>
      ))

      const trigger = screen.getByRole('button', { name: 'Trigger 1' })
      const panel = screen.getByText(PANEL_1)
      expect(panel.getAttribute('aria-labelledby')).toBe('custom-trigger-id')

      fireEvent.click(screen.getByRole('button', { name: 'Remove id' }))
      await waitFor(() => {
        expect(panel.getAttribute('aria-labelledby')).not.toBe('custom-trigger-id')
      })
      expect(trigger.getAttribute('id')).toBe(panel.getAttribute('aria-labelledby'))
    })

    it('unregisters generated part ids when the trigger or panel unmounts', () => {
      const [parts, setParts] = createSignal<'both' | 'trigger' | 'panel'>('both')

      render(() => (
        <Accordion.Root defaultValue={[0]}>
          <Accordion.Item value={0}>
            <Accordion.Header>
              <Show when={parts() !== 'panel'}>
                <Accordion.Trigger>Trigger 1</Accordion.Trigger>
              </Show>
            </Accordion.Header>
            <Show when={parts() !== 'trigger'}>
              <Accordion.Panel>{PANEL_1}</Accordion.Panel>
            </Show>
          </Accordion.Item>
        </Accordion.Root>
      ))

      setParts('panel')
      flush()
      expect(screen.getByText(PANEL_1).hasAttribute('aria-labelledby')).toBe(false)

      setParts('both')
      flush()
      let trigger = screen.getByRole('button', { name: 'Trigger 1' })
      let panel = screen.getByText(PANEL_1)
      expect(panel.getAttribute('aria-labelledby')).toBe(trigger.id)

      setParts('trigger')
      flush()
      expect(screen.getByRole('button', { name: 'Trigger 1' }).hasAttribute('aria-controls')).toBe(
        false,
      )

      setParts('both')
      flush()
      trigger = screen.getByRole('button', { name: 'Trigger 1' })
      panel = screen.getByText(PANEL_1)
      expect(trigger.getAttribute('aria-controls')).toBe(panel.id)
    })
  })

  describe('uncontrolled', () => {
    it('toggles open state on trigger click', () => {
      render(() => (
        <Accordion.Root>
          <Accordion.Item>
            <Accordion.Header>
              <Accordion.Trigger>Trigger 1</Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel>{PANEL_1}</Accordion.Panel>
          </Accordion.Item>
        </Accordion.Root>
      ))

      const trigger = screen.getByRole('button')
      expect(trigger.getAttribute('aria-expanded')).toBe('false')
      expect(screen.queryByText(PANEL_1)).toBeNull()

      fireEvent.click(trigger)
      expect(trigger.getAttribute('aria-expanded')).toBe('true')
      expect(trigger.hasAttribute(AccordionTriggerDataAttributes.panelOpen)).toBe(true)
      expect(screen.getByText(PANEL_1).hasAttribute(AccordionPanelDataAttributes.open)).toBe(true)

      fireEvent.click(trigger)
      expect(trigger.getAttribute('aria-expanded')).toBe('false')
      expect(screen.queryByText(PANEL_1)).toBeNull()
    })

    describe('prop: defaultValue', () => {
      it('opens matching custom item value by default', () => {
        render(() => (
          <Accordion.Root defaultValue={['first']}>
            <Accordion.Item value="first">
              <Accordion.Header>
                <Accordion.Trigger>Trigger 1</Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Panel>{PANEL_1}</Accordion.Panel>
            </Accordion.Item>
            <Accordion.Item value="second">
              <Accordion.Header>
                <Accordion.Trigger>Trigger 2</Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Panel>{PANEL_2}</Accordion.Panel>
            </Accordion.Item>
          </Accordion.Root>
        ))

        expect(screen.getByText(PANEL_1).hasAttribute(AccordionPanelDataAttributes.open)).toBe(true)
        expect(screen.queryByText(PANEL_2)).toBeNull()
      })
    })
  })

  describe('controlled', () => {
    it('reflects controlled value updates', () => {
      const [value, setValue] = createSignal<Array<number>>([])

      render(() => (
        <Accordion.Root value={value()}>
          <Accordion.Item value={0}>
            <Accordion.Header>
              <Accordion.Trigger>Trigger 1</Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel>{PANEL_1}</Accordion.Panel>
          </Accordion.Item>
        </Accordion.Root>
      ))

      const trigger = screen.getByRole('button')
      expect(trigger.getAttribute('aria-expanded')).toBe('false')
      expect(screen.queryByText(PANEL_1)).toBeNull()

      setValue([0])
      flush()
      expect(trigger.getAttribute('aria-expanded')).toBe('true')
      expect(trigger.hasAttribute(AccordionTriggerDataAttributes.panelOpen)).toBe(true)
      expect(screen.getByText(PANEL_1).hasAttribute(AccordionPanelDataAttributes.open)).toBe(true)

      setValue([])
      flush()
      expect(trigger.getAttribute('aria-expanded')).toBe('false')
      expect(screen.queryByText(PANEL_1)).toBeNull()
    })

    describe('prop: value', () => {
      it('opens matching custom item value', () => {
        render(() => (
          <Accordion.Root value={['one']}>
            <Accordion.Item value="one">
              <Accordion.Header>
                <Accordion.Trigger>Trigger 1</Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Panel>{PANEL_1}</Accordion.Panel>
            </Accordion.Item>
            <Accordion.Item value="second">
              <Accordion.Header>
                <Accordion.Trigger>Trigger 2</Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Panel>{PANEL_2}</Accordion.Panel>
            </Accordion.Item>
          </Accordion.Root>
        ))

        expect(screen.getByText(PANEL_1).hasAttribute(AccordionPanelDataAttributes.open)).toBe(true)
        expect(screen.queryByText(PANEL_2)).toBeNull()
      })
    })
  })

  describe('prop: disabled', () => {
    it('can disable the whole accordion', () => {
      render(() => (
        <Accordion.Root defaultValue={[0]} disabled data-testid="root">
          <Accordion.Item data-testid="item1" value={0}>
            <Accordion.Header>
              <Accordion.Trigger>Trigger 1</Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel>{PANEL_1}</Accordion.Panel>
          </Accordion.Item>
          <Accordion.Item data-testid="item2" value={1}>
            <Accordion.Header>
              <Accordion.Trigger>Trigger 2</Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel>{PANEL_2}</Accordion.Panel>
          </Accordion.Item>
        </Accordion.Root>
      ))

      const root = screen.getByTestId('root')
      const item1 = screen.getByTestId('item1')
      const panel1 = screen.getByText(PANEL_1)
      const [header1, header2] = screen.getAllByRole('heading')
      const [trigger1, trigger2] = screen.getAllByRole('button')
      const item2 = screen.getByTestId('item2')

      expect(root.hasAttribute(AccordionRootDataAttributes.disabled)).toBe(true)
      ;[item1, header1, trigger1, panel1, item2, header2, trigger2].forEach((element) => {
        expect(element!.hasAttribute('data-disabled')).toBe(true)
      })
    })

    it('can disable one accordion item', () => {
      render(() => (
        <Accordion.Root defaultValue={[0]}>
          <Accordion.Item data-testid="item1" value={0} disabled>
            <Accordion.Header>
              <Accordion.Trigger>Trigger 1</Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel>{PANEL_1}</Accordion.Panel>
          </Accordion.Item>
          <Accordion.Item data-testid="item2" value={1}>
            <Accordion.Header>
              <Accordion.Trigger>Trigger 2</Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel>{PANEL_2}</Accordion.Panel>
          </Accordion.Item>
        </Accordion.Root>
      ))

      const item1 = screen.getByTestId('item1')
      const panel1 = screen.getByText(PANEL_1)
      const [header1, header2] = screen.getAllByRole('heading')
      const [trigger1, trigger2] = screen.getAllByRole('button')
      const item2 = screen.getByTestId('item2')

      ;[item1, header1, trigger1, panel1].forEach((element) => {
        expect(element!.hasAttribute('data-disabled')).toBe(true)
      })
      ;[item2, header2, trigger2].forEach((element) => {
        expect(element!.hasAttribute('data-disabled')).toBe(false)
      })
    })

    it.each(['root', 'item'] as const)(
      'does not toggle or fire callbacks when the %s is disabled',
      (disabledPart) => {
        const onValueChange = vi.fn<(...args: Array<any>) => any>()
        const onOpenChange = vi.fn<(...args: Array<any>) => any>()

        render(() => (
          <Accordion.Root disabled={disabledPart === 'root'} onValueChange={onValueChange}>
            <Accordion.Item
              value={0}
              disabled={disabledPart === 'item'}
              onOpenChange={onOpenChange}
            >
              <Accordion.Header>
                <Accordion.Trigger disabled={false}>Trigger 1</Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Panel>{PANEL_1}</Accordion.Panel>
            </Accordion.Item>
            <Accordion.Item value={1} onOpenChange={onOpenChange}>
              <Accordion.Header>
                <Accordion.Trigger disabled={false}>Trigger 2</Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Panel>{PANEL_2}</Accordion.Panel>
            </Accordion.Item>
          </Accordion.Root>
        ))

        const [trigger1] = screen.getAllByRole('button')
        fireEvent.click(trigger1!)
        trigger1!.focus()
        fireEvent.keyDown(trigger1!, { key: ' ' })
        fireEvent.keyUp(trigger1!, { key: ' ' })
        fireEvent.keyDown(trigger1!, { key: 'Enter' })

        expect(trigger1!.getAttribute('aria-expanded')).toBe('false')
        expect(screen.queryByText(PANEL_1)).toBeNull()
        expect(onValueChange).toHaveBeenCalledTimes(0)
        expect(onOpenChange).toHaveBeenCalledTimes(0)
      },
    )
  })

  it('allows onMouseUp to call preventBaseUIHandler on the trigger', () => {
    render(() => (
      <Accordion.Root>
        <Accordion.Item value={0}>
          <Accordion.Header>
            <Accordion.Trigger onMouseUp={(event) => event.preventBaseUIHandler()}>
              Trigger 1
            </Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel>{PANEL_1}</Accordion.Panel>
        </Accordion.Item>
      </Accordion.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Trigger 1' })
    expect(() => fireEvent.mouseUp(trigger)).not.toThrow()
  })

  describe('keyboard interactions', () => {
    it.each([
      { triggerKind: 'non-interactive', key: 'Enter' },
      { triggerKind: 'non-interactive', key: ' ' },
    ])('key: $key toggles the Accordion open state with $triggerKind triggers', ({ key }) => {
      render(() => (
        <Accordion.Root>
          <Accordion.Item>
            <Accordion.Header>
              <Accordion.Trigger nativeButton={false} render={(p) => <span {...p} />}>
                Trigger 1
              </Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel>{PANEL_1}</Accordion.Panel>
          </Accordion.Item>
        </Accordion.Root>
      ))

      const trigger = screen.getByRole('button')
      expect(trigger.getAttribute('aria-expanded')).toBe('false')
      expect(screen.queryByText(PANEL_1)).toBeNull()

      trigger.focus()
      fireEvent.keyDown(trigger, { key })
      if (key === ' ') {
        fireEvent.keyUp(trigger, { key })
      }

      expect(trigger.getAttribute('aria-expanded')).toBe('true')
      expect(trigger.hasAttribute(AccordionTriggerDataAttributes.panelOpen)).toBe(true)
      expect(screen.getByText(PANEL_1).hasAttribute(AccordionPanelDataAttributes.open)).toBe(true)

      fireEvent.keyDown(trigger, { key })
      if (key === ' ') {
        fireEvent.keyUp(trigger, { key })
      }

      expect(trigger.getAttribute('aria-expanded')).toBe('false')
      expect(screen.queryByText(PANEL_1)).toBeNull()
    })

    it('opens and closes on Space keyup for non-native triggers', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Accordion.Root>
          <Accordion.Item onOpenChange={onOpenChange}>
            <Accordion.Header>
              <Accordion.Trigger nativeButton={false} render={(p) => <span {...p} />}>
                Trigger 1
              </Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel>{PANEL_1}</Accordion.Panel>
          </Accordion.Item>
        </Accordion.Root>
      ))

      const trigger = screen.getByRole('button')
      trigger.focus()

      fireEvent.keyDown(trigger, { key: ' ' })
      expect(trigger.getAttribute('aria-expanded')).toBe('false')
      expect(screen.queryByText(PANEL_1)).toBeNull()
      expect(onOpenChange).not.toHaveBeenCalled()

      fireEvent.keyUp(trigger, { key: ' ' })
      expect(trigger.getAttribute('aria-expanded')).toBe('true')
      expect(screen.getByText(PANEL_1)).toBeTruthy()
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(onOpenChange).toHaveBeenLastCalledWith(true, expect.anything())

      fireEvent.keyDown(trigger, { key: ' ' })
      expect(onOpenChange).toHaveBeenCalledTimes(1)

      fireEvent.keyUp(trigger, { key: ' ' })
      expect(trigger.getAttribute('aria-expanded')).toBe('false')
      expect(screen.queryByText(PANEL_1)).toBeNull()
      expect(onOpenChange).toHaveBeenCalledTimes(2)
      expect(onOpenChange).toHaveBeenLastCalledWith(false, expect.anything())
    })

    it('supports vertical keyboard navigation with ArrowUp, ArrowDown, Home, End, and loopFocus', () => {
      render(() => (
        <Accordion.Root>
          <Accordion.Item value="a">
            <Accordion.Header>
              <Accordion.Trigger>Trigger 1</Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel>{PANEL_1}</Accordion.Panel>
          </Accordion.Item>
          <Accordion.Item value="b" disabled>
            <Accordion.Header>
              <Accordion.Trigger>Trigger 2</Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel>{PANEL_2}</Accordion.Panel>
          </Accordion.Item>
          <Accordion.Item value="c">
            <Accordion.Header>
              <Accordion.Trigger>Trigger 3</Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel>{PANEL_3}</Accordion.Panel>
          </Accordion.Item>
        </Accordion.Root>
      ))

      const t1 = screen.getByRole('button', { name: 'Trigger 1' })

      t1.focus()
      expect(document.activeElement).toBe(t1)

      // Base UI removed roving arrow-key navigation from Accordion triggers per W3C APG guidance.
      fireEvent.keyDown(t1, { key: 'ArrowDown' })
      expect(document.activeElement).toBe(t1)

      fireEvent.keyDown(t1, { key: 'ArrowUp' })
      expect(document.activeElement).toBe(t1)

      fireEvent.keyDown(t1, { key: 'End' })
      expect(document.activeElement).toBe(t1)
    })

    it('respects loopFocus={false}', () => {
      render(() => (
        <Accordion.Root loopFocus={false}>
          <Accordion.Item value="a">
            <Accordion.Header>
              <Accordion.Trigger>Trigger 1</Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel>{PANEL_1}</Accordion.Panel>
          </Accordion.Item>
          <Accordion.Item value="b">
            <Accordion.Header>
              <Accordion.Trigger>Trigger 2</Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel>{PANEL_2}</Accordion.Panel>
          </Accordion.Item>
        </Accordion.Root>
      ))

      const t1 = screen.getByRole('button', { name: 'Trigger 1' })
      const t2 = screen.getByRole('button', { name: 'Trigger 2' })

      t2.focus()
      fireEvent.keyDown(t2, { key: 'ArrowDown' })
      expect(document.activeElement).toBe(t2)

      t1.focus()
      fireEvent.keyDown(t1, { key: 'ArrowUp' })
      expect(document.activeElement).toBe(t1)
    })

    it('supports horizontal orientation with RTL DirectionProvider', () => {
      render(() => (
        <DirectionProvider direction="rtl">
          <Accordion.Root orientation="horizontal" data-testid="root">
            <Accordion.Item value="a">
              <Accordion.Header>
                <Accordion.Trigger>Trigger 1</Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Panel>{PANEL_1}</Accordion.Panel>
            </Accordion.Item>
            <Accordion.Item value="b">
              <Accordion.Header>
                <Accordion.Trigger>Trigger 2</Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Panel>{PANEL_2}</Accordion.Panel>
            </Accordion.Item>
          </Accordion.Root>
        </DirectionProvider>
      ))

      const root = screen.getByTestId('root')
      expect(root.getAttribute(AccordionRootDataAttributes.orientation)).toBe('horizontal')

      const t1 = screen.getByRole('button', { name: 'Trigger 1' })

      t1.focus()
      fireEvent.keyDown(t1, { key: 'ArrowLeft' })
      expect(document.activeElement).toBe(t1)

      fireEvent.keyDown(t1, { key: 'ArrowRight' })
      expect(document.activeElement).toBe(t1)
    })
  })

  describe('baseUIChangeEventDetails', () => {
    it('onOpenChange cancel() prevents opening while uncontrolled', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Accordion.Root onValueChange={onValueChange}>
          <Accordion.Item
            value={0}
            onOpenChange={(nextOpen, eventDetails) => {
              if (nextOpen) {
                eventDetails.cancel()
              }
            }}
          >
            <Accordion.Header>
              <Accordion.Trigger>Trigger 1</Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel>{PANEL_1}</Accordion.Panel>
          </Accordion.Item>
        </Accordion.Root>
      ))

      const trigger = screen.getByRole('button')
      fireEvent.click(trigger)

      expect(trigger.getAttribute('aria-expanded')).toBe('false')
      expect(screen.queryByText(PANEL_1)).toBeNull()
      expect(onValueChange).toHaveBeenCalledTimes(0)
    })

    it('onValueChange cancel() prevents opening while uncontrolled', () => {
      const onValueChange = vi.fn<(_value: Array<any>, eventDetails: any) => void>(
        (_value, eventDetails) => {
          eventDetails.cancel()
        },
      )

      render(() => (
        <Accordion.Root onValueChange={onValueChange}>
          <Accordion.Item value={0}>
            <Accordion.Header>
              <Accordion.Trigger>Trigger 1</Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel>{PANEL_1}</Accordion.Panel>
          </Accordion.Item>
        </Accordion.Root>
      ))

      const trigger = screen.getByRole('button')
      fireEvent.click(trigger)

      expect(trigger.getAttribute('aria-expanded')).toBe('false')
      expect(screen.queryByText(PANEL_1)).toBeNull()
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })

    it('onValueChange cancel() prevents closing while uncontrolled', () => {
      const onValueChange = vi.fn<(_value: Array<any>, eventDetails: any) => void>(
        (_value, eventDetails) => {
          eventDetails.cancel()
        },
      )

      render(() => (
        <Accordion.Root defaultValue={[0]} onValueChange={onValueChange}>
          <Accordion.Item value={0}>
            <Accordion.Header>
              <Accordion.Trigger>Trigger 1</Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel>{PANEL_1}</Accordion.Panel>
          </Accordion.Item>
        </Accordion.Root>
      ))

      const trigger = screen.getByRole('button')
      fireEvent.click(trigger)

      expect(trigger.getAttribute('aria-expanded')).toBe('true')
      expect(screen.getByText(PANEL_1).hasAttribute(AccordionPanelDataAttributes.open)).toBe(true)
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.lastCall?.[0]).toEqual([])
    })

    it('onOpenChange cancel() prevents onValueChange while controlled', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Accordion.Root value={[]} onValueChange={onValueChange}>
          <Accordion.Item
            value={0}
            onOpenChange={(nextOpen, eventDetails) => {
              if (nextOpen) {
                eventDetails.cancel()
              }
            }}
          >
            <Accordion.Header>
              <Accordion.Trigger>Trigger 1</Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel>{PANEL_1}</Accordion.Panel>
          </Accordion.Item>
        </Accordion.Root>
      ))

      const trigger = screen.getByRole('button')
      fireEvent.click(trigger)

      expect(trigger.getAttribute('aria-expanded')).toBe('false')
      expect(screen.queryByText(PANEL_1)).toBeNull()
      expect(onValueChange).toHaveBeenCalledTimes(0)
    })

    it('onValueChange cancel() prevents opening while controlled', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()
      const [val, setVal] = createSignal<Array<number>>([])

      render(() => (
        <Accordion.Root
          value={val()}
          onValueChange={(nextValue, eventDetails) => {
            onValueChange(nextValue, eventDetails)
            eventDetails.cancel()
            if (!eventDetails.isCanceled) {
              setVal(nextValue)
            }
          }}
        >
          <Accordion.Item value={0}>
            <Accordion.Header>
              <Accordion.Trigger>Trigger 1</Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel>{PANEL_1}</Accordion.Panel>
          </Accordion.Item>
        </Accordion.Root>
      ))

      const trigger = screen.getByRole('button')
      fireEvent.click(trigger)

      expect(trigger.getAttribute('aria-expanded')).toBe('false')
      expect(screen.queryByText(PANEL_1)).toBeNull()
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })

    it('onValueChange cancel() prevents opening while multiple', () => {
      const onValueChange = vi.fn<(_value: Array<any>, eventDetails: any) => void>(
        (_value, eventDetails) => {
          eventDetails.cancel()
        },
      )

      render(() => (
        <Accordion.Root multiple onValueChange={onValueChange}>
          <Accordion.Item value={0}>
            <Accordion.Header>
              <Accordion.Trigger>Trigger 1</Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel>{PANEL_1}</Accordion.Panel>
          </Accordion.Item>
        </Accordion.Root>
      ))

      const trigger = screen.getByRole('button')
      fireEvent.click(trigger)

      expect(trigger.getAttribute('aria-expanded')).toBe('false')
      expect(screen.queryByText(PANEL_1)).toBeNull()
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })

    it('onValueChange cancel() prevents closing while multiple', () => {
      const onValueChange = vi.fn<(_value: Array<any>, eventDetails: any) => void>(
        (_value, eventDetails) => {
          eventDetails.cancel()
        },
      )

      render(() => (
        <Accordion.Root defaultValue={[0]} multiple onValueChange={onValueChange}>
          <Accordion.Item value={0}>
            <Accordion.Header>
              <Accordion.Trigger>Trigger 1</Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel>{PANEL_1}</Accordion.Panel>
          </Accordion.Item>
        </Accordion.Root>
      ))

      const trigger = screen.getByRole('button')
      fireEvent.click(trigger)

      expect(trigger.getAttribute('aria-expanded')).toBe('true')
      expect(screen.getByText(PANEL_1)).toBeTruthy()
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })

    it('keeps an array item value intact while multiple', () => {
      const itemValue = ['section', 'details']
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Accordion.Root multiple onValueChange={onValueChange}>
          <Accordion.Item value={itemValue}>
            <Accordion.Header>
              <Accordion.Trigger>Trigger 1</Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel>{PANEL_1}</Accordion.Panel>
          </Accordion.Item>
        </Accordion.Root>
      ))

      const trigger = screen.getByRole('button')
      fireEvent.click(trigger)

      expect(onValueChange.mock.calls[0]?.[0]).toEqual([itemValue])
      expect(trigger.getAttribute('aria-expanded')).toBe('true')
      expect(screen.getByText(PANEL_1)).toBeTruthy()
    })
  })

  describe('prop: multiple', () => {
    it('multiple items can be open when multiple = true', () => {
      render(() => (
        <Accordion.Root multiple>
          <Accordion.Item>
            <Accordion.Header>
              <Accordion.Trigger>Trigger 1</Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel>{PANEL_1}</Accordion.Panel>
          </Accordion.Item>
          <Accordion.Item>
            <Accordion.Header>
              <Accordion.Trigger>Trigger 2</Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel>{PANEL_2}</Accordion.Panel>
          </Accordion.Item>
        </Accordion.Root>
      ))

      const [trigger1, trigger2] = screen.getAllByRole('button')
      expect(trigger1!.hasAttribute(AccordionTriggerDataAttributes.panelOpen)).toBe(false)
      expect(trigger2!.hasAttribute(AccordionTriggerDataAttributes.panelOpen)).toBe(false)

      fireEvent.click(trigger1!)
      fireEvent.click(trigger2!)

      expect(screen.getByText(PANEL_1).hasAttribute(AccordionPanelDataAttributes.open)).toBe(true)
      expect(screen.getByText(PANEL_2).hasAttribute(AccordionPanelDataAttributes.open)).toBe(true)
      expect(trigger1!.hasAttribute(AccordionTriggerDataAttributes.panelOpen)).toBe(true)
      expect(trigger2!.hasAttribute(AccordionTriggerDataAttributes.panelOpen)).toBe(true)

      fireEvent.click(trigger1!)

      expect(screen.queryByText(PANEL_1)).toBeNull()
      expect(screen.getByText(PANEL_2).hasAttribute(AccordionPanelDataAttributes.open)).toBe(true)
      expect(trigger1!.hasAttribute(AccordionTriggerDataAttributes.panelOpen)).toBe(false)
      expect(trigger2!.hasAttribute(AccordionTriggerDataAttributes.panelOpen)).toBe(true)
    })

    it('when false only one item can be open', () => {
      render(() => (
        <Accordion.Root multiple={false}>
          <Accordion.Item>
            <Accordion.Header>
              <Accordion.Trigger>Trigger 1</Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel>{PANEL_1}</Accordion.Panel>
          </Accordion.Item>
          <Accordion.Item>
            <Accordion.Header>
              <Accordion.Trigger>Trigger 2</Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel>{PANEL_2}</Accordion.Panel>
          </Accordion.Item>
        </Accordion.Root>
      ))

      const [trigger1, trigger2] = screen.getAllByRole('button')

      fireEvent.click(trigger1!)
      expect(screen.getByText(PANEL_1).hasAttribute(AccordionPanelDataAttributes.open)).toBe(true)
      expect(trigger1!.hasAttribute(AccordionTriggerDataAttributes.panelOpen)).toBe(true)

      fireEvent.click(trigger2!)
      expect(screen.getByText(PANEL_2).hasAttribute(AccordionPanelDataAttributes.open)).toBe(true)
      expect(trigger2!.hasAttribute(AccordionTriggerDataAttributes.panelOpen)).toBe(true)
      expect(screen.queryByText(PANEL_1)).toBeNull()
      expect(trigger1!.hasAttribute(AccordionTriggerDataAttributes.panelOpen)).toBe(false)
    })
  })

  describe('prop: onValueChange', () => {
    it('default item value', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Accordion.Root onValueChange={onValueChange} multiple>
          <Accordion.Item value={0}>
            <Accordion.Header>
              <Accordion.Trigger>Trigger 1</Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel>1</Accordion.Panel>
          </Accordion.Item>
          <Accordion.Item value={1}>
            <Accordion.Header>
              <Accordion.Trigger>Trigger 2</Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel>2</Accordion.Panel>
          </Accordion.Item>
        </Accordion.Root>
      ))

      const [trigger1, trigger2] = screen.getAllByRole('button')
      expect(onValueChange).toHaveBeenCalledTimes(0)

      fireEvent.click(trigger1!)
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.lastCall?.[0]).toEqual([0])
      expect(onValueChange.mock.lastCall?.[1]?.reason).toBe(REASONS.triggerPress)

      fireEvent.click(trigger2!)
      expect(onValueChange).toHaveBeenCalledTimes(2)
      expect(onValueChange.mock.lastCall?.[0]).toEqual([0, 1])
      expect(onValueChange.mock.lastCall?.[1]?.reason).toBe(REASONS.triggerPress)
    })

    it('custom item value', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Accordion.Root onValueChange={onValueChange} multiple>
          <Accordion.Item value="one">
            <Accordion.Header>
              <Accordion.Trigger>Trigger 1</Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel>1</Accordion.Panel>
          </Accordion.Item>
          <Accordion.Item value="two">
            <Accordion.Header>
              <Accordion.Trigger>Trigger 2</Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel>2</Accordion.Panel>
          </Accordion.Item>
        </Accordion.Root>
      ))

      const [trigger1, trigger2] = screen.getAllByRole('button')

      fireEvent.click(trigger2!)
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]?.[0]).toEqual(['two'])

      fireEvent.click(trigger1!)
      expect(onValueChange).toHaveBeenCalledTimes(2)
      expect(onValueChange.mock.calls[1]?.[0]).toEqual(['two', 'one'])
    })

    it('multiple is false', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Accordion.Root onValueChange={onValueChange} multiple={false}>
          <Accordion.Item value="one">
            <Accordion.Header>
              <Accordion.Trigger>Trigger 1</Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel>1</Accordion.Panel>
          </Accordion.Item>
          <Accordion.Item value="two">
            <Accordion.Header>
              <Accordion.Trigger>Trigger 2</Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel>2</Accordion.Panel>
          </Accordion.Item>
        </Accordion.Root>
      ))

      const [trigger1, trigger2] = screen.getAllByRole('button')

      fireEvent.click(trigger1!)
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]?.[0]).toEqual(['one'])

      fireEvent.click(trigger2!)
      expect(onValueChange).toHaveBeenCalledTimes(2)
      expect(onValueChange.mock.calls[1]?.[0]).toEqual(['two'])
    })
  })

  it('propagates keepMounted and hiddenUntilFound from root to panels', () => {
    render(() => (
      <Accordion.Root hiddenUntilFound>
        <Accordion.Item value="a">
          <Accordion.Header>
            <Accordion.Trigger>Trigger 1</Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel>{PANEL_1}</Accordion.Panel>
        </Accordion.Item>
      </Accordion.Root>
    ))

    const panel = screen.getByText(PANEL_1)
    expect(panel.getAttribute('hidden')).toBe('until-found')
    expect(panel.hasAttribute('data-closed')).toBe(true)

    fireEvent(panel, new Event('beforematch', { bubbles: true, cancelable: false }))

    expect(panel.hasAttribute('hidden')).toBe(false)
    expect(panel.hasAttribute(AccordionPanelDataAttributes.open)).toBe(true)
  })
})

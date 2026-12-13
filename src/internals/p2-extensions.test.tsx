import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Accordion } from '../accordion'
import { Checkbox } from '../checkbox'
import { CheckboxGroup } from '../checkbox-group'
import { Collapsible } from '../collapsible'
import { Stepper } from '../stepper'
import { Textarea } from '../textarea'

describe('p2 Smaller Extensions', () => {
  describe('accordion collapsible={false}', () => {
    it('prevents closing the last open item while allowing switching to another item', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => void>()

      render(() => (
        <Accordion.Root defaultValue={['a']} collapsible={false} onValueChange={onValueChange}>
          <Accordion.Item value="a">
            <Accordion.Header>
              <Accordion.Trigger data-testid="trig-a">Item A</Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel>Content A</Accordion.Panel>
          </Accordion.Item>
          <Accordion.Item value="b">
            <Accordion.Header>
              <Accordion.Trigger data-testid="trig-b">Item B</Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel>Content B</Accordion.Panel>
          </Accordion.Item>
        </Accordion.Root>
      ))

      const trigA = screen.getByTestId('trig-a')
      const trigB = screen.getByTestId('trig-b')

      expect(trigA.getAttribute('aria-expanded')).toBe('true')
      fireEvent.click(trigA)
      flush()
      expect(trigA.getAttribute('aria-expanded')).toBe('true')
      expect(onValueChange).not.toHaveBeenCalled()

      fireEvent.click(trigB)
      flush()
      expect(trigA.getAttribute('aria-expanded')).toBe('false')
      expect(trigB.getAttribute('aria-expanded')).toBe('true')
      expect(onValueChange).toHaveBeenCalledWith(['b'], expect.anything())
    })
  })

  describe('collapsible and Accordion aria-controls when keepMounted', () => {
    it('emits aria-controls on Collapsible.Trigger and Accordion.Trigger while closed if panel is kept mounted', () => {
      render(() => (
        <div>
          <Collapsible.Root>
            <Collapsible.Trigger data-testid="col-trigger">Toggle</Collapsible.Trigger>
            <Collapsible.Panel id="col-panel" keepMounted>
              Hidden content
            </Collapsible.Panel>
          </Collapsible.Root>
          <Accordion.Root keepMounted>
            <Accordion.Item value="one">
              <Accordion.Header>
                <Accordion.Trigger data-testid="acc-trigger">Section 1</Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Panel id="acc-panel">Accordion content</Accordion.Panel>
            </Accordion.Item>
          </Accordion.Root>
        </div>
      ))

      expect(screen.getByTestId('col-trigger').getAttribute('aria-controls')).toBe('col-panel')
      expect(screen.getByTestId('acc-trigger').getAttribute('aria-controls')).toBe('acc-panel')
    })
  })

  describe('stepper navigationMode', () => {
    it('disables arrow-key navigation in navigationMode="none" and auto-activates in navigationMode="auto"', () => {
      const [mode, setMode] = createSignal<'auto' | 'manual' | 'none'>('none')
      const onValueChange = vi.fn<(...args: Array<any>) => void>()

      render(() => (
        <Stepper.Root defaultValue={0} navigationMode={mode()} onValueChange={onValueChange}>
          <Stepper.List data-testid="step-list">
            <Stepper.Item value={0}>
              <Stepper.Trigger data-testid="step-0">Step 1</Stepper.Trigger>
            </Stepper.Item>
            <Stepper.Item value={1}>
              <Stepper.Trigger data-testid="step-1">Step 2</Stepper.Trigger>
            </Stepper.Item>
          </Stepper.List>
        </Stepper.Root>
      ))

      const step0 = screen.getByTestId('step-0')
      const step1 = screen.getByTestId('step-1')

      expect(step0.getAttribute('tabindex')).toBe('0')
      expect(step1.getAttribute('tabindex')).toBe('0')

      step0.focus()
      fireEvent.keyDown(step0, { key: 'ArrowRight' })
      flush()
      expect(document.activeElement).toBe(step0)
      expect(onValueChange).not.toHaveBeenCalled()

      setMode('auto')
      flush()
      step1.focus()
      flush()
      expect(onValueChange).toHaveBeenCalledWith(1, expect.anything())
    })
  })

  describe('textarea maxRows with autoResize', () => {
    it('computes max-height and fallback height accurately for content-box and border-box with padding and borders', () => {
      const cssSupportsSpy =
        typeof CSS !== 'undefined' && typeof CSS.supports === 'function'
          ? vi.spyOn(CSS, 'supports').mockReturnValue(false)
          : undefined
      try {
        const [maxRows, setMaxRows] = createSignal<number | undefined>(3)

        const contentBoxRender = render(() => (
          <Textarea
            data-testid="ta-content-box"
            autoResize
            maxRows={maxRows()}
            style={{
              'box-sizing': 'content-box',
              'line-height': '20px',
              'padding-top': '4px',
              'padding-bottom': '4px',
              'border-top': '2px solid black',
              'border-bottom': '2px solid black',
            }}
          />
        ))

        const taContent = screen.getByTestId('ta-content-box') as HTMLTextAreaElement
        // content-box: maxHeight = lineHeight * maxRows = 60px (no padding or border added)
        expect(taContent.style.maxHeight).toBe('60px')

        // Simulate scrollHeight = 108px (100px content + 8px padding) -> desired content height = 100px > 60px
        Object.defineProperty(taContent, 'scrollHeight', { value: 108, configurable: true })
        fireEvent.input(taContent)
        flush()
        expect(taContent.style.height).toBe('60px')
        expect(taContent.style.overflowY).toBe('auto')

        // Simulate scrollHeight = 48px (40px content + 8px padding) -> desired content height = 40px <= 60px
        Object.defineProperty(taContent, 'scrollHeight', { value: 48, configurable: true })
        fireEvent.input(taContent)
        flush()
        expect(taContent.style.height).toBe('40px')
        expect(taContent.style.overflowY).toBe('')

        // Reactive update to maxRows={5} -> 100px; clearing maxRows restores previous maxHeight
        setMaxRows(5)
        flush()
        expect(taContent.style.maxHeight).toBe('100px')
        setMaxRows(undefined)
        flush()
        expect(taContent.style.maxHeight).toBe('')
        contentBoxRender.unmount()

        const borderBoxRender = render(() => (
          <Textarea
            data-testid="ta-border-box"
            autoResize
            maxRows={3}
            style={{
              'box-sizing': 'border-box',
              'line-height': '20px',
              'padding-top': '4px',
              'padding-bottom': '4px',
              'border-top': '2px solid black',
              'border-bottom': '2px solid black',
            }}
          />
        ))

        const taBorder = screen.getByTestId('ta-border-box') as HTMLTextAreaElement
        // border-box: maxHeight = 60 + 4 + 4 + 2 + 2 = 72px
        expect(taBorder.style.maxHeight).toBe('72px')

        // Simulate scrollHeight = 108px and borders (offsetHeight - clientHeight = 4px) -> desired = 112px > 72px
        Object.defineProperty(taBorder, 'scrollHeight', { value: 108, configurable: true })
        Object.defineProperty(taBorder, 'offsetHeight', { value: 112, configurable: true })
        Object.defineProperty(taBorder, 'clientHeight', { value: 108, configurable: true })
        fireEvent.input(taBorder)
        flush()
        expect(taBorder.style.height).toBe('72px')
        expect(taBorder.style.overflowY).toBe('auto')
        borderBoxRender.unmount()
      } finally {
        cssSupportsSpy?.mockRestore()
      }
    })
  })

  describe('checkboxGroup disabled forwarding on custom <fieldset>', () => {
    it('forwards native disabled property when rendered as a <fieldset> via render prop', () => {
      const [isDisabled, setIsDisabled] = createSignal(true)

      render(() => (
        <div>
          <CheckboxGroup
            disabled={isDisabled()}
            render={(props) => <fieldset {...(props as any)} data-testid="cg-fieldset" />}
          >
            <Checkbox.Root value="a" />
          </CheckboxGroup>
          <CheckboxGroup disabled={isDisabled()} data-testid="cg-div">
            <Checkbox.Root value="b" />
          </CheckboxGroup>
        </div>
      ))

      const fieldset = screen.getByTestId('cg-fieldset') as HTMLFieldSetElement
      const div = screen.getByTestId('cg-div')
      expect(fieldset.disabled).toBe(true)
      expect(div.hasAttribute('disabled')).toBe(false)

      setIsDisabled(false)
      flush()
      expect(fieldset.disabled).toBe(false)
    })
  })
})

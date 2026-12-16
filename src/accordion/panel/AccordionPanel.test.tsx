import { fireEvent, render, screen } from '@solidjs/testing-library'
import { describe, expect, it } from 'vitest'

import { Accordion, AccordionPanelCssVars, AccordionPanelDataAttributes } from '../index'

const PANEL_CONTENT = 'This is panel content'

describe('<Accordion.Panel />', () => {
  it('renders role="region", aria-labelledby, CSS vars, data attributes, and forwards ref', () => {
    let capturedRef: HTMLDivElement | undefined

    render(() => (
      <Accordion.Root defaultValue={['a']} orientation="horizontal">
        <Accordion.Item value="a">
          <Accordion.Header>
            <Accordion.Trigger id="trigger-a">Trigger A</Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel
            data-testid="panel"
            ref={(el) => {
              capturedRef = el
            }}
          >
            {PANEL_CONTENT}
          </Accordion.Panel>
        </Accordion.Item>
      </Accordion.Root>
    ))

    const panel = screen.getByTestId('panel')
    expect(panel.tagName).toBe('DIV')
    expect(capturedRef).toBe(panel)
    expect(panel.getAttribute('role')).toBe('region')
    expect(panel.getAttribute('aria-labelledby')).toBe('trigger-a')
    expect(panel.hasAttribute(AccordionPanelDataAttributes.open)).toBe(true)
    expect(panel.hasAttribute('data-closed')).toBe(false)
    expect(panel.getAttribute(AccordionPanelDataAttributes.orientation)).toBe('horizontal')
    expect(panel.getAttribute(AccordionPanelDataAttributes.index)).toBe('0')
    expect(panel.style.getPropertyValue(AccordionPanelCssVars.accordionPanelHeight)).toMatch(
      /^(auto|\d+px)$/,
    )
    expect(panel.style.getPropertyValue(AccordionPanelCssVars.accordionPanelWidth)).toMatch(
      /^(auto|\d+px)$/,
    )
  })

  it('unmounts closed panels by default and mounts them when opened', () => {
    render(() => (
      <Accordion.Root>
        <Accordion.Item value="a">
          <Accordion.Header>
            <Accordion.Trigger>Toggle</Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel>{PANEL_CONTENT}</Accordion.Panel>
        </Accordion.Item>
      </Accordion.Root>
    ))

    expect(screen.queryByText(PANEL_CONTENT)).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Toggle' }))
    const panel = screen.getByText(PANEL_CONTENT)
    expect(panel.hasAttribute('hidden')).toBe(false)
    expect(panel.hasAttribute(AccordionPanelDataAttributes.open)).toBe(true)
  })

  it('passes root keepMounted to closed panels', () => {
    render(() => (
      <Accordion.Root keepMounted>
        <Accordion.Item value={0}>
          <Accordion.Header>
            <Accordion.Trigger>Trigger</Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel>{PANEL_CONTENT}</Accordion.Panel>
        </Accordion.Item>
      </Accordion.Root>
    ))

    const panel = screen.getByText(PANEL_CONTENT)
    expect(panel.hasAttribute('hidden')).toBe(true)
    expect(panel.hasAttribute('data-closed')).toBe(true)
  })

  it('passes root hiddenUntilFound to closed panels and allows panel overrides', () => {
    render(() => (
      <Accordion.Root hiddenUntilFound keepMounted>
        <Accordion.Item value={0}>
          <Accordion.Header>
            <Accordion.Trigger>Trigger 1</Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel>{PANEL_CONTENT}</Accordion.Panel>
        </Accordion.Item>
        <Accordion.Item value={1}>
          <Accordion.Header>
            <Accordion.Trigger>Trigger 2</Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel hiddenUntilFound={false} keepMounted={false}>
            Overridden panel
          </Accordion.Panel>
        </Accordion.Item>
      </Accordion.Root>
    ))

    expect(screen.getByText(PANEL_CONTENT).getAttribute('hidden')).toBe('until-found')
    expect(screen.queryByText('Overridden panel')).toBeNull()
  })

  it('keeps panel mounted with hidden="until-found" when hiddenUntilFound is true even if keepMounted is false', () => {
    render(() => (
      <Accordion.Root>
        <Accordion.Item>
          <Accordion.Panel hiddenUntilFound keepMounted={false}>
            {PANEL_CONTENT}
          </Accordion.Panel>
        </Accordion.Item>
      </Accordion.Root>
    ))

    expect(screen.getByText(PANEL_CONTENT).getAttribute('hidden')).toBe('until-found')
    expect(screen.getByText(PANEL_CONTENT).hasAttribute('data-starting-style')).toBe(true)
  })

  it('persists data-starting-style when closing a hiddenUntilFound panel so collapsed height stays 0', () => {
    render(() => (
      <Accordion.Root hiddenUntilFound defaultValue={['a']}>
        <Accordion.Item value="a">
          <Accordion.Header>
            <Accordion.Trigger>Toggle</Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel>{PANEL_CONTENT}</Accordion.Panel>
        </Accordion.Item>
      </Accordion.Root>
    ))

    const panel = screen.getByText(PANEL_CONTENT)
    expect(panel.hasAttribute('hidden')).toBe(false)
    expect(panel.hasAttribute('data-starting-style')).toBe(false)

    fireEvent.click(screen.getByRole('button', { name: 'Toggle' }))
    expect(panel.getAttribute('hidden')).toBe('until-found')
    expect(panel.hasAttribute('data-starting-style')).toBe(true)
  })

  it('supports function render prop with reactive state and functional class/style', () => {
    render(() => (
      <Accordion.Root>
        <Accordion.Item value="b">
          <Accordion.Header>
            <Accordion.Trigger>Second</Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel
            keepMounted
            class={(state) => (state.open ? 'panel-open' : 'panel-closed')}
            style={(state) => ({ padding: state.open ? '8px' : '0px' })}
            render={(props, state) => (
              <article {...props} data-testid="fn-panel" data-state-open={String(state.open)} />
            )}
          >
            Second body
          </Accordion.Panel>
        </Accordion.Item>
      </Accordion.Root>
    ))

    const fnPanel = screen.getByTestId('fn-panel')
    expect(fnPanel.tagName).toBe('ARTICLE')
    expect(fnPanel.className).toBe('panel-closed')
    expect(fnPanel.style.padding).toBe('0px')
    expect(fnPanel.getAttribute('data-state-open')).toBe('false')

    fireEvent.click(screen.getByRole('button', { name: 'Second' }))
    expect(fnPanel.className).toBe('panel-open')
    expect(fnPanel.style.padding).toBe('8px')
    expect(fnPanel.getAttribute('data-state-open')).toBe('true')
  })

  it('throws when rendered outside Accordion.Root', () => {
    expect(() => render(() => <Accordion.Panel />)).toThrow(
      /brace-ui: AccordionRootContext is missing/,
    )
  })
})

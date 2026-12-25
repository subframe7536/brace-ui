import { fireEvent, render, screen } from '@solidjs/testing-library'
import { Show, createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Tabs, TabsPanelDataAttributes } from '../index'

describe('<Tabs.Panel />', () => {
  it('throws when rendered outside <Tabs.Root>', () => {
    expect(() => render(() => <Tabs.Panel value="one" keepMounted />)).toThrow(/TabsRoot/)
  })

  it('renders active panel with role="tabpanel", aria-labelledby, tabindex=0, and data-index', () => {
    render(() => (
      <Tabs.Root defaultValue="one">
        <Tabs.List>
          <Tabs.Tab value="one">One</Tabs.Tab>
          <Tabs.Tab value="two">Two</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="one" data-testid="panel-1">
          Content 1
        </Tabs.Panel>
        <Tabs.Panel value="two" data-testid="panel-2">
          Content 2
        </Tabs.Panel>
      </Tabs.Root>
    ))

    flush()
    const [tab1, tab2] = screen.getAllByRole('tab')
    const panel1 = screen.getByTestId('panel-1')

    expect(panel1.getAttribute('role')).toBe('tabpanel')
    expect(panel1.getAttribute('aria-labelledby')).toBe(tab1?.id)
    expect(panel1.hidden).toBe(false)
    expect(panel1.tabIndex).toBe(0)
    expect(panel1.getAttribute(TabsPanelDataAttributes.index)).toBe('0')
    expect(panel1.hasAttribute(TabsPanelDataAttributes.hidden)).toBe(false)
    expect(panel1.getAttribute(TabsPanelDataAttributes.orientation)).toBe('horizontal')
    expect(screen.queryByTestId('panel-2')).toBeNull()

    fireEvent.click(tab2!)
    flush()
    expect(screen.queryByTestId('panel-1')).toBeNull()
    const panel2 = screen.getByTestId('panel-2')
    expect(panel2.getAttribute('aria-labelledby')).toBe(tab2?.id)
    expect(panel2.hidden).toBe(false)
    expect(panel2.tabIndex).toBe(0)
  })

  it('keeps inactive panels in DOM with hidden, data-hidden, tabindex=-1, and inert when keepMounted is true', () => {
    render(() => (
      <Tabs.Root defaultValue="one">
        <Tabs.List>
          <Tabs.Tab value="one">One</Tabs.Tab>
          <Tabs.Tab value="two">Two</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="one" keepMounted data-testid="panel-1">
          Content 1
        </Tabs.Panel>
        <Tabs.Panel value="two" keepMounted data-testid="panel-2">
          Content 2
        </Tabs.Panel>
      </Tabs.Root>
    ))

    flush()
    const panel1 = screen.getByTestId('panel-1')
    const panel2 = screen.getByTestId('panel-2')

    expect(panel1.hidden).toBe(false)
    expect(panel1.tabIndex).toBe(0)
    expect(panel1.hasAttribute(TabsPanelDataAttributes.hidden)).toBe(false)
    expect(panel1.hasAttribute('inert')).toBe(false)

    expect(panel2.hidden).toBe(true)
    expect(panel2.tabIndex).toBe(-1)
    expect(panel2.hasAttribute(TabsPanelDataAttributes.hidden)).toBe(true)
    expect(panel2.hasAttribute('inert')).toBe(true)
    expect(panel2.getAttribute(TabsPanelDataAttributes.index)).toBe('1')
  })

  it('keeps the surviving registration when a shadowed panel unmounts', () => {
    const [showShadowed, setShowShadowed] = createSignal(true)

    render(() => (
      <Tabs.Root value="a">
        <Tabs.List>
          <Tabs.Tab value="a">A</Tabs.Tab>
          <Tabs.Tab value="b">B</Tabs.Tab>
        </Tabs.List>
        <Show when={showShadowed()}>
          <Tabs.Panel value="b" keepMounted data-testid="shadowed" />
        </Show>
        <Tabs.Panel value="b" keepMounted data-testid="owner" />
      </Tabs.Root>
    ))

    flush()
    const [, tabB] = screen.getAllByRole('tab')
    const owner = screen.getByTestId('owner')
    expect(tabB?.getAttribute('aria-controls')).toBe(owner.id)

    setShowShadowed(false)
    flush()
    expect(screen.queryByTestId('shadowed')).toBeNull()
    expect(tabB?.getAttribute('aria-controls')).toBe(owner.id)
  })

  it('uses custom id prop and links matching tab aria-controls to it', () => {
    render(() => (
      <Tabs.Root defaultValue="one">
        <Tabs.List>
          <Tabs.Tab value="one">One</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="one" id="custom-panel-id" data-testid="panel-1">
          Content 1
        </Tabs.Panel>
      </Tabs.Root>
    ))

    flush()
    const tab1 = screen.getByRole('tab')
    const panel1 = screen.getByTestId('panel-1')
    expect(panel1.id).toBe('custom-panel-id')
    expect(tab1.getAttribute('aria-controls')).toBe('custom-panel-id')
  })

  it('respects custom tabindex prop override', () => {
    render(() => (
      <Tabs.Root defaultValue="one">
        <Tabs.List>
          <Tabs.Tab value="one">One</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="one" tabindex={-1} data-testid="panel-1">
          Content 1
        </Tabs.Panel>
      </Tabs.Root>
    ))

    flush()
    const panel1 = screen.getByTestId('panel-1')
    expect(panel1.tabIndex).toBe(-1)
  })

  it('supports function render prop and reactive class/style functions', () => {
    const [orientation, setOrientation] = createSignal<'horizontal' | 'vertical'>('horizontal')
    let capturedRef: HTMLElement | undefined

    render(() => (
      <Tabs.Root defaultValue="one" orientation={orientation()}>
        <Tabs.List>
          <Tabs.Tab value="one">One</Tabs.Tab>
          <Tabs.Tab value="two">Two</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel
          value="one"
          keepMounted
          ref={(el) => {
            capturedRef = el
          }}
          class={(state) => `panel-${state.orientation}-${state.hidden ? 'hidden' : 'shown'}`}
          style={(state) => ({ 'z-index': state.hidden ? '0' : '1' })}
          render={(props, state) => (
            <section
              {...props}
              data-testid="custom-panel"
              data-state-hidden={String(state.hidden)}
            />
          )}
        >
          Content 1
        </Tabs.Panel>
        <Tabs.Panel value="two">Content 2</Tabs.Panel>
      </Tabs.Root>
    ))

    flush()
    const customPanel = screen.getByTestId('custom-panel')
    expect(customPanel.tagName).toBe('SECTION')
    expect(capturedRef).toBe(customPanel)
    expect(customPanel.className).toBe('panel-horizontal-shown')
    expect(customPanel.style.zIndex).toBe('1')
    expect(customPanel.getAttribute('data-state-hidden')).toBe('false')

    setOrientation('vertical')
    flush()
    expect(customPanel.className).toBe('panel-vertical-shown')
    expect(customPanel.getAttribute(TabsPanelDataAttributes.orientation)).toBe('vertical')

    fireEvent.click(screen.getByRole('tab', { name: 'Two' }))
    flush()
    expect(customPanel.className).toBe('panel-vertical-hidden')
    expect(customPanel.style.zIndex).toBe('0')
    expect(customPanel.getAttribute('data-state-hidden')).toBe('true')
  })

  it('unmounts inactive panel when value becomes null unless keepMounted is true', () => {
    const [value, setValue] = createSignal<string | null>('one')

    render(() => (
      <Tabs.Root value={value()}>
        <Tabs.List>
          <Tabs.Tab value="one">One</Tabs.Tab>
          <Tabs.Tab value="two">Two</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="one" data-testid="panel-1">
          Content 1
        </Tabs.Panel>
        <Tabs.Panel value="two" keepMounted data-testid="panel-2">
          Content 2
        </Tabs.Panel>
      </Tabs.Root>
    ))

    flush()
    expect(screen.getByTestId('panel-1')).toBeTruthy()
    expect(screen.getByTestId('panel-2').hidden).toBe(true)

    setValue(null)
    flush()
    expect(screen.queryByTestId('panel-1')).toBeNull()
    expect(screen.getByTestId('panel-2').hidden).toBe(true)
  })

  it('sets updated data-activation-direction synchronously when mounting entering panel', () => {
    render(() => (
      <Tabs.Root defaultValue="one">
        <Tabs.List>
          <Tabs.Tab value="one">One</Tabs.Tab>
          <Tabs.Tab value="two">Two</Tabs.Tab>
          <Tabs.Tab value="three">Three</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="one" data-testid="panel-one">
          Panel 1
        </Tabs.Panel>
        <Tabs.Panel value="two" data-testid="panel-two">
          Panel 2
        </Tabs.Panel>
        <Tabs.Panel value="three" data-testid="panel-three">
          Panel 3
        </Tabs.Panel>
      </Tabs.Root>
    ))

    flush()
    const [tab1, tab2, tab3] = screen.getAllByRole('tab')
    for (const [el, left] of [
      [tab1!, 0],
      [tab2!, 100],
      [tab3!, 200],
    ] as const) {
      vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
        x: left,
        y: 0,
        left,
        top: 0,
        right: left + 100,
        bottom: 40,
        width: 100,
        height: 40,
        toJSON: () => ({}),
      })
    }

    fireEvent.click(tab2!)
    const panelTwo = screen.getByTestId('panel-two')
    expect(panelTwo.getAttribute(TabsPanelDataAttributes.activationDirection)).toBe('right')
    expect(panelTwo.hasAttribute(TabsPanelDataAttributes.startingStyle)).toBe(true)

    fireEvent.click(tab3!)
    const panelThree = screen.getByTestId('panel-three')
    expect(panelThree.getAttribute(TabsPanelDataAttributes.activationDirection)).toBe('right')
    expect(panelThree.hasAttribute(TabsPanelDataAttributes.startingStyle)).toBe(true)

    // Reversing direction should immediately mount with "left", not stale "right".
    fireEvent.click(tab2!)
    const panelTwoReverse = screen.getByTestId('panel-two')
    expect(panelTwoReverse.getAttribute(TabsPanelDataAttributes.activationDirection)).toBe('left')
    expect(panelTwoReverse.hasAttribute(TabsPanelDataAttributes.startingStyle)).toBe(true)
  })
})

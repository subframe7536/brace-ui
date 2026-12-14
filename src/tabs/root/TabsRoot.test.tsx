import { fireEvent, render, screen } from '@solidjs/testing-library'
import { For, Show, createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { DirectionProvider } from '../../direction-provider'
import { REASONS } from '../../internals/reasons'
import {
  Tabs,
  TabsIndicatorDataAttributes,
  TabsListDataAttributes,
  TabsPanelDataAttributes,
  TabsRootDataAttributes,
  TabsTabDataAttributes,
} from '../index'
import type { TabsRootChangeEventDetails, TabsTabValue } from '../index'

function mockTabRect(el: HTMLElement, rect: Partial<DOMRect>): void {
  vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
    x: rect.left ?? 0,
    y: rect.top ?? 0,
    left: rect.left ?? 0,
    top: rect.top ?? 0,
    right: (rect.left ?? 0) + (rect.width ?? 100),
    bottom: (rect.top ?? 0) + (rect.height ?? 40),
    width: rect.width ?? 100,
    height: rect.height ?? 40,
    toJSON() {
      return this
    },
  } as DOMRect)
}

describe('<Tabs.Root />', () => {
  it('renders a div element with default data attributes and forwards ref', () => {
    let capturedRef: HTMLDivElement | undefined

    render(() => (
      <Tabs.Root
        data-testid="root"
        ref={(el) => {
          capturedRef = el
        }}
      >
        <Tabs.List>
          <Tabs.Tab value={0}>One</Tabs.Tab>
          <Tabs.Tab value={1}>Two</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value={0}>Panel 1</Tabs.Panel>
        <Tabs.Panel value={1}>Panel 2</Tabs.Panel>
      </Tabs.Root>
    ))

    const root = screen.getByTestId('root')
    expect(root.tagName).toBe('DIV')
    expect(capturedRef).toBe(root)
    expect(root.getAttribute(TabsRootDataAttributes.orientation)).toBe('horizontal')
    expect(root.getAttribute(TabsRootDataAttributes.activationDirection)).toBe('none')
  })

  it('forwards arbitrary HTML attributes to the root element', () => {
    render(() => (
      <Tabs.Root data-testid="root" id="tabs-root-id" aria-label="Settings tabs">
        <Tabs.List>
          <Tabs.Tab value={0}>One</Tabs.Tab>
        </Tabs.List>
      </Tabs.Root>
    ))

    const root = screen.getByTestId('root')
    expect(root.id).toBe('tabs-root-id')
    expect(root.getAttribute('aria-label')).toBe('Settings tabs')
  })

  it('supports static class and style props', () => {
    render(() => (
      <Tabs.Root data-testid="root" class="my-tabs" style={{ 'margin-top': '8px' }}>
        <Tabs.List>
          <Tabs.Tab value={0}>One</Tabs.Tab>
        </Tabs.List>
      </Tabs.Root>
    ))

    const root = screen.getByTestId('root')
    expect(root.className).toBe('my-tabs')
    expect(root.style.marginTop).toBe('8px')
  })

  it('supports reactive render function and class/style functions', () => {
    const [orientation, setOrientation] = createSignal<'horizontal' | 'vertical'>('horizontal')

    render(() => (
      <Tabs.Root
        orientation={orientation()}
        class={(state) => `tabs-${state.orientation}`}
        style={(state) => ({
          'flex-direction': state.orientation === 'vertical' ? 'row' : 'column',
        })}
        render={(props, state) => (
          <section {...props} data-testid="custom-root" data-state-orient={state.orientation} />
        )}
      >
        <Tabs.List>
          <Tabs.Tab value={0}>One</Tabs.Tab>
        </Tabs.List>
      </Tabs.Root>
    ))

    const root = screen.getByTestId('custom-root')
    expect(root.tagName).toBe('SECTION')
    expect(root.className).toBe('tabs-horizontal')
    expect(root.style.flexDirection).toBe('column')
    expect(root.getAttribute('data-state-orient')).toBe('horizontal')

    setOrientation('vertical')
    flush()
    expect(root.className).toBe('tabs-vertical')
    expect(root.style.flexDirection).toBe('row')
    expect(root.getAttribute('data-state-orient')).toBe('vertical')
  })

  describe('prop: children', () => {
    it('renders tabs and panels as direct children', () => {
      render(() => (
        <Tabs.Root defaultValue="a">
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="a">Panel A</Tabs.Panel>
          <Tabs.Panel value="b">Panel B</Tabs.Panel>
        </Tabs.Root>
      ))

      expect(screen.getAllByRole('tab')).toHaveLength(2)
      expect(screen.getByText('Panel A')).toBeTruthy()
      expect(screen.queryByText('Panel B')).toBeNull()
    })

    it('renders tabs and panels wrapped inside intermediate layout elements', () => {
      render(() => (
        <Tabs.Root defaultValue="a">
          <header>
            <Tabs.List>
              <Tabs.Tab value="a">A</Tabs.Tab>
              <Tabs.Tab value="b">B</Tabs.Tab>
            </Tabs.List>
          </header>
          <main>
            <Tabs.Panel value="a">Panel A</Tabs.Panel>
            <Tabs.Panel value="b">Panel B</Tabs.Panel>
          </main>
        </Tabs.Root>
      ))

      const [, tabB] = screen.getAllByRole('tab')
      expect(screen.getByText('Panel A')).toBeTruthy()

      fireEvent.click(tabB!)
      flush()
      expect(screen.getByText('Panel B')).toBeTruthy()
    })

    it('supports placing panels before Tabs.List in the DOM tree', () => {
      render(() => (
        <Tabs.Root defaultValue="a">
          <Tabs.Panel value="a">Panel A</Tabs.Panel>
          <Tabs.Panel value="b">Panel B</Tabs.Panel>
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      flush()
      const [tabA, tabB] = screen.getAllByRole('tab')
      const panelA = screen.getByText('Panel A')
      expect(tabA?.getAttribute('aria-controls')).toBe(panelA.id)
      expect(panelA.getAttribute('aria-labelledby')).toBe(tabA?.id)

      fireEvent.click(tabB!)
      flush()
      expect(screen.getByText('Panel B')).toBeTruthy()
    })

    it('renders cleanly without any Tabs.Panel children', () => {
      render(() => (
        <Tabs.Root defaultValue="a">
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      const [tabA, tabB] = screen.getAllByRole('tab')
      expect(tabA?.getAttribute('aria-selected')).toBe('true')
      expect(tabA?.hasAttribute('aria-controls')).toBe(false)

      fireEvent.click(tabB!)
      flush()
      expect(tabB?.getAttribute('aria-selected')).toBe('true')
    })

    it('renders cleanly without any Tabs.Tab children', () => {
      render(() => (
        <Tabs.Root defaultValue="a" data-testid="root">
          <Tabs.List />
        </Tabs.Root>
      ))

      expect(screen.getByTestId('root')).toBeTruthy()
      expect(screen.queryAllByRole('tab')).toHaveLength(0)
    })

    it('handles dynamically added and removed tabs via For', () => {
      const [items, setItems] = createSignal(['a', 'b'])

      render(() => (
        <Tabs.Root defaultValue="a">
          <Tabs.List>
            <For each={items()}>
              {(item) => <Tabs.Tab value={item}>{item.toUpperCase()}</Tabs.Tab>}
            </For>
          </Tabs.List>
          <For each={items()}>{(item) => <Tabs.Panel value={item}>Panel {item}</Tabs.Panel>}</For>
        </Tabs.Root>
      ))

      expect(screen.getAllByRole('tab')).toHaveLength(2)

      setItems(['a', 'b', 'c'])
      flush()
      expect(screen.getAllByRole('tab')).toHaveLength(3)

      fireEvent.click(screen.getByRole('tab', { name: 'C' }))
      flush()
      expect(screen.getByText('Panel c')).toBeTruthy()
    })

    it('handles conditionally rendered panels and updates aria-controls', () => {
      const [showPanel, setShowPanel] = createSignal(false)

      render(() => (
        <Tabs.Root defaultValue="a">
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
          </Tabs.List>
          <Show when={showPanel()}>
            <Tabs.Panel value="a" id="dyn-panel">
              Dynamic Panel
            </Tabs.Panel>
          </Show>
        </Tabs.Root>
      ))

      flush()
      const tab = screen.getByRole('tab')
      expect(tab.hasAttribute('aria-controls')).toBe(false)

      setShowPanel(true)
      flush()
      expect(tab.getAttribute('aria-controls')).toBe('dyn-panel')

      setShowPanel(false)
      flush()
      expect(tab.hasAttribute('aria-controls')).toBe(false)
    })

    it('supports tabs wrapped inside custom components inside Tabs.List', () => {
      const CustomTab = (props: { value: string; label: string }) => (
        <Tabs.Tab value={props.value}>{props.label}</Tabs.Tab>
      )

      render(() => (
        <Tabs.Root defaultValue="first">
          <Tabs.List>
            <CustomTab value="first" label="First" />
            <CustomTab value="second" label="Second" />
          </Tabs.List>
          <Tabs.Panel value="first">First content</Tabs.Panel>
          <Tabs.Panel value="second">Second content</Tabs.Panel>
        </Tabs.Root>
      ))

      expect(screen.getByText('First content')).toBeTruthy()
      fireEvent.click(screen.getByRole('tab', { name: 'Second' }))
      flush()
      expect(screen.getByText('Second content')).toBeTruthy()
    })
  })

  describe('prop: value', () => {
    it('selects the tab matching controlled numeric value', () => {
      render(() => (
        <Tabs.Root value={1}>
          <Tabs.List>
            <Tabs.Tab value={0}>Zero</Tabs.Tab>
            <Tabs.Tab value={1}>One</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value={0}>Panel 0</Tabs.Panel>
          <Tabs.Panel value={1}>Panel 1</Tabs.Panel>
        </Tabs.Root>
      ))

      const [tab0, tab1] = screen.getAllByRole('tab')
      expect(tab0?.getAttribute('aria-selected')).toBe('false')
      expect(tab1?.getAttribute('aria-selected')).toBe('true')
      expect(screen.getByText('Panel 1')).toBeTruthy()
    })

    it('selects the tab matching controlled string value', () => {
      render(() => (
        <Tabs.Root value="beta">
          <Tabs.List>
            <Tabs.Tab value="alpha">Alpha</Tabs.Tab>
            <Tabs.Tab value="beta">Beta</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="alpha">Panel Alpha</Tabs.Panel>
          <Tabs.Panel value="beta">Panel Beta</Tabs.Panel>
        </Tabs.Root>
      ))

      expect(screen.getByRole('tab', { name: 'Beta' }).getAttribute('aria-selected')).toBe('true')
      expect(screen.getByText('Panel Beta')).toBeTruthy()
    })

    it('supports falsy controlled value 0', () => {
      render(() => (
        <Tabs.Root value={0}>
          <Tabs.List>
            <Tabs.Tab value={0}>Zero</Tabs.Tab>
            <Tabs.Tab value={1}>One</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value={0}>Panel Zero</Tabs.Panel>
          <Tabs.Panel value={1}>Panel One</Tabs.Panel>
        </Tabs.Root>
      ))

      expect(screen.getByRole('tab', { name: 'Zero' }).getAttribute('aria-selected')).toBe('true')
      expect(screen.getByText('Panel Zero')).toBeTruthy()
    })

    it('supports empty string controlled value', () => {
      render(() => (
        <Tabs.Root value="">
          <Tabs.List>
            <Tabs.Tab value="">Empty</Tabs.Tab>
            <Tabs.Tab value="other">Other</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="">Panel Empty</Tabs.Panel>
          <Tabs.Panel value="other">Panel Other</Tabs.Panel>
        </Tabs.Root>
      ))

      expect(screen.getByRole('tab', { name: 'Empty' }).getAttribute('aria-selected')).toBe('true')
      expect(screen.getByText('Panel Empty')).toBeTruthy()
    })

    it('selects no tab and renders no panel when controlled value is null', () => {
      render(() => (
        <Tabs.Root value={null}>
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="a">Panel A</Tabs.Panel>
          <Tabs.Panel value="b">Panel B</Tabs.Panel>
        </Tabs.Root>
      ))

      const [tabA, tabB] = screen.getAllByRole('tab')
      expect(tabA?.getAttribute('aria-selected')).toBe('false')
      expect(tabB?.getAttribute('aria-selected')).toBe('false')
      expect(screen.queryByRole('tabpanel')).toBeNull()
    })

    it('updates active tab and panel when controlled value signal changes', () => {
      const [value, setValue] = createSignal<TabsTabValue>('a')

      render(() => (
        <Tabs.Root value={value()}>
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="a">Panel A</Tabs.Panel>
          <Tabs.Panel value="b">Panel B</Tabs.Panel>
        </Tabs.Root>
      ))

      expect(screen.getByText('Panel A')).toBeTruthy()

      setValue('b')
      flush()
      expect(screen.queryByText('Panel A')).toBeNull()
      expect(screen.getByText('Panel B')).toBeTruthy()
    })

    it('does not change active tab on click when controlled value is not updated', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Tabs.Root value="a" onValueChange={onValueChange}>
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="a">Panel A</Tabs.Panel>
          <Tabs.Panel value="b">Panel B</Tabs.Panel>
        </Tabs.Root>
      ))

      fireEvent.click(screen.getByRole('tab', { name: 'B' }))
      flush()

      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]?.[0]).toBe('b')
      expect(screen.getByRole('tab', { name: 'A' }).getAttribute('aria-selected')).toBe('true')
      expect(screen.getByText('Panel A')).toBeTruthy()
    })

    it('transitions between null and a tab value in controlled mode', () => {
      const [value, setValue] = createSignal<TabsTabValue>(null)

      render(() => (
        <Tabs.Root value={value()}>
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="a">Panel A</Tabs.Panel>
        </Tabs.Root>
      ))

      expect(screen.queryByText('Panel A')).toBeNull()

      setValue('a')
      flush()
      expect(screen.getByText('Panel A')).toBeTruthy()

      setValue(null)
      flush()
      expect(screen.queryByText('Panel A')).toBeNull()
    })

    it('supports object references as controlled tab values', () => {
      const objA = { id: 'a' }
      const objB = { id: 'b' }
      const [value, setValue] = createSignal<TabsTabValue>(objA)

      render(() => (
        <Tabs.Root value={value()} onValueChange={(next) => setValue(next)}>
          <Tabs.List>
            <Tabs.Tab value={objA}>Obj A</Tabs.Tab>
            <Tabs.Tab value={objB}>Obj B</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value={objA}>Panel Obj A</Tabs.Panel>
          <Tabs.Panel value={objB}>Panel Obj B</Tabs.Panel>
        </Tabs.Root>
      ))

      expect(screen.getByText('Panel Obj A')).toBeTruthy()

      fireEvent.click(screen.getByRole('tab', { name: 'Obj B' }))
      flush()
      expect(value()).toBe(objB)
      expect(screen.getByText('Panel Obj B')).toBeTruthy()
    })

    it('does not trigger automatic fallback when controlled value points to a disabled tab', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Tabs.Root value="a" onValueChange={onValueChange}>
          <Tabs.List>
            <Tabs.Tab value="a" disabled>
              A
            </Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      flush()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(screen.getByRole('tab', { name: 'A' }).getAttribute('aria-selected')).toBe('true')
    })

    it('does not trigger automatic fallback when controlled value points to a missing tab', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Tabs.Root value="missing" onValueChange={onValueChange}>
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      flush()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(screen.getByRole('tab', { name: 'A' }).getAttribute('aria-selected')).toBe('false')
    })

    it('does not trigger automatic fallback when active tab becomes disabled in controlled mode', () => {
      const [disabled, setDisabled] = createSignal(false)
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Tabs.Root value="a" onValueChange={onValueChange}>
          <Tabs.List>
            <Tabs.Tab value="a" disabled={disabled()}>
              A
            </Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      setDisabled(true)
      flush()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(screen.getByRole('tab', { name: 'A' }).getAttribute('aria-selected')).toBe('true')
    })

    it('does not trigger automatic fallback when active tab is removed in controlled mode', () => {
      const [showA, setShowA] = createSignal(true)
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Tabs.Root value="a" onValueChange={onValueChange}>
          <Tabs.List>
            <Show when={showA()}>
              <Tabs.Tab value="a">A</Tabs.Tab>
            </Show>
            <Tabs.Tab value="b">B</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      setShowA(false)
      flush()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(screen.getByRole('tab', { name: 'B' }).getAttribute('aria-selected')).toBe('false')
    })

    it('keeps keepMounted panels in DOM while toggling hidden on controlled value change', () => {
      const [value, setValue] = createSignal('a')

      render(() => (
        <Tabs.Root value={value()}>
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="a" keepMounted data-testid="p-a">
            Panel A
          </Tabs.Panel>
          <Tabs.Panel value="b" keepMounted data-testid="p-b">
            Panel B
          </Tabs.Panel>
        </Tabs.Root>
      ))

      expect(screen.getByTestId('p-a').hidden).toBe(false)
      expect(screen.getByTestId('p-b').hidden).toBe(true)

      setValue('b')
      flush()
      expect(screen.getByTestId('p-a').hidden).toBe(true)
      expect(screen.getByTestId('p-b').hidden).toBe(false)
    })

    it('updates roving tabindex when controlled value changes externally', () => {
      const [value, setValue] = createSignal('a')

      render(() => (
        <Tabs.Root value={value()}>
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
            <Tabs.Tab value="c">C</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      flush()
      const [tabA, , tabC] = screen.getAllByRole('tab')
      expect(tabA?.tabIndex).toBe(0)
      expect(tabC?.tabIndex).toBe(-1)

      setValue('c')
      flush()
      expect(tabA?.tabIndex).toBe(-1)
      expect(tabC?.tabIndex).toBe(0)
    })

    it('handles controlled value switching to a tab that mounts later for activationDirection', () => {
      const [value, setValue] = createSignal('a')
      const [showB, setShowB] = createSignal(false)

      render(() => (
        <Tabs.Root value={value()} data-testid="root">
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Show when={showB()}>
              <Tabs.Tab value="b">B</Tabs.Tab>
            </Show>
          </Tabs.List>
        </Tabs.Root>
      ))

      const root = screen.getByTestId('root')
      const tabA = screen.getByRole('tab', { name: 'A' })
      mockTabRect(tabA, { left: 0, top: 0, width: 100, height: 40 })

      setValue('b')
      flush()
      // Fallback string comparison: 'b' > 'a' -> 'right'
      expect(root.getAttribute(TabsRootDataAttributes.activationDirection)).toBe('right')

      setShowB(true)
      flush()
      expect(screen.getByRole('tab', { name: 'B' }).getAttribute('aria-selected')).toBe('true')
    })
  })

  describe('prop: defaultValue', () => {
    it('defaults to 0 when defaultValue is omitted', () => {
      render(() => (
        <Tabs.Root>
          <Tabs.List>
            <Tabs.Tab value={0}>Zero</Tabs.Tab>
            <Tabs.Tab value={1}>One</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value={0}>Panel 0</Tabs.Panel>
          <Tabs.Panel value={1}>Panel 1</Tabs.Panel>
        </Tabs.Root>
      ))

      expect(screen.getByRole('tab', { name: 'Zero' }).getAttribute('aria-selected')).toBe('true')
      expect(screen.getByText('Panel 0')).toBeTruthy()
    })

    it('selects initial tab matching string defaultValue', () => {
      render(() => (
        <Tabs.Root defaultValue="second">
          <Tabs.List>
            <Tabs.Tab value="first">First</Tabs.Tab>
            <Tabs.Tab value="second">Second</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="first">Panel 1</Tabs.Panel>
          <Tabs.Panel value="second">Panel 2</Tabs.Panel>
        </Tabs.Root>
      ))

      expect(screen.getByRole('tab', { name: 'Second' }).getAttribute('aria-selected')).toBe('true')
      expect(screen.getByText('Panel 2')).toBeTruthy()
    })

    it('selects initial tab matching numeric defaultValue', () => {
      render(() => (
        <Tabs.Root defaultValue={2}>
          <Tabs.List>
            <Tabs.Tab value={1}>One</Tabs.Tab>
            <Tabs.Tab value={2}>Two</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      expect(screen.getByRole('tab', { name: 'Two' }).getAttribute('aria-selected')).toBe('true')
    })

    it('supports empty string defaultValue', () => {
      render(() => (
        <Tabs.Root defaultValue="">
          <Tabs.List>
            <Tabs.Tab value="">Blank</Tabs.Tab>
            <Tabs.Tab value="a">A</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      expect(screen.getByRole('tab', { name: 'Blank' }).getAttribute('aria-selected')).toBe('true')
    })

    it('supports defaultValue={null} and allows subsequent user selection', () => {
      render(() => (
        <Tabs.Root defaultValue={null}>
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="a">Panel A</Tabs.Panel>
          <Tabs.Panel value="b">Panel B</Tabs.Panel>
        </Tabs.Root>
      ))

      const [tabA, tabB] = screen.getAllByRole('tab')
      expect(tabA?.getAttribute('aria-selected')).toBe('false')
      expect(tabB?.getAttribute('aria-selected')).toBe('false')
      expect(screen.queryByRole('tabpanel')).toBeNull()

      fireEvent.click(tabB!)
      flush()
      expect(tabB?.getAttribute('aria-selected')).toBe('true')
      expect(screen.getByText('Panel B')).toBeTruthy()
    })

    it('honors an explicit defaultValue pointing to a disabled tab on mount', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Tabs.Root defaultValue="first" onValueChange={onValueChange}>
          <Tabs.List>
            <Tabs.Tab value="first" disabled>
              First
            </Tabs.Tab>
            <Tabs.Tab value="second">Second</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      flush()
      expect(onValueChange).not.toHaveBeenCalled()
      const [first, second] = screen.getAllByRole('tab')
      expect(first?.getAttribute('aria-selected')).toBe('true')
      expect(second?.getAttribute('aria-selected')).toBe('false')
    })

    it('falls back after an initially disabled explicit defaultValue is enabled then disabled again', () => {
      const [firstDisabled, setFirstDisabled] = createSignal(true)
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Tabs.Root defaultValue="first" onValueChange={onValueChange}>
          <Tabs.List>
            <Tabs.Tab value="first" disabled={firstDisabled()}>
              First
            </Tabs.Tab>
            <Tabs.Tab value="second">Second</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      flush()
      expect(screen.getByRole('tab', { name: 'First' }).getAttribute('aria-selected')).toBe('true')

      setFirstDisabled(false)
      flush()
      expect(onValueChange).not.toHaveBeenCalled()

      setFirstDisabled(true)
      flush()
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]?.[0]).toBe('second')
      expect(onValueChange.mock.calls[0]?.[1].reason).toBe(REASONS.disabled)
      expect(screen.getByRole('tab', { name: 'Second' }).getAttribute('aria-selected')).toBe('true')
    })

    it('falls back to first enabled tab with reason "missing" when explicit defaultValue matches no tab', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Tabs.Root defaultValue="nonexistent" onValueChange={onValueChange}>
          <Tabs.List>
            <Tabs.Tab value="a" disabled>
              A
            </Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      flush()
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]?.[0]).toBe('b')
      expect(onValueChange.mock.calls[0]?.[1].reason).toBe('missing')
      expect(screen.getByRole('tab', { name: 'B' }).getAttribute('aria-selected')).toBe('true')
    })

    it('falls back to null with reason "missing" when explicit defaultValue matches no tab and all tabs are disabled', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Tabs.Root defaultValue="nonexistent" onValueChange={onValueChange}>
          <Tabs.List>
            <Tabs.Tab value="a" disabled>
              A
            </Tabs.Tab>
            <Tabs.Tab value="b" disabled>
              B
            </Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      flush()
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]?.[0]).toBeNull()
      expect(onValueChange.mock.calls[0]?.[1].reason).toBe('missing')
    })

    it('falls back to first enabled tab with reason "initial" when implicit defaultValue=0 is missing', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Tabs.Root onValueChange={onValueChange}>
          <Tabs.List>
            <Tabs.Tab value="alpha">Alpha</Tabs.Tab>
            <Tabs.Tab value="beta">Beta</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      flush()
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]?.[0]).toBe('alpha')
      expect(onValueChange.mock.calls[0]?.[1].reason).toBe('initial')
      expect(screen.getByRole('tab', { name: 'Alpha' }).getAttribute('aria-selected')).toBe('true')
    })

    it('falls back to next enabled tab with reason "initial" when implicit defaultValue=0 is disabled', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Tabs.Root onValueChange={onValueChange}>
          <Tabs.List>
            <Tabs.Tab value={0} disabled>
              Zero
            </Tabs.Tab>
            <Tabs.Tab value={1}>One</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      flush()
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]?.[0]).toBe(1)
      expect(onValueChange.mock.calls[0]?.[1].reason).toBe('initial')
      expect(screen.getByRole('tab', { name: 'One' }).getAttribute('aria-selected')).toBe('true')
    })

    it('falls back to null with reason "initial" when implicit defaultValue=0 and all tabs are disabled', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Tabs.Root onValueChange={onValueChange}>
          <Tabs.List>
            <Tabs.Tab value={0} disabled>
              Zero
            </Tabs.Tab>
            <Tabs.Tab value={1} disabled>
              One
            </Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      flush()
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]?.[0]).toBeNull()
      expect(onValueChange.mock.calls[0]?.[1].reason).toBe('initial')
    })

    it('ignores subsequent changes to defaultValue prop after initial mount', () => {
      const [defaultVal, setDefaultVal] = createSignal('a')

      render(() => (
        <Tabs.Root defaultValue={defaultVal()}>
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      expect(screen.getByRole('tab', { name: 'A' }).getAttribute('aria-selected')).toBe('true')

      setDefaultVal('b')
      flush()
      expect(screen.getByRole('tab', { name: 'A' }).getAttribute('aria-selected')).toBe('true')
    })
  })

  describe('prop: orientation', () => {
    it('defaults orientation to horizontal', () => {
      render(() => (
        <Tabs.Root data-testid="root" defaultValue="a">
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="a">Panel A</Tabs.Panel>
        </Tabs.Root>
      ))

      expect(screen.getByTestId('root').getAttribute(TabsRootDataAttributes.orientation)).toBe(
        'horizontal',
      )
    })

    it('propagates data-orientation="horizontal" to Root, List, Tab, Panel, and Indicator', () => {
      render(() => (
        <Tabs.Root data-testid="root" defaultValue="a" orientation="horizontal">
          <Tabs.List data-testid="list">
            <Tabs.Tab value="a" data-testid="tab">
              A
            </Tabs.Tab>
            <Tabs.Indicator data-testid="indicator" />
          </Tabs.List>
          <Tabs.Panel value="a" data-testid="panel">
            Panel A
          </Tabs.Panel>
        </Tabs.Root>
      ))

      expect(screen.getByTestId('root').getAttribute(TabsRootDataAttributes.orientation)).toBe(
        'horizontal',
      )
      expect(screen.getByTestId('list').getAttribute(TabsListDataAttributes.orientation)).toBe(
        'horizontal',
      )
      expect(screen.getByTestId('tab').getAttribute(TabsTabDataAttributes.orientation)).toBe(
        'horizontal',
      )
      expect(screen.getByTestId('panel').getAttribute(TabsPanelDataAttributes.orientation)).toBe(
        'horizontal',
      )
      expect(
        screen.getByTestId('indicator').getAttribute(TabsIndicatorDataAttributes.orientation),
      ).toBe('horizontal')
    })

    it('propagates data-orientation="vertical" to Root, List, Tab, Panel, and Indicator', () => {
      render(() => (
        <Tabs.Root data-testid="root" defaultValue="a" orientation="vertical">
          <Tabs.List data-testid="list">
            <Tabs.Tab value="a" data-testid="tab">
              A
            </Tabs.Tab>
            <Tabs.Indicator data-testid="indicator" />
          </Tabs.List>
          <Tabs.Panel value="a" data-testid="panel">
            Panel A
          </Tabs.Panel>
        </Tabs.Root>
      ))

      expect(screen.getByTestId('root').getAttribute(TabsRootDataAttributes.orientation)).toBe(
        'vertical',
      )
      expect(screen.getByTestId('list').getAttribute(TabsListDataAttributes.orientation)).toBe(
        'vertical',
      )
      expect(screen.getByTestId('tab').getAttribute(TabsTabDataAttributes.orientation)).toBe(
        'vertical',
      )
      expect(screen.getByTestId('panel').getAttribute(TabsPanelDataAttributes.orientation)).toBe(
        'vertical',
      )
      expect(
        screen.getByTestId('indicator').getAttribute(TabsIndicatorDataAttributes.orientation),
      ).toBe('vertical')
    })

    it('sets aria-orientation="vertical" on Tabs.List only when orientation is vertical', () => {
      const [orientation, setOrientation] = createSignal<'horizontal' | 'vertical'>('horizontal')

      render(() => (
        <Tabs.Root defaultValue="a" orientation={orientation()}>
          <Tabs.List data-testid="list">
            <Tabs.Tab value="a">A</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      const list = screen.getByTestId('list')
      expect(list.hasAttribute('aria-orientation')).toBe(false)

      setOrientation('vertical')
      flush()
      expect(list.getAttribute('aria-orientation')).toBe('vertical')

      setOrientation('horizontal')
      flush()
      expect(list.hasAttribute('aria-orientation')).toBe(false)
    })

    it('updates data-orientation across all parts when orientation changes dynamically', () => {
      const [orientation, setOrientation] = createSignal<'horizontal' | 'vertical'>('horizontal')

      render(() => (
        <Tabs.Root data-testid="root" defaultValue="a" orientation={orientation()}>
          <Tabs.List data-testid="list">
            <Tabs.Tab value="a" data-testid="tab">
              A
            </Tabs.Tab>
            <Tabs.Indicator data-testid="indicator" />
          </Tabs.List>
          <Tabs.Panel value="a" data-testid="panel">
            Panel A
          </Tabs.Panel>
        </Tabs.Root>
      ))

      setOrientation('vertical')
      flush()

      expect(screen.getByTestId('root').getAttribute(TabsRootDataAttributes.orientation)).toBe(
        'vertical',
      )
      expect(screen.getByTestId('list').getAttribute(TabsListDataAttributes.orientation)).toBe(
        'vertical',
      )
      expect(screen.getByTestId('tab').getAttribute(TabsTabDataAttributes.orientation)).toBe(
        'vertical',
      )
      expect(screen.getByTestId('panel').getAttribute(TabsPanelDataAttributes.orientation)).toBe(
        'vertical',
      )
      expect(
        screen.getByTestId('indicator').getAttribute(TabsIndicatorDataAttributes.orientation),
      ).toBe('vertical')
    })

    it('computes left/right activationDirection in horizontal orientation', () => {
      render(() => (
        <Tabs.Root data-testid="root" defaultValue="a" orientation="horizontal">
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      const root = screen.getByTestId('root')
      const [tabA, tabB] = screen.getAllByRole('tab')
      mockTabRect(tabA!, { left: 0, top: 0, width: 100, height: 40 })
      mockTabRect(tabB!, { left: 100, top: 0, width: 100, height: 40 })

      fireEvent.click(tabB!)
      flush()
      expect(root.getAttribute(TabsRootDataAttributes.activationDirection)).toBe('right')

      fireEvent.click(tabA!)
      flush()
      expect(root.getAttribute(TabsRootDataAttributes.activationDirection)).toBe('left')
    })

    it('computes up/down activationDirection in vertical orientation', () => {
      render(() => (
        <Tabs.Root data-testid="root" defaultValue="a" orientation="vertical">
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      const root = screen.getByTestId('root')
      const [tabA, tabB] = screen.getAllByRole('tab')
      mockTabRect(tabA!, { left: 0, top: 0, width: 100, height: 40 })
      mockTabRect(tabB!, { left: 0, top: 40, width: 100, height: 40 })

      fireEvent.click(tabB!)
      flush()
      expect(root.getAttribute(TabsRootDataAttributes.activationDirection)).toBe('down')

      fireEvent.click(tabA!)
      flush()
      expect(root.getAttribute(TabsRootDataAttributes.activationDirection)).toBe('up')
    })

    it('uses ArrowRight/ArrowLeft in horizontal mode and ignores ArrowDown/ArrowUp', () => {
      render(() => (
        <Tabs.Root defaultValue="a" orientation="horizontal">
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      const [tabA, tabB] = screen.getAllByRole('tab')
      tabA!.focus()

      fireEvent.keyDown(tabA!, { key: 'ArrowDown' })
      flush()
      expect(document.activeElement).toBe(tabA)

      fireEvent.keyDown(tabA!, { key: 'ArrowRight' })
      flush()
      expect(document.activeElement).toBe(tabB)

      fireEvent.keyDown(tabB!, { key: 'ArrowUp' })
      flush()
      expect(document.activeElement).toBe(tabB)

      fireEvent.keyDown(tabB!, { key: 'ArrowLeft' })
      flush()
      expect(document.activeElement).toBe(tabA)
    })

    it('uses ArrowDown/ArrowUp in vertical mode and ignores ArrowRight/ArrowLeft', () => {
      render(() => (
        <Tabs.Root defaultValue="a" orientation="vertical">
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      const [tabA, tabB] = screen.getAllByRole('tab')
      tabA!.focus()

      fireEvent.keyDown(tabA!, { key: 'ArrowRight' })
      flush()
      expect(document.activeElement).toBe(tabA)

      fireEvent.keyDown(tabA!, { key: 'ArrowDown' })
      flush()
      expect(document.activeElement).toBe(tabB)

      fireEvent.keyDown(tabB!, { key: 'ArrowLeft' })
      flush()
      expect(document.activeElement).toBe(tabB)

      fireEvent.keyDown(tabB!, { key: 'ArrowUp' })
      flush()
      expect(document.activeElement).toBe(tabA)
    })

    it('switches activation direction axis when orientation toggles dynamically', () => {
      const [orientation, setOrientation] = createSignal<'horizontal' | 'vertical'>('horizontal')
      const directions: Array<string> = []

      render(() => (
        <Tabs.Root
          data-testid="root"
          defaultValue="a"
          orientation={orientation()}
          onValueChange={(_v, details) => {
            directions.push(details.activationDirection)
          }}
        >
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      const [tabA, tabB] = screen.getAllByRole('tab')
      mockTabRect(tabA!, { left: 0, top: 0, width: 100, height: 40 })
      mockTabRect(tabB!, { left: 100, top: 40, width: 100, height: 40 })

      fireEvent.click(tabB!)
      flush()
      expect(directions.at(-1)).toBe('right')

      setOrientation('vertical')
      flush()

      fireEvent.click(tabA!)
      flush()
      expect(directions.at(-1)).toBe('up')
    })
  })

  describe('prop: onValueChange', () => {
    it('calls onValueChange with new value and eventDetails on tab click', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Tabs.Root defaultValue="a" onValueChange={onValueChange}>
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      const [, tabB] = screen.getAllByRole('tab')
      fireEvent.click(tabB!)
      flush()

      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]?.[0]).toBe('b')
      const details = onValueChange.mock.calls[0]?.[1] as TabsRootChangeEventDetails
      expect(details.reason).toBe(REASONS.none)
      expect(details.trigger).toBe(tabB)
      expect(details.event).toBeInstanceOf(Event)
    })

    it('does not call onValueChange when clicking the already active tab', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Tabs.Root defaultValue="a" onValueChange={onValueChange}>
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      fireEvent.click(screen.getByRole('tab', { name: 'A' }))
      flush()
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('does not call onValueChange when clicking a disabled tab', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Tabs.Root defaultValue="a" onValueChange={onValueChange}>
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b" disabled>
              B
            </Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      fireEvent.click(screen.getByRole('tab', { name: 'B' }))
      flush()
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('cancels uncontrolled state update when eventDetails.cancel() is called', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>(
        (_next: TabsTabValue, details: TabsRootChangeEventDetails) => {
          details.cancel()
        },
      )

      render(() => (
        <Tabs.Root defaultValue="one" onValueChange={onValueChange}>
          <Tabs.List>
            <Tabs.Tab value="one">One</Tabs.Tab>
            <Tabs.Tab value="two">Two</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      const [tab1, tab2] = screen.getAllByRole('tab')
      fireEvent.click(tab2!)
      flush()

      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]?.[1].isCanceled).toBe(true)
      expect(tab1?.getAttribute('aria-selected')).toBe('true')
      expect(tab2?.getAttribute('aria-selected')).toBe('false')
    })

    it('supports cancelable controlled onValueChange', () => {
      const [value, setValue] = createSignal<TabsTabValue>('one')
      let shouldCancel = true
      const onValueChange = vi.fn<(...args: Array<any>) => any>(
        (next: TabsTabValue, details: TabsRootChangeEventDetails) => {
          if (shouldCancel) {
            details.cancel()
            return
          }
          setValue(next)
        },
      )

      render(() => (
        <Tabs.Root value={value()} onValueChange={onValueChange}>
          <Tabs.List>
            <Tabs.Tab value="one">One</Tabs.Tab>
            <Tabs.Tab value="two">Two</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      const [tab1, tab2] = screen.getAllByRole('tab')
      fireEvent.click(tab2!)
      flush()

      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]?.[1].isCanceled).toBe(true)
      expect(tab1?.getAttribute('aria-selected')).toBe('true')

      shouldCancel = false
      fireEvent.click(tab2!)
      flush()
      expect(value()).toBe('two')
      expect(tab2?.getAttribute('aria-selected')).toBe('true')
    })

    it('calls onValueChange when activating a focused tab with Enter on non-native tab', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Tabs.Root defaultValue="a" onValueChange={onValueChange}>
          <Tabs.List>
            <Tabs.Tab value="a" render={(p) => <div {...p} />} nativeButton={false}>
              A
            </Tabs.Tab>
            <Tabs.Tab value="b" render={(p) => <div {...p} />} nativeButton={false}>
              B
            </Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      const [, tabB] = screen.getAllByRole('tab')
      tabB!.focus()
      fireEvent.keyDown(tabB!, { key: 'Enter' })
      flush()

      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]?.[0]).toBe('b')
      expect(onValueChange.mock.calls[0]?.[1].reason).toBe(REASONS.none)
    })

    it('calls onValueChange when activating a focused tab with Space on non-native tab', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Tabs.Root defaultValue="a" onValueChange={onValueChange}>
          <Tabs.List>
            <Tabs.Tab value="a" render={(p) => <div {...p} />} nativeButton={false}>
              A
            </Tabs.Tab>
            <Tabs.Tab value="b" render={(p) => <div {...p} />} nativeButton={false}>
              B
            </Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      const [, tabB] = screen.getAllByRole('tab')
      tabB!.focus()
      fireEvent.keyDown(tabB!, { key: ' ' })
      fireEvent.keyUp(tabB!, { key: ' ' })
      flush()

      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]?.[0]).toBe('b')
    })

    it('calls onValueChange on arrow key navigation when activateOnFocus is true', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Tabs.Root defaultValue="a" onValueChange={onValueChange}>
          <Tabs.List activateOnFocus>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      const [tabA] = screen.getAllByRole('tab')
      tabA!.focus()
      fireEvent.keyDown(tabA!, { key: 'ArrowRight' })
      flush()

      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]?.[0]).toBe('b')
      expect(onValueChange.mock.calls[0]?.[1].reason).toBe(REASONS.none)
    })

    it('does not call onValueChange on arrow key navigation when activateOnFocus is false', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Tabs.Root defaultValue="a" onValueChange={onValueChange}>
          <Tabs.List activateOnFocus={false}>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      const [tabA] = screen.getAllByRole('tab')
      tabA!.focus()
      fireEvent.keyDown(tabA!, { key: 'ArrowRight' })
      flush()

      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('passes activationDirection="right" in eventDetails when moving to a tab on the right', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Tabs.Root defaultValue="a" onValueChange={onValueChange}>
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      const [tabA, tabB] = screen.getAllByRole('tab')
      mockTabRect(tabA!, { left: 0, top: 0 })
      mockTabRect(tabB!, { left: 100, top: 0 })

      fireEvent.click(tabB!)
      flush()

      expect(onValueChange.mock.calls[0]?.[1].activationDirection).toBe('right')
    })

    it('passes activationDirection="left" in eventDetails when moving to a tab on the left', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Tabs.Root defaultValue="b" onValueChange={onValueChange}>
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      const [tabA, tabB] = screen.getAllByRole('tab')
      mockTabRect(tabA!, { left: 0, top: 0 })
      mockTabRect(tabB!, { left: 100, top: 0 })

      fireEvent.click(tabA!)
      flush()

      expect(onValueChange.mock.calls[0]?.[1].activationDirection).toBe('left')
    })

    it('passes activationDirection="down" in eventDetails in vertical orientation', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Tabs.Root defaultValue="a" orientation="vertical" onValueChange={onValueChange}>
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      const [tabA, tabB] = screen.getAllByRole('tab')
      mockTabRect(tabA!, { left: 0, top: 0 })
      mockTabRect(tabB!, { left: 0, top: 50 })

      fireEvent.click(tabB!)
      flush()

      expect(onValueChange.mock.calls[0]?.[1].activationDirection).toBe('down')
    })

    it('passes activationDirection="up" in eventDetails in vertical orientation', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Tabs.Root defaultValue="b" orientation="vertical" onValueChange={onValueChange}>
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      const [tabA, tabB] = screen.getAllByRole('tab')
      mockTabRect(tabA!, { left: 0, top: 0 })
      mockTabRect(tabB!, { left: 0, top: 50 })

      fireEvent.click(tabA!)
      flush()

      expect(onValueChange.mock.calls[0]?.[1].activationDirection).toBe('up')
    })

    it('passes activationDirection="none" when transitioning from null to a tab', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Tabs.Root defaultValue={null} onValueChange={onValueChange}>
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      fireEvent.click(screen.getByRole('tab', { name: 'A' }))
      flush()

      expect(onValueChange.mock.calls[0]?.[1].activationDirection).toBe('none')
    })

    it('passes activationDirection="none" when old and new tabs share the same position', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Tabs.Root defaultValue="a" onValueChange={onValueChange}>
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      const [tabA, tabB] = screen.getAllByRole('tab')
      mockTabRect(tabA!, { left: 50, top: 0 })
      mockTabRect(tabB!, { left: 50, top: 0 })

      fireEvent.click(tabB!)
      flush()

      expect(onValueChange.mock.calls[0]?.[1].activationDirection).toBe('none')
    })

    it('calls onValueChange with reason="initial" on mount when defaultValue is omitted and tab 0 exists', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Tabs.Root onValueChange={onValueChange}>
          <Tabs.List>
            <Tabs.Tab value={0}>Zero</Tabs.Tab>
            <Tabs.Tab value={1}>One</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      flush()
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]?.[0]).toBe(0)
      expect(onValueChange.mock.calls[0]?.[1].reason).toBe('initial')
      expect(onValueChange.mock.calls[0]?.[1].activationDirection).toBe('none')
    })

    it('does not call onValueChange on mount when explicit defaultValue matches an enabled tab', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Tabs.Root defaultValue="a" onValueChange={onValueChange}>
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      flush()
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('calls onValueChange with reason="disabled" when active tab becomes disabled in uncontrolled mode', () => {
      const [disabled, setDisabled] = createSignal(false)
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Tabs.Root defaultValue="a" onValueChange={onValueChange}>
          <Tabs.List>
            <Tabs.Tab value="a" disabled={disabled()}>
              A
            </Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      setDisabled(true)
      flush()

      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]?.[0]).toBe('b')
      expect(onValueChange.mock.calls[0]?.[1].reason).toBe(REASONS.disabled)
      expect(onValueChange.mock.calls[0]?.[1].activationDirection).toBe('none')
      expect(screen.getByRole('tab', { name: 'B' }).getAttribute('aria-selected')).toBe('true')
    })

    it('falls back to null with reason="disabled" when active tab becomes disabled and no enabled tab remains', () => {
      const [disabled, setDisabled] = createSignal(false)
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Tabs.Root defaultValue="a" onValueChange={onValueChange}>
          <Tabs.List>
            <Tabs.Tab value="a" disabled={disabled()}>
              A
            </Tabs.Tab>
            <Tabs.Tab value="b" disabled>
              B
            </Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      setDisabled(true)
      flush()

      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]?.[0]).toBeNull()
      expect(onValueChange.mock.calls[0]?.[1].reason).toBe(REASONS.disabled)
    })

    it('calls onValueChange with reason="missing" when active tab is removed in uncontrolled mode', () => {
      const [showA, setShowA] = createSignal(true)
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Tabs.Root defaultValue="a" onValueChange={onValueChange}>
          <Tabs.List>
            <Show when={showA()}>
              <Tabs.Tab value="a">A</Tabs.Tab>
            </Show>
            <Tabs.Tab value="b">B</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      setShowA(false)
      flush()

      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]?.[0]).toBe('b')
      expect(onValueChange.mock.calls[0]?.[1].reason).toBe('missing')
      expect(screen.getByRole('tab', { name: 'B' }).getAttribute('aria-selected')).toBe('true')
    })

    it('falls back to null with reason="missing" when all tabs are removed in uncontrolled mode', () => {
      const [showAll, setShowAll] = createSignal(true)
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Tabs.Root defaultValue="a" onValueChange={onValueChange}>
          <Tabs.List>
            <Show when={showAll()}>
              <Tabs.Tab value="a">A</Tabs.Tab>
            </Show>
          </Tabs.List>
        </Tabs.Root>
      ))

      setShowAll(false)
      flush()

      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]?.[0]).toBeNull()
      expect(onValueChange.mock.calls[0]?.[1].reason).toBe('missing')
    })

    it('ignores eventDetails.cancel() for automatic "initial", "disabled", and "missing" fallbacks', () => {
      const [firstDisabled, setFirstDisabled] = createSignal(true)
      const [showSecond, setShowSecond] = createSignal(true)
      const [thirdDisabled, setThirdDisabled] = createSignal(false)
      const events: Array<{ value: TabsTabValue; reason: string }> = []

      render(() => (
        <Tabs.Root
          onValueChange={(next, details) => {
            details.cancel()
            events.push({ value: next, reason: details.reason })
          }}
        >
          <Tabs.List>
            <Tabs.Tab value={0} disabled={firstDisabled()}>
              Zero
            </Tabs.Tab>
            <Show when={showSecond()}>
              <Tabs.Tab value={1}>One</Tabs.Tab>
            </Show>
            <Tabs.Tab value={2} disabled={thirdDisabled()}>
              Two
            </Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      flush()
      expect(events[0]).toEqual({ value: 1, reason: 'initial' })
      expect(screen.getByRole('tab', { name: 'One' }).getAttribute('aria-selected')).toBe('true')

      setShowSecond(false)
      flush()
      expect(events.at(-1)).toEqual({ value: 2, reason: 'missing' })
      expect(screen.getByRole('tab', { name: 'Two' }).getAttribute('aria-selected')).toBe('true')

      setFirstDisabled(false)
      setThirdDisabled(true)
      flush()
      expect(events.at(-1)).toEqual({ value: 0, reason: REASONS.disabled })
      expect(screen.getByRole('tab', { name: 'Zero' }).getAttribute('aria-selected')).toBe('true')
    })

    it('does not call onValueChange when an inactive tab becomes disabled or is removed', () => {
      const [disabledB, setDisabledB] = createSignal(false)
      const [showC, setShowC] = createSignal(true)
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Tabs.Root defaultValue="a" onValueChange={onValueChange}>
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b" disabled={disabledB()}>
              B
            </Tabs.Tab>
            <Show when={showC()}>
              <Tabs.Tab value="c">C</Tabs.Tab>
            </Show>
          </Tabs.List>
        </Tabs.Root>
      ))

      setDisabledB(true)
      setShowC(false)
      flush()

      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('does not fire duplicate missing fallback when value is already null and all tabs unmount', () => {
      const [showAll, setShowAll] = createSignal(true)
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Tabs.Root defaultValue={null} onValueChange={onValueChange}>
          <Tabs.List>
            <Show when={showAll()}>
              <Tabs.Tab value="a">A</Tabs.Tab>
            </Show>
          </Tabs.List>
        </Tabs.Root>
      ))

      setShowAll(false)
      flush()
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('activationDirection & layout edge cases', () => {
    it('falls back to numeric value comparison when previous tab is unmounted', () => {
      const [value, setValue] = createSignal<TabsTabValue>(1)
      const [showOne, setShowOne] = createSignal(true)

      render(() => (
        <Tabs.Root data-testid="root" value={value()}>
          <Tabs.List>
            <Show when={showOne()}>
              <Tabs.Tab value={1}>One</Tabs.Tab>
            </Show>
            <Tabs.Tab value={2}>Two</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      setShowOne(false)
      flush()
      setValue(2)
      flush()
      expect(
        screen.getByTestId('root').getAttribute(TabsRootDataAttributes.activationDirection),
      ).toBe('right')
    })

    it('falls back to numeric value comparison backward when previous tab is unmounted', () => {
      const [value, setValue] = createSignal<TabsTabValue>(2)
      const [showTwo, setShowTwo] = createSignal(true)

      render(() => (
        <Tabs.Root data-testid="root" value={value()}>
          <Tabs.List>
            <Tabs.Tab value={1}>One</Tabs.Tab>
            <Show when={showTwo()}>
              <Tabs.Tab value={2}>Two</Tabs.Tab>
            </Show>
          </Tabs.List>
        </Tabs.Root>
      ))

      setShowTwo(false)
      flush()
      setValue(1)
      flush()
      expect(
        screen.getByTestId('root').getAttribute(TabsRootDataAttributes.activationDirection),
      ).toBe('left')
    })

    it('falls back to string value comparison in vertical mode when previous tab is unmounted', () => {
      const [value, setValue] = createSignal<TabsTabValue>('a')
      const [showA, setShowA] = createSignal(true)

      render(() => (
        <Tabs.Root data-testid="root" value={value()} orientation="vertical">
          <Tabs.List>
            <Show when={showA()}>
              <Tabs.Tab value="a">A</Tabs.Tab>
            </Show>
            <Tabs.Tab value="b">B</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      setShowA(false)
      flush()
      setValue('b')
      flush()
      expect(
        screen.getByTestId('root').getAttribute(TabsRootDataAttributes.activationDirection),
      ).toBe('down')
    })

    it('returns activationDirection="none" when transitioning to null', () => {
      const [value, setValue] = createSignal<TabsTabValue>('a')

      render(() => (
        <Tabs.Root data-testid="root" value={value()}>
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      const [tabA, tabB] = screen.getAllByRole('tab')
      mockTabRect(tabA!, { left: 0, top: 0 })
      mockTabRect(tabB!, { left: 100, top: 0 })

      setValue('b')
      flush()
      expect(
        screen.getByTestId('root').getAttribute(TabsRootDataAttributes.activationDirection),
      ).toBe('right')

      setValue(null)
      flush()
      expect(
        screen.getByTestId('root').getAttribute(TabsRootDataAttributes.activationDirection),
      ).toBe('none')
    })

    it('returns activationDirection="none" when unmounted and mounted tab values have mismatched types', () => {
      const [value, setValue] = createSignal<TabsTabValue>(1)
      const [showOne, setShowOne] = createSignal(true)

      render(() => (
        <Tabs.Root data-testid="root" value={value()}>
          <Tabs.List>
            <Show when={showOne()}>
              <Tabs.Tab value={1}>One</Tabs.Tab>
            </Show>
            <Tabs.Tab value="two">Two</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      setShowOne(false)
      flush()
      setValue('two')
      flush()
      expect(
        screen.getByTestId('root').getAttribute(TabsRootDataAttributes.activationDirection),
      ).toBe('none')
    })

    it('propagates data-activation-direction to Root, List, Tab, Panel, and Indicator', () => {
      render(() => (
        <Tabs.Root data-testid="root" defaultValue="a">
          <Tabs.List data-testid="list">
            <Tabs.Tab value="a" data-testid="tab-a">
              A
            </Tabs.Tab>
            <Tabs.Tab value="b" data-testid="tab-b">
              B
            </Tabs.Tab>
            <Tabs.Indicator data-testid="indicator" />
          </Tabs.List>
          <Tabs.Panel value="a" keepMounted data-testid="panel-a">
            Panel A
          </Tabs.Panel>
          <Tabs.Panel value="b" keepMounted data-testid="panel-b">
            Panel B
          </Tabs.Panel>
        </Tabs.Root>
      ))

      const tabA = screen.getByTestId('tab-a')
      const tabB = screen.getByTestId('tab-b')
      mockTabRect(tabA, { left: 0, top: 0 })
      mockTabRect(tabB, { left: 120, top: 0 })

      fireEvent.click(tabB)
      flush()

      expect(
        screen.getByTestId('root').getAttribute(TabsRootDataAttributes.activationDirection),
      ).toBe('right')
      expect(
        screen.getByTestId('list').getAttribute(TabsListDataAttributes.activationDirection),
      ).toBe('right')
      expect(tabB.getAttribute(TabsTabDataAttributes.activationDirection)).toBe('right')
      expect(
        screen.getByTestId('panel-b').getAttribute(TabsPanelDataAttributes.activationDirection),
      ).toBe('right')
      expect(
        screen
          .getByTestId('indicator')
          .getAttribute(TabsIndicatorDataAttributes.activationDirection),
      ).toBe('right')
    })

    it('resets activationDirection to "none" after automatic fallback', () => {
      const [disabledB, setDisabledB] = createSignal(false)

      render(() => (
        <Tabs.Root data-testid="root" defaultValue="a">
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b" disabled={disabledB()}>
              B
            </Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      const [tabA, tabB] = screen.getAllByRole('tab')
      mockTabRect(tabA!, { left: 0, top: 0 })
      mockTabRect(tabB!, { left: 100, top: 0 })

      fireEvent.click(tabB!)
      flush()
      expect(
        screen.getByTestId('root').getAttribute(TabsRootDataAttributes.activationDirection),
      ).toBe('right')

      setDisabledB(true)
      flush()
      expect(
        screen.getByTestId('root').getAttribute(TabsRootDataAttributes.activationDirection),
      ).toBe('none')
    })

    it('updates activationDirection when controlled value changes programmatically', () => {
      const [value, setValue] = createSignal('a')

      render(() => (
        <Tabs.Root data-testid="root" value={value()}>
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
            <Tabs.Tab value="c">C</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      const [tabA, tabB, tabC] = screen.getAllByRole('tab')
      mockTabRect(tabA!, { left: 0, top: 0 })
      mockTabRect(tabB!, { left: 100, top: 0 })
      mockTabRect(tabC!, { left: 200, top: 0 })

      setValue('c')
      flush()
      expect(
        screen.getByTestId('root').getAttribute(TabsRootDataAttributes.activationDirection),
      ).toBe('right')

      setValue('b')
      flush()
      expect(
        screen.getByTestId('root').getAttribute(TabsRootDataAttributes.activationDirection),
      ).toBe('left')
    })
  })

  describe('keyboard, accessibility & integration', () => {
    it('maintains aria-selected, aria-controls, and aria-labelledby across tab switches', () => {
      render(() => (
        <Tabs.Root defaultValue="one">
          <Tabs.List>
            <Tabs.Tab value="one">One</Tabs.Tab>
            <Tabs.Tab value="two">Two</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="one">Panel One</Tabs.Panel>
          <Tabs.Panel value="two">Panel Two</Tabs.Panel>
        </Tabs.Root>
      ))

      flush()
      const [tab1, tab2] = screen.getAllByRole('tab')
      const panel1 = screen.getByRole('tabpanel')
      expect(tab1?.getAttribute('aria-controls')).toBe(panel1.id)
      expect(panel1.getAttribute('aria-labelledby')).toBe(tab1?.id)
      expect(tab2?.hasAttribute('aria-controls')).toBe(false)

      fireEvent.click(tab2!)
      flush()
      const panel2 = screen.getByRole('tabpanel')
      expect(tab2?.getAttribute('aria-controls')).toBe(panel2.id)
      expect(panel2.getAttribute('aria-labelledby')).toBe(tab2?.id)
      expect(tab1?.hasAttribute('aria-controls')).toBe(false)
    })

    it('moves focus to first and last enabled tabs with Home and End keys', () => {
      render(() => (
        <Tabs.Root defaultValue="b">
          <Tabs.List>
            <Tabs.Tab value="a" disabled>
              A
            </Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
            <Tabs.Tab value="c">C</Tabs.Tab>
            <Tabs.Tab value="d" disabled>
              D
            </Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      const [tabA, tabB, , tabD] = screen.getAllByRole('tab')
      tabB!.focus()

      fireEvent.keyDown(tabB!, { key: 'End' })
      flush()
      expect(document.activeElement).toBe(tabD)

      fireEvent.keyDown(tabD!, { key: 'Home' })
      flush()
      expect(document.activeElement).toBe(tabA)
    })

    it('visits multiple consecutive disabled tabs during arrow key navigation', () => {
      render(() => (
        <Tabs.Root defaultValue="a">
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b" disabled>
              B
            </Tabs.Tab>
            <Tabs.Tab value="c" disabled>
              C
            </Tabs.Tab>
            <Tabs.Tab value="d">D</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      const [tabA, tabB, tabC, tabD] = screen.getAllByRole('tab')
      tabA!.focus()

      fireEvent.keyDown(tabA!, { key: 'ArrowRight' })
      flush()
      expect(document.activeElement).toBe(tabB)

      fireEvent.keyDown(tabB!, { key: 'ArrowRight' })
      flush()
      expect(document.activeElement).toBe(tabC)

      fireEvent.keyDown(tabC!, { key: 'ArrowRight' })
      flush()
      expect(document.activeElement).toBe(tabD)

      fireEvent.keyDown(tabD!, { key: 'ArrowLeft' })
      flush()
      expect(document.activeElement).toBe(tabC)
    })

    it('activates tabs on Home/End when activateOnFocus is true', () => {
      render(() => (
        <Tabs.Root defaultValue="a">
          <Tabs.List activateOnFocus>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
            <Tabs.Tab value="c">C</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      const [tabA, , tabC] = screen.getAllByRole('tab')
      tabA!.focus()

      fireEvent.keyDown(tabA!, { key: 'End' })
      flush()
      expect(document.activeElement).toBe(tabC)
      expect(tabC?.getAttribute('aria-selected')).toBe('true')

      fireEvent.keyDown(tabC!, { key: 'Home' })
      flush()
      expect(document.activeElement).toBe(tabA)
      expect(tabA?.getAttribute('aria-selected')).toBe('true')
    })

    it('supports RTL horizontal navigation with activateOnFocus', () => {
      render(() => (
        <DirectionProvider direction="rtl">
          <Tabs.Root defaultValue="a">
            <Tabs.List activateOnFocus>
              <Tabs.Tab value="a">A</Tabs.Tab>
              <Tabs.Tab value="b">B</Tabs.Tab>
              <Tabs.Tab value="c">C</Tabs.Tab>
            </Tabs.List>
          </Tabs.Root>
        </DirectionProvider>
      ))

      const [tabA, tabB] = screen.getAllByRole('tab')
      tabA!.focus()

      fireEvent.keyDown(tabA!, { key: 'ArrowLeft' })
      flush()
      expect(document.activeElement).toBe(tabB)
      expect(tabB?.getAttribute('aria-selected')).toBe('true')
    })

    it('isolates state and generated IDs across multiple independent Tabs.Root instances', () => {
      render(() => (
        <div>
          <Tabs.Root defaultValue="a">
            <Tabs.List aria-label="Group 1">
              <Tabs.Tab value="a">G1-A</Tabs.Tab>
              <Tabs.Tab value="b">G1-B</Tabs.Tab>
            </Tabs.List>
            <Tabs.Panel value="a">G1 Panel A</Tabs.Panel>
            <Tabs.Panel value="b">G1 Panel B</Tabs.Panel>
          </Tabs.Root>
          <Tabs.Root defaultValue="a">
            <Tabs.List aria-label="Group 2">
              <Tabs.Tab value="a">G2-A</Tabs.Tab>
              <Tabs.Tab value="b">G2-B</Tabs.Tab>
            </Tabs.List>
            <Tabs.Panel value="a">G2 Panel A</Tabs.Panel>
            <Tabs.Panel value="b">G2 Panel B</Tabs.Panel>
          </Tabs.Root>
        </div>
      ))

      flush()
      const g1TabA = screen.getByRole('tab', { name: 'G1-A' })
      const g2TabA = screen.getByRole('tab', { name: 'G2-A' })
      expect(g1TabA.id).not.toBe(g2TabA.id)

      fireEvent.click(screen.getByRole('tab', { name: 'G1-B' }))
      flush()
      expect(screen.getByText('G1 Panel B')).toBeTruthy()
      expect(screen.getByText('G2 Panel A')).toBeTruthy()
    })

    it('supports nested Tabs.Root components without context interference', () => {
      render(() => (
        <Tabs.Root defaultValue="outer-1">
          <Tabs.List aria-label="Outer">
            <Tabs.Tab value="outer-1">Outer 1</Tabs.Tab>
            <Tabs.Tab value="outer-2">Outer 2</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="outer-1">
            <Tabs.Root defaultValue="inner-a">
              <Tabs.List aria-label="Inner">
                <Tabs.Tab value="inner-a">Inner A</Tabs.Tab>
                <Tabs.Tab value="inner-b">Inner B</Tabs.Tab>
              </Tabs.List>
              <Tabs.Panel value="inner-a">Inner Panel A</Tabs.Panel>
              <Tabs.Panel value="inner-b">Inner Panel B</Tabs.Panel>
            </Tabs.Root>
          </Tabs.Panel>
          <Tabs.Panel value="outer-2">Outer Panel 2</Tabs.Panel>
        </Tabs.Root>
      ))

      expect(screen.getByText('Inner Panel A')).toBeTruthy()

      fireEvent.click(screen.getByRole('tab', { name: 'Inner B' }))
      flush()
      expect(screen.getByText('Inner Panel B')).toBeTruthy()
      expect(screen.getByRole('tab', { name: 'Outer 1' }).getAttribute('aria-selected')).toBe(
        'true',
      )

      fireEvent.click(screen.getByRole('tab', { name: 'Outer 2' }))
      flush()
      expect(screen.getByText('Outer Panel 2')).toBeTruthy()
    })

    it('sets data-active only on the currently selected tab', () => {
      render(() => (
        <Tabs.Root defaultValue="a">
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
            <Tabs.Tab value="c">C</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      const [tabA, tabB, tabC] = screen.getAllByRole('tab')
      expect(tabA?.hasAttribute(TabsTabDataAttributes.active)).toBe(true)
      expect(tabB?.hasAttribute(TabsTabDataAttributes.active)).toBe(false)
      expect(tabC?.hasAttribute(TabsTabDataAttributes.active)).toBe(false)

      fireEvent.click(tabC!)
      flush()
      expect(tabA?.hasAttribute(TabsTabDataAttributes.active)).toBe(false)
      expect(tabB?.hasAttribute(TabsTabDataAttributes.active)).toBe(false)
      expect(tabC?.hasAttribute(TabsTabDataAttributes.active)).toBe(true)
    })

    it('keeps focus inside tablist without overriding activeIndex when controlled value changes while focused', () => {
      const [value, setValue] = createSignal('a')

      render(() => (
        <Tabs.Root value={value()}>
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      flush()
      const [tabA, tabB] = screen.getAllByRole('tab')
      tabA!.focus()
      flush()

      setValue('b')
      flush()
      // Focus remains on tabA because user is inside the tablist
      expect(document.activeElement).toBe(tabA)
      expect(tabB?.getAttribute('aria-selected')).toBe('true')
    })

    it('assigns sequential data-index attributes to mounted panels', () => {
      render(() => (
        <Tabs.Root defaultValue="a">
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
            <Tabs.Tab value="c">C</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="a" keepMounted data-testid="p-a">
            A
          </Tabs.Panel>
          <Tabs.Panel value="b" keepMounted data-testid="p-b">
            B
          </Tabs.Panel>
          <Tabs.Panel value="c" keepMounted data-testid="p-c">
            C
          </Tabs.Panel>
        </Tabs.Root>
      ))

      flush()
      expect(screen.getByTestId('p-a').getAttribute(TabsPanelDataAttributes.index)).toBe('0')
      expect(screen.getByTestId('p-b').getAttribute(TabsPanelDataAttributes.index)).toBe('1')
      expect(screen.getByTestId('p-c').getAttribute(TabsPanelDataAttributes.index)).toBe('2')
    })

    it('allows focusing the active panel with tabindex=0 while inactive keepMounted panels have tabindex=-1 and inert', () => {
      render(() => (
        <Tabs.Root defaultValue="a">
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="a" keepMounted data-testid="p-a">
            A
          </Tabs.Panel>
          <Tabs.Panel value="b" keepMounted data-testid="p-b">
            B
          </Tabs.Panel>
        </Tabs.Root>
      ))

      const panelA = screen.getByTestId('p-a')
      const panelB = screen.getByTestId('p-b')
      expect(panelA.tabIndex).toBe(0)
      expect(panelA.hasAttribute('inert')).toBe(false)
      expect(panelB.tabIndex).toBe(-1)
      expect(panelB.hasAttribute('inert')).toBe(true)

      panelA.focus()
      expect(document.activeElement).toBe(panelA)
    })

    it('handles clicking multiple tabs in sequence in uncontrolled mode', () => {
      render(() => (
        <Tabs.Root defaultValue="a">
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
            <Tabs.Tab value="c">C</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="a">Panel A</Tabs.Panel>
          <Tabs.Panel value="b">Panel B</Tabs.Panel>
          <Tabs.Panel value="c">Panel C</Tabs.Panel>
        </Tabs.Root>
      ))

      const [tabA, tabB, tabC] = screen.getAllByRole('tab')
      fireEvent.click(tabB!)
      flush()
      expect(screen.getByText('Panel B')).toBeTruthy()

      fireEvent.click(tabC!)
      flush()
      expect(screen.getByText('Panel C')).toBeTruthy()

      fireEvent.click(tabA!)
      flush()
      expect(screen.getByText('Panel A')).toBeTruthy()
    })

    it('handles re-enabling a previously disabled tab and clicking it', () => {
      const [disabled, setDisabled] = createSignal(true)

      render(() => (
        <Tabs.Root defaultValue="a">
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b" disabled={disabled()}>
              B
            </Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="a">Panel A</Tabs.Panel>
          <Tabs.Panel value="b">Panel B</Tabs.Panel>
        </Tabs.Root>
      ))

      const [, tabB] = screen.getAllByRole('tab')
      fireEvent.click(tabB!)
      flush()
      expect(screen.getByText('Panel A')).toBeTruthy()

      setDisabled(false)
      flush()
      fireEvent.click(tabB!)
      flush()
      expect(screen.getByText('Panel B')).toBeTruthy()
    })

    it('updates roving tabindex when user focuses another tab without activating it', () => {
      render(() => (
        <Tabs.Root defaultValue="a">
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      const [tabA, tabB] = screen.getAllByRole('tab')
      tabA!.focus()
      fireEvent.keyDown(tabA!, { key: 'ArrowRight' })
      flush()

      expect(document.activeElement).toBe(tabB)
      expect(tabB?.tabIndex).toBe(0)
      expect(tabA?.tabIndex).toBe(-1)
      expect(tabA?.getAttribute('aria-selected')).toBe('true')
    })

    it('does not select any tab when all tabs are disabled on mount with defaultValue={null}', () => {
      render(() => (
        <Tabs.Root defaultValue={null}>
          <Tabs.List>
            <Tabs.Tab value="a" disabled>
              A
            </Tabs.Tab>
            <Tabs.Tab value="b" disabled>
              B
            </Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      const [tabA, tabB] = screen.getAllByRole('tab')
      expect(tabA?.getAttribute('aria-selected')).toBe('false')
      expect(tabB?.getAttribute('aria-selected')).toBe('false')
    })

    it('activates focused tab on click after arrow navigation with activateOnFocus=false', () => {
      render(() => (
        <Tabs.Root defaultValue="a">
          <Tabs.List activateOnFocus={false}>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="a">Panel A</Tabs.Panel>
          <Tabs.Panel value="b">Panel B</Tabs.Panel>
        </Tabs.Root>
      ))

      const [tabA, tabB] = screen.getAllByRole('tab')
      tabA!.focus()
      fireEvent.keyDown(tabA!, { key: 'ArrowRight' })
      flush()
      expect(document.activeElement).toBe(tabB)
      expect(screen.getByText('Panel A')).toBeTruthy()

      fireEvent.click(tabB!)
      flush()
      expect(screen.getByText('Panel B')).toBeTruthy()
    })

    it('exposes tabActivationDirection in Root class and style state functions', () => {
      render(() => (
        <Tabs.Root
          data-testid="root"
          defaultValue="a"
          class={(state) => `dir-${state.tabActivationDirection}`}
          style={(state) => ({ '--dir': state.tabActivationDirection })}
        >
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      ))

      const root = screen.getByTestId('root')
      const [tabA, tabB] = screen.getAllByRole('tab')
      mockTabRect(tabA!, { left: 0, top: 0 })
      mockTabRect(tabB!, { left: 100, top: 0 })

      expect(root.className).toBe('dir-none')
      expect(root.style.getPropertyValue('--dir')).toBe('none')

      fireEvent.click(tabB!)
      flush()
      expect(root.className).toBe('dir-right')
      expect(root.style.getPropertyValue('--dir')).toBe('right')
    })

    it('handles negative and zero numeric tab values cleanly', () => {
      render(() => (
        <Tabs.Root defaultValue={-1}>
          <Tabs.List>
            <Tabs.Tab value={-1}>Minus One</Tabs.Tab>
            <Tabs.Tab value={0}>Zero</Tabs.Tab>
            <Tabs.Tab value={1}>Plus One</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value={-1}>Panel -1</Tabs.Panel>
          <Tabs.Panel value={0}>Panel 0</Tabs.Panel>
          <Tabs.Panel value={1}>Panel 1</Tabs.Panel>
        </Tabs.Root>
      ))

      expect(screen.getByText('Panel -1')).toBeTruthy()
      fireEvent.click(screen.getByRole('tab', { name: 'Zero' }))
      flush()
      expect(screen.getByText('Panel 0')).toBeTruthy()
    })
  })
})

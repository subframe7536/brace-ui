import { fireEvent, render, screen } from '@solidjs/testing-library'
import { Show, createSignal, flush } from 'solid-js'
import { describe, expect, it } from 'vitest'

import { Tabs } from '../index'

describe('tabs selection projection regressions & lifecycle', () => {
  it('treats -0 and 0 as equal (strict === semantics) in controlled and uncontrolled modes', () => {
    const [val, setVal] = createSignal<number>(-0)

    const { unmount } = render(() => (
      <Tabs.Root value={val()}>
        <Tabs.List>
          <Tabs.Tab value={0}>Zero</Tabs.Tab>
          <Tabs.Tab value={1}>One</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value={0} keepMounted>
          Panel Zero
        </Tabs.Panel>
        <Tabs.Panel value={1} keepMounted>
          Panel One
        </Tabs.Panel>
      </Tabs.Root>
    ))

    flush()
    expect(screen.getByRole('tab', { name: 'Zero' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('tab', { name: 'Zero' }).hasAttribute('data-active')).toBe(true)
    expect(screen.getByText('Panel Zero').hasAttribute('hidden')).toBe(false)
    expect(screen.getByText('Panel One').hasAttribute('hidden')).toBe(true)

    setVal(1)
    flush()
    expect(screen.getByRole('tab', { name: 'Zero' }).getAttribute('aria-selected')).toBe('false')
    expect(screen.getByRole('tab', { name: 'One' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByText('Panel Zero').hasAttribute('hidden')).toBe(true)
    expect(screen.getByText('Panel One').hasAttribute('hidden')).toBe(false)

    setVal(-0)
    flush()
    expect(screen.getByRole('tab', { name: 'Zero' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByText('Panel Zero').hasAttribute('hidden')).toBe(false)
    unmount()

    // Uncontrolled mode with defaultValue={-0} and Tab/Panel value={0}
    render(() => (
      <Tabs.Root defaultValue={-0}>
        <Tabs.List>
          <Tabs.Tab value={0}>Uncontrolled Zero</Tabs.Tab>
          <Tabs.Tab value={1}>Uncontrolled One</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value={0} keepMounted>
          Uncontrolled Panel Zero
        </Tabs.Panel>
        <Tabs.Panel value={1} keepMounted>
          Uncontrolled Panel One
        </Tabs.Panel>
      </Tabs.Root>
    ))

    flush()
    expect(
      screen.getByRole('tab', { name: 'Uncontrolled Zero' }).getAttribute('aria-selected'),
    ).toBe('true')
    expect(screen.getByText('Uncontrolled Panel Zero').hasAttribute('hidden')).toBe(false)

    fireEvent.click(screen.getByRole('tab', { name: 'Uncontrolled One' }))
    flush()
    expect(
      screen.getByRole('tab', { name: 'Uncontrolled One' }).getAttribute('aria-selected'),
    ).toBe('true')
    expect(screen.getByText('Uncontrolled Panel One').hasAttribute('hidden')).toBe(false)
  })

  it('excludes NaN and supports symbols, bigints, object/function identity, and duplicate tab values', () => {
    const symA = Symbol('tab-a')
    const symB = Symbol('tab-a')
    const objA = { key: 'a' }
    const objB = { key: 'a' }
    const fnA = () => 'a'
    const fnB = () => 'a'
    const [val, setVal] = createSignal<any>(Number.NaN)

    render(() => (
      <Tabs.Root value={val()}>
        <Tabs.List>
          <Tabs.Tab value={Number.NaN}>NaN Tab</Tabs.Tab>
          <Tabs.Tab value={symA}>Sym A</Tabs.Tab>
          <Tabs.Tab value={symB}>Sym B</Tabs.Tab>
          <Tabs.Tab value={42n}>BigInt 42</Tabs.Tab>
          <Tabs.Tab value={objA}>Obj A</Tabs.Tab>
          <Tabs.Tab value={objB}>Obj B</Tabs.Tab>
          <Tabs.Tab value={fnA}>Fn A</Tabs.Tab>
          <Tabs.Tab value={fnB}>Fn B</Tabs.Tab>
          <Tabs.Tab value="dup">Dup 1</Tabs.Tab>
          <Tabs.Tab value="dup">Dup 2</Tabs.Tab>
        </Tabs.List>
      </Tabs.Root>
    ))

    flush()
    expect(screen.getByRole('tab', { name: 'NaN Tab' }).getAttribute('aria-selected')).toBe('false')

    setVal(symA)
    flush()
    expect(screen.getByRole('tab', { name: 'Sym A' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('tab', { name: 'Sym B' }).getAttribute('aria-selected')).toBe('false')

    setVal(42n)
    flush()
    expect(screen.getByRole('tab', { name: 'BigInt 42' }).getAttribute('aria-selected')).toBe(
      'true',
    )

    setVal(objA)
    flush()
    expect(screen.getByRole('tab', { name: 'Obj A' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('tab', { name: 'Obj B' }).getAttribute('aria-selected')).toBe('false')

    setVal(() => fnA)
    flush()
    expect(screen.getByRole('tab', { name: 'Fn A' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('tab', { name: 'Fn B' }).getAttribute('aria-selected')).toBe('false')

    setVal('dup')
    flush()
    expect(screen.getByRole('tab', { name: 'Dup 1' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('tab', { name: 'Dup 2' }).getAttribute('aria-selected')).toBe('true')
  })

  it('handles same-batch root+tab updates, dynamic tab registration, repeated mount/unmount, and high-cardinality changes', () => {
    const [val, setVal] = createSignal('a')
    const [tabValue, setTabValue] = createSignal('a')
    const [showExtra, setShowExtra] = createSignal(false)
    const [mounted, setMounted] = createSignal(true)

    render(() => (
      <Show when={mounted()}>
        <Tabs.Root value={val()}>
          <Tabs.List>
            <Tabs.Tab value={tabValue()}>Dynamic</Tabs.Tab>
            <Tabs.Tab value="b">Static B</Tabs.Tab>
            <Show when={showExtra()}>
              <Tabs.Tab value="extra">Extra Tab</Tabs.Tab>
            </Show>
          </Tabs.List>
          <Tabs.Panel value={tabValue()} keepMounted>
            Dynamic Panel
          </Tabs.Panel>
          <Show when={showExtra()}>
            <Tabs.Panel value="extra" keepMounted>
              Extra Panel
            </Tabs.Panel>
          </Show>
        </Tabs.Root>
      </Show>
    ))

    flush()
    expect(screen.getByRole('tab', { name: 'Dynamic' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByText('Dynamic Panel').hasAttribute('hidden')).toBe(false)

    setTabValue('c')
    flush()
    expect(screen.getByRole('tab', { name: 'Dynamic' }).getAttribute('aria-selected')).toBe('false')
    expect(screen.getByText('Dynamic Panel').hasAttribute('hidden')).toBe(true)

    setVal('c')
    flush()
    expect(screen.getByRole('tab', { name: 'Dynamic' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByText('Dynamic Panel').hasAttribute('hidden')).toBe(false)

    // Root value and tab/panel value change together in the same reactive batch
    setVal('d')
    setTabValue('d')
    flush()
    expect(screen.getByRole('tab', { name: 'Dynamic' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByText('Dynamic Panel').hasAttribute('hidden')).toBe(false)

    // Dynamically register a new tab+panel and activate it in the same batch
    setVal('extra')
    setShowExtra(true)
    flush()
    expect(screen.getByRole('tab', { name: 'Extra Tab' }).getAttribute('aria-selected')).toBe(
      'true',
    )
    expect(screen.getByText('Extra Panel').hasAttribute('hidden')).toBe(false)
    expect(screen.getByText('Dynamic Panel').hasAttribute('hidden')).toBe(true)

    setShowExtra(false)
    flush()

    for (let i = 0; i < 500; i += 1) {
      setVal(`transient-${i}`)
      flush()
    }
    setVal('b')
    flush()
    expect(screen.getByRole('tab', { name: 'Static B' }).getAttribute('aria-selected')).toBe('true')

    setMounted(false)
    flush()
    setMounted(true)
    flush()
    expect(screen.getByRole('tab', { name: 'Static B' }).getAttribute('aria-selected')).toBe('true')
  })
})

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

  it('excludes NaN and supports symbols, bigints, reference identity, and duplicate tab values', () => {
    const symA = Symbol('tab-a')
    const symB = Symbol('tab-a')
    const objA = { key: 'a' }
    const objB = { key: 'a' }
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

    setVal('dup')
    flush()
    expect(screen.getByRole('tab', { name: 'Dup 1' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('tab', { name: 'Dup 2' }).getAttribute('aria-selected')).toBe('true')
  })

  it('handles dynamic tab values, repeated mount/unmount, and high-cardinality value changes', () => {
    const [val, setVal] = createSignal('a')
    const [tabValue, setTabValue] = createSignal('a')
    const [mounted, setMounted] = createSignal(true)

    render(() => (
      <Show when={mounted()}>
        <Tabs.Root value={val()}>
          <Tabs.List>
            <Tabs.Tab value={tabValue()}>Dynamic</Tabs.Tab>
            <Tabs.Tab value="b">Static B</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      </Show>
    ))

    flush()
    expect(screen.getByRole('tab', { name: 'Dynamic' }).getAttribute('aria-selected')).toBe('true')

    setTabValue('c')
    flush()
    expect(screen.getByRole('tab', { name: 'Dynamic' }).getAttribute('aria-selected')).toBe('false')

    setVal('c')
    flush()
    expect(screen.getByRole('tab', { name: 'Dynamic' }).getAttribute('aria-selected')).toBe('true')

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

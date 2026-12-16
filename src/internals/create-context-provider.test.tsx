import { render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it } from 'vitest'

import { createContextProvider } from './create-context-provider'

describe('createContextProvider', () => {
  it('throws unified missing message when required context is missing and supports optional flag', () => {
    const [SampleProvider, useSampleContext] = createContextProvider<{ count: number }>('Sample')

    function RequiredConsumer() {
      const ctx = useSampleContext()
      return <span>{ctx.count}</span>
    }

    function OptionalConsumer() {
      const ctx = useSampleContext(true)
      return <span data-testid="opt">{ctx ? ctx.count : 'missing'}</span>
    }

    expect(() => render(() => <RequiredConsumer />)).toThrow(
      'brace-ui: SampleContext is missing. Ensure it is rendered within <SampleProvider>.',
    )

    render(() => <OptionalConsumer />)
    expect(screen.getByTestId('opt').textContent).toBe('missing')

    render(() => (
      <SampleProvider value={{ count: 42 }}>
        <RequiredConsumer />
      </SampleProvider>
    ))
    expect(screen.getByText('42')).toBeTruthy()
  })

  it('supports optional: true at creation time without throwing', () => {
    const [OptProvider, useOptContext] = createContextProvider<{ label: string }>('Opt', {
      optional: true,
    })

    function Consumer() {
      const ctx = useOptContext()
      return <span data-testid="val">{ctx?.label ?? 'none'}</span>
    }

    render(() => <Consumer />)
    expect(screen.getByTestId('val').textContent).toBe('none')

    render(() => (
      <OptProvider value={{ label: 'provided' }}>
        <span data-testid="inner">{useOptContext()?.label}</span>
      </OptProvider>
    ))
    expect(screen.getByTestId('inner').textContent).toBe('provided')
  })

  it('supports defaultValue and preserves getter reactivity on object values', () => {
    const [ReactiveProvider, useReactiveContext] = createContextProvider<{
      readonly active: boolean
    }>('Reactive', {
      defaultValue: { active: false },
    })

    const [active, setActive] = createSignal(false)

    function Consumer() {
      const ctx = useReactiveContext()
      return <span data-testid="state">{ctx.active ? 'on' : 'off'}</span>
    }

    render(() => (
      <ReactiveProvider
        value={{
          get active() {
            return active()
          },
        }}
      >
        <Consumer />
      </ReactiveProvider>
    ))

    expect(screen.getByTestId('state').textContent).toBe('off')
    setActive(true)
    flush()
    expect(screen.getByTestId('state').textContent).toBe('on')
  })
})

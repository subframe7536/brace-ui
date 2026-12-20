import { render } from '@solidjs/testing-library'
import { Show, createRoot, createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { createElementRegistrationRef, createElementSetterRef } from './element-ref'

describe('createElementRegistrationRef', () => {
  it('registers an element and runs cleanup when owner disposes', () => {
    const cleanup = vi.fn<() => void>()
    const register = vi.fn<(el: HTMLElement) => () => void>(() => cleanup)
    const el = document.createElement('div')

    let ref!: (element: HTMLElement) => void
    let elAccessor!: () => HTMLElement | undefined
    let disposeRoot!: () => void
    createRoot((dispose) => {
      disposeRoot = dispose
      ;[ref, elAccessor] = createElementRegistrationRef(register)
    })

    expect(elAccessor()).toBeUndefined()
    ref(el)
    flush()
    expect(elAccessor()).toBe(el)
    expect(register).toHaveBeenCalledTimes(1)
    expect(register).toHaveBeenCalledWith(el)
    expect(cleanup).not.toHaveBeenCalled()

    // Duplicate call with the same element is a no-op
    ref(el)
    flush()
    expect(register).toHaveBeenCalledTimes(1)
    expect(cleanup).not.toHaveBeenCalled()

    disposeRoot()
    flush()
    expect(cleanup).toHaveBeenCalledTimes(1)
  })

  it('cleans up the previous element when swapped to a new element', () => {
    const events: Array<string> = []
    const el1 = document.createElement('div')
    const el2 = document.createElement('span')

    let ref!: (element: HTMLElement) => void
    let disposeRoot!: () => void
    createRoot((dispose) => {
      disposeRoot = dispose
      ;[ref] = createElementRegistrationRef((node) => {
        events.push(`add:${node.tagName}`)
        return () => {
          events.push(`remove:${node.tagName}`)
        }
      })
    })

    ref(el1)
    flush()
    ref(el2)
    flush()
    disposeRoot()
    flush()

    expect(events).toEqual(['add:DIV', 'remove:DIV', 'add:SPAN', 'remove:SPAN'])
  })

  it('does nothing on cleanup if ref was never attached', () => {
    const register = vi.fn<(el: HTMLElement) => void>()

    createRoot((dispose) => {
      createElementRegistrationRef(register)
      dispose()
    })

    expect(register).not.toHaveBeenCalled()
  })
})

describe('createElementSetterRef', () => {
  it('sets and clears an element signal on mount and Show unmount', () => {
    const [show, setShow] = createSignal(true)
    const [el, setEl] = createSignal<HTMLElement>()

    function Child() {
      const ref = createElementSetterRef(setEl)
      return <div data-testid="target" ref={ref} />
    }

    const { getByTestId } = render(() => (
      <Show when={show()}>
        <Child />
      </Show>
    ))

    expect(el()).toBe(getByTestId('target'))

    setShow(false)
    flush()
    expect(el()).toBeUndefined()
  })

  it('only clears on cleanup when getCurrent still matches the registered element', () => {
    const [show, setShow] = createSignal(true)
    const [el, setEl] = createSignal<HTMLElement>()
    const other = document.createElement('div')

    function Child() {
      const ref = createElementSetterRef(setEl, el)
      return <div data-testid="target" ref={ref} />
    }

    const { getByTestId } = render(() => (
      <Show when={show()}>
        <Child />
      </Show>
    ))

    expect(el()).toBe(getByTestId('target'))

    // Another instance overwrites the context slot before this owner disposes
    setEl(other)
    flush()
    setShow(false)
    flush()
    expect(el()).toBe(other)
  })
})

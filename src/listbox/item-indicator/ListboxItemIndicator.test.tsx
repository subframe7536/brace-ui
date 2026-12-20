import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Listbox } from '../index'

describe('<Listbox.ItemIndicator />', () => {
  it('renders default glyph ✔️, mounts only when selected, and supports keepMounted', () => {
    render(() => (
      <Listbox.Root defaultValue="a">
        <Listbox.List>
          <Listbox.Item value="a">
            <Listbox.ItemIndicator data-testid="ind-a" />
            Apple
          </Listbox.Item>
          <Listbox.Item value="b">
            <Listbox.ItemIndicator data-testid="ind-b">custom</Listbox.ItemIndicator>
            Banana
          </Listbox.Item>
          <Listbox.Item value="c">
            <Listbox.ItemIndicator keepMounted data-testid="ind-c" />
            Cherry
          </Listbox.Item>
        </Listbox.List>
      </Listbox.Root>
    ))

    expect(screen.getByTestId('ind-a').getAttribute('aria-hidden')).toBe('true')
    expect(screen.getByTestId('ind-a').getAttribute('data-selected')).toBe('')
    expect(screen.getByTestId('ind-a').textContent).toBe('✔️')
    expect(screen.queryByTestId('ind-b')).toBeNull()
    expect(screen.getByTestId('ind-c').hasAttribute('data-selected')).toBe(false)
    expect(screen.getByTestId('ind-c').textContent).toBe('✔️')

    const options = screen.getAllByRole('option')
    fireEvent.click(options[1]!)
    expect(screen.getByTestId('ind-b').getAttribute('data-selected')).toBe('')
    expect(screen.getByTestId('ind-b').textContent).toBe('custom')
    expect(screen.queryByTestId('ind-a')).toBeNull()
  })

  it('uses default glyph only when children is omitted; explicit undefined/null render empty, custom/dynamic children stay reactive without double evaluation', () => {
    let iconRenderCount = 0
    function CustomIcon() {
      iconRenderCount += 1
      return <svg data-testid="custom-icon" />
    }

    const [dynamicText, setDynamicText] = createSignal('initial')
    const [dynamicValue, setDynamicValue] = createSignal<string | undefined>('shown')
    const spreadWithoutChildren: Record<string, unknown> = { 'data-spread': 'omitted' }
    const spreadWithUndefined: Record<string, unknown> = {
      'data-spread': 'undef',
      children: undefined,
    }

    render(() => (
      <Listbox.Root
        multiple
        defaultValue={[
          'default',
          'undef-prop',
          'undef-jsx',
          'empty',
          'custom',
          'dynamic',
          'dynamic-undef',
          'spread-omitted',
          'spread-undef',
        ]}
      >
        <Listbox.List>
          <Listbox.Item value="default">
            <Listbox.ItemIndicator data-testid="ind-default" />
            Default
          </Listbox.Item>
          <Listbox.Item value="undef-prop">
            <Listbox.ItemIndicator data-testid="ind-undef-prop" children={undefined} />
            Undefined Prop
          </Listbox.Item>
          <Listbox.Item value="undef-jsx">
            <Listbox.ItemIndicator data-testid="ind-undef-jsx">{undefined}</Listbox.ItemIndicator>
            Undefined JSX
          </Listbox.Item>
          <Listbox.Item value="empty">
            <Listbox.ItemIndicator data-testid="ind-empty">{null}</Listbox.ItemIndicator>
            Null
          </Listbox.Item>
          <Listbox.Item value="custom">
            <Listbox.ItemIndicator data-testid="ind-custom">
              <CustomIcon />
            </Listbox.ItemIndicator>
            Custom
          </Listbox.Item>
          <Listbox.Item value="dynamic">
            <Listbox.ItemIndicator data-testid="ind-dynamic">{dynamicText()}</Listbox.ItemIndicator>
            Dynamic
          </Listbox.Item>
          <Listbox.Item value="dynamic-undef">
            <Listbox.ItemIndicator data-testid="ind-dynamic-undef">
              {dynamicValue()}
            </Listbox.ItemIndicator>
            Dynamic Undef
          </Listbox.Item>
          <Listbox.Item value="spread-omitted">
            <Listbox.ItemIndicator data-testid="ind-spread-omitted" {...spreadWithoutChildren} />
            Spread Omitted
          </Listbox.Item>
          <Listbox.Item value="spread-undef">
            <Listbox.ItemIndicator data-testid="ind-spread-undef" {...spreadWithUndefined} />
            Spread Undef
          </Listbox.Item>
        </Listbox.List>
      </Listbox.Root>
    ))

    expect(screen.getByTestId('ind-default').textContent).toBe('✔️')
    expect(screen.getByTestId('ind-undef-prop').textContent).toBe('')
    expect(screen.getByTestId('ind-undef-prop').childNodes.length).toBe(0)
    expect(screen.getByTestId('ind-undef-jsx').textContent).toBe('')
    expect(screen.getByTestId('ind-undef-jsx').childNodes.length).toBe(0)
    expect(screen.getByTestId('ind-empty').textContent).toBe('')
    expect(screen.getByTestId('ind-empty').childNodes.length).toBe(0)
    expect(screen.getByTestId('ind-custom').contains(screen.getByTestId('custom-icon'))).toBe(true)
    expect(screen.getByTestId('ind-custom').textContent).toBe('')
    expect(iconRenderCount).toBe(1)

    expect(screen.getByTestId('ind-dynamic').textContent).toBe('initial')
    setDynamicText('updated')
    flush()
    expect(screen.getByTestId('ind-dynamic').textContent).toBe('updated')

    expect(screen.getByTestId('ind-dynamic-undef').textContent).toBe('shown')
    setDynamicValue(undefined)
    flush()
    expect(screen.getByTestId('ind-dynamic-undef').textContent).toBe('')

    expect(screen.getByTestId('ind-spread-omitted').textContent).toBe('✔️')
    expect(screen.getByTestId('ind-spread-undef').textContent).toBe('')
  })

  it('forwards ref on mount and supports aria-hidden override and keepMounted transition attributes', () => {
    const refsA: Array<HTMLSpanElement> = []
    const refsB: Array<HTMLSpanElement> = []
    let hasExitAnimation = false

    render(() => (
      <Listbox.Root defaultValue="a">
        <Listbox.List>
          <Listbox.Item value="a">
            <Listbox.ItemIndicator
              data-testid="ind-a"
              aria-hidden="false"
              ref={(node) => {
                refsA.push(node)
              }}
            />
            Apple
          </Listbox.Item>
          <Listbox.Item value="b">
            <Listbox.ItemIndicator
              keepMounted
              data-testid="ind-b"
              ref={(node) => {
                Object.defineProperty(node, 'getAnimations', {
                  configurable: true,
                  value: vi.fn<() => Array<{ finished: Promise<unknown> }>>(() =>
                    hasExitAnimation ? [{ finished: new Promise(() => {}) }] : [],
                  ),
                })
                refsB.push(node)
              }}
            />
            Banana
          </Listbox.Item>
        </Listbox.List>
      </Listbox.Root>
    ))
    flush()

    const indA = screen.getByTestId('ind-a')
    const indB = screen.getByTestId('ind-b')
    expect(refsA).toEqual([indA])
    expect(refsB).toEqual([indB])
    expect(indA.getAttribute('aria-hidden')).toBe('false')
    expect(indB.getAttribute('aria-hidden')).toBe('true')
    expect(indB.hasAttribute('data-selected')).toBe(false)
    expect(indB.hasAttribute('data-starting-style')).toBe(false)
    expect(indB.hasAttribute('data-ending-style')).toBe(false)

    // Selecting b triggers data-selected and data-starting-style on the kept-mounted indicator.
    const options = screen.getAllByRole('option')
    fireEvent.click(options[1]!)
    flush()

    expect(screen.queryByTestId('ind-a')).toBeNull()
    expect(indB.getAttribute('data-selected')).toBe('')
    expect(indB.getAttribute('data-starting-style')).toBe('')

    // Deselecting b with an active finite animation triggers data-ending-style while kept mounted.
    hasExitAnimation = true
    fireEvent.click(options[0]!)
    flush()

    expect(indB.hasAttribute('data-selected')).toBe(false)
    expect(indB.getAttribute('data-ending-style')).toBe('')
    expect(refsA).toHaveLength(2)
    expect(refsA[1]).toBe(screen.getByTestId('ind-a'))
  })

  it('unmounts immediately on deselection without keepMounted even when a 4s CSS exit animation is active', () => {
    render(() => (
      <Listbox.Root defaultValue="a">
        <Listbox.List>
          <Listbox.Item value="a">
            <Listbox.ItemIndicator
              data-testid="ind-a"
              style={{ animation: 'fade-out 4s linear' }}
              ref={(node) => {
                // Simulate a running 4s CSS exit animation that never finishes synchronously.
                Object.defineProperty(node, 'getAnimations', {
                  configurable: true,
                  value: vi.fn<() => Array<{ finished: Promise<unknown> }>>(() => [
                    { finished: new Promise(() => {}) },
                  ]),
                })
              }}
            />
            Apple
          </Listbox.Item>
          <Listbox.Item value="b">
            <Listbox.ItemIndicator data-testid="ind-b" />
            Banana
          </Listbox.Item>
        </Listbox.List>
      </Listbox.Root>
    ))

    const options = screen.getAllByRole('option')
    fireEvent.click(options[1]!)
    flush()

    expect(screen.queryByTestId('ind-a')).toBeNull()
    expect(screen.getByTestId('ind-b').getAttribute('data-selected')).toBe('')
  })

  it('supports custom render prop with omitted, explicit undefined, null, custom children, ref, and reactive state', () => {
    const renderedRefs: Array<HTMLElement> = []

    render(() => (
      <Listbox.Root multiple defaultValue={['a', 'b', 'c', 'd']}>
        <Listbox.List>
          <Listbox.Item value="a">
            <Listbox.ItemIndicator
              data-testid="ind-render-custom"
              render={(props, state) => (
                <em {...props} data-state-selected={String(state.selected)}>
                  selected-mark
                </em>
              )}
            />
            Apple
          </Listbox.Item>
          <Listbox.Item value="b">
            <Listbox.ItemIndicator
              data-testid="ind-render-default"
              ref={(node) => {
                renderedRefs.push(node)
              }}
              render={(props) => <i {...props} />}
            />
            Banana
          </Listbox.Item>
          <Listbox.Item value="c">
            <Listbox.ItemIndicator
              data-testid="ind-render-null"
              render={(props) => <i {...props} />}
            >
              {null}
            </Listbox.ItemIndicator>
            Cherry
          </Listbox.Item>
          <Listbox.Item value="d">
            <Listbox.ItemIndicator
              data-testid="ind-render-undef"
              children={undefined}
              render={(props) => <i {...props} />}
            />
            Date
          </Listbox.Item>
        </Listbox.List>
      </Listbox.Root>
    ))
    flush()

    const customEl = screen.getByTestId('ind-render-custom')
    expect(customEl.tagName).toBe('EM')
    expect(customEl.textContent).toBe('selected-mark')
    expect(customEl.getAttribute('aria-hidden')).toBe('true')
    expect(customEl.getAttribute('data-selected')).toBe('')
    expect(customEl.getAttribute('data-state-selected')).toBe('true')

    const defaultEl = screen.getByTestId('ind-render-default')
    expect(defaultEl.tagName).toBe('I')
    expect(defaultEl.textContent).toBe('✔️')
    expect(renderedRefs).toEqual([defaultEl])

    const nullEl = screen.getByTestId('ind-render-null')
    expect(nullEl.tagName).toBe('I')
    expect(nullEl.textContent).toBe('')

    const undefEl = screen.getByTestId('ind-render-undef')
    expect(undefEl.tagName).toBe('I')
    expect(undefEl.textContent).toBe('')
  })
})

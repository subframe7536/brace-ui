import { fireEvent, render, screen } from '@solidjs/testing-library'
import { For, Show, createRoot, createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Checkbox } from '../checkbox'
import { createChangeEventDetails } from '../internals/event-details'
import { REASONS } from '../internals/reasons'

import { useCheckboxGroupParent } from './useCheckboxGroupParent'

import { CheckboxGroup } from './index'

describe('useCheckboxGroupParent', () => {
  const allValues = ['a', 'b', 'c']

  describe('parent cycle', () => {
    function setup(initial: Array<string> = ['a']) {
      const [value, setValue] = createSignal(initial)
      const [values, setValues] = createSignal(allValues)
      const pending: Array<Array<string>> = []
      let mode: 'normal' | 'cancel' | 'ignore' | 'defer' | 'filter' = 'normal'
      const { hook, dispose } = createRoot((dispose) => ({
        dispose,
        hook: useCheckboxGroupParent({
          value,
          allValues: values,
          onValueChange(next, details) {
            if (mode === 'cancel') {
              details.cancel()
            } else if (mode === 'defer') {
              pending.push(next)
            } else if (mode === 'filter') {
              setValue(next.filter((v) => v !== 'c'))
            } else if (mode === 'ignore') {
              setValue([...value()])
            } else {
              setValue(next)
            }
          },
        }),
      }))
      const details = () => createChangeEventDetails(REASONS.none)
      function click(force = false) {
        hook.getParentProps(force).onCheckedChange(!hook.getParentProps().checked, details())
        flush()
        return value()
      }
      function child(v: string) {
        const props = hook.getChildProps(v)
        props.onCheckedChange(!props.checked, details())
        flush()
      }
      function outside(next: Array<string>) {
        setValue(next)
        flush()
      }
      function cycle(count: number) {
        return Array.from({ length: count }, () => click())
      }
      return {
        dispose,
        click,
        child,
        cycle,
        outside,
        value,
        disable: (v: string, disabled = true) => hook.disabledStates.set(v, disabled),
        resize: (next: Array<string>) => {
          setValues(next)
          flush()
        },
        mode: (next: typeof mode) => {
          mode = next
        },
        land: () => outside(pending.shift()!),
      }
    }
    const groups: Array<ReturnType<typeof setup>> = []
    function group(initial?: Array<string>) {
      const g = setup(initial)
      groups.push(g)
      return g
    }
    afterEach(() => {
      for (const g of groups.splice(0)) {
        g.dispose()
      }
    })
    it('restores mixed values in the original order', () => {
      expect(group(['b', 'a']).cycle(3)).toEqual([allValues, [], ['b', 'a']])
    })
    it('keeps newly disabled children checked after checking all', () => {
      const g = group()
      g.click()
      g.disable('c')
      expect(g.cycle(2)).toEqual([['c'], ['a', 'c']])
    })
    it('keeps newly disabled children unchecked after clearing', () => {
      const g = group()
      g.click()
      g.click()
      g.disable('a')
      expect(g.cycle(2)).toEqual([['b', 'c'], []])
    })
    it('returns to mixed around a newly disabled child', () => {
      const g = group(['a', 'b'])
      g.click()
      g.disable('b')
      expect(g.cycle(2)).toEqual([['b'], ['a', 'b']])
    })
    it('checks a newly enabled child in a previously empty group', () => {
      const g = group([])
      g.disable('b')
      expect(g.cycle(1)).toEqual([['a', 'c']])
      g.disable('b', false)
      expect(g.cycle(2)).toEqual([allValues, []])
    })
    it('checks all remaining children after the list shrinks', () => {
      const g = group(allValues)
      g.click()
      g.resize(['b', 'c'])
      expect(g.cycle(1)).toEqual([['b', 'c']])
    })
    it('does not remember a full selection as mixed when the list grows', () => {
      const g = group(allValues)
      g.click()
      g.resize([...allValues, 'd'])
      expect(g.cycle(2)).toEqual([[...allValues, 'd'], []])
    })
    it('clears a reenabled checked child', () => {
      const g = group()
      g.disable('a')
      g.click()
      g.disable('a', false)
      expect(g.cycle(1)).toEqual([[]])
    })
    it('cycles uncontrolled children through all, none and mixed', () => {
      render(() => (
        <CheckboxGroup allValues={allValues} defaultValue={['a']}>
          <Checkbox.Root parent data-testid="parent" />
          <Checkbox.Root value="a" data-testid="a" />
        </CheckboxGroup>
      ))
      for (const state of ['true', 'false', 'mixed']) {
        fireEvent.click(screen.getByTestId('parent'))
        expect(screen.getByTestId('parent').getAttribute('aria-checked')).toBe(state)
      }
      expect(screen.getByTestId('a').getAttribute('aria-checked')).toBe('true')
    })
    it('starts over after a child is checked and unchecked', () => {
      const g = group()
      expect(g.cycle(3)).toEqual([allValues, [], ['a']])
      g.child('a')
      g.child('b')
      g.child('b')
      expect(g.cycle(1)).toEqual([allValues])
    })
    it('does not remember a canceled child change', () => {
      const g = group()
      g.mode('cancel')
      g.child('b')
      g.mode('normal')
      expect(g.cycle(3)).toEqual([allValues, [], ['a']])
    })
    it('retains mixed after canceling a child mid-cycle', () => {
      const g = group()
      g.click()
      g.mode('cancel')
      g.child('a')
      g.mode('normal')
      expect(g.cycle(2)).toEqual([[], ['a']])
    })
    it('clears all when externally checked', () => {
      const g = group()
      g.outside(allValues)
      expect(g.cycle(1)).toEqual([[]])
    })
    it('keeps the cycle when an external update only reorders values', () => {
      const g = group()
      g.click()
      g.outside([...allValues].reverse())
      expect(g.cycle(2)).toEqual([[], ['a']])
    })
    it('remembers the second of two outside mixed values', () => {
      const g = group()
      g.outside(['b'])
      g.click()
      g.outside(['c'])
      expect(g.cycle(3)).toEqual([allValues, [], ['c']])
    })
    it('preserves a disabled value checked from outside', () => {
      const g = group([])
      g.disable('b')
      g.outside(['b'])
      expect(g.cycle(2)).toEqual([allValues, ['b']])
    })
    it('includes newly enabled children around a disabled checked child', () => {
      const g = group()
      g.disable('a')
      g.disable('b')
      expect(g.cycle(1)).toEqual([['a', 'c']])
      g.disable('b', false)
      expect(g.cycle(1)).toEqual([allValues])
    })
    it('forgets a mixed selection cleared from outside', () => {
      const g = group()
      g.click()
      g.outside([])
      expect(g.cycle(3)).toEqual([allValues, [], allValues])
    })
    it('restarts from an outside change after cancellation', () => {
      const g = group()
      g.mode('cancel')
      g.click()
      g.mode('normal')
      g.outside(['b'])
      expect(g.cycle(3)).toEqual([allValues, [], ['b']])
    })
    it('restarts from an outside change after an ignored proposal', () => {
      const g = group()
      g.mode('ignore')
      g.click()
      g.mode('normal')
      g.outside(['c'])
      expect(g.cycle(3)).toEqual([allValues, [], ['c']])
    })
    it('keeps mixed when a forced indeterminate change is canceled', () => {
      const g = group()
      g.click()
      g.click()
      g.mode('cancel')
      g.click(true)
      g.mode('normal')
      expect(g.cycle(1)).toEqual([['a']])
    })
    it('remembers synchronous child changes', () => {
      const g = group([])
      g.child('b')
      expect(g.cycle(3)).toEqual([allValues, [], ['b']])
    })
    it('advances when the handler filters a proposal', () => {
      const g = group()
      g.mode('filter')
      expect(g.cycle(3)).toEqual([['a', 'b'], [], ['a']])
    })
    it.each([
      { initial: [], next: allValues },
      { initial: allValues, next: [] },
      { initial: ['a'], next: allValues },
    ])('retries an ignored parent proposal for $initial', ({ initial, next }) => {
      const g = group(initial)
      g.mode('ignore')
      expect(g.cycle(1)).toEqual([initial])
      g.mode('normal')
      expect(g.cycle(1)).toEqual([next])
    })
    it('keeps a child change that lands after the parent click', () => {
      const g = group([])
      g.mode('defer')
      g.child('a')
      g.click()
      g.land()
      g.land()
      expect(g.value()).toEqual(allValues)
      g.mode('normal')
      expect(g.cycle(2)).toEqual([[], ['a']])
    })
    it('uses an outside mixed value while changes are deferred', () => {
      const g = group([])
      g.mode('defer')
      g.click()
      g.land()
      g.outside(['b'])
      for (const next of [allValues, [], ['b']]) {
        g.click()
        g.land()
        expect(g.value()).toEqual(next)
      }
    })
    it('keeps a deferred cycle across equivalent derived values', () => {
      const g = group()
      g.mode('defer')
      for (const next of [allValues, [], ['a']]) {
        g.click()
        g.outside([...g.value()])
        g.land()
        expect(g.value()).toEqual(next)
      }
    })
    it('restarts from a nested forced partial selection', () => {
      const g = group()
      g.click()
      g.click()
      expect(g.click(true)).toEqual(allValues)
    })
    it('keeps the cycle when a mixed parent is forced indeterminate', () => {
      const g = group()
      expect(g.click(true)).toEqual(allValues)
      expect(g.cycle(2)).toEqual([[], ['a']])
    })
    it('resumes the cycle after a nested parent is no longer forced', () => {
      const g = group()
      expect(g.cycle(3)).toEqual([allValues, [], ['a']])
      g.click(true)
      expect(g.cycle(2)).toEqual([[], ['a']])
    })
  })

  it('controls child checkboxes via parent click', () => {
    const parentCheckedChange = vi.fn<(...args: Array<any>) => any>()
    const childCheckedChange = vi.fn<(...args: Array<any>) => any>()

    function App() {
      const [value, setValue] = createSignal<Array<string>>([])
      return (
        <CheckboxGroup value={value()} onValueChange={setValue} allValues={allValues}>
          <Checkbox.Root parent data-testid="parent" onCheckedChange={parentCheckedChange} />
          <Checkbox.Root value="a" />
          <Checkbox.Root value="b" onCheckedChange={childCheckedChange} />
          <Checkbox.Root value="c" />
        </CheckboxGroup>
      )
    }

    render(() => <App />)

    const checkboxes = screen
      .getAllByRole('checkbox')
      .filter((v) => v.getAttribute('data-parent') === null)
    const parent = screen.getByTestId('parent')

    for (const checkbox of checkboxes) {
      expect(checkbox.getAttribute('aria-checked')).toBe('false')
    }

    fireEvent.click(parent)
    expect(parent.getAttribute('aria-checked')).toBe('true')
    for (const checkbox of checkboxes) {
      expect(checkbox.getAttribute('aria-checked')).toBe('true')
    }
    expect(parentCheckedChange).toHaveBeenCalledTimes(1)
    expect(childCheckedChange).toHaveBeenCalledTimes(0)

    fireEvent.click(parent)
    expect(parent.getAttribute('aria-checked')).toBe('false')
    for (const checkbox of checkboxes) {
      expect(checkbox.getAttribute('aria-checked')).toBe('false')
    }
    expect(parentCheckedChange).toHaveBeenCalledTimes(2)
    expect(childCheckedChange).toHaveBeenCalledTimes(0)
  })

  it('marks parent as mixed when some children are checked and updates when all are checked', () => {
    const childCheckedChange = vi.fn<(...args: Array<any>) => any>()

    function App() {
      const [value, setValue] = createSignal<Array<string>>([])
      return (
        <CheckboxGroup value={value()} onValueChange={setValue} allValues={allValues}>
          <Checkbox.Root parent data-testid="parent" />
          <Checkbox.Root value="a" data-testid="a" onCheckedChange={childCheckedChange} />
          <Checkbox.Root value="b" data-testid="b" />
          <Checkbox.Root value="c" data-testid="c" />
        </CheckboxGroup>
      )
    }

    render(() => <App />)

    const parent = screen.getByTestId('parent')
    fireEvent.click(screen.getByTestId('a'))
    expect(childCheckedChange).toHaveBeenCalledTimes(1)
    expect(parent.getAttribute('aria-checked')).toBe('mixed')

    fireEvent.click(screen.getByTestId('b'))
    expect(parent.getAttribute('aria-checked')).toBe('mixed')

    fireEvent.click(screen.getByTestId('c'))
    expect(parent.getAttribute('aria-checked')).toBe('true')
  })

  it('updates uncontrolled parent-enabled groups from child clicks without duplicate callbacks', () => {
    const handleValueChange = vi.fn<(...args: Array<any>) => any>()

    render(() => (
      <CheckboxGroup allValues={allValues} onValueChange={handleValueChange}>
        <Checkbox.Root parent data-testid="parent" />
        <Checkbox.Root value="a" data-testid="checkboxA" />
        <Checkbox.Root value="b" data-testid="checkboxB" />
        <Checkbox.Root value="c" data-testid="checkboxC" />
      </CheckboxGroup>
    ))

    const parent = screen.getByTestId('parent')
    const checkboxA = screen.getByTestId('checkboxA')
    const checkboxB = screen.getByTestId('checkboxB')
    const checkboxC = screen.getByTestId('checkboxC')

    fireEvent.click(checkboxA)
    expect(handleValueChange).toHaveBeenCalledTimes(1)
    expect(handleValueChange.mock.calls[0]![0]).toEqual(['a'])
    expect(parent.getAttribute('aria-checked')).toBe('mixed')
    expect(checkboxA.getAttribute('aria-checked')).toBe('true')
    expect(checkboxB.getAttribute('aria-checked')).toBe('false')

    fireEvent.click(parent)
    expect(handleValueChange).toHaveBeenCalledTimes(2)
    expect(handleValueChange.mock.calls[1]![0]).toEqual(['a', 'b', 'c'])
    expect(parent.getAttribute('aria-checked')).toBe('true')
    expect(checkboxC.getAttribute('aria-checked')).toBe('true')

    fireEvent.click(parent)
    expect(handleValueChange).toHaveBeenCalledTimes(3)
    expect(handleValueChange.mock.calls[2]![0]).toEqual([])
    expect(parent.getAttribute('aria-checked')).toBe('false')
    expect(checkboxA.getAttribute('aria-checked')).toBe('false')
  })

  it('applies space-separated aria-controls for all mounted children in allValues order', () => {
    const { container } = render(() => (
      <CheckboxGroup allValues={['a', 'b', 'c']}>
        <Checkbox.Root parent data-testid="parent" />
        <Checkbox.Root id="id-c" value="c" data-testid="c" />
        <Checkbox.Root id="id-a" value="a" data-testid="a" />
        <Checkbox.Root id="id-b" value="b" data-testid="b" />
      </CheckboxGroup>
    ))

    const tokens = (screen.getByTestId('parent').getAttribute('aria-controls') ?? '')
      .split(' ')
      .filter(Boolean)
    expect(tokens).toHaveLength(3)
    expect(tokens.map((token) => document.getElementById(token))).toEqual([
      screen.getByTestId('a'),
      screen.getByTestId('b'),
      screen.getByTestId('c'),
    ])
    for (const inputId of ['id-a', 'id-b', 'id-c']) {
      const matches = container.querySelectorAll(`[id="${inputId}"]`)
      expect(matches).toHaveLength(1)
      expect(matches[0]?.tagName).toBe('INPUT')
    }
  })

  it('drops unmounted child id from aria-controls and ignores Object.prototype keys', () => {
    const [showB, setShowB] = createSignal(true)

    render(() => (
      <CheckboxGroup allValues={['a', 'b', 'constructor', 'toString']}>
        <Checkbox.Root parent data-testid="parent" />
        <For each={['a']}>{(v) => <Checkbox.Root value={v} data-testid={v} />}</For>
        <Show when={showB()}>
          <Checkbox.Root value="b" data-testid="b" />
        </Show>
      </CheckboxGroup>
    ))

    const parent = screen.getByTestId('parent')
    const idA = screen.getByTestId('a').id
    const idB = screen.getByTestId('b').id
    expect(parent.getAttribute('aria-controls')).toBe(`${idA} ${idB}`)

    setShowB(false)
    flush()
    expect(parent.getAttribute('aria-controls')).toBe(idA)
  })

  it('omits aria-controls when no child checkboxes are mounted', () => {
    render(() => (
      <CheckboxGroup allValues={['a', 'b']}>
        <Checkbox.Root parent data-testid="parent" />
      </CheckboxGroup>
    ))

    expect(screen.getByTestId('parent').getAttribute('aria-controls')).toBeNull()
  })

  it('keeps both ids for checkboxes sharing a value and retains the survivor on unmount', () => {
    const [showSecondB, setShowSecondB] = createSignal(true)

    render(() => (
      <CheckboxGroup allValues={allValues}>
        <Checkbox.Root parent data-testid="parent" />
        <Checkbox.Root value="a" data-testid="a" />
        <Checkbox.Root value="b" data-testid="b" />
        <Show when={showSecondB()}>
          <Checkbox.Root value="b" data-testid="second-b" />
        </Show>
      </CheckboxGroup>
    ))

    const parent = screen.getByTestId('parent')
    expect(parent.getAttribute('aria-controls')).toBe(
      `${screen.getByTestId('a').id} ${screen.getByTestId('b').id} ${screen.getByTestId('second-b').id}`,
    )

    setShowSecondB(false)
    flush()
    expect(parent.getAttribute('aria-controls')).toBe(
      `${screen.getByTestId('a').id} ${screen.getByTestId('b').id}`,
    )
  })

  it('preserves initial mixed state across full parent toggle cycle', () => {
    function App() {
      const [value, setValue] = createSignal<Array<string>>([])
      return (
        <CheckboxGroup value={value()} onValueChange={setValue} allValues={allValues}>
          <Checkbox.Root parent data-testid="parent" />
          <Checkbox.Root value="a" data-testid="checkboxA" />
          <Checkbox.Root value="b" data-testid="checkboxB" />
          <Checkbox.Root value="c" data-testid="checkboxC" />
        </CheckboxGroup>
      )
    }

    render(() => <App />)

    const parent = screen.getByTestId('parent')
    const checkboxA = screen.getByTestId('checkboxA')
    const checkboxB = screen.getByTestId('checkboxB')
    const checkboxC = screen.getByTestId('checkboxC')

    fireEvent.click(checkboxA)
    expect(parent.getAttribute('aria-checked')).toBe('mixed')

    fireEvent.click(parent)
    expect(parent.getAttribute('aria-checked')).toBe('true')
    expect(checkboxB.getAttribute('aria-checked')).toBe('true')
    expect(checkboxC.getAttribute('aria-checked')).toBe('true')

    fireEvent.click(parent)
    expect(parent.getAttribute('aria-checked')).toBe('false')
    expect(checkboxA.getAttribute('aria-checked')).toBe('false')

    fireEvent.click(parent)
    expect(parent.getAttribute('aria-checked')).toBe('mixed')
    expect(checkboxA.getAttribute('aria-checked')).toBe('true')
    expect(checkboxB.getAttribute('aria-checked')).toBe('false')
    expect(checkboxC.getAttribute('aria-checked')).toBe('false')
  })

  it('updates mixed snapshot when a different child is clicked mid-cycle', () => {
    render(() => (
      <CheckboxGroup defaultValue={['a']} allValues={allValues}>
        <Checkbox.Root parent data-testid="parent" />
        <Checkbox.Root value="a" data-testid="a" />
        <Checkbox.Root value="b" data-testid="b" />
        <Checkbox.Root value="c" data-testid="c" />
      </CheckboxGroup>
    ))

    const parent = screen.getByTestId('parent')
    const boxA = screen.getByTestId('a')
    const boxB = screen.getByTestId('b')
    const boxC = screen.getByTestId('c')

    fireEvent.click(boxB)
    expect(parent.getAttribute('aria-checked')).toBe('mixed')

    fireEvent.click(parent)
    expect(parent.getAttribute('aria-checked')).toBe('true')

    fireEvent.click(parent)
    expect(parent.getAttribute('aria-checked')).toBe('false')

    fireEvent.click(parent)
    expect(parent.getAttribute('aria-checked')).toBe('mixed')
    expect(boxA.getAttribute('aria-checked')).toBe('true')
    expect(boxB.getAttribute('aria-checked')).toBe('true')
    expect(boxC.getAttribute('aria-checked')).toBe('false')
  })

  it('transitions from all checked to mixed when a single child is unchecked', () => {
    render(() => (
      <CheckboxGroup defaultValue={allValues} allValues={allValues}>
        <Checkbox.Root parent data-testid="parent" />
        <Checkbox.Root value="a" data-testid="a" />
        <Checkbox.Root value="b" data-testid="b" />
        <Checkbox.Root value="c" data-testid="c" />
      </CheckboxGroup>
    ))

    const parent = screen.getByTestId('parent')
    expect(parent.getAttribute('aria-checked')).toBe('true')

    fireEvent.click(screen.getByTestId('b'))
    expect(parent.getAttribute('aria-checked')).toBe('mixed')

    fireEvent.click(parent)
    expect(parent.getAttribute('aria-checked')).toBe('true')
    expect(screen.getByTestId('b').getAttribute('aria-checked')).toBe('true')
  })

  it('transitions from mixed to unchecked when the last checked child is unchecked', () => {
    render(() => (
      <CheckboxGroup defaultValue={['a']} allValues={allValues}>
        <Checkbox.Root parent data-testid="parent" />
        <Checkbox.Root value="a" data-testid="a" />
        <Checkbox.Root value="b" data-testid="b" />
        <Checkbox.Root value="c" data-testid="c" />
      </CheckboxGroup>
    ))

    const parent = screen.getByTestId('parent')
    expect(parent.getAttribute('aria-checked')).toBe('mixed')

    fireEvent.click(screen.getByTestId('a'))
    expect(parent.getAttribute('aria-checked')).toBe('false')
  })

  it('supports cancel() from parent onCheckedChange without calling group onValueChange', () => {
    const parentCancelGroup = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <CheckboxGroup allValues={allValues} onValueChange={parentCancelGroup}>
        <Checkbox.Root
          parent
          data-testid="cancel-parent"
          onCheckedChange={(_, details) => details.cancel()}
        />
        <Checkbox.Root value="a" data-testid="cancel-child-a" />
      </CheckboxGroup>
    ))

    fireEvent.click(screen.getByTestId('cancel-parent'))
    expect(parentCancelGroup).not.toHaveBeenCalled()
    expect(screen.getByTestId('cancel-child-a').getAttribute('aria-checked')).toBe('false')
  })

  it('supports cancel() from child onCheckedChange without calling group onValueChange', () => {
    const groupChange = vi.fn<(...args: Array<any>) => any>()
    render(() => (
      <CheckboxGroup allValues={allValues} onValueChange={groupChange}>
        <Checkbox.Root parent data-testid="parent" />
        <Checkbox.Root
          value="a"
          data-testid="child-a"
          onCheckedChange={(_, details) => details.cancel()}
        />
        <Checkbox.Root value="b" data-testid="child-b" />
      </CheckboxGroup>
    ))

    fireEvent.click(screen.getByTestId('child-a'))
    expect(groupChange).not.toHaveBeenCalled()
    expect(screen.getByTestId('child-a').getAttribute('aria-checked')).toBe('false')
    expect(screen.getByTestId('parent').getAttribute('aria-checked')).toBe('false')
  })

  it('supports cancel() from group onValueChange without advancing parent cycle', () => {
    const groupCancelCycle = vi.fn<(...args: Array<any>) => any>(
      (_, details: CheckboxGroup.ChangeEventDetails) => {
        details.cancel()
      },
    )
    render(() => (
      <CheckboxGroup value={['a']} allValues={allValues} onValueChange={groupCancelCycle}>
        <Checkbox.Root parent data-testid="cycle-parent" />
        <Checkbox.Root value="a" />
        <Checkbox.Root value="b" />
        <Checkbox.Root value="c" />
      </CheckboxGroup>
    ))

    const cycleParent = screen.getByTestId('cycle-parent')
    fireEvent.click(cycleParent)
    fireEvent.click(cycleParent)
    expect(groupCancelCycle).toHaveBeenCalledTimes(2)
    expect(groupCancelCycle.mock.calls[0]![0]).toEqual(allValues)
    expect(groupCancelCycle.mock.calls[1]![0]).toEqual(allValues)
  })

  it('supports cancel() from group onValueChange on child click without polluting snapshot', () => {
    const groupCancelChild = vi.fn<(...args: Array<any>) => any>(
      (_, details: CheckboxGroup.ChangeEventDetails) => {
        details.cancel()
      },
    )
    render(() => (
      <CheckboxGroup value={allValues} allValues={allValues} onValueChange={groupCancelChild}>
        <Checkbox.Root parent data-testid="snap-parent" />
        <Checkbox.Root value="a" data-testid="snap-a" />
        <Checkbox.Root value="b" />
        <Checkbox.Root value="c" />
      </CheckboxGroup>
    ))

    fireEvent.click(screen.getByTestId('snap-a'))
    fireEvent.click(screen.getByTestId('snap-parent'))
    expect(groupCancelChild).toHaveBeenCalledTimes(2)
    expect(groupCancelChild.mock.calls[0]![0]).toEqual(['b', 'c'])
    expect(groupCancelChild.mock.calls[1]![0]).toEqual([])
  })

  it('respects unchecked disabled child checkbox when toggling parent', () => {
    function UncheckedDisabled() {
      const [value, setValue] = createSignal<Array<string>>([])
      return (
        <CheckboxGroup value={value()} onValueChange={setValue} allValues={allValues}>
          <Checkbox.Root parent data-testid="u-parent" />
          <Checkbox.Root value="a" disabled data-testid="u-a" />
          <Checkbox.Root value="b" data-testid="u-b" />
          <Checkbox.Root value="c" data-testid="u-c" />
        </CheckboxGroup>
      )
    }

    render(() => <UncheckedDisabled />)
    const parent = screen.getByTestId('u-parent')

    fireEvent.click(parent)
    expect(parent.getAttribute('aria-checked')).toBe('mixed')
    expect(screen.getByTestId('u-a').getAttribute('aria-checked')).toBe('false')
    expect(screen.getByTestId('u-b').getAttribute('aria-checked')).toBe('true')
    expect(screen.getByTestId('u-c').getAttribute('aria-checked')).toBe('true')

    fireEvent.click(parent)
    expect(parent.getAttribute('aria-checked')).toBe('false')
    expect(screen.getByTestId('u-a').getAttribute('aria-checked')).toBe('false')
    expect(screen.getByTestId('u-b').getAttribute('aria-checked')).toBe('false')
    expect(screen.getByTestId('u-c').getAttribute('aria-checked')).toBe('false')
  })

  it('respects checked disabled child checkbox when toggling parent', () => {
    function CheckedDisabled() {
      const [value, setValue] = createSignal<Array<string>>(['a'])
      return (
        <CheckboxGroup value={value()} onValueChange={setValue} allValues={allValues}>
          <Checkbox.Root parent data-testid="c-parent" />
          <Checkbox.Root value="a" disabled data-testid="c-a" />
          <Checkbox.Root value="b" data-testid="c-b" />
          <Checkbox.Root value="c" data-testid="c-c" />
        </CheckboxGroup>
      )
    }

    render(() => <CheckedDisabled />)
    const cParent = screen.getByTestId('c-parent')
    fireEvent.click(cParent)
    expect(screen.getByTestId('c-a').getAttribute('aria-checked')).toBe('true')
    expect(screen.getByTestId('c-b').getAttribute('aria-checked')).toBe('true')
    expect(screen.getByTestId('c-c').getAttribute('aria-checked')).toBe('true')

    fireEvent.click(cParent)
    expect(screen.getByTestId('c-a').getAttribute('aria-checked')).toBe('true')
    expect(screen.getByTestId('c-b').getAttribute('aria-checked')).toBe('false')
    expect(screen.getByTestId('c-c').getAttribute('aria-checked')).toBe('false')
  })

  it('respects both checked and unchecked disabled child checkboxes simultaneously', () => {
    function MixedDisabled() {
      const [value, setValue] = createSignal<Array<string>>(['a'])
      return (
        <CheckboxGroup value={value()} onValueChange={setValue} allValues={allValues}>
          <Checkbox.Root parent data-testid="parent" />
          <Checkbox.Root value="a" disabled data-testid="a" />
          <Checkbox.Root value="b" disabled data-testid="b" />
          <Checkbox.Root value="c" data-testid="c" />
        </CheckboxGroup>
      )
    }

    render(() => <MixedDisabled />)
    const parent = screen.getByTestId('parent')
    expect(parent.getAttribute('aria-checked')).toBe('mixed')

    fireEvent.click(parent)
    expect(screen.getByTestId('a').getAttribute('aria-checked')).toBe('true')
    expect(screen.getByTestId('b').getAttribute('aria-checked')).toBe('false')
    expect(screen.getByTestId('c').getAttribute('aria-checked')).toBe('true')

    fireEvent.click(parent)
    expect(screen.getByTestId('a').getAttribute('aria-checked')).toBe('true')
    expect(screen.getByTestId('b').getAttribute('aria-checked')).toBe('false')
    expect(screen.getByTestId('c').getAttribute('aria-checked')).toBe('false')
  })

  it('sets data-indeterminate on parent when partially checked and clears it otherwise', () => {
    render(() => (
      <CheckboxGroup defaultValue={['a']} allValues={allValues}>
        <Checkbox.Root parent data-testid="parent" />
        <Checkbox.Root value="a" data-testid="a" />
        <Checkbox.Root value="b" data-testid="b" />
        <Checkbox.Root value="c" data-testid="c" />
      </CheckboxGroup>
    ))

    const parent = screen.getByTestId('parent')
    expect(parent.hasAttribute('data-indeterminate')).toBe(true)

    fireEvent.click(parent)
    expect(parent.hasAttribute('data-indeterminate')).toBe(false)
    expect(parent.hasAttribute('data-checked')).toBe(true)

    fireEvent.click(parent)
    expect(parent.hasAttribute('data-indeterminate')).toBe(false)
    expect(parent.hasAttribute('data-unchecked')).toBe(true)
  })

  it('reacts to dynamic allValues prop updates', () => {
    const [vals, setVals] = createSignal<Array<string>>(['a', 'b'])

    render(() => (
      <CheckboxGroup defaultValue={['a', 'b']} allValues={vals()}>
        <Checkbox.Root parent data-testid="parent" />
        <Checkbox.Root value="a" data-testid="a" />
        <Checkbox.Root value="b" data-testid="b" />
        <Show when={vals().includes('c')}>
          <Checkbox.Root value="c" data-testid="c" />
        </Show>
      </CheckboxGroup>
    ))

    const parent = screen.getByTestId('parent')
    expect(parent.getAttribute('aria-checked')).toBe('true')

    setVals(['a', 'b', 'c'])
    flush()
    expect(parent.getAttribute('aria-checked')).toBe('mixed')
  })

  it('returns reactive parent and child props when invoked directly in a Solid root', () => {
    let dispose!: () => void
    const [val, setVal] = createSignal<Array<string>>(['a'])
    const onChange = vi.fn<(next: Array<string>) => void>((next) => setVal(next))

    const hook = createRoot((d) => {
      dispose = d
      return useCheckboxGroupParent({
        allValues: () => ['a', 'b'],
        value: val,
        onValueChange: onChange,
      })
    })

    const unregisterA = hook.registerChildId('a', 'cb-a')
    const unregisterB = hook.registerChildId('b', 'cb-b')

    expect(hook.getParentProps().indeterminate).toBe(true)
    expect(hook.getParentProps().checked).toBe(false)
    expect(hook.getParentProps()['aria-controls']).toBe('cb-a cb-b')
    expect(hook.getChildProps('a').checked).toBe(true)
    expect(hook.getChildProps('b').checked).toBe(false)

    const details = createChangeEventDetails(REASONS.none)
    hook.getChildProps('b').onCheckedChange(true, details)
    flush()
    expect(onChange).toHaveBeenCalledWith(['a', 'b'], details)
    expect(hook.getParentProps().checked).toBe(true)
    expect(hook.getParentProps().indeterminate).toBe(false)

    unregisterA()
    expect(hook.getParentProps()['aria-controls']).toBe('cb-b')
    unregisterB()
    expect(hook.getParentProps()['aria-controls']).toBeUndefined()

    dispose()
  })
})

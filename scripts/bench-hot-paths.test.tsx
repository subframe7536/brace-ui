import { render } from '@solidjs/testing-library'
import { For, createRoot, createSignal, flush } from 'solid-js'
import { describe, expect, it } from 'vitest'

import { createDomCollection } from '../src/internals/composite'
import { getFilter } from '../src/internals/filter'
import { Select } from '../src/select'
import { Tabs } from '../src/tabs'

function measureMedian(fn: () => void, iterations = 7, warmup = 2): number {
  for (let i = 0; i < warmup; i += 1) {
    fn()
  }
  const samples: Array<number> = []
  for (let i = 0; i < iterations; i += 1) {
    const start = performance.now()
    fn()
    samples.push(performance.now() - start)
  }
  samples.sort((a, b) => a - b)
  return samples[Math.floor(samples.length / 2)]!
}

describe('runtime hot-path benchmarks', () => {
  it('benchmarks Select O(1) selection projection (N=300, 20 switches)', () => {
    const itemCount = 300
    const switches = 20
    const options = Array.from({ length: itemCount }, (_, i) => `opt-${i}`)

    let singleCallbacks = 0
    const [singleVal, setSingleVal] = createSignal('opt-0')
    const singleRender = render(() => (
      <Select.Root open value={singleVal()}>
        <Select.Positioner>
          <Select.Popup>
            <For each={options}>
              {(opt) => (
                <Select.Item
                  value={opt}
                  class={(state) => {
                    singleCallbacks += 1
                    return state.selected ? 'sel' : ''
                  }}
                >
                  {opt}
                </Select.Item>
              )}
            </For>
          </Select.Popup>
        </Select.Positioner>
      </Select.Root>
    ))
    flush()

    let step = 1
    const singleMs = measureMedian(() => {
      singleCallbacks = 0
      for (let i = 0; i < switches; i += 1) {
        setSingleVal(`opt-${step % itemCount}`)
        flush()
        step += 1
      }
    }, 5)
    singleRender.unmount()

    let multiCallbacks = 0
    const [multiVal, setMultiVal] = createSignal(options.slice(0, 30))
    const multiRender = render(() => (
      <Select.Root open multiple value={multiVal()}>
        <Select.Positioner>
          <Select.Popup>
            <For each={options}>
              {(opt) => (
                <Select.Item
                  value={opt}
                  class={(state) => {
                    multiCallbacks += 1
                    return state.selected ? 'sel' : ''
                  }}
                >
                  {opt}
                </Select.Item>
              )}
            </For>
          </Select.Popup>
        </Select.Positioner>
      </Select.Root>
    ))
    flush()

    const multiMs = measureMedian(() => {
      multiCallbacks = 0
      for (let i = 0; i < switches; i += 1) {
        const next = options.slice(0, 29)
        next.push(`opt-${30 + (step % (itemCount - 30))}`)
        setMultiVal(next)
        flush()
        step += 1
      }
    }, 5)
    multiRender.unmount()

    process.stdout.write(
      `[bench] Select (N=${itemCount}, ${switches} switches): single=${singleMs.toFixed(3)}ms (callbacks=${singleCallbacks}), multi=${multiMs.toFixed(3)}ms (callbacks=${multiCallbacks})\n`,
    )
    expect(singleCallbacks).toBeLessThan(switches * 4)
    expect(multiCallbacks).toBeLessThan(switches * 4)
  })

  it('benchmarks createDomCollection and real Tabs mount, dynamic insert/remove, and reorder', () => {
    for (const count of [500, 2000]) {
      const container = document.createElement('div')
      const elements = Array.from({ length: count }, () => {
        const el = document.createElement('button')
        container.append(el)
        return el
      })
      document.body.append(container)

      const ms = measureMedian(() => {
        let col!: ReturnType<typeof createDomCollection<{ element: () => HTMLElement }>>
        let dispose!: () => void
        createRoot((d) => {
          dispose = d
          col = createDomCollection<{ element: () => HTMLElement }>()
        })
        const cleanups = elements.map((el) => col.registerItem({ element: () => el }))
        flush()
        expect(col.items().length).toBe(count)
        for (const cleanup of cleanups) {
          cleanup()
        }
        flush()
        expect(col.items().length).toBe(0)
        dispose()
      }, 5)
      container.remove()
      process.stdout.write(
        `[bench] createDomCollection mount+unmount (N=${count}): ${ms.toFixed(3)}ms\n`,
      )
    }

    // Real Tabs consumer: mount 200 tabs, dynamically insert/remove, and reorder
    const initialTabs = Array.from({ length: 200 }, (_, i) => `tab-${i}`)
    const mountMs = measureMedian(() => {
      const view = render(() => (
        <Tabs.Root defaultValue="tab-0">
          <Tabs.List>
            <For each={initialTabs}>{(t) => <Tabs.Tab value={t}>{t}</Tabs.Tab>}</For>
          </Tabs.List>
        </Tabs.Root>
      ))
      flush()
      view.unmount()
    }, 5)

    const [tabs, setTabs] = createSignal(initialTabs)
    const dynView = render(() => (
      <Tabs.Root defaultValue="tab-0">
        <Tabs.List>
          <For each={tabs()}>{(t) => <Tabs.Tab value={t}>{t}</Tabs.Tab>}</For>
        </Tabs.List>
      </Tabs.Root>
    ))
    flush()

    const mutateMs = measureMedian(() => {
      // Insert 10 at head, reverse subset, then restore
      setTabs([...Array.from({ length: 10 }, (_, i) => `extra-${i}`), ...initialTabs])
      flush()
      setTabs([...initialTabs.slice(100), ...initialTabs.slice(0, 100)])
      flush()
      setTabs(initialTabs)
      flush()
    }, 5)
    dynView.unmount()

    process.stdout.write(
      `[bench] Tabs real consumer (N=200): mount+unmount=${mountMs.toFixed(3)}ms, insert+reorder+remove=${mutateMs.toFixed(3)}ms\n`,
    )
  })

  it('benchmarks getFilter().contains() vs reference Intl.Collator (2,000 ASCII items, "option 199")', () => {
    const items = Array.from({ length: 2000 }, (_, i) => `United States Option ${i}`)
    const query = 'option 199'
    const filter = getFilter({ locale: 'en-US' })
    const collator = new Intl.Collator('en-US', {
      usage: 'search',
      sensitivity: 'base',
      ignorePunctuation: true,
    })

    const referenceContains = (item: string, q: string): boolean => {
      for (let i = 0; i <= item.length - q.length; i += 1) {
        if (collator.compare(item.slice(i, i + q.length), q) === 0) {
          return true
        }
      }
      return false
    }

    let fastMatches = 0
    const fastMs = measureMedian(() => {
      fastMatches = 0
      for (let i = 0; i < items.length; i += 1) {
        if (filter.contains(items[i]!, query)) {
          fastMatches += 1
        }
      }
    })

    let refMatches = 0
    const refMs = measureMedian(() => {
      refMatches = 0
      for (let i = 0; i < items.length; i += 1) {
        if (referenceContains(items[i]!, query)) {
          refMatches += 1
        }
      }
    })

    const fallbackFilter = getFilter({ locale: 'lt', usage: 'sort', sensitivity: 'base' })
    let fallbackMatches = 0
    const fallbackMs = measureMedian(() => {
      fallbackMatches = 0
      for (let i = 0; i < items.length; i += 1) {
        if (fallbackFilter.contains(items[i]!, query)) {
          fallbackMatches += 1
        }
      }
    })

    process.stdout.write(
      `[bench] getFilter().contains (2,000 items, "${query}"): reference=${refMs.toFixed(3)}ms, optimized=${fastMs.toFixed(3)}ms (${(refMs / fastMs).toFixed(1)}x), fallback(lt/sort)=${fallbackMs.toFixed(3)}ms, matches=${fastMatches}/${fallbackMatches}\n`,
    )
    expect(fastMatches).toBe(refMatches)
    expect(fastMatches).toBe(11)
    expect(fallbackMatches).toBe(11)
  })
})

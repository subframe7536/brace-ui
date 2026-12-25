import { render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it } from 'vitest'

import { Combobox } from '../../index'

describe('Combobox.useFilter', () => {
  it('uses default options when called without arguments', () => {
    const filter = Combobox.useFilter()
    expect(filter.contains('Pineapple', 'apple')).toBe(true)
    expect(filter.startsWith('Pineapple', 'pine')).toBe(true)
    expect(filter.endsWith('Pineapple', 'apple')).toBe(true)
    expect(filter.startsWith('Pineapple', 'apple')).toBe(false)
  })

  it('matches the start and end of an item label with diacritics and object projection', () => {
    const filter = Combobox.useFilter({ locale: 'en' })
    expect(filter.startsWith('Éclair', 'ec')).toBe(true)
    expect(filter.startsWith('Éclair', 'clair')).toBe(false)
    expect(filter.startsWith('Éclair', '')).toBe(true)
    expect(filter.startsWith('Tea', 'teapot')).toBe(false)
    expect(filter.endsWith('Crème brûlée', 'BRULEE')).toBe(true)
    expect(filter.endsWith('Crème brûlée', 'crème')).toBe(false)
    expect(filter.endsWith('Crème brûlée', '')).toBe(true)
    expect(filter.endsWith('Tea', 'iced tea')).toBe(false)
    expect(filter.startsWith({ label: 'Banana' }, 'ban', (item) => item.label)).toBe(true)
  })

  it('filters selected and unselected items in single and multiple modes', () => {
    const [multiple, setMultiple] = createSignal(false)

    function TestFilter() {
      const filter = () =>
        Combobox.useFilter({ locale: 'en', multiple: multiple(), value: 'Apple' })
      return (
        <div>
          <span data-testid="selected-match">{String(filter().contains('Banana', 'apple'))}</span>
          <span data-testid="item-match">{String(filter().contains('Banana', 'nan'))}</span>
        </div>
      )
    }

    render(() => <TestFilter />)
    flush()

    expect(screen.getByTestId('selected-match').textContent).toBe('true')
    expect(screen.getByTestId('item-match').textContent).toBe('true')

    setMultiple(true)
    flush()

    expect(screen.getByTestId('selected-match').textContent).toBe('false')
    expect(screen.getByTestId('item-match').textContent).toBe('true')
  })
})
